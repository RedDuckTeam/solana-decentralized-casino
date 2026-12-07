import { type TransactionInstruction } from '@solana/web3.js';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { describeError, useSendTransaction } from '@/hooks/useCasino';
import { useToast } from '@/hooks/useToast';

/** Sends an admin transaction, reports the outcome and refreshes cached reads. */
export const useAdminAction = () => {
  const send = useSendTransaction();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async (label: string, build: () => Promise<TransactionInstruction[]>) => {
      setPending(true);
      try {
        await send(await build());
        toast({ description: `${label}: done` });
        await queryClient.invalidateQueries();
      } catch (e) {
        toast({
          title: label,
          description: describeError(e),
          variant: 'destructive',
        });
      } finally {
        setPending(false);
      }
    },
    [queryClient, send, toast],
  );

  return { run, pending };
};
