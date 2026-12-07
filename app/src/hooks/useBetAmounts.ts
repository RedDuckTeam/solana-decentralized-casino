import { maxPayout, type GameBet } from '@casino/sdk';
import { useMemo } from 'react';

import { useCasinoConfig, useTokenConfig } from './useCasino';

type BetAmountsResponse = {
  minAmount: bigint;
  maxAmount: bigint;
};

/**
 * Bet limits for one round: the token's min/max and the largest stake the
 * vault can cover for `game` with `count` rounds (mirrors the on-chain check).
 */
export const useBetAmounts = (
  mint: string | undefined,
  game: GameBet | undefined,
  count = 1,
): BetAmountsResponse => {
  const { data: casino } = useCasinoConfig();
  const { data: config } = useTokenConfig(mint);

  return useMemo(() => {
    if (!casino || !config) return { minAmount: 0n, maxAmount: 0n };
    const minAmount = BigInt(config.minBet.toString());
    let maxAmount = BigInt(config.maxBet.toString());
    const free =
      config.vaultBalance -
      BigInt(config.locked.toString()) -
      BigInt(config.referralOwed.toString());
    const budget =
      free > 0n ? (free * BigInt(casino.maxExposureBps)) / 10_000n : 0n;
    if (game && !('roulette' in game)) {
      const perUnit = maxPayout(game, 1_000_000n, casino.houseEdgeBps);
      if (perUnit > 0n) {
        const coverable =
          (budget * 1_000_000n) / (perUnit * BigInt(Math.max(count, 1)));
        if (coverable < maxAmount) maxAmount = coverable;
      }
    } else if (game) {
      // roulette: the worst case is 36x the largest single-number stake
      const coverable = budget / (36n * BigInt(Math.max(count, 1)));
      if (coverable < maxAmount) maxAmount = coverable;
    }
    return { minAmount, maxAmount: maxAmount > 0n ? maxAmount : 0n };
  }, [casino, config, count, game]);
};
