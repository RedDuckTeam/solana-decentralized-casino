import { clusterApiUrl } from '@solana/web3.js';

export type Cluster = 'devnet' | 'mainnet-beta' | 'localnet';

export const CLUSTER = (import.meta.env.VITE_CLUSTER ?? 'devnet') as Cluster;

export const RPC_URL: string =
  import.meta.env.VITE_RPC_URL ||
  (CLUSTER === 'localnet' ? 'http://127.0.0.1:8899' : clusterApiUrl(CLUSTER));

/**
 * How long the app waits for a keeper to settle a fulfilled bet before it asks
 * the player to settle it from their own wallet. Set to 0 to always self-settle.
 */
export const SETTLE_GRACE_MS = Number(
  import.meta.env.VITE_SETTLE_GRACE_MS ?? 6_000,
);

export const explorerTxUrl = (signature: string) =>
  `https://solscan.io/tx/${signature}${CLUSTER === 'mainnet-beta' ? '' : `?cluster=${CLUSTER === 'localnet' ? 'custom&customUrl=' + encodeURIComponent(RPC_URL) : CLUSTER}`}`;
