/**
 * One-command deployment: builds the program and IDL, deploys (or upgrades)
 * the program, initializes the casino, sets up the betting tokens, funds the
 * vaults and writes the frontend config. Safe to re-run: every step checks
 * what is already on-chain and only does what is missing.
 *
 *   KEYPAIR=~/.config/solana/deployer.json npm run deploy -- --cluster devnet
 *
 * Options:
 *   --cluster devnet|mainnet-beta|localnet   (default devnet; RPC_URL overrides the endpoint)
 *   --skip-build                             deploy the existing target/deploy/casino.so
 *   --liquidity 1000000                      test-token liquidity to keep in the vault
 *   --sol-liquidity 2                        SOL liquidity to keep in the wSOL vault (0 to skip SOL)
 *   --mint <address>                         use an existing token instead of creating a test token
 */
import {
  MINT_SIZE,
  NATIVE_MINT,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  getMint,
} from '@solana/spl-token';
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  clusterApiUrl,
  sendAndConfirmTransaction,
  type Cluster,
  type TransactionInstruction,
} from '@solana/web3.js';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { CASINO_PROGRAM_ID, CasinoClient, vaultAuthorityPda } from '../sdk/src';

const ROOT = path.resolve(__dirname, '..');
const arg = (name: string, fallback?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const flag = (name: string) => process.argv.includes(`--${name}`);

const cluster = arg('cluster', 'devnet')!;
const publicRpcUrl = cluster === 'localnet' ? 'http://127.0.0.1:8899' : clusterApiUrl(cluster as Cluster);
// RPC_URL may carry an API key: it is used for this run and app/.env.local
// (gitignored), but never written to deployments/*.json.
const rpcUrl = process.env.RPC_URL ?? publicRpcUrl;
const keypairPath = (process.env.KEYPAIR ?? '~/.config/solana/id.json').replace(/^~/, os.homedir());
const deploymentPath = path.join(ROOT, 'deployments', `${cluster}.json`);

const TEST_TOKEN = { symbol: 'TUSD', decimals: 6, supply: 1_000_000_000n };
const SOL_LIMITS = { minBet: 0.01, maxBet: 1 };
const TOKEN_LIMITS = { minBet: 0.1, maxBet: 1_000 };

interface Deployment {
  cluster: string;
  rpcUrl: string;
  programId: string;
  admin: string;
  deployedAt: string;
  programSha256: string;
  tokens: { mint: string; symbol: string; decimals: number }[];
}

const step = (title: string) => console.log(`\n▸ ${title}`);
const run = (cmd: string, args: string[], cwd = ROOT) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });

const connection = new Connection(rpcUrl, 'confirmed');
const admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keypairPath, 'utf8'))));
const client = new CasinoClient(connection);

const send = (ixs: TransactionInstruction[], signers: Keypair[] = [admin]) =>
  sendAndConfirmTransaction(connection, new Transaction().add(...ixs), signers, { commitment: 'confirmed' });

const units = (value: number, decimals: number) => BigInt(Math.round(value * 10 ** decimals));

async function deployProgram(): Promise<string> {
  const soPath = path.join(ROOT, 'target/deploy/casino.so');
  const programKeypair = path.join(ROOT, 'target/deploy/casino-keypair.json');
  const binary = readFileSync(soPath);
  const sha = createHash('sha256').update(binary).digest('hex');

  const programId = execFileSync('solana-keygen', ['pubkey', programKeypair]).toString().trim();
  if (programId !== CASINO_PROGRAM_ID.toBase58()) {
    throw new Error(
      `Program keypair (${programId}) does not match the IDL address (${CASINO_PROGRAM_ID.toBase58()}). Run \`anchor keys sync\` and rebuild.`,
    );
  }

  const existing = existsSync(deploymentPath)
    ? (JSON.parse(readFileSync(deploymentPath, 'utf8')) as Deployment)
    : null;
  const onChain = await connection.getAccountInfo(new PublicKey(programId));
  if (onChain && existing?.programSha256 === sha) {
    console.log(`  ${programId} is up to date, skipping deploy`);
    return sha;
  }

  const rent = await connection.getMinimumBalanceForRentExemption(binary.length + 45);
  const balance = await connection.getBalance(admin.publicKey);
  // The buffer and the program data account both hold rent until the buffer is closed.
  if (balance < rent * 2 + 0.2 * LAMPORTS_PER_SOL) {
    throw new Error(
      `Deployer has ${balance / LAMPORTS_PER_SOL} SOL; deploying needs about ${((rent * 2) / LAMPORTS_PER_SOL + 0.2).toFixed(2)} SOL`,
    );
  }
  console.log(`  ${onChain ? 'Upgrading' : 'Deploying'} ${programId} (${(binary.length / 1024).toFixed(0)} KB, rent ≈ ${(rent / LAMPORTS_PER_SOL).toFixed(2)} SOL)`);
  // A fixed buffer keypair lets a re-run resume an interrupted upload instead
  // of starting a new buffer (and leaving the old one's rent behind).
  const bufferKeypair = path.join(ROOT, 'target/deploy/casino-buffer-keypair.json');
  if (!existsSync(bufferKeypair)) {
    execFileSync('solana-keygen', ['new', '--no-bip39-passphrase', '--silent', '-o', bufferKeypair]);
  }
  try {
    run('solana', [
      'program', 'deploy', soPath,
      '--program-id', programKeypair,
      '--buffer', bufferKeypair,
      '--keypair', keypairPath,
      '--url', rpcUrl,
      '--use-rpc',
      '--with-compute-unit-price', '10000',
      '--max-sign-attempts', '30',
    ]);
  } catch (e) {
    const buffer = execFileSync('solana-keygen', ['pubkey', bufferKeypair]).toString().trim();
    throw new Error(
      `Program upload failed (${(e as Error).message.split('\n')[0]}). Re-run the same command to resume buffer ${buffer}, ` +
        `or reclaim its SOL with: solana program close ${buffer} --url ${process.env.RPC_URL ? "$RPC_URL" : rpcUrl} --keypair ${keypairPath}`,
    );
  }
  rmSync(bufferKeypair);
  return sha;
}

async function createTestMint() {
  const mint = Keypair.generate();
  const ata = getAssociatedTokenAddressSync(mint.publicKey, admin.publicKey);
  await send(
    [
      SystemProgram.createAccount({
        fromPubkey: admin.publicKey,
        newAccountPubkey: mint.publicKey,
        lamports: await connection.getMinimumBalanceForRentExemption(MINT_SIZE),
        space: MINT_SIZE,
        programId: TOKEN_PROGRAM_ID,
      }),
      createInitializeMint2Instruction(mint.publicKey, TEST_TOKEN.decimals, admin.publicKey, null),
      createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, ata, admin.publicKey, mint.publicKey),
      createMintToInstruction(mint.publicKey, ata, admin.publicKey, TEST_TOKEN.supply * 10n ** BigInt(TEST_TOKEN.decimals)),
    ],
    [admin, mint],
  );
  return mint.publicKey;
}

/** Enables a token and tops its vault up to `target` base units. */
async function setupToken(mint: PublicKey, decimals: number, limits: { minBet: number; maxBet: number }, target: bigint) {
  const config = await client.fetchTokenConfig(mint);
  const minBet = units(limits.minBet, decimals);
  const maxBet = units(limits.maxBet, decimals);
  if (!config || !config.enabled || config.minBet.toString() !== minBet.toString() || config.maxBet.toString() !== maxBet.toString()) {
    await send([await client.configureToken(admin.publicKey, mint, { enabled: true, minBet, maxBet })]);
    console.log(`  configured: bets ${limits.minBet}–${limits.maxBet}`);
  } else {
    console.log('  already configured');
  }
  const vault = await client.vaultBalance(mint);
  if (target > vault) {
    await send(await client.depositLiquidity(admin.publicKey, mint, target - vault));
    console.log(`  vault topped up to ${Number(target) / 10 ** decimals}`);
  } else {
    console.log(`  vault holds ${Number(vault) / 10 ** decimals}`);
  }
}

async function main() {
  console.log(`Cluster:  ${cluster}${process.env.RPC_URL ? ' (custom RPC)' : ` (${rpcUrl})`}\nDeployer: ${admin.publicKey.toBase58()}`);
  console.log(`Balance:  ${(await connection.getBalance(admin.publicKey)) / LAMPORTS_PER_SOL} SOL`);

  if (!flag('skip-build')) {
    step('Building program');
    // Devnet and mainnet only accept new programs in the SBPF v3 format, which
    // needs cargo-build-sbf from Agave 3.x or later. CARGO_BUILD_SBF can point
    // at a side-by-side install without changing the active Solana release.
    run(process.env.CARGO_BUILD_SBF ?? 'cargo-build-sbf', ['--arch', process.env.SBF_ARCH ?? 'v3'], path.join(ROOT, 'programs/casino'));
    step('Building IDL');
    run('npm', ['run', '--silent', 'build:idl']);
  }

  step('Deploying program');
  const programSha256 = await deployProgram();

  step('Initializing casino');
  const casino = await client.fetchCasino();
  if (!casino) {
    await send([await client.initialize(admin.publicKey)]);
    console.log('  initialized with default parameters');
  } else if (!casino.admin.equals(admin.publicKey)) {
    throw new Error(`Casino admin is ${casino.admin.toBase58()}, not the deployer`);
  } else {
    console.log('  already initialized');
  }

  const previous = existsSync(deploymentPath)
    ? (JSON.parse(readFileSync(deploymentPath, 'utf8')) as Deployment)
    : null;
  const tokens: Deployment['tokens'] = [];

  step('Betting token');
  let mint: PublicKey;
  const mintArg = arg('mint');
  const previousToken = previous?.tokens.find((t) => t.mint !== NATIVE_MINT.toBase58());
  if (mintArg) {
    mint = new PublicKey(mintArg);
  } else if (previousToken && (await connection.getAccountInfo(new PublicKey(previousToken.mint)))) {
    mint = new PublicKey(previousToken.mint);
    console.log(`  reusing ${mint.toBase58()}`);
  } else {
    mint = await createTestMint();
    console.log(`  created test token ${TEST_TOKEN.symbol}: ${mint.toBase58()}`);
  }
  const tokenProgram = await client.tokenProgramOf(mint);
  const { decimals } = await getMint(connection, mint, 'confirmed', tokenProgram);
  const symbol = mintArg ? arg('symbol', 'TOKEN')! : TEST_TOKEN.symbol;
  await setupToken(mint, decimals, TOKEN_LIMITS, units(Number(arg('liquidity', '1000000')), decimals));
  tokens.push({ mint: mint.toBase58(), symbol, decimals });

  const solLiquidity = Number(arg('sol-liquidity', '2'));
  if (solLiquidity > 0) {
    step('SOL (wrapped)');
    await setupToken(NATIVE_MINT, 9, SOL_LIMITS, units(solLiquidity, 9));
    tokens.push({ mint: NATIVE_MINT.toBase58(), symbol: 'SOL', decimals: 9 });
  }

  step('Writing config');
  const deployment: Deployment = {
    cluster,
    rpcUrl: publicRpcUrl,
    programId: CASINO_PROGRAM_ID.toBase58(),
    admin: admin.publicKey.toBase58(),
    deployedAt: new Date().toISOString(),
    programSha256,
    tokens,
  };
  mkdirSync(path.dirname(deploymentPath), { recursive: true });
  writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2) + '\n');
  console.log(`  ${path.relative(ROOT, deploymentPath)}`);

  const envPath = path.join(ROOT, 'app/.env.local');
  writeFileSync(
    envPath,
    [
      `VITE_CLUSTER=${cluster}`,
      `VITE_RPC_URL=${process.env.RPC_URL ?? ''}`,
      `VITE_TOKENS=${tokens.map((t) => `${t.mint}:${t.symbol}`).join(',')}`,
      '',
    ].join('\n'),
  );
  console.log(`  ${path.relative(ROOT, envPath)}`);

  console.log(`
Done.
  Program:  ${CASINO_PROGRAM_ID.toBase58()}
  Vault:    ${vaultAuthorityPda().toBase58()}
  Tokens:   ${tokens.map((t) => `${t.symbol} ${t.mint}`).join('\n            ')}
  Balance:  ${(await connection.getBalance(admin.publicKey)) / LAMPORTS_PER_SOL} SOL

Next:
  npm run keeper                          # settles bets (KEYPAIR=<funded keeper key>)
  npm run faucet -- --to <WALLET>         # test tokens and SOL for a player
  npm run dev                             # the app, configured for ${cluster}`);
}

main().catch((e) => {
  console.error(`\n✗ ${(e as Error).message}`);
  process.exit(1);
});
