import { usePlayer } from './useCasino';

/** VIP rank of the connected player: 0 Default, 1 Bronze, 2 Silver, 3 Gold. */
export const useVip = () => {
  const { data: player } = usePlayer();
  return player?.vipRank ?? 0;
};
