import { encodeReferralCode } from '@casino/sdk';
import { useCallback } from 'react';

import {
  describeError,
  useCasinoClient,
  useSendTransaction,
} from './useCasino';
import { useToast } from './useToast';

import { useAccount } from '@/lib/web3';

export const useRegisterReferralCode = () => {
  const client = useCasinoClient();
  const send = useSendTransaction();
  const { publicKey } = useAccount();
  const { toast } = useToast();

  const generateReferralCode = useCallback(
    async (referralCode: string) => {
      if (!publicKey) return null;
      try {
        encodeReferralCode(referralCode);
      } catch (e) {
        toast({ description: (e as Error).message, variant: 'destructive' });
        return null;
      }
      if (await client.fetchReferralCode(referralCode)) {
        toast({ description: 'Code already exists.', variant: 'destructive' });
        return null;
      }
      try {
        await send([await client.createReferralCode(publicKey, referralCode)]);
        return referralCode;
      } catch (e) {
        toast({ description: describeError(e), variant: 'destructive' });
        return null;
      }
    },
    [client, publicKey, send, toast],
  );

  return { generateReferralCode };
};
