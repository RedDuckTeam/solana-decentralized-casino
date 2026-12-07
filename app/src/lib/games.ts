import { GameKind } from '@casino/sdk';

export type GameName =
  | 'coinFlip'
  | 'blastOff'
  | 'dice'
  | 'limbo'
  | 'plinko'
  | 'rockPaperScissors'
  | 'roulette'
  | 'slide'
  | 'slots'
  | 'wheel';

export const GAME_KIND: Record<GameName, GameKind> = {
  coinFlip: GameKind.Coinflip,
  dice: GameKind.Dice,
  limbo: GameKind.Limbo,
  blastOff: GameKind.BlastOff,
  slide: GameKind.Slide,
  rockPaperScissors: GameKind.RockPaperScissors,
  roulette: GameKind.Roulette,
  wheel: GameKind.Wheel,
  plinko: GameKind.Plinko,
  slots: GameKind.Slots,
};
