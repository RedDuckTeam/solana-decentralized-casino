import {
  betPda,
  gameKindOf,
  type BetAccount,
  type BetRefundedEvent,
  type BetSettledEvent,
  type GameKind,
} from '@casino/sdk';
import { useConnection } from '@solana/wallet-adapter-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import {
  BetEventsContext,
  type BetEventName,
  type GameEventLogs,
  type Listener,
} from './bet-events-context';

import { SETTLE_GRACE_MS } from '@/constants/cluster';
import {
  describeError,
  useCasinoClient,
  useSendTransaction,
} from '@/hooks/useCasino';
import { useToast } from '@/hooks/useToast';
import { delay } from '@/lib/delay';
import { useAccount } from '@/lib/web3';

const POLL_MS = 2_000;

export const BetEventsProvider = ({ children }: PropsWithChildren) => {
  const { connection } = useConnection();
  const client = useCasinoClient();
  const send = useSendTransaction();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { publicKey } = useAccount();

  const [pendingBet, setPendingBet] = useState<BetAccount | null>(null);
  const [fulfilled, setFulfilled] = useState(false);
  const [refundable, setRefundable] = useState(false);

  const listeners = useRef(new Set<Listener>());
  const pendingRef = useRef<BetAccount | null>(null);
  const fulfilledAt = useRef<number | null>(null);
  const settleAttempted = useRef<string | null>(null);

  const emit = useCallback(
    (
      event: BetEventName,
      game: GameKind,
      logs: GameEventLogs<BetEventName>,
    ) => {
      listeners.current.forEach((l) => {
        if (l.event === event && l.game === game) l.callback(logs);
      });
    },
    [],
  );

  /** Finds how a bet ended and notifies the pages. */
  const resolveClosedBet = useCallback(
    async (bet: BetAccount) => {
      const nonce = bet.nonce.toString();
      const game = gameKindOf(bet.game);
      for (let attempt = 0; attempt < 8; attempt++) {
        const events = await client
          .fetchRecentEvents({ player: bet.player, limit: 6 })
          .catch(() => []);
        const match = events.find(
          (e) =>
            (e.name === 'betSettled' || e.name === 'betRefunded') &&
            (e.data as BetSettledEvent).nonce.toString() === nonce,
        );
        if (match?.name === 'betSettled') {
          const data = match.data as BetSettledEvent;
          const amount = BigInt(data.amount.toString());
          emit(
            'GameEnd',
            game,
            data.rounds.map((round) => ({
              args: {
                user: bet.player.toBase58(),
                requestId: BigInt(nonce),
                result: BigInt(round.payout.toString()) > 0n,
                outcome: BigInt(round.outcome.toString()),
                amountPaid: BigInt(round.payout.toString()),
                betAmount: amount,
                game,
              },
            })),
          );
          return;
        }
        if (match?.name === 'betRefunded') {
          const data = match.data as BetRefundedEvent;
          emit('Refund', game, [
            {
              args: {
                user: data.player.toBase58(),
                requestId: BigInt(nonce),
                game,
              },
            },
          ]);
          toast({
            title: 'Bet refunded',
            description:
              'Randomness did not arrive in time, your stake is back.',
          });
          return;
        }
        await delay(1_000);
      }
    },
    [client, emit, toast],
  );

  const sync = useCallback(
    async (next: BetAccount | null) => {
      const prev = pendingRef.current;
      const sameBet = prev && next && prev.nonce.eq(next.nonce);
      if (sameBet || (!prev && !next)) return;
      pendingRef.current = next;
      setPendingBet(next);
      setFulfilled(false);
      setRefundable(false);
      fulfilledAt.current = null;

      if (prev) {
        void resolveClosedBet(prev).finally(() => {
          void queryClient.invalidateQueries({ queryKey: ['token-balances'] });
          void queryClient.invalidateQueries({ queryKey: ['game-ratings'] });
        });
      }
      if (next) {
        const game = gameKindOf(next.game);
        emit('GameStart', game, [
          {
            args: {
              user: next.player.toBase58(),
              requestId: BigInt(next.nonce.toString()),
              betAmount: BigInt(next.amount.toString()),
              fee: BigInt(next.fee.toString()),
              game,
            },
          },
        ]);
      }
    },
    [emit, queryClient, resolveClosedBet],
  );

  const refresh = useCallback(async () => {
    if (!publicKey) return;
    const bet = await client
      .fetchBet(publicKey)
      .catch(() => pendingRef.current);
    await sync(bet);
  }, [client, publicKey, sync]);

  // Watch the bet account: websocket subscription plus polling as a fallback.
  useEffect(() => {
    pendingRef.current = null;
    setPendingBet(null);
    if (!publicKey) return;
    void refresh();
    const subscription = connection.onAccountChange(
      betPda(publicKey),
      () => void refresh(),
      'confirmed',
    );
    const interval = setInterval(() => void refresh(), POLL_MS);
    return () => {
      clearInterval(interval);
      void connection.removeAccountChangeListener(subscription);
    };
  }, [connection, publicKey, refresh]);

  const settleNow = useCallback(async () => {
    const bet = pendingRef.current;
    if (!bet || !publicKey) return;
    try {
      await send(await client.settleBetIxs(publicKey, publicKey, bet));
      await refresh();
    } catch (e) {
      toast({
        title: 'Could not reveal the result',
        description: describeError(e),
        variant: 'destructive',
      });
    }
  }, [client, publicKey, refresh, send, toast]);

  // Track randomness, self-settle when no keeper answers, detect refunds.
  useEffect(() => {
    if (!pendingBet) return;
    let cancelled = false;
    const nonce = pendingBet.nonce.toString();
    const tick = async () => {
      const isFulfilled = await client
        .isRandomnessFulfilled(pendingBet.vrfSeed)
        .catch(() => false);
      if (cancelled) return;
      setFulfilled(isFulfilled);
      if (isFulfilled) {
        fulfilledAt.current ??= Date.now();
        const waited = Date.now() - fulfilledAt.current;
        if (waited >= SETTLE_GRACE_MS && settleAttempted.current !== nonce) {
          settleAttempted.current = nonce;
          toast({
            title: 'Reveal your result',
            description: 'Confirm the transaction in your wallet.',
          });
          await settleNow();
        }
      } else {
        const slot = await connection.getSlot().catch(() => 0);
        if (!cancelled)
          setRefundable(slot >= pendingBet.refundableAtSlot.toNumber());
      }
    };
    void tick();
    const interval = setInterval(() => void tick(), 1_500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [client, connection, pendingBet, settleNow, toast]);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const value = useMemo(
    () => ({
      pendingBet,
      fulfilled,
      refundable,
      subscribe,
      refresh,
      settleNow,
    }),
    [pendingBet, fulfilled, refundable, subscribe, refresh, settleNow],
  );

  return (
    <BetEventsContext.Provider value={value}>
      {children}
    </BetEventsContext.Provider>
  );
};
