import { getMint } from '@solana/spl-token';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { AdminCard, Field } from './admin-card';
import { useAdminAction } from './use-admin-action';

import { Input } from '@/components/admin/components/ui/input.tsx';
import { Button } from '@/components/ui/button';
import { getTokensConfig } from '@/constants/tokens';
import { useCasinoClient, useTokenConfig } from '@/hooks/useCasino';
import { useTokensBalances } from '@/hooks/useTokensBalances';
import {
  formatUnits,
  parseUnits,
  shortenAddress,
  useAccount,
} from '@/lib/web3';

const TokenAdmin = ({
  mint,
  symbol,
  decimals,
}: {
  mint: string;
  symbol: string;
  decimals: number;
}) => {
  const client = useCasinoClient();
  const { publicKey } = useAccount();
  const { run, pending } = useAdminAction();
  const { data: config } = useTokenConfig(mint);

  const [enabled, setEnabled] = useState(true);
  const [minBet, setMinBet] = useState('0.1');
  const [maxBet, setMaxBet] = useState('1000');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (!config) return;
    setEnabled(config.enabled);
    setMinBet(formatUnits(BigInt(config.minBet.toString()), decimals));
    setMaxBet(formatUnits(BigInt(config.maxBet.toString()), decimals));
  }, [config, decimals]);

  const key = useMemo(() => new PublicKey(mint), [mint]);
  const fmt = (v: { toString(): string } | bigint) =>
    formatUnits(BigInt(v.toString()), decimals);
  const free = config
    ? config.vaultBalance -
      BigInt(config.locked.toString()) -
      BigInt(config.referralOwed.toString())
    : 0n;

  return (
    <AdminCard title={`${symbol} · ${shortenAddress(mint)}`}>
      {config ? (
        <div className="grid grid-cols-2 gap-x-4 text-sm">
          <span>Vault</span>
          <span>{fmt(config.vaultBalance)}</span>
          <span>Reserved for pending bets</span>
          <span>{fmt(config.locked)}</span>
          <span>Owed to referrers</span>
          <span>{fmt(config.referralOwed)}</span>
          <span>Free liquidity</span>
          <span>{formatUnits(free > 0n ? free : 0n, decimals)}</span>
          <span>Total wagered</span>
          <span>{fmt(config.totalWagered)}</span>
          <span>Total paid out</span>
          <span>{fmt(config.totalPaidOut)}</span>
          <span>Fees</span>
          <span>{fmt(config.totalFees)}</span>
          <span>Bets settled</span>
          <span>{config.betsSettled.toString()}</span>
        </div>
      ) : (
        <div className="text-sm text-[#8C98A9]">
          Not configured on-chain yet.
        </div>
      )}

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        Accept bets in this token
      </label>
      <Field label="Min bet">
        <Input value={minBet} onChange={(e) => setMinBet(e.target.value)} />
      </Field>
      <Field label="Max bet">
        <Input value={maxBet} onChange={(e) => setMaxBet(e.target.value)} />
      </Field>
      <Button
        disabled={pending}
        onClick={() =>
          void run('Configure token', async () => [
            await client.configureToken(publicKey!, key, {
              enabled,
              minBet: parseUnits(minBet, decimals),
              maxBet: parseUnits(maxBet, decimals),
            }),
          ])
        }
      >
        {config ? 'Save limits' : 'Add token'}
      </Button>

      {config && (
        <>
          <Field label="Amount">
            <Input
              value={amount}
              placeholder="0.0"
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <div className="flex gap-3">
            <Button
              disabled={pending || !amount}
              onClick={() =>
                void run('Deposit liquidity', () =>
                  client.depositLiquidity(
                    publicKey!,
                    key,
                    parseUnits(amount, decimals),
                  ),
                )
              }
            >
              Deposit
            </Button>
            <Button
              disabled={pending || !amount}
              onClick={() =>
                void run('Withdraw liquidity', () =>
                  client.withdrawLiquidity(
                    publicKey!,
                    key,
                    parseUnits(amount, decimals),
                  ),
                )
              }
            >
              Withdraw
            </Button>
          </div>
        </>
      )}
    </AdminCard>
  );
};

/** Reads a mint's decimals from the chain. */
const useMintDecimals = (mint: string | null) => {
  const { connection } = useConnection();
  const client = useCasinoClient();
  return useQuery({
    queryKey: ['mint-decimals', mint],
    enabled: !!mint,
    queryFn: async () => {
      const key = new PublicKey(mint!);
      const program = await client.tokenProgramOf(key);
      return (await getMint(connection, key, 'confirmed', program)).decimals;
    },
  }).data;
};

/** Betting tokens: limits, house liquidity and vault accounting. */
export const Tokens = () => {
  const { tokens } = useTokensBalances();
  const [extraMint, setExtraMint] = useState('');
  const configured = getTokensConfig();

  const validExtra = useMemo(() => {
    try {
      return new PublicKey(extraMint.trim()).toBase58();
    } catch {
      return null;
    }
  }, [extraMint]);
  const extraDecimals = useMintDecimals(validExtra);

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {configured.map(({ address, symbol }) => (
          <TokenAdmin
            key={address}
            mint={address}
            symbol={symbol}
            decimals={tokens.find((t) => t.address === address)?.decimals ?? 6}
          />
        ))}
        {validExtra &&
          extraDecimals !== undefined &&
          !configured.some((t) => t.address === validExtra) && (
            <TokenAdmin
              mint={validExtra}
              symbol="New token"
              decimals={extraDecimals}
            />
          )}
      </div>
      <AdminCard title="Another token">
        <Field label="Mint address (add it to VITE_TOKENS to offer it in the app)">
          <Input
            value={extraMint}
            onChange={(e) => setExtraMint(e.target.value)}
          />
        </Field>
      </AdminCard>
    </div>
  );
};
