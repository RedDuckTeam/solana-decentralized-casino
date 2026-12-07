/**
 * End-to-end test of a live deployment through the real UI.
 *
 * Creates and funds a fresh player wallet, starts the app with the test
 * wallet enabled, places bets in the browser, and checks the results against
 * on-chain state: the program, ORAO VRF and the keeper all run for real.
 *
 *   KEYPAIR=<admin> KEEPER_KEYPAIR=<keeper> npm run e2e -- --cluster devnet
 */
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Page } from 'playwright';

import {
  CasinoClient,
  GAME_NAMES,
  betPda,
  gameKindOf,
  resolveRound,
  roundWord,
  type BetSettledEvent,
  type GameBet,
} from '../sdk/src';

const ROOT = path.resolve(__dirname, '..');
const arg = (name: string, fallback?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const cluster = arg('cluster', 'devnet')!;
const deployment = JSON.parse(readFileSync(path.join(ROOT, `deployments/${cluster}.json`), 'utf8')) as {
  rpcUrl: string;
  tokens: { mint: string; symbol: string; decimals: number }[];
};
const loadKeypair = (p: string) =>
  Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(p.replace(/^~/, os.homedir()), 'utf8'))));

const connection = new Connection(process.env.RPC_URL ?? deployment.rpcUrl, 'confirmed');
const client = new CasinoClient(connection);
const admin = loadKeypair(process.env.KEYPAIR ?? '~/.config/solana/id.json');
const keeperPath = process.env.KEEPER_KEYPAIR;
const token = deployment.tokens.find((t) => t.symbol !== 'SOL')!;
const mint = new PublicKey(token.mint);
const PORT = 5199;
const APP_URL = `http://localhost:${PORT}`;

const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const units = (n: bigint) => Number(n) / 10 ** token.decimals;

async function tokenBalance(owner: PublicKey) {
  const ata = getAssociatedTokenAddressSync(mint, owner, true);
  return connection.getTokenAccountBalance(ata).then((r) => BigInt(r.value.amount)).catch(() => 0n);
}

async function fundPlayer(player: PublicKey, tokens: number, sol: number) {
  const ata = getAssociatedTokenAddressSync(mint, player, true);
  await sendAndConfirmTransaction(
    connection,
    new Transaction().add(
      createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, ata, player, mint),
      createMintToInstruction(mint, ata, admin.publicKey, BigInt(tokens * 10 ** token.decimals)),
      SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: player, lamports: sol * LAMPORTS_PER_SOL }),
    ),
    [admin],
  );
}

/** Latest settled bet of the player, recomputed off-chain from the VRF output. */
async function lastSettlement(player: PublicKey) {
  for (let i = 0; i < 10; i++) {
    const events = await client.fetchRecentEvents({ player, limit: 5 });
    const settled = events.find((e) => e.name === 'betSettled');
    if (settled) {
      const data = settled.data as BetSettledEvent;
      const tx = await connection.getTransaction(settled.signature, { maxSupportedTransactionVersion: 0 });
      const feePayer = tx?.transaction.message.staticAccountKeys[0].toBase58();
      const randomness = Uint8Array.from(data.randomness);
      const recomputed = data.rounds.map((_, idx) =>
        resolveRound(data.game as GameBet, BigInt(data.amount.toString()), 100, roundWord(randomness, idx)),
      );
      const matches = data.rounds.every(
        (r, idx) =>
          r.outcome.toString() === recomputed[idx].outcome.toString() &&
          r.payout.toString() === recomputed[idx].payout.toString(),
      );
      return { data, feePayer, matches, signature: settled.signature };
    }
    await sleep(2_000);
  }
  return null;
}

async function waitForSettlement(player: PublicKey, timeoutMs = 120_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (!(await connection.getAccountInfo(betPda(player)))) return Date.now() - started;
    await sleep(1_000);
  }
  throw new Error('bet was not settled in time');
}

async function startApp(): Promise<ChildProcess> {
  const app = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], {
    cwd: path.join(ROOT, 'app'),
    env: { ...process.env, VITE_ENABLE_TEST_WALLET: 'true', VITE_CLUSTER: cluster },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    if (await fetch(APP_URL).then((r) => r.ok).catch(() => false)) return app;
    await sleep(500);
  }
  throw new Error('app did not start');
}

async function connectWallet(page: Page) {
  await page.getByRole('button', { name: 'Connect Wallet' }).first().click();
  await page.getByRole('button', { name: /Test Wallet/ }).click();
  await page.waitForFunction(() => !document.body.innerText.includes('Connect Wallet'), null, { timeout: 15_000 }).catch(() => {});
}

async function placeBetInUi(page: Page, route: string, amount: string) {
  await page.goto(`${APP_URL}${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1_500);
  const input = page.locator('[data-cy="betAmountInput"]');
  await input.fill(amount);
  await page.getByText('Place Bet', { exact: true }).click();
  await page.getByText(/Waiting for verifiable randomness|Revealing result/).waitFor({ timeout: 60_000 });
}

async function playOne(
  page: Page,
  player: Keypair,
  route: string,
  amount: string,
  expectSettler: 'player' | 'keeper',
) {
  const before = await tokenBalance(player.publicKey);
  await placeBetInUi(page, route, amount);
  const ms = await waitForSettlement(player.publicKey);
  const settled = await lastSettlement(player.publicKey);
  if (!settled) return check(`${route}: settlement event`, false, 'not found');
  const { data, feePayer, matches } = settled;
  const after = await tokenBalance(player.publicKey);
  const stake = BigInt(data.amount.toString()) * BigInt(data.count);
  const expected = before - stake - BigInt(data.fee.toString()) + BigInt(data.totalPayout.toString());
  const game = GAME_NAMES[gameKindOf(data.game)];
  check(
    `${game} via UI`,
    after === expected && matches,
    `settled in ${(ms / 1000).toFixed(1)}s, payout ${units(BigInt(data.totalPayout.toString()))} ${token.symbol}, balance ${units(before)} → ${units(after)}, result verified off-chain: ${matches}`,
  );
  const settler = feePayer === player.publicKey.toBase58() ? 'player' : 'keeper';
  check(`${game}: settled by the ${expectSettler}`, settler === expectSettler, `fee payer ${feePayer}`);
  await page.waitForTimeout(12_000); // let the animation finish before the next bet
  await page.screenshot({ path: path.join(os.tmpdir(), `casino-e2e-${route.slice(1)}.png`) });
}

async function main() {
  console.log(`E2E on ${cluster}, token ${token.symbol} ${token.mint}`);
  const player = Keypair.generate();
  await fundPlayer(player.publicKey, 200, 0.1);
  check('player funded', (await tokenBalance(player.publicKey)) === 200n * 10n ** BigInt(token.decimals), player.publicKey.toBase58());

  const app = await startApp();
  let keeper: ChildProcess | null = null;
  const browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL ?? 'chrome' });
  const errors: string[] = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(
      ([key, secret]) => localStorage.setItem(key, secret),
      ['casino:test-wallet-secret', JSON.stringify(Array.from(player.secretKey))],
    );
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(`${APP_URL}/dice`, { waitUntil: 'networkidle' });
    await connectWallet(page);
    const header = await page.locator('body').innerText();
    check('wallet connects in the UI', header.includes(player.publicKey.toBase58().slice(0, 4)));

    // 1. No keeper running: the app reveals the result from the player's wallet.
    await playOne(page, player, '/dice', '1', 'player');

    // 2. With the keeper: one signature per bet for the player.
    if (keeperPath) {
      keeper = spawn('npx', ['tsx', 'keeper/index.ts'], {
        cwd: ROOT,
        env: { ...process.env, KEYPAIR: keeperPath, RPC_URL: connection.rpcEndpoint, POLL_MS: '1000' },
        stdio: 'ignore',
      });
      await sleep(4_000);
      await playOne(page, player, '/coinflip', '2', 'keeper');
      await playOne(page, player, '/plinko', '1', 'keeper');
    }

    // 3. The admin panel opens for the admin wallet.
    const adminContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await adminContext.addInitScript(
      ([key, secret]) => localStorage.setItem(key, secret),
      ['casino:test-wallet-secret', JSON.stringify(Array.from(admin.secretKey))],
    );
    const adminPage = await adminContext.newPage();
    await adminPage.goto(`${APP_URL}/admin`, { waitUntil: 'networkidle' });
    await connectWallet(adminPage);
    await adminPage.getByText('Save settings').waitFor({ timeout: 20_000 }).catch(() => {});
    const edge = await adminPage.locator('input[type="number"]').first().inputValue().catch(() => '');
    check('admin panel loads on-chain settings', edge === '100', `house edge input = ${edge}`);
    await adminPage.screenshot({ path: path.join(os.tmpdir(), 'casino-e2e-admin.png') });

    check('no uncaught errors in the page', errors.length === 0, errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
    keeper?.kill();
    app.kill();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  console.log(`Screenshots: ${os.tmpdir()}/casino-e2e-*.png`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
