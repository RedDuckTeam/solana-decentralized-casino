import {
  NATIVE_MINT,
  getAssociatedTokenAddressSync,
  getMint,
} from '@solana/spl-token';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useCasinoClient } from './useCasino';

import { getTokenAssetUrl } from '@/constants/assets';
import { getTokensConfig } from '@/constants/tokens';
import { useAccount } from '@/lib/web3';
import { type BetToken } from '@/types/tokens';

type TokenBalancesResponse = {
  tokens: BetToken[];
  refreshBalances: () => Promise<void>;
};

/**
 * Balances of the configured betting tokens. For SOL the balance is native
 * SOL plus wrapped SOL, since bets wrap SOL automatically.
 */
export const useTokensBalances = (): TokenBalancesResponse => {
  const { connection } = useConnection();
  const client = useCasinoClient();
  const queryClient = useQueryClient();
  const { publicKey } = useAccount();
  const tokens = useMemo(() => getTokensConfig(), []);

  const queryKey = useMemo(
    () => ['token-balances', publicKey?.toBase58()],
    [publicKey],
  );

  const { data } = useQuery({
    queryKey,
    enabled: !!publicKey && tokens.length > 0,
    refetchInterval: 5_000,
    queryFn: async (): Promise<BetToken[]> =>
      Promise.all(
        tokens.map(async (token) => {
          const mint = new PublicKey(token.address);
          const tokenProgram = await client.tokenProgramOf(mint);
          const { decimals } = await getMint(
            connection,
            mint,
            'confirmed',
            tokenProgram,
          );
          const ata = getAssociatedTokenAddressSync(
            mint,
            publicKey!,
            false,
            tokenProgram,
          );
          const tokenBalance = await connection
            .getTokenAccountBalance(ata)
            .then((r) => BigInt(r.value.amount))
            .catch(() => 0n);
          const native = mint.equals(NATIVE_MINT)
            ? BigInt(await connection.getBalance(publicKey!))
            : 0n;
          return {
            address: token.address,
            symbol: token.symbol,
            icon: getTokenAssetUrl(token.symbol),
            balance: tokenBalance + native,
            decimals,
          };
        }),
      ),
  });

  const refreshBalances = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  return { tokens: data ?? [], refreshBalances };
};
