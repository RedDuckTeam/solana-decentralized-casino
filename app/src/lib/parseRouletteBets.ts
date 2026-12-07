import {
  blackNumbers,
  botNumbers,
  evenNumbers,
  midNumbers,
  oddNumbers,
  redNumbers,
  topNumbers,
} from '@/constants/roulette-numbers';
import { type FixedLengthArray } from '@/types/fixedLengthArray';
import { type ChipValue } from '@/types/roulette';

const chipValueMap: Record<ChipValue, number> = {
  '1': 1,
  '10': 10,
  '100': 100,
  '1k': 1000,
  '10k': 10000,
  '100k': 100000,
  '1m': 1000000,
  '10m': 10000000,
  '100m': 100000000,
};

/** Value of a chip in base units of a token with `decimals`. */
export const chipValueUnits = (chip: ChipValue, decimals: number): bigint =>
  BigInt(chipValueMap[chip]) * 10n ** BigInt(decimals);

function formatBetValue(value: number): string {
  const format = (num: number, unit: string) => {
    const rounded = Math.floor(num * 10) / 10;
    return rounded % 1 === 0
      ? `${rounded.toFixed(0)}${unit}`
      : `${rounded.toFixed(1)}${unit}`;
  };

  if (value < 1000) {
    return value.toString();
  } else if (value < 1000000) {
    return format(value / 1000, 'k');
  } else {
    return format(value / 1000000, 'm');
  }
}

export function formatTotalBet(chips: ChipValue[]): string {
  const total = chips.reduce((acc, chip) => acc + chipValueMap[chip], 0);
  return formatBetValue(total);
}

/**
 * Spreads the chips of every table bet over the numbers it covers and
 * returns the stake on each of the 37 numbers, in base units.
 */
export const parseRouletteBets = (
  bets: Map<string, ChipValue[]>,
  decimals: number,
): FixedLengthArray<bigint, 37> => {
  const result = Array.from({ length: 37 }).fill(0n) as FixedLengthArray<
    bigint,
    37
  >;

  const modifyRouletteBets = (values: ChipValue[], target: string[]) => {
    const total = values.reduce(
      (res, v) => (res += chipValueUnits(v, decimals)),
      0n,
    );
    const divider = BigInt(target.length);
    const resultValue = total / divider;

    target.forEach((val) => {
      result[Number(val)] += resultValue;
    });
  };

  for (const [key, values] of bets) {
    if (key == 'red') {
      modifyRouletteBets(values, redNumbers);
      continue;
    }
    if (key == 'black') {
      modifyRouletteBets(values, blackNumbers);
      continue;
    }
    if (key == 'ctop') {
      modifyRouletteBets(values, topNumbers);
      continue;
    }
    if (key == 'cmid') {
      modifyRouletteBets(values, midNumbers);
      continue;
    }
    if (key == 'cbot') {
      modifyRouletteBets(values, botNumbers);
      continue;
    }
    if (key == 'even') {
      modifyRouletteBets(values, evenNumbers);
      continue;
    }
    if (key == 'odd') {
      modifyRouletteBets(values, oddNumbers);
      continue;
    }

    const matches = key.match(/(\d+)-(\d+)/);

    if (matches) {
      const start = parseInt(matches[1], 10);
      const end = parseInt(matches[2], 10);

      const range: string[] = [];
      for (let i = start; i <= end; i++) {
        range.push(String(i));
      }

      modifyRouletteBets(values, range);
      continue;
    }

    const parsedKeys = key.split('_').map((k) => k.slice(1));
    modifyRouletteBets(values, parsedKeys);
  }

  return result;
};

export const getRoundBet = (
  bets: Map<string, ChipValue[]>,
  decimals: number,
): bigint => {
  const values = Array.from(bets.values());
  return values
    .flat()
    .reduce((res, curr) => (res += chipValueUnits(curr, decimals)), 0n);
};
