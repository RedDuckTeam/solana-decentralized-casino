import { type BetAccount, type GameKind } from '@casino/sdk';
import { createContext } from 'react';

export type BetEventName = 'GameStart' | 'GameEnd' | 'Refund';

/** One round of a settled bet, shaped like the EVM `GameEnd` event args. */
export interface GameEndArgs {
  user: string;
  /** Bet nonce: identifies the bet across its rounds. */
  requestId: bigint;
  result: boolean;
  /** Game-specific result: roll, crash point (bps), segment, bucket… */
  outcome: bigint;
  amountPaid: bigint;
  betAmount: bigint;
  game: GameKind;
}

export interface GameStartArgs {
  user: string;
  requestId: bigint;
  betAmount: bigint;
  fee: bigint;
  game: GameKind;
}

export interface RefundArgs {
  user: string;
  requestId: bigint;
  game: GameKind;
}

export interface BetEventArgs {
  GameStart: GameStartArgs;
  GameEnd: GameEndArgs;
  Refund: RefundArgs;
}

export type GameEventLogs<name extends BetEventName> = {
  args: BetEventArgs[name];
}[];

export type Listener = {
  event: BetEventName;
  game: GameKind;
  callback: (logs: GameEventLogs<BetEventName>) => void;
};

export interface BetEventsContextValue {
  pendingBet: BetAccount | null;
  /** Randomness is in but the bet is not settled yet. */
  fulfilled: boolean;
  /** Randomness never arrived and the timeout passed. */
  refundable: boolean;
  subscribe: (listener: Listener) => () => void;
  /** Re-reads the pending bet (call after placing one). */
  refresh: () => Promise<void>;
  /** Settles the pending bet from the player's wallet. */
  settleNow: () => Promise<void>;
}

export const BetEventsContext = createContext<BetEventsContextValue | null>(
  null,
);
