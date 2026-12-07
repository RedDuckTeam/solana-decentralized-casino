import { useContext, useEffect } from 'react';

import { TokensContext } from '@/providers/tokens-context';
import { type BetToken } from '@/types/tokens';

export const useActiveToken = () => useContext(TokensContext);

/**
 * Keeps the player's token choice when balances refresh: only the balance of
 * the selected token is updated. Picks the first token when none is selected.
 */
export const useKeepActiveToken = (tokens: BetToken[]) => {
  const { activeToken, setActiveToken } = useActiveToken();

  useEffect(() => {
    if (tokens.length === 0) return;
    const current =
      activeToken && tokens.find((t) => t.address === activeToken.address);
    if (!current) {
      setActiveToken(tokens[0]);
    } else if (
      current.balance !== activeToken.balance ||
      current.decimals !== activeToken.decimals
    ) {
      setActiveToken(current);
    }
  }, [activeToken, setActiveToken, tokens]);
};
