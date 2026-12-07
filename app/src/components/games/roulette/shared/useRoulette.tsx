import { useCallback, useReducer } from 'react';

import { rouletteInitialState, rouletteReducer } from './roulette-reducer';

import { type ChipValue } from '@/types/roulette';

const useRoulette = () => {
  const [state, dispatch] = useReducer(rouletteReducer, rouletteInitialState);

  // Stable callbacks: consumers use them as effect dependencies.
  const placeBet = useCallback(
    (position: string, selectedChip: ChipValue | null): void => {
      if (!selectedChip) return;
      dispatch({ type: 'PLACE_BET', position, selectedChip });
    },
    [],
  );

  const cancelLastBet = useCallback((): void => {
    dispatch({ type: 'CANCEL_LAST_BET' });
  }, []);

  const clear = useCallback((): void => {
    dispatch({ type: 'CLEAR' });
  }, []);

  return {
    bets: state.bets,
    history: state.history,
    placeBet,
    cancelLastBet,
    clear,
  };
};

export default useRoulette;
