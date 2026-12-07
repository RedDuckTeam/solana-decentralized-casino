import { CasinoSettings } from '@/components/admin/casino-settings';
import {
  AdminTransfer,
  PlayersList,
  ReferralAdmin,
  VipAdmin,
} from '@/components/admin/players';
import { Tokens } from '@/components/admin/tokens';
import { Tabs } from '@/components/tabs.tsx';
import { useCasinoConfig } from '@/hooks/useCasino';
import { useAccount } from '@/lib/web3';

/** Admin panel. Access is decided on-chain: only the casino admin can sign these instructions. */
export const AdminPage = () => {
  const { publicKey } = useAccount();
  const { data: casino, isLoading } = useCasinoConfig();

  if (isLoading) return <div className="p-6">Loading…</div>;
  if (!casino)
    return (
      <div className="p-6">The casino is not initialized on this cluster.</div>
    );

  const isAdmin = !!publicKey && casino.admin.equals(publicKey);
  const isPendingAdmin =
    !!publicKey && !!casino.pendingAdmin?.equals(publicKey);

  if (!isAdmin && !isPendingAdmin) {
    return (
      <div className="p-6">Connect the admin wallet to manage the casino.</div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="m-5 [&_input]:text-black">
        <AdminTransfer />
      </div>
    );
  }

  return (
    <div className="m-5 flex flex-col gap-5 rounded-[12px] border-[1px] [&_input]:text-black [&_select]:text-black">
      <Tabs
        tabs={[
          { component: <CasinoSettings />, name: 'Settings' },
          { component: <Tokens />, name: 'Tokens & Liquidity' },
          {
            component: (
              <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
                <VipAdmin />
                <ReferralAdmin />
              </div>
            ),
            name: 'VIP & Referrals',
          },
          {
            component: (
              <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
                <AdminTransfer />
                <PlayersList />
              </div>
            ),
            name: 'Admin & Players',
          },
        ]}
      />
    </div>
  );
};
