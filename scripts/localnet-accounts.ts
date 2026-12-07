/**
 * Prepares ORAO VRF for a local validator: a fulfillment authority keypair and
 * a network configuration that trusts it. The local fulfiller then answers
 * requests with that key, like ORAO's oracles do on devnet and mainnet.
 */
import { Keypair } from '@solana/web3.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { ORAO_VRF_PROGRAM_ID, encodeOraoNetworkState, oraoNetworkStatePda } from '../sdk/src';

const dir = path.resolve(__dirname, '../.localnet');
mkdirSync(dir, { recursive: true });

const authorityPath = path.join(dir, 'orao-authority.json');
const authority = existsSync(authorityPath)
  ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(authorityPath, 'utf8'))))
  : Keypair.generate();
writeFileSync(authorityPath, JSON.stringify(Array.from(authority.secretKey)));

const data = encodeOraoNetworkState({
  authority: authority.publicKey,
  treasury: authority.publicKey,
  requestFee: 300_000n,
  fulfillmentAuthorities: [authority.publicKey],
});
writeFileSync(
  path.join(dir, 'orao-network-state.json'),
  JSON.stringify({
    pubkey: oraoNetworkStatePda().toBase58(),
    account: {
      lamports: 10_000_000,
      data: [Buffer.from(data).toString('base64'), 'base64'],
      owner: ORAO_VRF_PROGRAM_ID.toBase58(),
      executable: false,
      rentEpoch: 0,
      space: data.length,
    },
  }),
);
console.log(`ORAO local authority: ${authority.publicKey.toBase58()}`);
