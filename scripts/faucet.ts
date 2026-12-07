/**
 * Sends test tokens and a little SOL to a player wallet. The admin keypair is
 * the mint authority of the test token created by `npm run deploy`.
 *
 *   KEYPAIR=<admin> npm run faucet -- --to <WALLET> [--amount 1000] [--sol 0.5] [--cluster devnet]
 */
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { arg, loadKeypair, sendIxs } from './env';

async function main() {
  const cluster = arg('cluster', 'devnet');
  const deployment = JSON.parse(
    readFileSync(path.resolve(__dirname, `../deployments/${cluster}.json`), 'utf8'),
  ) as { tokens: { mint: string; symbol: string; decimals: number }[] };
  const token = deployment.tokens.find((t) => t.symbol !== 'SOL');
  if (!token) throw new Error('No test token in the deployment');

  const authority = loadKeypair();
  const to = new PublicKey(arg('to')!);
  const amount = Number(arg('amount', '1000'));
  const sol = Number(arg('sol', '0.5'));
  const mint = new PublicKey(token.mint);
  const ata = getAssociatedTokenAddressSync(mint, to, true);

  await sendIxs(
    [
      createAssociatedTokenAccountIdempotentInstruction(authority.publicKey, ata, to, mint),
      createMintToInstruction(mint, ata, authority.publicKey, BigInt(Math.round(amount * 10 ** token.decimals))),
      ...(sol > 0
        ? [SystemProgram.transfer({ fromPubkey: authority.publicKey, toPubkey: to, lamports: Math.round(sol * LAMPORTS_PER_SOL) })]
        : []),
    ],
    [authority],
  );
  console.log(`Sent ${amount} ${token.symbol}${sol > 0 ? ` and ${sol} SOL` : ''} to ${to.toBase58()}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
