import {
  Bets,
  GameKind,
  plinkoPayouts,
  type PlinkoRisk,
  type PlinkoRows,
} from '@casino/sdk';
import {
  type MutableRefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';

import { GameMode } from '@/components/game-calculator/mode-selector.tsx';
import { RiskLevel } from '@/components/game-calculator/risk-selector.tsx';
import { usePlinkoStore } from '@/components/games/plinko/hooks/usePlinkoStore.ts';
import { useMaxBetCount, useTokenDecimals } from '@/hooks/useGameControls';
import { useGameRatings } from '@/hooks/useGameRatings';
import { usePlayGame } from '@/hooks/usePlayGame';
import { useTokensBalances } from '@/hooks/useTokensBalances';
import { type GameEventLogs, useUserGameEvent } from '@/hooks/useUserGameEvent';
import { delay } from '@/lib/delay';
import { formatUnits, parseUnits } from '@/lib/web3';

export const usePlinkoCalculator = ({
  setWinAmount,
  setDialogOpen,
  setRecentTotalBet,
  shouldStartGame,
  changeStartGame,
}: {
  setWinAmount: (winAmount: string) => void;
  setDialogOpen: (open: boolean) => void;
  setRecentTotalBet: (amount: string) => void;
  shouldStartGame: MutableRefObject<boolean>;
  changeStartGame: (value: boolean) => void;
}) => {
  const decimals = useTokenDecimals();

  // UI State
  const [gameIsRunning, setGameIsRunning] = useState(false);
  const [mode, setMode] = useState<GameMode>(GameMode.Manual);
  const [risk, setRisk] = useState<RiskLevel>(RiskLevel.Middle);
  const [numOfBets, setNumOfBets] = useState(1);
  const [betAmount, setBetAmount] = useState('0');
  const betAmountRef = useRef(betAmount);

  // Global State
  const rows = usePlinkoStore((state) => state.rows);

  // Global Actions
  const setRows = usePlinkoStore((state) => state.setRows);
  const setSpawnBall = usePlinkoStore((state) => state.setSpawnBall);
  const setPayouts = usePlinkoStore((state) => state.setPayouts);

  // Local State
  const [gameEndLog, setGameEndLog] = useState<GameEventLogs<'GameEnd'>>([]);

  // Logic
  const { startGame } = usePlayGame(parseUnits(betAmount, decimals));
  const { trigger } = useGameRatings('plinko');

  const maxBetCount = useMaxBetCount();

  const { refreshBalances } = useTokensBalances();

  const roundNumOfBets = useMemo(
    () => BigInt(mode === GameMode.Auto ? numOfBets : 1),
    [mode, numOfBets],
  );

  // Add payouts to global state (the same table the program pays from)
  const payouts = useMemo(
    () =>
      plinkoPayouts(rows as PlinkoRows, risk as unknown as PlinkoRisk).map(
        BigInt,
      ),
    [risk, rows],
  );

  const gamesCount = useRef(0);

  const gameBet = useMemo(
    () => Bets.plinko(rows as PlinkoRows, risk as unknown as PlinkoRisk),
    [risk, rows],
  );

  useEffect(() => {
    if (payouts) {
      setPayouts(payouts);
    }
  }, [payouts, setPayouts]);

  const handleGameEnd = useCallback(
    async (log: GameEventLogs<'GameEnd'>) => {
      gamesCount.current = 0;
      while (gamesCount.current < log.length) {
        if (shouldStartGame.current) {
          const logItem = log[gamesCount.current];
          setSpawnBall(Number(logItem.args.outcome));

          changeStartGame(false);
          if (logItem.args.result) {
            setTimeout(() => {
              setWinAmount(formatUnits(logItem.args.amountPaid, decimals));
              setDialogOpen(true);
            }, 5000);
          }

          gamesCount.current = gamesCount.current + 1;
          await delay(2000);
          await refreshBalances();
          await trigger();
        }
        await delay(2000);
      }
      setGameIsRunning(false);
    },
    [
      changeStartGame,
      gamesCount,
      decimals,
      trigger,
      refreshBalances,
      setDialogOpen,
      setSpawnBall,
      setWinAmount,
      shouldStartGame,
    ],
  );

  useEffect(() => {
    handleGameEnd(gameEndLog);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameEndLog]);

  useUserGameEvent({
    game: GameKind.Plinko,
    eventName: 'GameEnd',
    onLogs: setGameEndLog,
  });

  const handleBet = async () => {
    setGameIsRunning(true);
    setRecentTotalBet(betAmount);
    betAmountRef.current = betAmount;

    try {
      await startGame(
        gameBet,
        parseUnits(betAmount, decimals),
        Number(roundNumOfBets),
      );
    } catch {
      setGameIsRunning(false);
    }
  };

  return {
    rows,
    setRows,
    setSpawnBall,
    mode,
    setMode,
    risk,
    setRisk,
    numOfBets,
    setNumOfBets,
    betAmount,
    setBetAmount,
    handleBet,
    gameBet,
    gameIsRunning,
    maxBetCount,
    setGameIsRunning,
  };
};
