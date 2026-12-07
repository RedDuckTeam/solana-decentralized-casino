import { Bets, GameKind } from '@casino/sdk';
import { type CheckedState } from '@radix-ui/react-checkbox';
import { useCallback, useMemo, useRef, useState } from 'react';

import { GameInfo, GameRatings, GameSection } from '@/components/game-layout';
import { RouletteCalculator, RouletteGame } from '@/components/games/roulette';
import { RouletteProvider } from '@/components/games/roulette/shared/roulette-provider';
import OddsAndPayouts from '@/components/odds-and-payouts';
import { WinDialog } from '@/components/ui/win-dialog';
import {
  rouletteInfoConfig,
  mockRouletteOddsAndPayouts,
} from '@/constants/roulette';
import { useMaxBetCount, useTokenDecimals } from '@/hooks/useGameControls';
import { useGameRatings } from '@/hooks/useGameRatings';
import { usePendingRoundRatings } from '@/hooks/usePendingRoundRatings';
import { usePlayGame } from '@/hooks/usePlayGame';
import { useTokensBalances } from '@/hooks/useTokensBalances';
import { useUserGameEvent } from '@/hooks/useUserGameEvent';
import { delay } from '@/lib/delay';
import { parseRouletteBets } from '@/lib/parseRouletteBets';
import { formatUnits } from '@/lib/web3';
import { type ChipValue } from '@/types/roulette';

type RouletteSpinData = {
  requestId: string;
  winningNumber: number;
  result: boolean;
  amountPaid: bigint;
};

export const RoulettePage = () => {
  const decimals = useTokenDecimals();
  const { refreshBalances } = useTokensBalances();
  const { ratings, ratingsLoading, trigger } = useGameRatings('roulette');
  const { visibleRatings, markRoundPending, revealNextRow, clearPendingRound } =
    usePendingRoundRatings(ratings);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [numOfBets, setNumOfBets] = useState(1);
  const [recentWin, setRecentWin] = useState(0);
  const [recentResult, setRecentResult] = useState(true);
  const [recentTotalBet, setRecentTotalBet] = useState(0);

  const [selectedNumber, setSelectedNumber] = useState(-1);
  const [betId, setBetId] = useState<number>(0);

  const [selectedChip, setSelectedChip] = useState<ChipValue | null>(null);
  const [gameIsRunning, setGameIsRunning] = useState(false);
  const [multibetEnabled, setMultibetEnabled] = useState<CheckedState>(false);
  const [roundBet, setRoundBet] = useState(0n);

  const { startGame } = usePlayGame(roundBet);
  const modalClose = useCallback(() => {
    shouldStartGame.current = true;
  }, []);

  const changeStartGame = useCallback((value: boolean) => {
    shouldStartGame.current = value;
  }, []);
  const shouldStartGame = useRef(true);
  const gamesCount = useRef(0);

  const maxBetCount = useMaxBetCount();

  const roundNumOfBets = useMemo(
    () => BigInt(multibetEnabled ? numOfBets : 1),
    [multibetEnabled, numOfBets],
  );

  const spinTheWheel = useCallback(
    async (spins: RouletteSpinData[]) => {
      gamesCount.current = 0;
      while (gamesCount.current < spins.length) {
        if (shouldStartGame.current) {
          const spin = spins[gamesCount.current];
          changeStartGame(false);
          setSelectedNumber(spin.winningNumber);
          setBetId((prev) => prev + 1);

          await delay(10_000);
          setRecentResult(spin.result);

          setRecentWin(
            Number(
              spin.amountPaid > 0
                ? formatUnits(spin.amountPaid, decimals)
                : '0',
            ),
          );
          if (spin.amountPaid !== 0n) {
            setDialogOpen(true);
          } else {
            changeStartGame(true);
          }
          revealNextRow();

          gamesCount.current = gamesCount.current + 1;
          await refreshBalances();
          await trigger();
          await delay(2_000);
        }
        await delay(2000);
      }

      setGameIsRunning(false);
      clearPendingRound();
    },
    [
      decimals,
      changeStartGame,
      clearPendingRound,
      revealNextRow,
      trigger,
      refreshBalances,
    ],
  );

  useUserGameEvent({
    game: GameKind.Roulette,
    eventName: 'GameEnd',
    onLogs: (logs) => {
      markRoundPending(String(logs[0].args.requestId), logs.length);

      spinTheWheel(
        logs.map(({ args }) => ({
          requestId: String(args.requestId),
          amountPaid: args.amountPaid,
          winningNumber: Number(args.outcome),
          result: args.result,
        })),
      );
    },
  });

  const handleBet = async (bets: Map<string, ChipValue[]>) => {
    const stakes = parseRouletteBets(bets, decimals);
    const amount = stakes.reduce((sum, s) => sum + s, 0n);
    setGameIsRunning(true);
    setRecentTotalBet(Number(formatUnits(amount, decimals)));

    try {
      await startGame(Bets.roulette(stakes), amount, Number(roundNumOfBets));
    } catch {
      return setGameIsRunning(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-10 p-3 lg:p-6">
        <RouletteProvider>
          <GameSection>
            <RouletteCalculator
              betAmount={roundBet * roundNumOfBets}
              setRoundBet={setRoundBet}
              recentWin={recentWin}
              multibetEnabled={multibetEnabled}
              setMultibetEnabled={setMultibetEnabled}
              onBet={handleBet}
              selectedChip={selectedChip}
              setSelectedChip={setSelectedChip}
              numOfBets={numOfBets}
              setNumOfBets={setNumOfBets}
              gameIsRunning={gameIsRunning}
              setGameIsRunning={setGameIsRunning}
              maxBetCount={maxBetCount}
            />
            <RouletteGame
              selectedNumber={selectedNumber}
              betId={betId}
              selectedChip={selectedChip}
              recentResult={recentResult}
            />
          </GameSection>
          <GameRatings
            ratings={visibleRatings}
            ratingsLoading={ratingsLoading}
          />
          <GameInfo config={rouletteInfoConfig}>
            <OddsAndPayouts config={mockRouletteOddsAndPayouts} />
          </GameInfo>
        </RouletteProvider>
      </div>

      <WinDialog
        open={dialogOpen}
        setOpen={setDialogOpen}
        amount={recentWin}
        bet={recentTotalBet}
        onClose={modalClose}
      />
    </>
  );
};
