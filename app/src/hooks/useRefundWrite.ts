import { useBetEvents } from './useBetEvents';
import {
  describeError,
  useCasinoClient,
  useSendTransaction,
} from './useCasino';
import { useToast } from './useToast';

import { useAccount } from '@/lib/web3';

export const useRefundWrite = () => {
  const { publicKey } = useAccount();
  const client = useCasinoClient();
  const send = useSendTransaction();
  const { refresh } = useBetEvents();
  const { toast } = useToast();

  return async () => {
    if (!publicKey) return;
    try {
      await send(await client.refundBet(publicKey, publicKey));
      await refresh();
    } catch (e) {
      toast({
        title: 'Refund failed',
        description: describeError(e),
        variant: 'destructive',
      });
    }
  };
};
