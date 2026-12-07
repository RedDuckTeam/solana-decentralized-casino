import { PublicKey } from '@solana/web3.js';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { AdminCard, Field } from './admin-card';
import { useAdminAction } from './use-admin-action';

import { Input } from '@/components/admin/components/ui/input.tsx';
import { Button } from '@/components/ui/button';
import { useCasinoClient, useCasinoConfig } from '@/hooks/useCasino';
import { shortenAddress, useAccount } from '@/lib/web3';

const VIP_NAMES = ['Default', 'Bronze', 'Silver', 'Gold'];
const TIER_NAMES = ['Bronze', 'Silver', 'Gold'];

const parseKey = (value: string) => {
  try {
    return new PublicKey(value.trim());
  } catch {
    return null;
  }
};

export const VipAdmin = () => {
  const client = useCasinoClient();
  const { publicKey } = useAccount();
  const { run, pending } = useAdminAction();
  const [wallet, setWallet] = useState('');
  const [rank, setRank] = useState(1);
  const target = parseKey(wallet);

  return (
    <AdminCard title="Set VIP rank">
      <Field label="Player wallet">
        <Input
          value={wallet}
          onChange={(e) => setWallet(e.target.value)}
          error={wallet && !target ? 'Invalid address' : ''}
        />
      </Field>
      <select
        className="rounded-sm px-2 py-1"
        value={rank}
        onChange={(e) => setRank(Number(e.target.value))}
      >
        {VIP_NAMES.map((name, i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </select>
      <Button
        disabled={pending || !target}
        onClick={() =>
          void run('Set VIP rank', async () => [
            await client.setVipRank(publicKey!, target!, rank),
          ])
        }
      >
        Set rank
      </Button>
    </AdminCard>
  );
};

export const ReferralAdmin = () => {
  const client = useCasinoClient();
  const { publicKey } = useAccount();
  const { run, pending } = useAdminAction();
  const [code, setCode] = useState('');
  const [tier, setTier] = useState(1);

  return (
    <AdminCard title="Set referrer tier">
      <Field label="Referral code">
        <Input value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <select
        className="rounded-sm px-2 py-1"
        value={tier}
        onChange={(e) => setTier(Number(e.target.value))}
      >
        {TIER_NAMES.map((name, i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </select>
      <Button
        disabled={pending || !code}
        onClick={() =>
          void run('Set referrer tier', async () => [
            await client.setReferralTier(publicKey!, code.trim(), tier),
          ])
        }
      >
        Set tier
      </Button>
    </AdminCard>
  );
};

export const AdminTransfer = () => {
  const client = useCasinoClient();
  const { publicKey } = useAccount();
  const { data: casino } = useCasinoConfig();
  const { run, pending } = useAdminAction();
  const [next, setNext] = useState('');
  const target = parseKey(next);
  const isPending = !!publicKey && casino?.pendingAdmin?.equals(publicKey);

  return (
    <AdminCard title="Admin">
      <div className="text-sm">Current: {casino?.admin.toBase58()}</div>
      <div className="text-sm">
        Pending: {casino?.pendingAdmin?.toBase58() ?? '—'}
      </div>
      {isPending ? (
        <Button
          disabled={pending}
          onClick={() =>
            void run('Accept admin', async () => [
              await client.acceptAdmin(publicKey!),
            ])
          }
        >
          Accept admin role
        </Button>
      ) : (
        <>
          <Field label="New admin wallet (must accept from that wallet)">
            <Input
              value={next}
              onChange={(e) => setNext(e.target.value)}
              error={next && !target ? 'Invalid address' : ''}
            />
          </Field>
          <Button
            disabled={pending || !target}
            onClick={() =>
              void run('Propose admin', async () => [
                await client.proposeAdmin(publicKey!, target!),
              ])
            }
          >
            Propose
          </Button>
        </>
      )}
    </AdminCard>
  );
};

export const PlayersList = () => {
  const client = useCasinoClient();
  const { data: players, isLoading } = useQuery({
    queryKey: ['admin-players'],
    queryFn: () => client.fetchPlayers(),
  });

  return (
    <AdminCard title={`Players${players ? ` (${players.length})` : ''}`}>
      {isLoading && <div>Loading…</div>}
      <div className="grid max-h-[400px] grid-cols-3 gap-x-4 overflow-y-auto text-sm">
        <span className="text-[#8C98A9]">Wallet</span>
        <span className="text-[#8C98A9]">VIP</span>
        <span className="text-[#8C98A9]">Bets</span>
        {players?.map(({ account }) => (
          <div key={account.authority.toBase58()} className="contents">
            <span title={account.authority.toBase58()}>
              {shortenAddress(account.authority.toBase58(), 6)}
            </span>
            <span>{VIP_NAMES[account.vipRank]}</span>
            <span>{account.totalBets.toString()}</span>
          </div>
        ))}
      </div>
    </AdminCard>
  );
};
