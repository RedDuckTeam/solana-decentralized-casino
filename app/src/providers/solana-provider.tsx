import {
  ConnectionProvider,
  WalletProvider,
} from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { type PropsWithChildren, useMemo } from 'react';

import '@solana/wallet-adapter-react-ui/styles.css';
import { RPC_URL } from '@/constants/cluster';
import { TestWalletAdapter } from '@/lib/test-wallet-adapter';

const TEST_WALLET_ENABLED = import.meta.env.VITE_ENABLE_TEST_WALLET === 'true';

/**
 * Wallets are discovered through the Wallet Standard (Phantom, Solflare,
 * Backpack and others), so no adapter list is needed.
 */
export const SolanaProvider = ({ children }: PropsWithChildren) => {
  const wallets = useMemo(
    () => (TEST_WALLET_ENABLED ? [new TestWalletAdapter()] : []),
    [],
  );
  return (
    <ConnectionProvider endpoint={RPC_URL} config={{ commitment: 'confirmed' }}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
};
