import { NATIVE_MINT } from '@solana/spl-token';

import { CLUSTER } from './cluster';

export type TokenConfig = {
  /** Mint address. */
  address: string;
  symbol: string;
};

const MAINNET_TOKENS: TokenConfig[] = [
  { address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', symbol: 'USDC' },
  { address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT' },
  { address: NATIVE_MINT.toBase58(), symbol: 'SOL' },
];

/**
 * Tokens offered in the app. `VITE_TOKENS` overrides the defaults:
 * comma-separated `MINT:SYMBOL` pairs, e.g. `Es9v…:USDT,So111…112:SOL`.
 * Every token must also be configured on-chain with `configure_token`.
 */
export const getTokensConfig = (): TokenConfig[] => {
  const fromEnv = (import.meta.env.VITE_TOKENS as string | undefined)?.trim();
  if (fromEnv) {
    return fromEnv.split(',').map((entry) => {
      const [address, symbol = 'TOKEN'] = entry.trim().split(':');
      return { address, symbol };
    });
  }
  return CLUSTER === 'mainnet-beta' ? MAINNET_TOKENS : [];
};
