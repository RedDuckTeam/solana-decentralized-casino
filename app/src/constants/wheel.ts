import { WHEEL_PAYOUTS, WheelRisk as SdkWheelRisk } from '@casino/sdk';

import { type GameInfoConfig } from '@/components/game-layout/game-info';
import BananaSvg from '@/components/ui/svg/banana.svg';
import CandySvg from '@/components/ui/svg/candy.svg';
import ChocolateSvg from '@/components/ui/svg/chocolate.svg';
import DonutsSvg from '@/components/ui/svg/donuts.svg';
import SegmentBanana from '@/components/ui/svg/wheel-segment-banana.svg';
import SegmentCandy from '@/components/ui/svg/wheel-segment-candy.svg';
import SegmentChoko from '@/components/ui/svg/wheel-segment-choco.svg';
import SegmentDonut from '@/components/ui/svg/wheel-segment-donut.svg';
import { SOLANA_HOW_TO_PLAY } from '@/constants/how-to-play';

export const wheelInfoConfig: GameInfoConfig = {
  title: 'Wheel',
  description: [
    'Choose Your Bet Amount: Select the amount you wish to bet by clicking on the corresponding value.',
    'Adjust difficulty: Before spinning the wheel, adjust the difficulty level to tailor the risk according to your preference. Review the symbols on the wheel and their corresponding payout odds. Higher difficulty levels may offer higher potential rewards but also come with increased risk.',
    'Spin the wheel: Click the “Place Bet” button to set the wheel in motion. Watch as the wheel spins, and anticipation builds to see where it lands.\n',
    'Await the result: As the wheel comes to a stop, the indicator will point to one of the symbols and you win according to the corresponding payout odds.\n',
    'Claim your winnings: Your winnings will be automatically added to your account balance. You can then choose to continue playing or cash out your winnings.\n',
    'Enjoy Responsibly: Remember to gamble responsibly and set limits for yourself to ensure a fun and enjoyable gaming experience.\n',
  ],
  image: '/games/wheel.webp',
  imageAlt: 'wheel-icon',
  howToPlaySteps: SOLANA_HOW_TO_PLAY,
};

export enum WheelRisk {
  LOW = 'Low',
  MEDIUM = 'Medium',
  HIGH = 'High',
}

export enum WheelVariant {
  CANDY = 'candy',
  DONUT = 'donut',
  CHOCO = 'choco',
  BANANA = 'banana',
}

export const wheelOddsAndPayouts: Record<WheelRisk, Record<string, number>> = {
  [WheelRisk.LOW]: {
    [WheelVariant.CANDY]: 0.5,
    [WheelVariant.DONUT]: 1.2,
    [WheelVariant.CHOCO]: 1.5,
  },
  [WheelRisk.MEDIUM]: {
    [WheelVariant.CANDY]: 0,
    [WheelVariant.DONUT]: 1.5,
    [WheelVariant.CHOCO]: 2,
    [WheelVariant.BANANA]: 3,
  },
  [WheelRisk.HIGH]: {
    [WheelVariant.CANDY]: 0,
    [WheelVariant.BANANA]: 17.5,
  },
};

export const wheelVariants = {
  [WheelVariant.CANDY]: {
    id: 0,
    img: CandySvg,
    bgColor: '#F355DF',
    textColor: '#F1F1F1',
  },
  [WheelVariant.DONUT]: {
    id: 1,
    img: DonutsSvg,
    bgColor: '#161928',
    textColor: '#F1F1F1',
  },
  [WheelVariant.CHOCO]: {
    id: 2,
    img: ChocolateSvg,
    bgColor: '#FFF73E',
    textColor: '#272B3F',
  },
  [WheelVariant.BANANA]: {
    id: 3,
    img: BananaSvg,
    bgColor: '#33d774',
    textColor: '#3c4260',
  },
};

export const wheelImageMap = {
  [WheelVariant.CANDY]: SegmentCandy,
  [WheelVariant.CHOCO]: SegmentChoko,
  [WheelVariant.DONUT]: SegmentDonut,
  [WheelVariant.BANANA]: SegmentBanana,
};

/** On-chain risk index of each UI risk level. */
export const WHEEL_RISK_INDEX: Record<WheelRisk, SdkWheelRisk> = {
  [WheelRisk.LOW]: SdkWheelRisk.Low,
  [WheelRisk.MEDIUM]: SdkWheelRisk.Medium,
  [WheelRisk.HIGH]: SdkWheelRisk.High,
};

const variantFor = (risk: WheelRisk, multiplierBps: number): WheelVariant => {
  const entry = Object.entries(wheelOddsAndPayouts[risk]).find(
    ([, payout]) => Math.round(payout * 10_000) === multiplierBps,
  );
  if (!entry) throw new Error(`No wheel variant for ${multiplierBps} bps`);
  return entry[0] as WheelVariant;
};

/**
 * Segments in the same order as the program's payout table, so the outcome
 * (a segment index) maps straight onto the wheel.
 */
export const wheelData: Record<WheelRisk, WheelVariant[]> = {
  [WheelRisk.LOW]: WHEEL_PAYOUTS[SdkWheelRisk.Low].map((m) =>
    variantFor(WheelRisk.LOW, m),
  ),
  [WheelRisk.MEDIUM]: WHEEL_PAYOUTS[SdkWheelRisk.Medium].map((m) =>
    variantFor(WheelRisk.MEDIUM, m),
  ),
  [WheelRisk.HIGH]: WHEEL_PAYOUTS[SdkWheelRisk.High].map((m) =>
    variantFor(WheelRisk.HIGH, m),
  ),
};
