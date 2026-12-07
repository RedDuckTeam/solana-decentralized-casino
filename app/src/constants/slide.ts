import { type GameInfoConfig } from '@/components/game-layout/game-info';
import SlideSvg from '@/components/ui/svg/slide.svg';
import { SOLANA_HOW_TO_PLAY } from '@/constants/how-to-play';

export const slideInfoConfig: GameInfoConfig = {
  title: 'Slide',
  description: [
    'Choose Your Bet Amount: Select the amount you wish to bet by clicking on the corresponding value.',
    'Select your payout multiplier: Review the available payout multipliers displayed on the screen. Each multiplier represents a different level of risk and potential reward.',
    'Place your target: Select your desired target value. Higher targets may offer higher potential rewards but also come with increased risk.\n',
    'Release the slider: Once your bets and target are placed, release the slider to start the game. Watch as it moves along the track, aiming to land on the desired multiplier.\n',
    'Collect your winnings: If the slider stops on your selected multiplier or higher, you win the target value multiplied by your bet amount! Your winnings will be automatically added to your account balance.\n',
    'Enjoy Responsibly: Remember to gamble responsibly and set limits for yourself to ensure a fun and enjoyable gaming experience.\n',
  ],
  image: SlideSvg,
  imageAlt: 'rock-paper-scissors-icon',
  imagePadding: true,
  howToPlaySteps: SOLANA_HOW_TO_PLAY,
};

export const MIN_TARGET_COEFFICIENT = 1.1;
export const MAX_TARGET_COEFFICIENT = 100;
