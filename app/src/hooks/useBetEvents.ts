import { type GameKind } from '@casino/sdk';
import { useContext, useEffect, useRef } from 'react';

import {
  BetEventsContext,
  type BetEventName,
  type GameEventLogs,
} from '@/providers/bet-events-context';

export type {
  GameEventLogs,
  GameEndArgs,
} from '@/providers/bet-events-context';

export const useBetEvents = () => {
  const ctx = useContext(BetEventsContext);
  if (!ctx)
    throw new Error('useBetEvents must be used inside BetEventsProvider');
  return ctx;
};

/** Calls `onLogs` when the connected player's bet in `game` starts, ends or is refunded. */
export const useUserGameEvent = <name extends BetEventName>({
  game,
  eventName,
  onLogs,
}: {
  game: GameKind;
  eventName: name;
  onLogs: (logs: GameEventLogs<name>) => void | Promise<void>;
}) => {
  const { subscribe } = useBetEvents();
  const handler = useRef(onLogs);
  handler.current = onLogs;

  useEffect(
    () =>
      subscribe({
        event: eventName,
        game,
        callback: (logs) => void handler.current(logs as GameEventLogs<name>),
      }),
    [eventName, game, subscribe],
  );
};
