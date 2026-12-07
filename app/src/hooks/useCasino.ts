import { CasinoClient } from '@casino/sdk';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import {
  PublicKey,
  SendTransactionError,
  Transaction,
  type TransactionInstruction,
} from '@solana/web3.js';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useAccount } from '@/lib/web3';

export const useCasinoClient = () => {
  const { connection } = useConnection();
  return useMemo(() => new CasinoClient(connection), [connection]);
};

/** Global casino config (house edge, fees, limits). */
export const useCasinoConfig = () => {
  const client = useCasinoClient();
  return useQuery({
    queryKey: ['casino-config'],
    queryFn: () => client.fetchCasino(),
    refetchInterval: 30_000,
  });
};

export const useTokenConfig = (mint: string | undefined) => {
  const client = useCasinoClient();
  return useQuery({
    queryKey: ['token-config', mint],
    queryFn: async () => {
      const key = new PublicKey(mint!);
      const [config, vault] = await Promise.all([
        client.fetchTokenConfig(key),
        client.vaultBalance(key),
      ]);
      return config ? { ...config, vaultBalance: vault } : null;
    },
    enabled: !!mint,
    refetchInterval: 15_000,
  });
};

/** On-chain state of the connected player (VIP rank, referral code). */
export const usePlayer = () => {
  const client = useCasinoClient();
  const { publicKey } = useAccount();
  return useQuery({
    queryKey: ['player', publicKey?.toBase58()],
    queryFn: () => client.fetchPlayer(publicKey!),
    enabled: !!publicKey,
    refetchInterval: 30_000,
  });
};

/** Turns RPC and Anchor errors into a short, readable message. */
export const describeError = (error: unknown): string => {
  const logs =
    error instanceof SendTransactionError
      ? error.logs
      : (error as { logs?: string[] })?.logs;
  const anchorMessage = logs
    ?.map((l) => l.match(/Error Message: (.*)$/)?.[1])
    .find(Boolean);
  if (anchorMessage) return anchorMessage;
  const message = (error as Error)?.message ?? String(error);
  if (/User rejected|rejected the request/i.test(message))
    return 'Transaction rejected in the wallet';
  if (/already in use/i.test(message))
    return 'You already have a bet in progress';
  return message.split('\n')[0];
};

/** Signs with the connected wallet, sends and waits for confirmation. */
export const useSendTransaction = () => {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();

  return useCallback(
    async (instructions: TransactionInstruction[]) => {
      if (!publicKey) throw new Error('Connect a wallet first');
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash();
      const tx = new Transaction({
        feePayer: publicKey,
        blockhash,
        lastValidBlockHeight,
      }).add(...instructions);
      const signature = await sendTransaction(tx, connection);
      const result = await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );
      if (result.value.err) {
        const details = await connection.getTransaction(signature, {
          maxSupportedTransactionVersion: 0,
          commitment: 'confirmed',
        });
        throw Object.assign(new Error('Transaction failed'), {
          logs: details?.meta?.logMessages ?? [],
        });
      }
      return signature;
    },
    [connection, publicKey, sendTransaction],
  );
};
