import { Connection, Keypair, Transaction, type TransactionInstruction } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import os from 'node:os';

export const RPC_URL = process.env.RPC_URL ?? 'https://api.devnet.solana.com';

export const connection = new Connection(RPC_URL, 'confirmed');

export const loadKeypair = (path = process.env.KEYPAIR ?? `${os.homedir()}/.config/solana/id.json`) =>
  Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path.replace(/^~/, os.homedir()), 'utf8'))));

export const sendIxs = async (ixs: TransactionInstruction[], signers: Keypair[]) => {
  const tx = new Transaction().add(...ixs);
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  tx.recentBlockhash = blockhash;
  tx.feePayer = signers[0].publicKey;
  tx.sign(...signers);
  const signature = await connection.sendRawTransaction(tx.serialize());
  await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed');
  return signature;
};

/** Reads `--name value` from argv. */
export const arg = (name: string, fallback?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
