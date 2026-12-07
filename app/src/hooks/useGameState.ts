import { useBetEvents } from './useBetEvents';

/** A player has at most one pending bet, which blocks every game until it settles. */
export const useGameState = () => {
  const { pendingBet } = useBetEvents();
  return { isPlaying: !!pendingBet };
};
