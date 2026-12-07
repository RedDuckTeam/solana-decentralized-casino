import {
  Ed25519Program,
  PublicKey,
  SYSVAR_INSTRUCTIONS_PUBKEY,
  SystemProgram,
  TransactionInstruction,
  type AccountInfo,
  type Connection,
} from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha256';

import { ORAO_VRF_PROGRAM_ID } from './constants';
import { oraoNetworkStatePda, oraoRandomnessPda } from './pda';

const discriminator = (namespace: string, name: string) =>
  sha256(new TextEncoder().encode(`${namespace}:${name}`)).slice(0, 8);

export interface OraoNetworkState {
  authority: PublicKey;
  treasury: PublicKey;
  requestFee: bigint;
  fulfillmentAuthorities: PublicKey[];
}

/** Decodes ORAO's `NetworkState` account. */
export const decodeOraoNetworkState = (data: Uint8Array): OraoNetworkState => {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8;
  const authority = new PublicKey(data.slice(o, o + 32));
  o += 32;
  const treasury = new PublicKey(data.slice(o, o + 32));
  o += 32;
  const requestFee = view.getBigUint64(o, true);
  o += 8;
  const count = view.getUint32(o, true);
  o += 4;
  const fulfillmentAuthorities: PublicKey[] = [];
  for (let i = 0; i < count; i++, o += 32) {
    fulfillmentAuthorities.push(new PublicKey(data.slice(o, o + 32)));
  }
  return { authority, treasury, requestFee, fulfillmentAuthorities };
};

/**
 * Encodes a `NetworkState` account. Used to run ORAO locally with your own
 * fulfillment authority (localnet and tests only).
 */
export const encodeOraoNetworkState = (state: OraoNetworkState): Uint8Array => {
  const data = new Uint8Array(8 + 464);
  const view = new DataView(data.buffer);
  data.set(discriminator('account', 'NetworkState'), 0);
  let o = 8;
  data.set(state.authority.toBytes(), o);
  o += 32;
  data.set(state.treasury.toBytes(), o);
  o += 32;
  view.setBigUint64(o, state.requestFee, true);
  o += 8;
  view.setUint32(o, state.fulfillmentAuthorities.length, true);
  o += 4;
  for (const key of state.fulfillmentAuthorities) {
    data.set(key.toBytes(), o);
    o += 32;
  }
  data[o] = 0; // token_fee_config: None
  // num_received (u64) follows and stays zero
  return data;
};

export interface OraoRandomness {
  client: PublicKey;
  seed: Uint8Array;
  /** 64 bytes once fulfilled, otherwise null. */
  randomness: Uint8Array | null;
}

/** Decodes an ORAO `RandomnessV2` account. */
export const decodeOraoRandomness = (data: Uint8Array): OraoRandomness => {
  const fulfilled = data[8] === 1;
  const client = new PublicKey(data.slice(9, 41));
  const seed = data.slice(41, 73);
  return { client, seed, randomness: fulfilled ? data.slice(73, 137) : null };
};

export const fetchOraoNetworkState = async (connection: Connection) => {
  const info = await connection.getAccountInfo(oraoNetworkStatePda());
  if (!info) throw new Error('ORAO VRF is not available on this cluster');
  return decodeOraoNetworkState(info.data);
};

export const fetchOraoRandomness = async (
  connection: Connection,
  seed: Uint8Array,
): Promise<OraoRandomness | null> => {
  const info: AccountInfo<Buffer> | null = await connection.getAccountInfo(
    oraoRandomnessPda(seed),
  );
  return info ? decodeOraoRandomness(info.data) : null;
};

/**
 * Builds the two instructions a fulfillment authority sends to answer a
 * request: an ed25519 signature over the seed, then `fulfill_v2`.
 * Only usable with a network state that lists `authority` (localnet, tests).
 */
export const buildLocalFulfillIxs = (params: {
  payer: PublicKey;
  authoritySecretKey: Uint8Array;
  seed: Uint8Array;
  client: PublicKey;
}): TransactionInstruction[] => {
  const signatureIx = Ed25519Program.createInstructionWithPrivateKey({
    privateKey: params.authoritySecretKey,
    message: params.seed,
  });
  const fulfillIx = new TransactionInstruction({
    programId: ORAO_VRF_PROGRAM_ID,
    keys: [
      { pubkey: params.payer, isSigner: true, isWritable: true },
      { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: oraoNetworkStatePda(), isSigner: false, isWritable: true },
      { pubkey: oraoRandomnessPda(params.seed), isSigner: false, isWritable: true },
      { pubkey: params.client, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(discriminator('global', 'fulfill_v2')),
  });
  return [signatureIx, fulfillIx];
};
