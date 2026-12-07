import { PublicKey } from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha256';

import { CASINO_PROGRAM_ID, ORAO_VRF_PROGRAM_ID, SEEDS } from './constants';

const enc = (s: string) => new TextEncoder().encode(s);
const pda = (seeds: Uint8Array[], programId = CASINO_PROGRAM_ID) =>
  PublicKey.findProgramAddressSync(seeds, programId)[0];

export const casinoPda = () => pda([enc(SEEDS.casino)]);
export const vaultAuthorityPda = () => pda([enc(SEEDS.vault)]);
export const tokenConfigPda = (mint: PublicKey) =>
  pda([enc(SEEDS.token), mint.toBytes()]);
export const playerPda = (wallet: PublicKey) =>
  pda([enc(SEEDS.player), wallet.toBytes()]);
export const betPda = (wallet: PublicKey) =>
  pda([enc(SEEDS.bet), wallet.toBytes()]);
export const referralCodePda = (code: Uint8Array) =>
  pda([enc(SEEDS.referralCode), code]);
export const referralRewardsPda = (referrer: PublicKey, mint: PublicKey) =>
  pda([enc(SEEDS.referralRewards), referrer.toBytes(), mint.toBytes()]);

export const oraoNetworkStatePda = () =>
  pda([enc(SEEDS.oraoNetwork)], ORAO_VRF_PROGRAM_ID);
export const oraoRandomnessPda = (seed: Uint8Array) =>
  pda([enc(SEEDS.oraoRandomness), seed], ORAO_VRF_PROGRAM_ID);

/** Mirrors `vrf_seed` in the program: sha256(domain || wallet || client seed). */
export const vrfSeed = (wallet: PublicKey, clientSeed: Uint8Array) => {
  const data = new Uint8Array(SEEDS.vrfDomain.length + 32 + 32);
  data.set(enc(SEEDS.vrfDomain), 0);
  data.set(wallet.toBytes(), SEEDS.vrfDomain.length);
  data.set(clientSeed, SEEDS.vrfDomain.length + 32);
  return sha256(data);
};

/** Referral codes are 1–32 chars of [a-zA-Z0-9_-], stored zero-padded. */
export const encodeReferralCode = (code: string): Uint8Array => {
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(code)) {
    throw new Error('Referral code must be 1-32 characters: letters, digits, _ or -');
  }
  const bytes = new Uint8Array(32);
  bytes.set(enc(code));
  return bytes;
};

export const decodeReferralCode = (bytes: ArrayLike<number>): string => {
  const arr = Array.from(bytes);
  const end = arr.indexOf(0);
  return new TextDecoder().decode(
    new Uint8Array(end === -1 ? arr : arr.slice(0, end)),
  );
};
