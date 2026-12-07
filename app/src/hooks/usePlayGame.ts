import { type GameBet } from '@casino/sdk';
import { PublicKey } from '@solana/web3.js';
import { useCallback, useMemo } from 'react';

import { useActiveToken } from './useActiveToken';
import { useBetEvents } from './useBetEvents';
import {
  describeError,
  useCasinoClient,
  useCasinoConfig,
  usePlayer,
  useSendTransaction,
} from './useCasino';
import { useToast } from './useToast';
import { useTokensBalances } from './useTokensBalances';

import { useAccount } from '@/lib/web3';

/**
 * Places bets for the connected player. `betAmount` is the stake of one round
 * in base units; it is used to preview the fee.
 */
export const usePlayGame = (betAmount: bigint) => {
  const { publicKey } = useAccount();
  const client = useCasinoClient();
  const send = useSendTransaction();
  const { activeToken } = useActiveToken();
  const { refreshBalances } = useTokensBalances();
  const { refresh } = useBetEvents();
  const { data: casino } = useCasinoConfig();
  const { data: player } = usePlayer();
  const { toast } = useToast();

  const feeBps = useMemo(
    () => (casino ? client.feeBps(casino, player?.vipRank ?? 0) : 0),
    [casino, client, player?.vipRank],
  );

  const finalBetWithFee = useMemo(
    () => betAmount + (betAmount * BigInt(feeBps)) / 10_000n,
    [betAmount, feeBps],
  );

  /** Places `count` rounds of `game`, each staking `amount` base units. */
  const startGame = useCallback(
    async (game: GameBet, amount: bigint, count = 1) => {
      if (!publicKey || !activeToken)
        throw new Error('Connect a wallet and pick a token');
      try {
        const placed = await client.placeBet({
          wallet: publicKey,
          mint: new PublicKey(activeToken.address),
          game,
          amount,
          count,
        });
        await send(placed.instructions);
      } catch (e) {
        toast({
          title: 'Bet not placed',
          description: describeError(e),
          variant: 'destructive',
        });
        throw e;
      }
      await Promise.all([refresh(), refreshBalances()]);
    },
    [activeToken, client, publicKey, refresh, refreshBalances, send, toast],
  );

  return { startGame, finalBetWithFee, feeBps };
};
