//! Game rules: validation, maximum payout and resolution of a single round.
//!
//! Every function here is pure, so the payout logic can be unit-tested
//! without a validator. `edge_bps` is the configurable house edge; it applies to
//! the games whose payout is derived from the win probability (Coinflip, Dice,
//! Limbo, Blast Off, Slide, Rock-Paper-Scissors). Roulette, Wheel, Plinko and
//! Slots carry their edge in the payout tables.

use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::CasinoError;

/// The bet a player places, with the parameters of its game.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum GameBet {
    /// `side`: 0 = heads, 1 = tails.
    Coinflip { side: u8 },
    /// Win if the roll (0..10_000) is below `target` (under) or at least `target` (over).
    Dice { target: u16, over: bool },
    /// Win if the generated multiplier reaches `target` (bps).
    Limbo { target: u32 },
    /// Crash-style: cash out at `target` (bps) before the rocket explodes.
    BlastOff { target: u32 },
    /// Win if the slide stops on a multiplier of at least `target` (bps).
    Slide { target: u32 },
    /// `choice`: 0 = rock, 1 = paper, 2 = scissors.
    RockPaperScissors { choice: u8 },
    /// Stake on every number of a European wheel; the round amount is their sum.
    Roulette { stakes: [u64; ROULETTE_NUMBERS] },
    /// `risk`: 0 = low, 1 = medium, 2 = high.
    Wheel { risk: u8 },
    /// `rows`: 8, 10, 12, 14 or 16. `risk`: 0 = low .. 3 = extra high.
    Plinko { rows: u8, risk: u8 },
    Slots,
}

/// Stable numeric id of a game, used for enable/disable flags and analytics.
#[repr(u8)]
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum GameKind {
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

/// Outcome of a single round.
///
/// `outcome` depends on the game: coin side, dice roll, crash multiplier (bps),
/// house choice, roulette number, wheel segment, plinko bucket or slots
/// combination index (`SLOTS_NO_WIN` when nothing hits).
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct RoundResult {
    pub outcome: u64,
    pub payout: u64,
}

fn mul_div(a: u64, b: u64, c: u64) -> u64 {
    ((a as u128 * b as u128) / c as u128) as u64
}

fn plinko_rows_index(rows: u8) -> Option<usize> {
    PLINKO_ROWS.iter().position(|r| *r == rows)
}

fn dice_win_outcomes(target: u16, over: bool) -> u64 {
    if over {
        DICE_OUTCOMES.saturating_sub(target as u64)
    } else {
        target as u64
    }
}

/// Crash point in bps for Limbo, Blast Off and Slide: `P(crash >= x) = (1 - edge) / x`.
pub fn crash_point_bps(rnd: u64, edge_bps: u16) -> u64 {
    let u = rnd % CRASH_RESOLUTION;
    mul_div(BPS - edge_bps as u64, CRASH_RESOLUTION, u + 1)
}

impl GameBet {
    pub fn kind(&self) -> GameKind {
        match self {
            GameBet::Coinflip { .. } => GameKind::Coinflip,
            GameBet::Dice { .. } => GameKind::Dice,
            GameBet::Limbo { .. } => GameKind::Limbo,
            GameBet::BlastOff { .. } => GameKind::BlastOff,
            GameBet::Slide { .. } => GameKind::Slide,
            GameBet::RockPaperScissors { .. } => GameKind::RockPaperScissors,
            GameBet::Roulette { .. } => GameKind::Roulette,
            GameBet::Wheel { .. } => GameKind::Wheel,
            GameBet::Plinko { .. } => GameKind::Plinko,
            GameBet::Slots => GameKind::Slots,
        }
    }

    /// Checks the game parameters against the per-round `amount`.
    pub fn validate(&self, amount: u64) -> Result<()> {
        let valid = match *self {
            GameBet::Coinflip { side } => side <= 1,
            GameBet::Dice { target, over } => {
                let win = dice_win_outcomes(target, over);
                (target as u64) < DICE_OUTCOMES
                    && (DICE_MIN_WIN_OUTCOMES..=DICE_MAX_WIN_OUTCOMES).contains(&win)
            }
            GameBet::Limbo { target } | GameBet::BlastOff { target } | GameBet::Slide { target } => {
                (MULTIPLIER_MIN_TARGET_BPS..=MULTIPLIER_MAX_TARGET_BPS).contains(&target)
            }
            GameBet::RockPaperScissors { choice } => choice <= 2,
            GameBet::Roulette { stakes } => {
                let mut total: u64 = 0;
                for s in stakes.iter() {
                    total = total.checked_add(*s).ok_or(CasinoError::MathOverflow)?;
                }
                total == amount
            }
            GameBet::Wheel { risk } => (risk as usize) < WHEEL_PAYOUTS.len(),
            GameBet::Plinko { rows, risk } => {
                plinko_rows_index(rows).is_some() && (risk as usize) < PLINKO_PAYOUTS.len()
            }
            GameBet::Slots => true,
        };
        require!(valid && amount > 0, CasinoError::InvalidGameParams);
        Ok(())
    }

    /// Largest payout a single round can produce. Must be called on validated params.
    pub fn max_payout(&self, amount: u64, edge_bps: u16) -> u64 {
        let edge = BPS - edge_bps as u64;
        match *self {
            GameBet::Coinflip { .. } | GameBet::RockPaperScissors { .. } => {
                mul_div(amount, 2 * edge, BPS)
            }
            GameBet::Dice { target, over } => {
                let win = dice_win_outcomes(target, over);
                mul_div(amount, edge * DICE_OUTCOMES, BPS * win)
            }
            GameBet::Limbo { target } | GameBet::BlastOff { target } | GameBet::Slide { target } => {
                mul_div(amount, target as u64, BPS)
            }
            GameBet::Roulette { stakes } => {
                stakes.iter().copied().max().unwrap_or(0) * ROULETTE_STRAIGHT_PAYOUT
            }
            GameBet::Wheel { risk } => {
                let max = WHEEL_PAYOUTS[risk as usize].iter().copied().max().unwrap_or(0);
                mul_div(amount, max as u64, BPS)
            }
            GameBet::Plinko { rows, risk } => {
                let table = PLINKO_PAYOUTS[risk as usize][plinko_rows_index(rows).unwrap_or(0)];
                let max = table.iter().copied().max().unwrap_or(0);
                mul_div(amount, max as u64, BPS)
            }
            GameBet::Slots => {
                let max = SLOTS_PAYOUTS.iter().copied().max().unwrap_or(0);
                mul_div(amount, max as u64, BPS)
            }
        }
    }

    /// Resolves one round with the random word `rnd`. Must be called on validated params.
    pub fn resolve(&self, amount: u64, edge_bps: u16, rnd: u64) -> RoundResult {
        let edge = BPS - edge_bps as u64;
        match *self {
            GameBet::Coinflip { side } => {
                let outcome = rnd % 2;
                let payout = if outcome == side as u64 {
                    mul_div(amount, 2 * edge, BPS)
                } else {
                    0
                };
                RoundResult { outcome, payout }
            }
            GameBet::Dice { target, over } => {
                let roll = rnd % DICE_OUTCOMES;
                let won = if over {
                    roll >= target as u64
                } else {
                    roll < target as u64
                };
                let payout = if won {
                    self.max_payout(amount, edge_bps)
                } else {
                    0
                };
                RoundResult { outcome: roll, payout }
            }
            GameBet::Limbo { target } | GameBet::BlastOff { target } | GameBet::Slide { target } => {
                let crash = crash_point_bps(rnd, edge_bps);
                let payout = if crash >= target as u64 {
                    mul_div(amount, target as u64, BPS)
                } else {
                    0
                };
                RoundResult { outcome: crash, payout }
            }
            GameBet::RockPaperScissors { choice } => {
                let house = rnd % 3;
                let payout = if house == choice as u64 {
                    mul_div(amount, edge, BPS)
                } else if (choice as u64 + 3 - house) % 3 == 1 {
                    mul_div(amount, 2 * edge, BPS)
                } else {
                    0
                };
                RoundResult { outcome: house, payout }
            }
            GameBet::Roulette { stakes } => {
                let number = (rnd % ROULETTE_NUMBERS as u64) as usize;
                RoundResult {
                    outcome: number as u64,
                    payout: stakes[number] * ROULETTE_STRAIGHT_PAYOUT,
                }
            }
            GameBet::Wheel { risk } => {
                let segment = (rnd % WHEEL_SEGMENTS as u64) as usize;
                let multiplier = WHEEL_PAYOUTS[risk as usize][segment] as u64;
                RoundResult {
                    outcome: segment as u64,
                    payout: mul_div(amount, multiplier, BPS),
                }
            }
            GameBet::Plinko { rows, risk } => {
                let mask = (1u64 << rows) - 1;
                let bucket = (rnd & mask).count_ones() as usize;
                let table = PLINKO_PAYOUTS[risk as usize][plinko_rows_index(rows).unwrap_or(0)];
                RoundResult {
                    outcome: bucket as u64,
                    payout: mul_div(amount, table[bucket] as u64, BPS),
                }
            }
            GameBet::Slots => {
                let roll = (rnd % SLOTS_RESOLUTION) + 1;
                match SLOTS_THRESHOLDS.iter().position(|t| roll <= *t as u64) {
                    Some(i) => RoundResult {
                        outcome: i as u64,
                        payout: mul_div(amount, SLOTS_PAYOUTS[i] as u64, BPS),
                    },
                    None => RoundResult {
                        outcome: SLOTS_NO_WIN,
                        payout: 0,
                    },
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const EDGE: u16 = 100; // 1%
    const AMOUNT: u64 = 1_000_000;

    /// Deterministic pseudo-random stream for statistical tests.
    struct SplitMix(u64);
    impl SplitMix {
        fn next(&mut self) -> u64 {
            self.0 = self.0.wrapping_add(0x9E3779B97F4A7C15);
            let mut z = self.0;
            z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
            z = (z ^ (z >> 27)).wrapping_mul(0x94D049BB133111EB);
            z ^ (z >> 31)
        }
    }

    fn simulated_rtp(bet: GameBet, amount: u64, rounds: u64) -> f64 {
        let mut rng = SplitMix(42);
        let mut paid: u128 = 0;
        for _ in 0..rounds {
            let r = bet.resolve(amount, EDGE, rng.next());
            assert!(r.payout <= bet.max_payout(amount, EDGE), "payout above max for {bet:?}");
            paid += r.payout as u128;
        }
        paid as f64 / (amount as f64 * rounds as f64)
    }

    fn assert_rtp(bet: GameBet, expected: f64, tolerance: f64) {
        let rtp = simulated_rtp(bet, AMOUNT, 400_000);
        assert!(
            (rtp - expected).abs() < tolerance,
            "{bet:?}: simulated RTP {rtp:.4}, expected {expected:.4}"
        );
    }

    #[test]
    fn coinflip_rtp_matches_edge() {
        assert_rtp(GameBet::Coinflip { side: 0 }, 0.99, 0.01);
        assert_rtp(GameBet::Coinflip { side: 1 }, 0.99, 0.01);
    }

    #[test]
    fn dice_rtp_and_bounds() {
        assert_rtp(GameBet::Dice { target: 5_000, over: false }, 0.99, 0.01);
        assert_rtp(GameBet::Dice { target: 2_500, over: true }, 0.99, 0.01);
        assert_rtp(GameBet::Dice { target: 9_000, over: true }, 0.99, 0.04);
        assert!(GameBet::Dice { target: 199, over: false }.validate(1).is_err());
        assert!(GameBet::Dice { target: 9_801, over: true }.validate(1).is_err());
        assert!(GameBet::Dice { target: 200, over: false }.validate(1).is_ok());
        // 50% chance pays 1.98x at 1% edge
        assert_eq!(GameBet::Dice { target: 5_000, over: true }.max_payout(AMOUNT, EDGE), 1_980_000);
    }

    #[test]
    fn crash_games_rtp() {
        for target in [10_100u32, 20_000, 50_000, 100_000] {
            assert_rtp(GameBet::Limbo { target }, 0.99, 0.03);
        }
        assert_rtp(GameBet::BlastOff { target: 15_000 }, 0.99, 0.02);
        assert_rtp(GameBet::Slide { target: 30_000 }, 0.99, 0.02);
        assert!(GameBet::Limbo { target: 10_099 }.validate(1).is_err());
        assert!(GameBet::Limbo { target: 1_000_001 }.validate(1).is_err());
    }

    #[test]
    fn crash_point_is_bounded() {
        assert_eq!(crash_point_bps(CRASH_RESOLUTION - 1, EDGE), 9_900);
        assert_eq!(crash_point_bps(0, EDGE), 9_900 * CRASH_RESOLUTION);
    }

    #[test]
    fn rock_paper_scissors() {
        // rock vs scissors (house 2) wins, vs paper (1) loses, vs rock (0) draws
        let bet = GameBet::RockPaperScissors { choice: 0 };
        assert_eq!(bet.resolve(AMOUNT, EDGE, 2).payout, 1_980_000);
        assert_eq!(bet.resolve(AMOUNT, EDGE, 1).payout, 0);
        assert_eq!(bet.resolve(AMOUNT, EDGE, 0).payout, 990_000);
        assert_rtp(bet, 0.99, 0.01);
        assert!(GameBet::RockPaperScissors { choice: 3 }.validate(1).is_err());
    }

    #[test]
    fn roulette_pays_straight_36x() {
        let mut stakes = [0u64; ROULETTE_NUMBERS];
        stakes[17] = 100;
        stakes[0] = 50;
        let bet = GameBet::Roulette { stakes };
        assert!(bet.validate(150).is_ok());
        assert!(bet.validate(151).is_err());
        assert_eq!(bet.resolve(150, EDGE, 17).payout, 3_600);
        assert_eq!(bet.resolve(150, EDGE, 37).payout, 1_800);
        assert_eq!(bet.resolve(150, EDGE, 5).payout, 0);
        assert_eq!(bet.max_payout(150, EDGE), 3_600);
        // Red (18 numbers) has the classic 36/37 RTP
        let mut red = [0u64; ROULETTE_NUMBERS];
        for n in [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36] {
            red[n] = 1_000;
        }
        let rtp = simulated_rtp(GameBet::Roulette { stakes: red }, 18_000, 400_000);
        assert!((rtp - 36.0 / 37.0).abs() < 0.01, "red RTP {rtp:.4}");
    }

    #[test]
    fn table_games_rtp() {
        for risk in 0..3u8 {
            assert_rtp(GameBet::Wheel { risk }, 0.9722, 0.01);
        }
        assert_rtp(GameBet::Slots, 0.9513, 0.05);
        assert_rtp(GameBet::Plinko { rows: 8, risk: 0 }, 0.96, 0.01);
        assert_rtp(GameBet::Plinko { rows: 16, risk: 1 }, 0.96, 0.03);
    }

    #[test]
    fn plinko_tables_are_symmetric_and_sized() {
        for risk in PLINKO_PAYOUTS.iter() {
            for (i, table) in risk.iter().enumerate() {
                assert_eq!(table.len(), PLINKO_ROWS[i] as usize + 1);
                let reversed: Vec<u32> = table.iter().rev().copied().collect();
                assert_eq!(table.to_vec(), reversed);
            }
        }
        assert!(GameBet::Plinko { rows: 9, risk: 0 }.validate(1).is_err());
        assert!(GameBet::Plinko { rows: 16, risk: 4 }.validate(1).is_err());
    }

    #[test]
    fn slots_thresholds_are_increasing() {
        assert!(SLOTS_THRESHOLDS.windows(2).all(|w| w[0] < w[1]));
        assert_eq!(GameBet::Slots.resolve(AMOUNT, EDGE, 0).outcome, 0);
        assert_eq!(GameBet::Slots.resolve(AMOUNT, EDGE, 0).payout, AMOUNT * 500);
        assert_eq!(GameBet::Slots.resolve(AMOUNT, EDGE, 99_999).outcome, SLOTS_NO_WIN);
    }

    #[test]
    fn zero_amount_is_rejected() {
        assert!(GameBet::Coinflip { side: 0 }.validate(0).is_err());
    }
}
