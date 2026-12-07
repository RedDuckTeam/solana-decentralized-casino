import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Outlet,
  useLocation,
  useNavigate,
  useRouteError,
} from 'react-router-dom';
import { Link } from 'react-router-dom';

import { ConnectWalletButton } from '@/components/connect-wallet-button';
import Sidebar from '@/components/sidebar';
import { useSidebarStore } from '@/components/sidebar/useSidebarStore.ts';
import { Loader } from '@/components/ui/loader';
import BarsSvg from '@/components/ui/svg/bars.svg';
import LogoSvg from '@/components/ui/svg/logo.svg';
import { useGetReferralCode } from '@/hooks/useGetReferralCode';
import { useVip } from '@/hooks/useVip';
import { cn } from '@/lib/utils.ts';
import { useAccount } from '@/lib/web3';
import { type ReferralTier, type VipRank } from '@/types/ranks';

/** Shows a greeting once per wallet and rank, remembered in localStorage. */
const shouldGreet = (key: string) => {
  if (localStorage.getItem(key)) return false;
  localStorage.setItem(key, '1');
  return true;
};

const ReferralsDialog = lazy(() =>
  import('@/components/ui/referrals-dialog').then((module) => ({
    default: module.ReferralsDialog,
  })),
);
const VipDialog = lazy(() =>
  import('@/components/ui/vip-dialog').then((module) => ({
    default: module.VipDialog,
  })),
);

export const MainLayout = () => {
  const { isOpen, setOpen } = useSidebarStore();
  const { address } = useAccount();
  const { pathname } = useLocation();
  const { referrerTier } = useGetReferralCode();
  const navigate = useNavigate();
  const routerError = useRouteError();

  const userRank = useVip();

  const [vipDialogOpen, setVipDialogOpen] = useState(false);
  const [referralsDialogOpen, setReferralsDialogOpen] = useState(false);

  const handleOpen = () => {
    if (isOpen) {
      setOpen(false);
    } else {
      setOpen(true);
    }
  };

  const handleClose = () => {
    setOpen(false);
  };

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'visible';
    }
  }, [isOpen]);

  useEffect(() => {
    if (
      address &&
      userRank > 0 &&
      shouldGreet(`vip-greeting:${address}:${userRank}`)
    ) {
      setVipDialogOpen(true);
    }
  }, [address, userRank]);

  useEffect(() => {
    if (
      address &&
      referrerTier !== undefined &&
      referrerTier > 0 &&
      shouldGreet(`referral-greeting:${address}:${referrerTier}`)
    ) {
      setReferralsDialogOpen(true);
    }
  }, [address, referrerTier]);

  useEffect(() => {
    const errorMessage = (routerError as { message?: string })?.message;
    const errorMessages = [
      'Failed to fetch dynamically imported module',
      'Importing a module script failed',
    ];

    if (errorMessages.some((message) => errorMessage?.includes(message))) {
      navigate(0);
    }
  }, [navigate, routerError]);

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex h-[91px] items-center gap-4 bg-[#070513] p-2 lg:p-6">
        <button onClick={handleOpen}>
          <img
            src={BarsSvg}
            alt="Menu"
            className="block h-12 w-12 p-2 xl:hidden"
          />
        </button>
        <Link to="/">
          <img src={LogoSvg} alt="Onchain Arcade" />
        </Link>
        <div className="ml-auto flex items-center gap-6">
          <ConnectWalletButton />
        </div>
      </div>
      <div className="grid xl:grid-cols-[auto_1fr]">
        <div
          className={cn(
            'absolute z-20 h-[calc(100dvh-91px)] overflow-y-scroll backdrop-blur-2xl xl:relative xl:block xl:h-auto xl:overflow-y-visible',
            isOpen ? 'block' : 'hidden',
          )}
        >
          <Sidebar />
        </div>

        <div
          className={cn(
            'relative z-0 h-full bg-[#0f121d] text-white',
            isOpen && 'blur-sm',
          )}
          onClick={handleClose}
        >
          <Suspense fallback={<Loader />}>
            <Outlet />
          </Suspense>
        </div>
      </div>

      <Suspense fallback={<></>}>
        <VipDialog
          open={vipDialogOpen}
          setOpen={setVipDialogOpen}
          vipRank={Number(userRank) as VipRank}
        />
      </Suspense>
      <Suspense fallback={<></>}>
        <ReferralsDialog
          open={referralsDialogOpen}
          setOpen={setReferralsDialogOpen}
          referralTier={Number(referrerTier) as ReferralTier}
          isReferralPage={pathname === '/referrals'}
        />
      </Suspense>
    </div>
  );
};
