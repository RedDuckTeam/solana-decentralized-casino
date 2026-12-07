import { type FC } from 'react';
import { type ClassNameValue } from 'tailwind-merge';

import SvgLoader from '@/components/ui/svg/spinning-circles.svg';
import { useBetEvents } from '@/hooks/useBetEvents';
import { cn } from '@/lib/utils.ts';

interface TransactionInProgressProps {
  className?: ClassNameValue;
}

/** Status of the pending bet: waiting for VRF, then settling. */
export const TransactionInProgress: FC<TransactionInProgressProps> = ({
  className,
}) => {
  const { pendingBet, fulfilled, settleNow } = useBetEvents();

  if (!pendingBet) return null;

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="flex flex-row items-center justify-center gap-4">
        <img className="h-8 w-auto" src={SvgLoader} alt="loader" />
        <div>
          {fulfilled
            ? 'Revealing result…'
            : 'Waiting for verifiable randomness…'}
        </div>
      </div>
      {fulfilled && (
        <button
          onClick={() => void settleNow()}
          className="text-sm text-[#9747FF] underline underline-offset-2"
        >
          Reveal now
        </button>
      )}
    </div>
  );
};
