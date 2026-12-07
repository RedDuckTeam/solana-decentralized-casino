import { RouterProvider } from 'react-router-dom';

import { Toaster } from './components/ui/toaster.tsx';
import { BetEventsProvider } from './providers/bet-events-provider.tsx';
import { QueryProvider } from './providers/query-provider.tsx';
import { SolanaProvider } from './providers/solana-provider.tsx';
import { TokensProvider } from './providers/tokens-provider.tsx';
import { router } from './router/index.tsx';

export const App = () => {
  return (
    <SolanaProvider>
      <QueryProvider>
        <TokensProvider>
          <BetEventsProvider>
            <RouterProvider router={router} />
            <Toaster />
          </BetEventsProvider>
        </TokensProvider>
      </QueryProvider>
    </SolanaProvider>
  );
};
