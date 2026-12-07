import { Button } from './ui/button';

import { buttonVariants } from '@/components/ui/button/button-variants.ts';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip.tsx';
import { useActiveToken } from '@/hooks/useActiveToken';
import { cn } from '@/lib/utils.ts';
import { formatUnits, useAccount, useConnectModal } from '@/lib/web3';

export default function BetButton({
  minAmount,
  betAmount,
  gameIsRunning,
  refundNeeded,
  onRefund,
  onBet,
  disabled,
  className,
}: {
  minAmount: bigint;
  betAmount: string;
  gameIsRunning: boolean;
  refundNeeded: boolean;
  onRefund: () => Promise<void>;
  onBet: () => void;
  ongoingGame?: { requestId: string };
  disabled?: boolean;
  className?: string;
}) {
  const { isConnected } = useAccount();
  const { open: openWalletModal } = useConnectModal();
  const { activeToken } = useActiveToken();
  const minBet = formatUnits(minAmount, activeToken?.decimals ?? 6);

  const insufficientBet =
    !betAmount ||
    betAmount === '0' ||
    parseFloat(betAmount) < parseFloat(minBet);

  const disable = disabled ?? (gameIsRunning || insufficientBet);

  if (!isConnected) {
    return (
      <Button
        className={className}
        onClick={openWalletModal}
        data-cy="calcConnectWalletBtn"
      >
        Connect Wallet
      </Button>
    );
  }

  if (refundNeeded) {
    return (
      <Button className={className} onClick={() => void onRefund()}>
        Refund
      </Button>
    );
  }

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger>
          <div
            className={buttonVariants({
              className: cn(
                className,
                disable
                  ? 'pointer-events-none !bg-[#9747FF99] !text-[#F1F1F199]'
                  : '',
              ),
            })}
            onClick={onBet}
          >
            Place Bet
          </div>
        </TooltipTrigger>
        <TooltipContent
          className="bg-white text-[#070513]"
          hidden={!insufficientBet || gameIsRunning}
        >
          <p>Min bet is {minBet}, increase your bet to play</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
