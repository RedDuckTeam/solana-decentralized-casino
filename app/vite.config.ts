import { sentryVitePlugin } from '@sentry/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import * as path from 'node:path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    build: {
      sourcemap: env.NODE_ENV === 'production',
      rollupOptions: {
        output: {
          manualChunks: {
            solana: [
              '@solana/web3.js',
              '@solana/spl-token',
              '@coral-xyz/anchor',
            ],
            wallet: [
              '@solana/wallet-adapter-base',
              '@solana/wallet-adapter-react',
              '@solana/wallet-adapter-react-ui',
            ],
          },
        },
      },
    },
    plugins: [
      react(),
      // Sentry source-map upload only runs when a token is provided
      ...(env.SENTRY_AUTH_TOKEN
        ? [
            sentryVitePlugin({
              org: env.SENTRY_ORG,
              project: env.SENTRY_PROJECT,
              authToken: env.SENTRY_AUTH_TOKEN,
            }),
          ]
        : []),
    ],
    // Some Solana dependencies reference Node's `global`.
    define: { global: 'globalThis' },
    optimizeDeps: { include: ['buffer'] },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  };
});
