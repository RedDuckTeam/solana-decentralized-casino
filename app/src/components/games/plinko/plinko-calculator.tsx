import { useCallback, useState, useRef } from 'react';

import BetButton from '@/components/bet-button';
import BetCalculator from '@/components/game-calculator/bet-input.tsx';
import { GameModeSelector } from '@/components/game-calculator/mode-selector.tsx';
import RecentWin from '@/components/game-calculator/recent-win';
import { RiskSelector } from '@/components/game-calculator/risk-selector.tsx';
import { RowsSelector } from '@/components/game-calculator/rows-selector.tsx';
import { usePlinkoCalculator } from '@/components/games/plinko/hooks/usePlinkoCalculator.ts';
import { TransactionInProgress } from '@/components/transaction-in-progress.tsx';
import { WinDialog } from '@/components/ui/win-dialog';
import { useActiveToken } from '@/hooks/useActiveToken';
import { useCalculatorControls } from '@/hooks/useGameControls';
import { useGameState } from '@/hooks/useGameState';
import { formatUnits } from '@/lib/web3';

export default function PlinkoCalculator() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const startGame = useRef(true);
  const [winAmount, setWinAmount] = useState('0');
  const [recentTotalBet, setRecentTotalBet] = useState('0');

  const modalClose = useCallback(() => {
    startGame.current = true;
  }, []);

  const changeStartGame = useCallback((value: boolean) => {
    startGame.current = value;
  }, []);

  const {
    rows,
    setRows,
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
  } = usePlinkoCalculator({
    setWinAmount,
    setDialogOpen,
    setRecentTotalBet: (amount: string) => {
      setRecentTotalBet(amount);
    },
    shouldStartGame: startGame,
    changeStartGame,
  });
  const { activeToken } = useActiveToken();
  const { ongoingGame, refundNeeded, onRefund, minAmount, maxAmount } =
    useCalculatorControls(gameBet, numOfBets, setGameIsRunning);
  const { isPlaying: gameIsStarted } = useGameState();

  return (
    <div className="flex flex-col gap-6">
      <GameModeSelector mode={mode} setMode={setMode} />
      <RiskSelector risk={risk} setRisk={setRisk} />
      <RowsSelector rows={rows} setRows={setRows} />
      <BetCalculator
        mode={mode}
        betAmount={betAmount}
        setBetAmount={setBetAmount}
        numOfBets={numOfBets}
        setNumOfBets={setNumOfBets}
        minAmount={minAmount}
        maxAmount={maxAmount}
        maxBetCount={Number(maxBetCount || 100)}
      />
      <WinDialog
        open={dialogOpen}
        setOpen={setDialogOpen}
        amount={+winAmount}
        bet={+recentTotalBet}
        onClose={modalClose}
      />
      <RecentWin recentWin={+winAmount} />
      <BetButton
        className="-order-1 1.5xl:order-none"
        betAmount={betAmount}
        gameIsRunning={gameIsRunning}
        minAmount={minAmount}
        onBet={handleBet}
        refundNeeded={refundNeeded}
        onRefund={onRefund}
        ongoingGame={ongoingGame}
        disabled={
          gameIsRunning ||
          betAmount === '0' ||
          gameIsStarted ||
          !betAmount ||
          parseFloat(betAmount) <
            parseFloat(formatUnits(minAmount, activeToken?.decimals ?? 6))
        }
      />
      <TransactionInProgress className="-order-1 1.5xl:order-none" />
    </div>
  );
}
