import { useBetEvents } from './useBetEvents';

/**
 * The pending bet when it can be refunded (randomness never arrived and the
 * timeout passed), otherwise undefined.
 */
export const useRefund = () => {
  const { pendingBet, refundable } = useBetEvents();
  return pendingBet && refundable
    ? { requestId: pendingBet.nonce.toString() }
    : undefined;
};
