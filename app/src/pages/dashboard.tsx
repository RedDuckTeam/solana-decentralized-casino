import { GAME_NAMES, gameKindOf, type BetSettledEvent } from '@casino/sdk';
import { useQuery } from '@tanstack/react-query';
import { type FC, Fragment, type JSX, useMemo } from 'react';

import SvgLoader from '@/components/ui/svg/spinning-circles.svg';
import { useCasinoClient } from '@/hooks/useCasino';
import { useTokensBalances } from '@/hooks/useTokensBalances';
import { formatUnits, shortenAddress, useAccount } from '@/lib/web3';

/** Per-player stats, computed from the player's on-chain bet history. */
export const DashboardPage = () => {
  const { publicKey } = useAccount();
  const client = useCasinoClient();
  const { tokens } = useTokensBalances();

  const {
    data: events,
    isLoading: isDashboardLoading,
    error,
  } = useQuery({
    queryKey: ['dashboard', publicKey?.toBase58()],
    enabled: !!publicKey,
    queryFn: () => client.fetchRecentEvents({ player: publicKey!, limit: 200 }),
  });

  const settled = useMemo(
    () =>
      (events ?? [])
        .filter((e) => e.name === 'betSettled')
        .map((e) => ({
          ...(e.data as BetSettledEvent),
          signature: e.signature,
          blockTime: e.blockTime,
        })),
    [events],
  );

  const tokenOf = (mint: string) => tokens.find((t) => t.address === mint);

  if (error) {
    return (
      <div className="grid grid-cols-1 p-4">
        <div className="mx-auto">Error</div>
      </div>
    );
  }

  const profits = new Map<string, bigint>();
  const counts = new Map<string, number>();
  for (const bet of settled) {
    const mint = bet.mint.toBase58();
    const staked =
      BigInt(bet.amount.toString()) * BigInt(bet.count) +
      BigInt(bet.fee.toString());
    profits.set(
      mint,
      (profits.get(mint) ?? 0n) + BigInt(bet.totalPayout.toString()) - staked,
    );
    const name = GAME_NAMES[gameKindOf(bet.game)];
    counts.set(name, (counts.get(name) ?? 0) + bet.count);
  }

  const gameProfitsElements = Array.from(profits.entries()).map(
    ([mint, profit]) => {
      const token = tokenOf(mint);
      return (
        <div key={mint} className="flex flex-row items-center justify-between">
          <div className="flex flex-row items-center gap-2">
            <div className="h-[10px] w-[10px] rounded-full bg-[#FFC300]" />
            <div>{token?.symbol ?? shortenAddress(mint)}</div>
          </div>
          <div>{formatUnits(profit, token?.decimals ?? 6)}</div>
        </div>
      );
    },
  );

  const gameSummariesElements = Array.from(counts.entries()).map(
    ([name, counter]) => (
      <Fragment key={name}>
        <div className="flex flex-row items-center gap-2">
          <div className="h-[10px] w-[10px] rounded-full bg-[#FFC300]" />
          <div>{name}</div>
        </div>
        <div className="flex flex-row">
          <div>{counter}</div>
        </div>
      </Fragment>
    ),
  );

  const gameHistoriesElements = settled.map((bet) => {
    const formattedDate = new Intl.DateTimeFormat('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date((bet.blockTime ?? 0) * 1000));
    const token = tokenOf(bet.mint.toBase58());
    const decimals = token?.decimals ?? 6;
    const bet_ = BigInt(bet.amount.toString()) * BigInt(bet.count);
    const win = BigInt(bet.totalPayout.toString());

    return (
      <div
        key={bet.signature}
        className="grid grid-cols-5 border-b-[1px] border-[#1C1A24] pb-2 pt-4"
      >
        <div>{GAME_NAMES[gameKindOf(bet.game)]}</div>
        <div>{token?.symbol ?? shortenAddress(bet.mint.toBase58())}</div>
        <div>{formatUnits(bet_, decimals)}</div>
        <div>{win > 0n ? formatUnits(win, decimals) : '-'}</div>
        <div>{formattedDate}</div>
      </div>
    );
  });

  const Loading: FC<{
    isLoading: boolean;
    children: JSX.Element[] | undefined;
  }> = ({ children, isLoading }) => {
    if (isLoading) {
      return (
        <div className="flex justify-center pb-2">
          <img className="h-8 w-auto" src={SvgLoader} alt="loader" />
        </div>
      );
    }

    if (!children?.length) {
      return <Fragment>Empty</Fragment>;
    }

    return <Fragment>{children}</Fragment>;
  };

  return (
    <div className="grid grid-cols-1 gap-8 px-4 py-8 lg:px-20 lg:py-8">
      <div className="text-[32px] font-semibold">Dashboard</div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6 rounded-[32px] bg-[#020107A3] p-6">
          <div className="text-[18px] font-semibold">Profit</div>
          <div>
            <div className="text-[#939393]">Tokens</div>
            <Loading
              isLoading={isDashboardLoading}
              children={gameProfitsElements}
            />
          </div>
          {/*<hr />*/}
          {/*<div className="grid grid-cols-1">*/}
          {/*  <div>*/}
          {/*    <div className="text-[#939393]">Dollars (summary)</div>*/}
          {/*    <div>-</div>*/}
          {/*  </div>*/}
          {/*</div>*/}
        </div>
        <div className="flex flex-col gap-6 rounded-[32px] bg-[#020107A3] p-6">
          <div className="text-[18px] font-semibold">Game summary</div>
          <div className="grid grid-cols-2 gap-x-4">
            <div className="text-[#939393]">Game</div>
            <div className="text-[#939393]">Spin</div>
            <Loading
              isLoading={isDashboardLoading}
              children={gameSummariesElements}
            />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-6 rounded-[32px] bg-[#020107A3] p-6">
        <div>History</div>
        <div className="overflow-x-scroll lg:overflow-visible">
          <div className="min-w-[1000px] lg:min-w-fit">
            <div className="grid grid-cols-5">
              <div>Game</div>
              <div>Asset</div>
              <div>Bet</div>
              <div>Win</div>
              <div>Date</div>
            </div>
            <Loading
              isLoading={isDashboardLoading}
              children={gameHistoriesElements}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
