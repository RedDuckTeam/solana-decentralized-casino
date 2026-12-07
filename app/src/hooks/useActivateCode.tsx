import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  describeError,
  useCasinoClient,
  useSendTransaction,
} from './useCasino';
import { useToast } from './useToast';

import { useAccount } from '@/lib/web3';

export const useActivateCode = () => {
  const client = useCasinoClient();
  const send = useSendTransaction();
  const queryClient = useQueryClient();
  const { publicKey } = useAccount();
  const { toast } = useToast();

  const activateCode = useCallback(
    async (code: string) => {
      if (!publicKey) return false;
      try {
        if (!(await client.fetchReferralCode(code))) {
          toast({
            description: 'This code does not exist.',
            variant: 'destructive',
          });
          return false;
        }
        await send([await client.useReferralCode(publicKey, code)]);
        await queryClient.invalidateQueries({ queryKey: ['player'] });
        return true;
      } catch (e) {
        toast({ description: describeError(e), variant: 'destructive' });
        return false;
      }
    },
    [client, publicKey, queryClient, send, toast],
  );

  return { activateCode };
};
