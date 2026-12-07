import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { type PublicKey } from '@solana/web3.js';

/** Formats base units as a decimal string (like viem's formatUnits). */
export const formatUnits = (value: bigint, decimals: number): string => {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = (abs % base)
    .toString()
    .padStart(decimals, '0')
    .replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
};

/** Parses a decimal string into base units (like viem's parseUnits). */
export const parseUnits = (value: string, decimals: number): bigint => {
  const trimmed = (value || '0').trim();
  if (!/^-?\d*\.?\d*$/.test(trimmed)) return 0n;
  const negative = trimmed.startsWith('-');
  const [whole = '0', fraction = ''] = trimmed.replace('-', '').split('.');
  const units =
    BigInt(whole || '0') * 10n ** BigInt(decimals) +
    BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0');
  return negative ? -units : units;
};

export const shortenAddress = (address: string, chars = 4) =>
  address.length > chars * 2 + 3
    ? `${address.slice(0, chars)}…${address.slice(-chars)}`
    : address;

export interface AccountState {
  publicKey: PublicKey | null;
  /** Base58 wallet address, when connected. */
  address: string | undefined;
  isConnected: boolean;
}

/** Connected wallet in a shape close to wagmi's `useAccount`. */
export const useAccount = (): AccountState => {
  const { publicKey, connected } = useWallet();
  return {
    publicKey,
    address: publicKey?.toBase58(),
    isConnected: connected && !!publicKey,
  };
};

/** Opens the wallet selection modal. */
export const useConnectModal = () => {
  const { setVisible } = useWalletModal();
  return { open: () => setVisible(true) };
};
