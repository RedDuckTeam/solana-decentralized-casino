import { BN } from '@coral-xyz/anchor';
import { sha256 } from '@noble/hashes/sha256';

import { BPS } from './constants';

/** Numeric game ids, identical to `GameKind` in the program. */
export enum GameKind {
  Coinflip = 0,
  Dice = 1,
  Limbo = 2,
  BlastOff = 3,
  Slide = 4,
  RockPaperScissors = 5,
  Roulette = 6,
  Wheel = 7,
  Plinko = 8,
  Slots = 9,
}

export const GAME_NAMES: Record<GameKind, string> = {
  [GameKind.Coinflip]: 'Coinflip',
  [GameKind.Dice]: 'Dice',
  [GameKind.Limbo]: 'Limbo',
  [GameKind.BlastOff]: 'Blast Off',
  [GameKind.Slide]: 'Slide',
  [GameKind.RockPaperScissors]: 'Rock Paper Scissors',
  [GameKind.Roulette]: 'Roulette',
  [GameKind.Wheel]: 'Wheel',
  [GameKind.Plinko]: 'Plinko',
  [GameKind.Slots]: 'Slots',
};

/** A bet in the shape the Anchor client expects (`GameBet` in the IDL). */
export type GameBet =
  | { coinflip: { side: number } }
  | { dice: { target: number; over: boolean } }
  | { limbo: { target: number } }
  | { blastOff: { target: number } }
  | { slide: { target: number } }
  | { rockPaperScissors: { choice: number } }
  | { roulette: { stakes: BN[] } }
  | { wheel: { risk: number } }
  | { plinko: { rows: number; risk: number } }
  | { slots: Record<string, never> };

const VARIANT_KIND: Record<string, GameKind> = {
  coinflip: GameKind.Coinflip,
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

export const gameKindOf = (bet: object): GameKind => {
  const key = Object.keys(bet)[0];
  const kind = VARIANT_KIND[key];
  if (kind === undefined) throw new Error(`Unknown game variant: ${key}`);
  return kind;
};

/** Builders for every bet type. */
export const Bets = {
  coinflip: (side: 0 | 1): GameBet => ({ coinflip: { side } }),
  /** `target` is the roll threshold in hundredths (5000 = 50.00). */
  dice: (target: number, over: boolean): GameBet => ({ dice: { target, over } }),
  /** `target` is the multiplier in bps (20000 = 2x). */
  limbo: (target: number): GameBet => ({ limbo: { target } }),
  blastOff: (target: number): GameBet => ({ blastOff: { target } }),
  slide: (target: number): GameBet => ({ slide: { target } }),
  rockPaperScissors: (choice: 0 | 1 | 2): GameBet => ({
    rockPaperScissors: { choice },
  }),
  /** `stakes[n]` is the amount (base units) placed on number `n`. */
  roulette: (stakes: (bigint | BN | number)[]): GameBet => {
    if (stakes.length !== ROULETTE_NUMBERS) {
      throw new Error(`Roulette needs ${ROULETTE_NUMBERS} stakes`);
    }
    return { roulette: { stakes: stakes.map((s) => new BN(s.toString())) } };
  },
  wheel: (risk: WheelRisk): GameBet => ({ wheel: { risk } }),
  plinko: (rows: PlinkoRows, risk: PlinkoRisk): GameBet => ({
    plinko: { rows, risk },
  }),
  slots: (): GameBet => ({ slots: {} }),
};

// ---------------------------------------------------------------------------
// Rules mirrored from programs/casino/src/constants.rs
// ---------------------------------------------------------------------------

export const DICE_OUTCOMES = 10_000;
export const DICE_MIN_WIN_OUTCOMES = 200;
export const DICE_MAX_WIN_OUTCOMES = 9_800;
export const MULTIPLIER_MIN_TARGET_BPS = 10_100;
export const MULTIPLIER_MAX_TARGET_BPS = 1_000_000;
export const ROULETTE_NUMBERS = 37;
export const ROULETTE_STRAIGHT_PAYOUT = 36;
export const SLOTS_NO_WIN = 255;

export enum WheelRisk {
  Low = 0,
  Medium = 1,
  High = 2,
}

export const WHEEL_PAYOUTS: number[][] = [
  [5_000, 12_000, 5_000, 15_000, 5_000, 12_000, 5_000, 15_000, 5_000, 12_000, 5_000, 15_000, 5_000, 12_000, 15_000, 5_000, 12_000, 15_000],
  [0, 30_000, 0, 15_000, 0, 20_000, 0, 15_000, 0, 15_000, 0, 30_000, 0, 15_000, 0, 20_000, 0, 15_000],
  [0, 0, 0, 0, 0, 0, 0, 0, 175_000, 0, 0, 0, 0, 0, 0, 0, 0, 0],
];

export type PlinkoRows = 8 | 10 | 12 | 14 | 16;
export const PLINKO_ROWS: PlinkoRows[] = [8, 10, 12, 14, 16];

export enum PlinkoRisk {
  Low = 0,
  Medium = 1,
  High = 2,
  ExtraHigh = 3,
}

export const PLINKO_PAYOUTS: number[][][] = [
  [
    [54000, 20000, 12000, 9000, 5000, 9000, 12000, 20000, 54000],
    [90000, 27000, 14000, 11000, 10000, 4000, 10000, 11000, 14000, 27000, 90000],
    [90000, 30000, 15000, 14000, 11000, 10000, 4000, 10000, 11000, 14000, 15000, 30000, 90000],
    [70000, 41000, 17000, 14000, 12000, 11000, 9000, 6000, 9000, 11000, 12000, 14000, 17000, 41000, 70000],
    [150000, 90000, 24000, 16000, 14000, 12000, 11000, 9000, 5000, 9000, 11000, 12000, 14000, 16000, 24000, 90000, 150000],
  ],
  [
    [129000, 29000, 14000, 6000, 4000, 6000, 14000, 29000, 129000],
    [220000, 49000, 19000, 13000, 6000, 4000, 6000, 13000, 19000, 49000, 220000],
    [340000, 130000, 40000, 18000, 12000, 5000, 3000, 5000, 12000, 18000, 40000, 130000, 340000],
    [590000, 140000, 73000, 42000, 18000, 8000, 5000, 3000, 5000, 8000, 18000, 42000, 73000, 140000, 590000],
    [1110000, 440000, 81000, 45000, 31000, 16000, 10000, 4000, 3000, 4000, 10000, 16000, 31000, 45000, 81000, 440000, 1110000],
  ],
  [
    [295000, 38000, 14000, 3000, 2000, 3000, 14000, 38000, 295000],
    [750000, 100000, 29000, 8000, 3000, 2000, 3000, 8000, 29000, 100000, 750000],
    [1650000, 250000, 80000, 21000, 6000, 2000, 2000, 2000, 6000, 21000, 80000, 250000, 1650000],
    [2150000, 630000, 160000, 51000, 17000, 3000, 2000, 2000, 2000, 3000, 17000, 51000, 160000, 630000, 2150000],
    [3230000, 1400000, 250000, 80000, 40000, 19000, 2000, 2000, 2000, 2000, 2000, 19000, 40000, 80000, 250000, 1400000, 3230000],
  ],
  [
    [590000, 41000, 4000, 2000, 1000, 2000, 4000, 41000, 590000],
    [1500000, 160000, 12000, 4000, 2000, 1000, 2000, 4000, 12000, 160000, 1500000],
    [2800000, 560000, 62000, 12000, 3000, 1000, 1000, 1000, 3000, 12000, 62000, 560000, 2800000],
    [3500000, 1260000, 80000, 40000, 12000, 3000, 2000, 2000, 2000, 3000, 12000, 40000, 80000, 1260000, 3500000],
    [4000000, 2800000, 110000, 70000, 50000, 11000, 2000, 2000, 1000, 2000, 2000, 11000, 50000, 70000, 110000, 2800000, 4000000],
  ],
];

export const plinkoPayouts = (rows: PlinkoRows, risk: PlinkoRisk) =>
  PLINKO_PAYOUTS[risk][PLINKO_ROWS.indexOf(rows)];

/** Cumulative thresholds out of 100_000 and payouts (bps), by combination index. */
export const SLOTS_THRESHOLDS = [1, 6, 16, 31, 51, 71, 91, 121, 161, 261, 461, 761, 1_361, 3_361, 9_361, 15_361, 21_361, 31_361];
export const SLOTS_PAYOUTS = [5_000_000, 2_500_000, 2_500_000, 1_250_000, 1_250_000, 1_000_000, 500_000, 500_000, 250_000, 250_000, 200_000, 50_000, 100_000, 50_000, 30_000, 20_000, 20_000, 15_000];

// ---------------------------------------------------------------------------
// Multipliers and win chances (for calculators). All multipliers in bps.
// ---------------------------------------------------------------------------

export const diceWinOutcomes = (target: number, over: boolean) =>
  over ? DICE_OUTCOMES - target : target;

export const diceMultiplierBps = (target: number, over: boolean, edgeBps: number) =>
  Math.floor(((BPS - edgeBps) * DICE_OUTCOMES) / diceWinOutcomes(target, over));

export const coinflipMultiplierBps = (edgeBps: number) => 2 * (BPS - edgeBps);
export const rpsWinMultiplierBps = (edgeBps: number) => 2 * (BPS - edgeBps);
export const rpsDrawMultiplierBps = (edgeBps: number) => BPS - edgeBps;

/** Chance (0..1) that a crash-style game reaches `targetBps`. */
export const crashWinChance = (targetBps: number, edgeBps: number) =>
  (BPS - edgeBps) / targetBps;

/** Largest multiplier (bps) a single round of `bet` can pay. Roulette returns stake-relative 36x of the largest stake. */
export const maxMultiplierBps = (bet: GameBet, edgeBps: number): number => {
  if ('coinflip' in bet) return coinflipMultiplierBps(edgeBps);
  if ('rockPaperScissors' in bet) return rpsWinMultiplierBps(edgeBps);
  if ('dice' in bet) return diceMultiplierBps(bet.dice.target, bet.dice.over, edgeBps);
  if ('limbo' in bet) return bet.limbo.target;
  if ('blastOff' in bet) return bet.blastOff.target;
  if ('slide' in bet) return bet.slide.target;
  if ('wheel' in bet) return Math.max(...WHEEL_PAYOUTS[bet.wheel.risk]);
  if ('plinko' in bet) {
    return Math.max(...plinkoPayouts(bet.plinko.rows as PlinkoRows, bet.plinko.risk));
  }
  if ('slots' in bet) return Math.max(...SLOTS_PAYOUTS);
  // roulette: depends on the stake split, see maxPayout
  return ROULETTE_STRAIGHT_PAYOUT * BPS;
};

/** Worst-case payout of one round in base units, as computed on-chain. */
export const maxPayout = (bet: GameBet, amount: bigint, edgeBps: number): bigint => {
  if ('roulette' in bet) {
    const max = bet.roulette.stakes.reduce(
      (m, s) => (BigInt(s.toString()) > m ? BigInt(s.toString()) : m),
      0n,
    );
    return max * BigInt(ROULETTE_STRAIGHT_PAYOUT);
  }
  return (amount * BigInt(maxMultiplierBps(bet, edgeBps))) / BigInt(BPS);
};

/** Fee in base units for `stakes` given the VIP-adjusted fee bps. */
export const betFee = (stakes: bigint, feeBps: number) =>
  (stakes * BigInt(feeBps)) / BigInt(BPS);

// ---------------------------------------------------------------------------
// Off-chain verification: recompute a settled bet from the VRF output
// ---------------------------------------------------------------------------

/** Random word of round `index`: first 8 bytes (LE) of sha256(randomness || index). */
export const roundWord = (randomness: Uint8Array, index: number): bigint => {
  const input = new Uint8Array(randomness.length + 1);
  input.set(randomness);
  input[randomness.length] = index;
  const hash = sha256(input);
  return new DataView(hash.buffer, hash.byteOffset, 8).getBigUint64(0, true);
};

const CRASH_RESOLUTION = 1_000_000n;
const B = BigInt(BPS);

export const crashPointBps = (word: bigint, edgeBps: number): bigint =>
  ((B - BigInt(edgeBps)) * CRASH_RESOLUTION) / ((word % CRASH_RESOLUTION) + 1n);

export interface ResolvedRound {
  outcome: bigint;
  payout: bigint;
}

/** Mirrors `GameBet::resolve` in the program. */
export const resolveRound = (
  bet: GameBet,
  amount: bigint,
  edgeBps: number,
  word: bigint,
): ResolvedRound => {
  const edge = B - BigInt(edgeBps);
  if ('coinflip' in bet) {
    const outcome = word % 2n;
    return { outcome, payout: outcome === BigInt(bet.coinflip.side) ? (amount * 2n * edge) / B : 0n };
  }
  if ('dice' in bet) {
    const roll = word % BigInt(DICE_OUTCOMES);
    const target = BigInt(bet.dice.target);
    const won = bet.dice.over ? roll >= target : roll < target;
    const win = BigInt(diceWinOutcomes(bet.dice.target, bet.dice.over));
    return { outcome: roll, payout: won ? (amount * edge * BigInt(DICE_OUTCOMES)) / (B * win) : 0n };
  }
  if ('limbo' in bet || 'blastOff' in bet || 'slide' in bet) {
    const target = BigInt(
      'limbo' in bet ? bet.limbo.target : 'blastOff' in bet ? bet.blastOff.target : bet.slide.target,
    );
    const crash = crashPointBps(word, edgeBps);
    return { outcome: crash, payout: crash >= target ? (amount * target) / B : 0n };
  }
  if ('rockPaperScissors' in bet) {
    const house = word % 3n;
    const choice = BigInt(bet.rockPaperScissors.choice);
    let payout = 0n;
    if (house === choice) payout = (amount * edge) / B;
    else if ((choice + 3n - house) % 3n === 1n) payout = (amount * 2n * edge) / B;
    return { outcome: house, payout };
  }
  if ('roulette' in bet) {
    const n = Number(word % BigInt(ROULETTE_NUMBERS));
    return {
      outcome: BigInt(n),
      payout: BigInt(bet.roulette.stakes[n].toString()) * BigInt(ROULETTE_STRAIGHT_PAYOUT),
    };
  }
  if ('wheel' in bet) {
    const segment = Number(word % BigInt(WHEEL_PAYOUTS[0].length));
    return { outcome: BigInt(segment), payout: (amount * BigInt(WHEEL_PAYOUTS[bet.wheel.risk][segment])) / B };
  }
  if ('plinko' in bet) {
    const mask = (1n << BigInt(bet.plinko.rows)) - 1n;
    let bits = word & mask;
    let bucket = 0;
    while (bits) {
      bucket += Number(bits & 1n);
      bits >>= 1n;
    }
    const table = plinkoPayouts(bet.plinko.rows as PlinkoRows, bet.plinko.risk);
    return { outcome: BigInt(bucket), payout: (amount * BigInt(table[bucket])) / B };
  }
  // slots
  const roll = (word % 100_000n) + 1n;
  const i = SLOTS_THRESHOLDS.findIndex((t) => roll <= BigInt(t));
  return i === -1
    ? { outcome: BigInt(SLOTS_NO_WIN), payout: 0n }
    : { outcome: BigInt(i), payout: (amount * BigInt(SLOTS_PAYOUTS[i])) / B };
};
