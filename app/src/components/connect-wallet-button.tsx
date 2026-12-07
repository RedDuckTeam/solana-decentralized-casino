import { useWallet } from '@solana/wallet-adapter-react';

import { Button } from '@/components/ui/button';
import bronzeSvg from '@/components/ui/svg/referrals/bronze-icon.svg';
import goldSvg from '@/components/ui/svg/referrals/gold-icon.svg';
import silverSvg from '@/components/ui/svg/referrals/silver-icon.svg';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useVip } from '@/hooks/useVip';
import { cn } from '@/lib/utils';
import { shortenAddress, useAccount, useConnectModal } from '@/lib/web3';

const ranks: Record<number, string> = {
  0: '',
  1: bronzeSvg,
  2: silverSvg,
  3: goldSvg,
};

const glow =
  'text-nowrap border-2 px-3 py-[6px] font-normal text-text shadow-[0px_0px_14px_4px_#7317E9_inset,0px_0px_16px_2px_#7317E9] transition-shadow hover:shadow-[0px_0px_14px_8px_#7317E9_inset,0px_0px_16px_4px_#7317E9] sm:px-6 sm:py-2';

export const ConnectWalletButton = () => {
  const { address, isConnected } = useAccount();
  const { disconnect, wallet } = useWallet();
  const { open } = useConnectModal();
  const isExtraSmall = useMediaQuery('(max-width: 500px)');
  const rankImage = ranks[useVip()] || '';

  if (!isConnected || !address) {
    return (
      <Button
        variant="outlined"
        onClick={open}
        className={glow}
        data-cy="rtCrnCnctWltBtn"
      >
        Connect Wallet
      </Button>
    );
  }

  return (
    <div className="relative">
      {rankImage && (
        <img
          className={cn(
            'absolute',
            isExtraSmall ? 'left-[18px] top-[-9px]' : 'left-[-9px] top-[-9px]',
          )}
          src={rankImage}
          alt="rank"
        />
      )}
      <Button
        variant="outlined"
        onClick={() => void disconnect()}
        title="Disconnect"
        className={cn(glow, 'flex items-center gap-2')}
      >
        {wallet?.adapter.icon && (
          <img
            className="h-4 w-4"
            src={wallet.adapter.icon}
            alt={wallet.adapter.name}
          />
        )}
        {shortenAddress(address)}
      </Button>
    </div>
  );
};
