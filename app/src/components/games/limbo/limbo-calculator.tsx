import { type GameBet } from '@casino/sdk';
import { type Dispatch, type SetStateAction } from 'react';

import BetButton from '@/components/bet-button';
import BetCalculator from '@/components/game-calculator/bet-input';
import {
  GameModeSelector,
  type GameMode,
} from '@/components/game-calculator/mode-selector';
import RecentWin from '@/components/game-calculator/recent-win';
import { TransactionInProgress } from '@/components/transaction-in-progress.tsx';
import { MIN_TARGET_COEFFICIENT } from '@/constants/limbo';
import { useActiveToken } from '@/hooks/useActiveToken';
import { useCalculatorControls } from '@/hooks/useGameControls';
import { formatUnits } from '@/lib/web3';

export default function LimboCalculator({
  mode,
  setMode,
  betAmount,
  setBetAmount,
  numOfBets,
  setNumOfBets,
  recentWin,
  onBet,
  gameIsRunning,
  targetCoeff,
  gameBet,
  maxBetCount,
  setGameIsRunning,
}: {
  mode: GameMode;
  setMode: Dispatch<SetStateAction<GameMode>>;
  betAmount: string;
  setBetAmount: Dispatch<SetStateAction<string>>;
  numOfBets: number;
  setNumOfBets: Dispatch<SetStateAction<number>>;
  setGameIsRunning: Dispatch<SetStateAction<boolean>>;
  recentWin: number;
  onBet: () => void;
  gameIsRunning: boolean;
  targetCoeff: string;
  gameBet: GameBet;
  maxBetCount: number;
}) {
  const { activeToken } = useActiveToken();
  const { ongoingGame, refundNeeded, onRefund, minAmount, maxAmount } =
    useCalculatorControls(gameBet, numOfBets, setGameIsRunning);

  return (
    <div className="flex flex-col gap-6">
      <GameModeSelector mode={mode} setMode={setMode} />

      <BetCalculator
        mode={mode}
        betAmount={betAmount}
        setBetAmount={setBetAmount}
        numOfBets={numOfBets}
        setNumOfBets={setNumOfBets}
        minAmount={minAmount}
        maxAmount={maxAmount}
        maxBetCount={maxBetCount}
      />
      <RecentWin recentWin={recentWin} />
      <BetButton
        className="-order-1 1.5xl:order-none"
        betAmount={betAmount}
        gameIsRunning={gameIsRunning}
        minAmount={minAmount}
        onBet={onBet}
        refundNeeded={refundNeeded}
        onRefund={onRefund}
        ongoingGame={ongoingGame}
        disabled={
          !betAmount ||
          gameIsRunning ||
          betAmount === '0' ||
          !targetCoeff ||
          parseFloat(targetCoeff) < MIN_TARGET_COEFFICIENT ||
          parseFloat(betAmount) <
            parseFloat(formatUnits(minAmount, activeToken?.decimals ?? 6))
        }
      />
      <TransactionInProgress className="-order-1 1.5xl:order-none" />
    </div>
  );
}
