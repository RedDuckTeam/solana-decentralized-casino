import { PublicKey } from '@solana/web3.js';

import idl from './idl/casino.json';

export const CASINO_PROGRAM_ID = new PublicKey(idl.address);
export const ORAO_VRF_PROGRAM_ID = new PublicKey(
  'VRFzZoJdhFWL8rkvu87LpKM3RbcVezpMEc6X5GVDr7y',
);

export const SEEDS = {
  casino: 'casino',
  vault: 'vault',
  token: 'token',
  player: 'player',
  bet: 'bet',
  referralCode: 'referral_code',
  referralRewards: 'referral_rewards',
  vrfDomain: 'casino-bet-seed',
  oraoNetwork: 'orao-vrf-network-configuration',
  oraoRandomness: 'orao-vrf-randomness-request',
} as const;

/** 100% in basis points. Multipliers use the same scale: 10_000 = 1x. */
export const BPS = 10_000;

/** Compute units requested for transactions that touch the casino. */
export const PLACE_BET_COMPUTE_UNITS = 250_000;
export const SETTLE_COMPUTE_UNITS = 400_000;
