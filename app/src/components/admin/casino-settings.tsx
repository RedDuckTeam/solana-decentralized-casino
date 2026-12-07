import { GAME_NAMES, GameKind, type CasinoParams } from '@casino/sdk';
import { BN } from '@coral-xyz/anchor';
import { useEffect, useState } from 'react';

import { AdminCard, Field } from './admin-card';
import { useAdminAction } from './use-admin-action';

import { Input } from '@/components/admin/components/ui/input.tsx';
import { Button } from '@/components/ui/button';
import { useCasinoClient, useCasinoConfig } from '@/hooks/useCasino';
import { useAccount } from '@/lib/web3';

const VIP_NAMES = ['Default', 'Bronze', 'Silver', 'Gold'];
const TIER_NAMES = ['Bronze', 'Silver', 'Gold'];
const GAMES = Object.values(GameKind).filter(
  (v): v is GameKind => typeof v === 'number',
);

type Form = {
  houseEdgeBps: string;
  betFeeBps: string;
  maxBetsPerRound: string;
  refundTimeoutSlots: string;
  maxExposureBps: string;
  vipFeeDiscountBps: string[];
  referralTierRebateBps: string[];
  disabledGames: number;
  paused: boolean;
};

/** Every parameter of `update_config`, in one form. Percent fields are in bps. */
export const CasinoSettings = () => {
  const { data: casino } = useCasinoConfig();
  const client = useCasinoClient();
  const { publicKey } = useAccount();
  const { run, pending } = useAdminAction();
  const [form, setForm] = useState<Form | null>(null);

  useEffect(() => {
    if (!casino) return;
    setForm({
      houseEdgeBps: String(casino.houseEdgeBps),
      betFeeBps: String(casino.betFeeBps),
      maxBetsPerRound: String(casino.maxBetsPerRound),
      refundTimeoutSlots: casino.refundTimeoutSlots.toString(),
      maxExposureBps: String(casino.maxExposureBps),
      vipFeeDiscountBps: casino.vipFeeDiscountBps.map(String),
      referralTierRebateBps: casino.referralTierRebateBps.map(String),
      disabledGames: casino.disabledGames,
      paused: casino.paused,
    });
  }, [casino]);

  if (!form) return <div>Loading…</div>;

  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });

  const save = () =>
    run('Update config', async () => {
      const params: CasinoParams = {
        houseEdgeBps: Number(form.houseEdgeBps),
        betFeeBps: Number(form.betFeeBps),
        maxBetsPerRound: Number(form.maxBetsPerRound),
        refundTimeoutSlots: new BN(form.refundTimeoutSlots),
        maxExposureBps: Number(form.maxExposureBps),
        vipFeeDiscountBps: form.vipFeeDiscountBps.map(Number),
        referralTierRebateBps: form.referralTierRebateBps.map(Number),
        disabledGames: form.disabledGames,
        paused: form.paused,
      };
      return [await client.updateConfig(publicKey!, params)];
    });

  const numberInput = (key: keyof Form, label: string) => (
    <Field label={label}>
      <Input
        type="number"
        min={0}
        value={form[key] as string}
        onChange={(e) => set({ [key]: e.target.value } as Partial<Form>)}
      />
    </Field>
  );

  return (
    <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
      <AdminCard title="Economics">
        {numberInput('houseEdgeBps', 'House edge, bps (100 = 1%, max 1000)')}
        {numberInput('betFeeBps', 'Bet fee, bps (max 1000)')}
        {numberInput(
          'maxExposureBps',
          'Max payout of one bet, bps of free liquidity (max 5000)',
        )}
        {numberInput('maxBetsPerRound', 'Max rounds per auto-bet (1–100)')}
        {numberInput(
          'refundTimeoutSlots',
          'Refund timeout, slots (≥150, ~0.4 s each)',
        )}
      </AdminCard>

      <AdminCard title="VIP fee discounts and referral rebates">
        {VIP_NAMES.map((name, i) => (
          <Field key={name} label={`${name} VIP: fee discount, bps`}>
            <Input
              type="number"
              value={form.vipFeeDiscountBps[i]}
              onChange={(e) => {
                const next = [...form.vipFeeDiscountBps];
                next[i] = e.target.value;
                set({ vipFeeDiscountBps: next });
              }}
            />
          </Field>
        ))}
        {TIER_NAMES.map((name, i) => (
          <Field key={name} label={`${name} referrer: share of the fee, bps`}>
            <Input
              type="number"
              value={form.referralTierRebateBps[i]}
              onChange={(e) => {
                const next = [...form.referralTierRebateBps];
                next[i] = e.target.value;
                set({ referralTierRebateBps: next });
              }}
            />
          </Field>
        ))}
      </AdminCard>

      <AdminCard title="Games">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.paused}
            onChange={(e) => set({ paused: e.target.checked })}
          />
          Pause all betting (settlement and refunds keep working)
        </label>
        <div className="grid grid-cols-2 gap-2">
          {GAMES.map((kind) => {
            const enabled = (form.disabledGames & (1 << kind)) === 0;
            return (
              <label key={kind} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() =>
                    set({ disabledGames: form.disabledGames ^ (1 << kind) })
                  }
                />
                {GAME_NAMES[kind]}
              </label>
            );
          })}
        </div>
      </AdminCard>

      <div className="flex items-end">
        <Button disabled={pending} onClick={() => void save()}>
          Save settings
        </Button>
      </div>
    </div>
  );
};
