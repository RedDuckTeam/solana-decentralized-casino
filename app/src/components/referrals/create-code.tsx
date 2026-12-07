import { type ReferralRewardsAccount } from '@casino/sdk';
import { type ChangeEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Button } from '../ui/button';

import {
  describeError,
  useCasinoClient,
  useSendTransaction,
} from '@/hooks/useCasino';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { type UserCode } from '@/hooks/useGetReferralCode';
import { useRegisterReferralCode } from '@/hooks/useRegisterReferralCode';
import { useToast } from '@/hooks/useToast';
import { useTokensBalances } from '@/hooks/useTokensBalances';
import {
  formatUnits,
  shortenAddress,
  useAccount,
  useConnectModal,
} from '@/lib/web3';

export const CreateCode = ({
  userCodes,
  rewards,
  onChange,
}: {
  userCodes: UserCode[];
  rewards: ReferralRewardsAccount[];
  onChange: () => Promise<void>;
}) => {
  const [referralCode, setReferralCode] = useState('');
  const { generateReferralCode } = useRegisterReferralCode();
  const [searchParams] = useSearchParams();
  const { isConnected, publicKey } = useAccount();
  const { open } = useConnectModal();
  const client = useCasinoClient();
  const send = useSendTransaction();
  const { tokens } = useTokensBalances();
  const { toast } = useToast();

  const handleReferralInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    setReferralCode(e.target.value);
  };
  const generateLink = (code: string) => {
    searchParams.delete('ref');
    searchParams.append('ref', code);
    return window.location.origin + '/referrals?' + searchParams.toString();
  };

  const handleReferralCodeCreate = async () => {
    const created = await generateReferralCode(referralCode);
    if (created) {
      setReferralCode('');
      await onChange();
    }
  };
  const handleCopyToClipboard = useCopyToClipboard();

  const claim = async (reward: ReferralRewardsAccount) => {
    if (!publicKey) return;
    try {
      await send(await client.claimReferralRewards(publicKey, reward.mint));
      toast({ description: 'Rebates claimed' });
      await onChange();
    } catch (e) {
      toast({ description: describeError(e), variant: 'destructive' });
    }
  };

  const tokenOf = (mint: string) => tokens.find((t) => t.address === mint);

  return (
    <>
      {userCodes.length !== 0 ? (
        userCodes.map((u) => (
          <div
            className="flex flex-row items-center justify-between"
            key={u.id}
          >
            <p className="w-1/3 truncate text-xs md:text-sm">Code: {u.code}</p>
            <p className="flex w-1/3 text-xs text-[#8C98A9]">
              Joined users: {u.referredPlayers}
            </p>
            <p
              className="cursor-pointer text-xs font-semibold text-[#8C98A9] md:text-sm"
              onClick={() => handleCopyToClipboard(generateLink(u.code))}
            >
              Copy link
            </p>
          </div>
        ))
      ) : (
        <p className="text-sm text-[#8C98A9]">
          It seems you're without a referral code at the moment. Create one now
          to kickstart your rebate earnings!
        </p>
      )}

      {rewards.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-[#8C98A9]">Your rebates</p>
          {rewards.map((r) => {
            const token = tokenOf(r.mint.toBase58());
            const decimals = token?.decimals ?? 6;
            const pending =
              BigInt(r.accrued.toString()) - BigInt(r.claimed.toString());
            return (
              <div
                key={r.mint.toBase58()}
                className="flex items-center justify-between text-sm"
              >
                <span>
                  {formatUnits(pending, decimals)}{' '}
                  {token?.symbol ?? shortenAddress(r.mint.toBase58())}
                  <span className="ml-2 text-xs text-[#8C98A9]">
                    (claimed{' '}
                    {formatUnits(BigInt(r.claimed.toString()), decimals)})
                  </span>
                </span>
                <Button disabled={pending === 0n} onClick={() => void claim(r)}>
                  Claim
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <p className="text-sm text-[#8C98A9]">Create referral code</p>
        <input
          type="text"
          placeholder="1-32 letters, digits, _ or -"
          value={referralCode}
          onChange={handleReferralInputChange}
          className="rounded-[34px] bg-[#161928] px-4 py-2"
          disabled={!isConnected}
        />
      </div>
      {isConnected ? (
        <Button onClick={handleReferralCodeCreate}>Create code</Button>
      ) : (
        <Button onClick={open}>Connect Wallet</Button>
      )}
    </>
  );
};
