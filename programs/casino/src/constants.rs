//! Seeds, limits and payout tables.
//!
//! Multipliers are expressed in basis points: `10_000` = 1x.

pub const CASINO_SEED: &[u8] = b"casino";
pub const VAULT_SEED: &[u8] = b"vault";
pub const TOKEN_CONFIG_SEED: &[u8] = b"token";
pub const PLAYER_SEED: &[u8] = b"player";
pub const BET_SEED: &[u8] = b"bet";
pub const REFERRAL_CODE_SEED: &[u8] = b"referral_code";
pub const REFERRAL_REWARDS_SEED: &[u8] = b"referral_rewards";
pub const VRF_SEED_DOMAIN: &[u8] = b"casino-bet-seed";

/// 100% in basis points.
pub const BPS: u64 = 10_000;

/// Upper bounds for admin-controlled parameters.
pub const MAX_HOUSE_EDGE_BPS: u16 = 1_000; // 10%
pub const MAX_BET_FEE_BPS: u16 = 1_000; // 10%
pub const MAX_BETS_PER_ROUND_LIMIT: u8 = 100;
pub const MAX_EXPOSURE_BPS_LIMIT: u16 = 5_000; // 50% of free liquidity
pub const MIN_REFUND_TIMEOUT_SLOTS: u64 = 150; // ~1 minute

/// Number of VIP ranks: Default, Bronze, Silver, Gold.
pub const VIP_RANKS: usize = 4;
/// Number of referral tiers.
pub const REFERRAL_TIERS: usize = 3;

// ---------------------------------------------------------------------------
// Game limits
// ---------------------------------------------------------------------------

/// Dice: the roll is uniform over `0..DICE_OUTCOMES` (two decimals, 00.00 – 99.99).
pub const DICE_OUTCOMES: u64 = 10_000;
/// Dice: allowed win chance window, in outcomes (2% – 98%).
pub const DICE_MIN_WIN_OUTCOMES: u64 = 200;
pub const DICE_MAX_WIN_OUTCOMES: u64 = 9_800;

/// Limbo, Blast Off and Slide: allowed target multiplier, in bps (1.01x – 100x).
pub const MULTIPLIER_MIN_TARGET_BPS: u32 = 10_100;
pub const MULTIPLIER_MAX_TARGET_BPS: u32 = 1_000_000;
/// Resolution of the crash-point distribution.
pub const CRASH_RESOLUTION: u64 = 1_000_000;

/// Roulette: European single-zero wheel.
pub const ROULETTE_NUMBERS: usize = 37;
pub const ROULETTE_STRAIGHT_PAYOUT: u64 = 36;

/// Slots: outcome index used when no combination hits.
pub const SLOTS_NO_WIN: u64 = u8::MAX as u64;
pub const SLOTS_RESOLUTION: u64 = 100_000;

// ---------------------------------------------------------------------------
// Payout tables (house edge is built into the tables of these four games)
// ---------------------------------------------------------------------------

/// Wheel: 18 equally likely segments per risk level. RTP of every level is 97.2%.
pub const WHEEL_SEGMENTS: usize = 18;
pub const WHEEL_PAYOUTS: [[u32; WHEEL_SEGMENTS]; 3] = [
    // Low: 8 x 0.5x, 5 x 1.2x, 5 x 1.5x
    [
        5_000, 12_000, 5_000, 15_000, 5_000, 12_000, 5_000, 15_000, 5_000, 12_000, 5_000, 15_000,
        5_000, 12_000, 15_000, 5_000, 12_000, 15_000,
    ],
    // Medium: 9 x 0x, 5 x 1.5x, 2 x 2x, 2 x 3x
    [
        0, 30_000, 0, 15_000, 0, 20_000, 0, 15_000, 0, 15_000, 0, 30_000, 0, 15_000, 0, 20_000, 0,
        15_000,
    ],
    // High: 17 x 0x, 1 x 17.5x
    [
        0, 0, 0, 0, 0, 0, 0, 0, 175_000, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
];

/// Plinko rows supported by the board, by table index.
pub const PLINKO_ROWS: [u8; 5] = [8, 10, 12, 14, 16];

/// Plinko payouts, taken from the EVM deployment tables (half table mirrored
/// around the centre). Index: `[risk][rows_index][bucket]`, risk 0..4 =>
/// Low, Medium, High, Extra high. The bucket is Binomial(rows, 1/2).
pub const PLINKO_PAYOUTS: [[&[u32]; 5]; 4] = [
    // Low
    [
        &[54000, 20000, 12000, 9000, 5000, 9000, 12000, 20000, 54000],
        &[90000, 27000, 14000, 11000, 10000, 4000, 10000, 11000, 14000, 27000, 90000],
        &[90000, 30000, 15000, 14000, 11000, 10000, 4000, 10000, 11000, 14000, 15000, 30000, 90000],
        &[70000, 41000, 17000, 14000, 12000, 11000, 9000, 6000, 9000, 11000, 12000, 14000, 17000, 41000, 70000],
        &[150000, 90000, 24000, 16000, 14000, 12000, 11000, 9000, 5000, 9000, 11000, 12000, 14000, 16000, 24000, 90000, 150000],
    ],
    // Medium
    [
        &[129000, 29000, 14000, 6000, 4000, 6000, 14000, 29000, 129000],
        &[220000, 49000, 19000, 13000, 6000, 4000, 6000, 13000, 19000, 49000, 220000],
        &[340000, 130000, 40000, 18000, 12000, 5000, 3000, 5000, 12000, 18000, 40000, 130000, 340000],
        &[590000, 140000, 73000, 42000, 18000, 8000, 5000, 3000, 5000, 8000, 18000, 42000, 73000, 140000, 590000],
        &[1110000, 440000, 81000, 45000, 31000, 16000, 10000, 4000, 3000, 4000, 10000, 16000, 31000, 45000, 81000, 440000, 1110000],
    ],
    // High
    [
        &[295000, 38000, 14000, 3000, 2000, 3000, 14000, 38000, 295000],
        &[750000, 100000, 29000, 8000, 3000, 2000, 3000, 8000, 29000, 100000, 750000],
        &[1650000, 250000, 80000, 21000, 6000, 2000, 2000, 2000, 6000, 21000, 80000, 250000, 1650000],
        &[2150000, 630000, 160000, 51000, 17000, 3000, 2000, 2000, 2000, 3000, 17000, 51000, 160000, 630000, 2150000],
        &[3230000, 1400000, 250000, 80000, 40000, 19000, 2000, 2000, 2000, 2000, 2000, 19000, 40000, 80000, 250000, 1400000, 3230000],
    ],
    // Extra high
    [
        &[590000, 41000, 4000, 2000, 1000, 2000, 4000, 41000, 590000],
        &[1500000, 160000, 12000, 4000, 2000, 1000, 2000, 4000, 12000, 160000, 1500000],
        &[2800000, 560000, 62000, 12000, 3000, 1000, 1000, 1000, 3000, 12000, 62000, 560000, 2800000],
        &[3500000, 1260000, 80000, 40000, 12000, 3000, 2000, 2000, 2000, 3000, 12000, 40000, 80000, 1260000, 3500000],
        &[4000000, 2800000, 110000, 70000, 50000, 11000, 2000, 2000, 1000, 2000, 2000, 11000, 50000, 70000, 110000, 2800000, 4000000],
    ],
];

/// Slots: cumulative hit thresholds out of `SLOTS_RESOLUTION` and their payouts
/// (bps). Same table as the EVM deployment; RTP 95.1%, hit rate 31.4%.
pub const SLOTS_THRESHOLDS: [u32; 18] = [
    1, 6, 16, 31, 51, 71, 91, 121, 161, 261, 461, 761, 1_361, 3_361, 9_361, 15_361, 21_361, 31_361,
];
pub const SLOTS_PAYOUTS: [u32; 18] = [
    5_000_000, 2_500_000, 2_500_000, 1_250_000, 1_250_000, 1_000_000, 500_000, 500_000, 250_000,
    250_000, 200_000, 50_000, 100_000, 50_000, 30_000, 20_000, 20_000, 15_000,
];
