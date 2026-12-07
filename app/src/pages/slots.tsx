import { Bets, GameKind, SLOTS_NO_WIN } from '@casino/sdk';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { slotsAudio } from '@/api/sound.ts';
import { GameMode } from '@/components/game-calculator/mode-selector';
import { GameInfo, GameRatings, GameSection } from '@/components/game-layout';
import SlotsCalculator from '@/components/games/slots/slots-calculator';
import SlotsGame from '@/components/games/slots/slots-game';
import { WinDialog } from '@/components/ui/win-dialog';
import { slotsInfoConfig } from '@/constants/slots';
import { slotsChancesAndPayouts } from '@/constants/slots-chances';
import { useMaxBetCount, useTokenDecimals } from '@/hooks/useGameControls';
import { useGameRatings } from '@/hooks/useGameRatings';
import { usePendingRoundRatings } from '@/hooks/usePendingRoundRatings';
import { usePlayGame } from '@/hooks/usePlayGame';
import { useTokensBalances } from '@/hooks/useTokensBalances';
import { useUserGameEvent } from '@/hooks/useUserGameEvent';
import { delay } from '@/lib/delay';
import { generateSlotsMatrix } from '@/lib/slots/generateSlotsMatrix';
import { getInitialSlots } from '@/lib/slots/getInitialSlots';
import { formatUnits, parseUnits } from '@/lib/web3';

export type SlotsRoundData = {
  betId: string;
  /** Index of the winning combination, or SLOTS_NO_WIN. */
  combination: number;
  result: boolean;
  amountPaid: string;
};

export const SlotsPage = () => {
  const decimals = useTokenDecimals();
  const { refreshBalances } = useTokensBalances();
  const { ratings, ratingsLoading, trigger } = useGameRatings('slots');
  const { visibleRatings, markRoundPending, revealNextRow, clearPendingRound } =
    usePendingRoundRatings(ratings);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [mode, setMode] = useState<GameMode>(GameMode.Manual);
  const [numOfBets, setNumOfBets] = useState(1);
  const [betAmount, setBetAmount] = useState('0');
  const recentTotalBetRef = useRef(0);

  const [recentResult, setRecentResult] = useState<boolean | null>(null);
  const [recentWin, setRecentWin] = useState(0);
  const [slotsState, setSlotsState] = useState<number[][]>(getInitialSlots());
  const [gameIsRunning, setGameIsRunning] = useState(false);
  const [roundIsRunning, setRoundIsRunning] = useState(false);

  const { startGame } = usePlayGame(parseUnits(betAmount, decimals));
  const maxBetCount = useMaxBetCount();

  const shouldStartGame = useRef(true);
  const gamesCount = useRef(0);
  const modalClose = useCallback(() => {
    shouldStartGame.current = true;
  }, []);
  const changeStartGame = useCallback((value: boolean) => {
    shouldStartGame.current = value;
  }, []);

  const roundNumOfBets = mode === GameMode.Auto ? numOfBets : 1;
  const gameBet = useMemo(() => Bets.slots(), []);

  const updateSlotsState = useCallback(
    async (rounds: SlotsRoundData[]) => {
      gamesCount.current = 0;
      while (gamesCount.current < rounds.length) {
        if (shouldStartGame.current) {
          const { combination, result, amountPaid } =
            rounds[gamesCount.current];
          const hit =
            combination === SLOTS_NO_WIN
              ? undefined
              : slotsChancesAndPayouts[combination];
          changeStartGame(false);
          setSlotsState((prev) =>
            generateSlotsMatrix({ prev, combination: hit?.combination }),
          );

          await delay(8300);

          setSlotsState((prev) => prev.map((row) => row.slice(-4)));
          setRoundIsRunning(false);
          setRecentResult(result);

          await delay(250);
          setRecentWin(Number(parseFloat(amountPaid) > 0 ? amountPaid : '0'));
          await delay(250);

          if (parseFloat(amountPaid) !== 0) {
            setDialogOpen(true);
          } else {
            changeStartGame(true);
          }
          gamesCount.current = gamesCount.current + 1;
          revealNextRow();
          await delay(1000);
        }
        await delay(2000);
      }
      await refreshBalances();
      await trigger();
      clearPendingRound();
      setGameIsRunning(false);
    },
    [
      changeStartGame,
      clearPendingRound,
      refreshBalances,
      revealNextRow,
      trigger,
    ],
  );

  useUserGameEvent({
    game: GameKind.Slots,
    eventName: 'GameEnd',
    onLogs: async (logs) => {
      markRoundPending(String(logs[0].args.requestId), logs.length);
      await updateSlotsState(
        logs.map(({ args }) => ({
          betId: String(args.requestId),
          combination: Number(args.outcome),
          result: args.result,
          amountPaid: formatUnits(args.amountPaid, decimals),
        })),
      );
    },
  });

  useUserGameEvent({
    game: GameKind.Slots,
    eventName: 'Refund',
    onLogs: () => setGameIsRunning(false),
  });

  const handleBet = async () => {
    setGameIsRunning(true);
    slotsAudio.play();
    recentTotalBetRef.current = Number(betAmount);
    try {
      await startGame(gameBet, parseUnits(betAmount, decimals), roundNumOfBets);
    } catch {
      setGameIsRunning(false);
    }
  };

  useEffect(() => {
    if (slotsState && slotsState[0].length !== 4) {
      setRoundIsRunning(true);
    }
  }, [slotsState]);

  return (
    <>
      <div className="grid grid-cols-1 gap-10 p-3 lg:p-6">
        <GameSection>
          <SlotsCalculator
            recentWin={recentWin}
            mode={mode}
            setMode={setMode}
            betAmount={betAmount}
            setBetAmount={setBetAmount}
            numOfBets={numOfBets}
            setNumOfBets={setNumOfBets}
            onBet={handleBet}
            gameIsRunning={gameIsRunning}
            setGameIsRunning={setGameIsRunning}
            gameBet={gameBet}
            maxBetCount={maxBetCount}
          />
          <SlotsGame
            slotsState={slotsState}
            roundIsRunning={roundIsRunning}
            recentResult={recentResult}
          />
        </GameSection>
        <GameRatings ratings={visibleRatings} ratingsLoading={ratingsLoading} />
        <GameInfo config={slotsInfoConfig} />
      </div>

      <WinDialog
        open={dialogOpen}
        setOpen={setDialogOpen}
        amount={recentWin}
        bet={recentTotalBetRef.current}
        onClose={modalClose}
      />
    </>
  );
};
