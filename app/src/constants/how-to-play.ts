import { type GameInfoConfig } from '@/components/game-layout/game-info';

/** Wallet setup steps shared by every game. */
export const SOLANA_HOW_TO_PLAY: GameInfoConfig['howToPlaySteps'] = [
  {
    title: 'Setting up your wallet:',
    instructions: [
      'Install a Solana wallet such as Phantom, Solflare or Backpack.',
      'Click "Connect Wallet" and pick your wallet.',
      'Fund it with one of the betting tokens and a little SOL for network fees.',
    ],
  },
  {
    title: 'Placing a bet:',
    instructions: [
      'Confirm the bet transaction in your wallet. There is no separate approval step on Solana.',
      'The result is drawn by ORAO VRF, a verifiable random function, within a few seconds.',
      'Winnings are paid to your wallet as soon as the bet settles.',
    ],
  },
];
