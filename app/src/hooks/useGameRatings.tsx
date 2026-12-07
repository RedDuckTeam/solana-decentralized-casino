import { gameKindOf, type BetSettledEvent } from '@casino/sdk';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useCasinoClient } from './useCasino';
import { useTokensBalances } from './useTokensBalances';

import { GAME_KIND, type GameName } from '@/lib/games';
import { formatUnits, shortenAddress } from '@/lib/web3';

export type GameRating = {
  id: string;
  user: string;
  betAmount: string;
  multiplier: string;
  payout: string;
  requestId: string;
  date: Date;
};

const DEFAULT_DECIMALS = 6;

/**
 * Latest settled rounds of a game, read from the casino's recent transactions.
 * For high traffic, point this at an indexer instead of RPC history.
 */
export const useGameRatings = (gameName: GameName) => {
  const client = useCasinoClient();
  const { tokens } = useTokensBalances();
  const kind = GAME_KIND[gameName];

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['game-ratings'],
    queryFn: () => client.fetchRecentEvents({ limit: 60 }),
    refetchInterval: 20_000,
  });

  const ratings = useMemo<GameRating[] | null>(() => {
    if (!data) return null;
    const decimalsOf = (mint: string) =>
      tokens.find((t) => t.address === mint)?.decimals ?? DEFAULT_DECIMALS;
    return data
      .filter((e) => e.name === 'betSettled')
      .flatMap((e) => {
        const settled = e.data as BetSettledEvent;
        if (gameKindOf(settled.game) !== kind) return [];
        const decimals = decimalsOf(settled.mint.toBase58());
        const amount = BigInt(settled.amount.toString());
        return settled.rounds.map((round, i) => {
          const payout = BigInt(round.payout.toString());
          return {
            id: `${e.signature}-${i}`,
            user: shortenAddress(settled.player.toBase58()),
            betAmount: formatUnits(amount, decimals),
            multiplier:
              amount > 0n
                ? (Number((payout * 100n) / amount) / 100).toString()
                : '0',
            payout: formatUnits(payout, decimals),
            requestId: settled.nonce.toString(),
            date: new Date((e.blockTime ?? Date.now() / 1000) * 1000),
          };
        });
      });
  }, [data, kind, tokens]);

  return {
    ratings,
    ratingsLoading: isLoading,
    trigger: refetch,
  };
};
