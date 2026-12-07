import { decodeReferralCode } from '@casino/sdk';
import { useQuery } from '@tanstack/react-query';

import { useCasinoClient, usePlayer } from './useCasino';

import { useAccount } from '@/lib/web3';

export type UserCode = {
  id: string;
  code: string;
  owner: string;
  tier: number;
  referredPlayers: number;
};

/**
 * Referral state of the connected wallet: the code it signed up with, its
 * own codes and the rebates it earned per token.
 */
export const useGetReferralCode = () => {
  const client = useCasinoClient();
  const { publicKey } = useAccount();
  const { data: player } = usePlayer();

  const { data: activated } = useQuery({
    queryKey: ['activated-code', player?.referralCode?.toBase58()],
    queryFn: () =>
      client.program.account.referralCode.fetch(player!.referralCode!),
    enabled: !!player?.referralCode,
  });

  const { data: userCodes = [], refetch: refetchCodes } = useQuery({
    queryKey: ['user-codes', publicKey?.toBase58()],
    enabled: !!publicKey,
    refetchInterval: 15_000,
    queryFn: async (): Promise<UserCode[]> =>
      (await client.fetchReferralCodesOf(publicKey!)).map(
        ({ publicKey: id, account }) => ({
          id: id.toBase58(),
          code: decodeReferralCode(account.code),
          owner: account.owner.toBase58(),
          tier: account.tier,
          referredPlayers: account.referredPlayers,
        }),
      ),
  });

  const { data: rewards = [], refetch: refetchRewards } = useQuery({
    queryKey: ['referral-rewards', publicKey?.toBase58()],
    enabled: !!publicKey,
    refetchInterval: 15_000,
    queryFn: () => client.fetchReferralRewardsOf(publicKey!),
  });

  const ownTier = userCodes.reduce((max, c) => Math.max(max, c.tier), 0);

  return {
    /** Code the player signed up with, if any. */
    code: activated ? decodeReferralCode(activated.code) : '',
    referrer: activated?.owner.toBase58(),
    /** Highest tier among the player's own codes. */
    referrerTier: userCodes.length ? ownTier : undefined,
    userCodes,
    rewards,
    refetch: async () => {
      await Promise.all([refetchCodes(), refetchRewards()]);
    },
  };
};
