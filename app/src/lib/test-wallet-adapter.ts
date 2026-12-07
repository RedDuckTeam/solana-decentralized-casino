import {
  BaseSignerWalletAdapter,
  WalletNotConnectedError,
  WalletReadyState,
  type WalletName,
} from '@solana/wallet-adapter-base';
import {
  Keypair,
  type PublicKey,
  type Transaction,
  type TransactionVersion,
  type VersionedTransaction,
} from '@solana/web3.js';

export const TestWalletName = 'Test Wallet' as WalletName<'Test Wallet'>;
export const TEST_WALLET_STORAGE_KEY = 'casino:test-wallet-secret';

const ICON =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PHJlY3Qgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiByeD0iOCIgZmlsbD0iIzk3NDdGRiIvPjx0ZXh0IHg9IjE2IiB5PSIyMSIgZm9udC1zaXplPSIxNCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0id2hpdGUiPlQ8L3RleHQ+PC9zdmc+';

/**
 * Development and end-to-end tests only: signs with a keypair stored in
 * localStorage, without any confirmation. Enabled by VITE_ENABLE_TEST_WALLET.
 * Never enable it in a build that real players use.
 */
export class TestWalletAdapter extends BaseSignerWalletAdapter {
  name = TestWalletName;
  url = 'https://solana.com';
  icon = ICON;
  readyState = WalletReadyState.Loadable;
  supportedTransactionVersions: ReadonlySet<TransactionVersion> = new Set([
    'legacy',
    0,
  ]);

  private keypair: Keypair | null = null;

  get publicKey(): PublicKey | null {
    return this.keypair?.publicKey ?? null;
  }

  get connecting() {
    return false;
  }

  async connect() {
    const stored = localStorage.getItem(TEST_WALLET_STORAGE_KEY);
    const keypair = stored
      ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(stored)))
      : Keypair.generate();
    if (!stored) {
      localStorage.setItem(
        TEST_WALLET_STORAGE_KEY,
        JSON.stringify(Array.from(keypair.secretKey)),
      );
    }
    this.keypair = keypair;
    this.emit('connect', keypair.publicKey);
  }

  async disconnect() {
    this.keypair = null;
    this.emit('disconnect');
  }

  async signTransaction<T extends Transaction | VersionedTransaction>(
    tx: T,
  ): Promise<T> {
    if (!this.keypair) throw new WalletNotConnectedError();
    if ('version' in tx) tx.sign([this.keypair]);
    else tx.partialSign(this.keypair);
    return tx;
  }
}
