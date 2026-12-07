import { GameKind, type GameBet } from '@casino/sdk';
import {
  useCallback,
  useEffect,
  type Dispatch,
  type SetStateAction,
} from 'react';

import { useActiveToken } from './useActiveToken';
import { useBetAmounts } from './useBetAmounts';
import { useBetEvents } from './useBetEvents';
import { useCasinoConfig } from './useCasino';
import { useRefund } from './useRefund';
import { useRefundWrite } from './useRefundWrite';

/** Decimals of the selected betting token. */
export const useTokenDecimals = () =>
  useActiveToken().activeToken?.decimals ?? 6;

/** Most rounds a single auto-bet may contain. */
export const useMaxBetCount = () =>
  useCasinoConfig().data?.maxBetsPerRound ?? 100;

/** House edge of the probability-based games, in bps. */
export const useHouseEdgeBps = () =>
  useCasinoConfig().data?.houseEdgeBps ?? 100;

const ALL_GAMES = Object.values(GameKind).filter(
  (v): v is GameKind => typeof v === 'number',
);

/** Bet limits and refund handling shared by every game calculator. */
export const useCalculatorControls = (
  game: GameBet | undefined,
  count: number,
  setGameIsRunning: Dispatch<SetStateAction<boolean>>,
) => {
  const { activeToken } = useActiveToken();
  const ongoingGame = useRefund();
  const refund = useRefundWrite();
  const onRefund = useCallback(async () => {
    await refund();
    setGameIsRunning(false);
  }, [refund, setGameIsRunning]);
  const { minAmount, maxAmount } = useBetAmounts(
    activeToken?.address,
    game,
    count,
  );
  const { subscribe } = useBetEvents();

  // A refund can come from the keeper too, not only from this page.
  useEffect(() => {
    const unsubscribe = ALL_GAMES.map((g) =>
      subscribe({
        event: 'Refund',
        game: g,
        callback: () => setGameIsRunning(false),
      }),
    );
    return () => unsubscribe.forEach((off) => off());
  }, [setGameIsRunning, subscribe]);

  return {
    activeToken,
    ongoingGame,
    refundNeeded: !!ongoingGame,
    onRefund,
    minAmount,
    maxAmount,
  };
};
