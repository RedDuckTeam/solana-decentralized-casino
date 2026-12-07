use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::CasinoError;
use crate::games::{GameBet, GameKind};

/// Global configuration. PDA: `["casino"]`.
#[account]
#[derive(InitSpace)]
pub struct Casino {
    pub admin: Pubkey,
    /// Set by the admin to start a two-step admin transfer.
    pub pending_admin: Option<Pubkey>,
    /// House edge of the probability-based games.
    pub house_edge_bps: u16,
    /// Fee charged on top of every bet; the house keeps it, minus referral rebates.
    pub bet_fee_bps: u16,
    /// Largest number of rounds a single bet (auto-bet) may contain.
    pub max_bets_per_round: u8,
    /// Slots after which an unfulfilled bet can be refunded.
    pub refund_timeout_slots: u64,
    /// Max potential payout of one bet as a share of the free liquidity.
    pub max_exposure_bps: u16,
    /// Bet fee discount for each VIP rank (Default, Bronze, Silver, Gold).
    pub vip_fee_discount_bps: [u16; VIP_RANKS],
    /// Share of the bet fee credited to the referrer, per referral tier.
    pub referral_tier_rebate_bps: [u16; REFERRAL_TIERS],
    /// Bit `n` disables the game with `GameKind` id `n`.
    pub disabled_games: u16,
    pub paused: bool,
    /// Global bet counter, used to derive unique VRF seeds.
    pub total_bets: u64,
    pub bump: u8,
    pub vault_bump: u8,
}

/// Parameters the admin can change after initialization.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, PartialEq, Eq)]
pub struct CasinoParams {
    pub house_edge_bps: u16,
    pub bet_fee_bps: u16,
    pub max_bets_per_round: u8,
    pub refund_timeout_slots: u64,
    pub max_exposure_bps: u16,
    pub vip_fee_discount_bps: [u16; VIP_RANKS],
    pub referral_tier_rebate_bps: [u16; REFERRAL_TIERS],
    pub disabled_games: u16,
    pub paused: bool,
}

impl CasinoParams {
    pub fn validate(&self) -> Result<()> {
        let valid = self.house_edge_bps <= MAX_HOUSE_EDGE_BPS
            && self.bet_fee_bps <= MAX_BET_FEE_BPS
            && (1..=MAX_BETS_PER_ROUND_LIMIT).contains(&self.max_bets_per_round)
            && self.refund_timeout_slots >= MIN_REFUND_TIMEOUT_SLOTS
            && (1..=MAX_EXPOSURE_BPS_LIMIT).contains(&self.max_exposure_bps)
            && self.vip_fee_discount_bps.iter().all(|d| *d as u64 <= BPS)
            && self.referral_tier_rebate_bps.iter().all(|r| *r as u64 <= BPS);
        require!(valid, CasinoError::InvalidConfig);
        Ok(())
    }
}

impl Casino {
    pub fn apply(&mut self, params: &CasinoParams) {
        self.house_edge_bps = params.house_edge_bps;
        self.bet_fee_bps = params.bet_fee_bps;
        self.max_bets_per_round = params.max_bets_per_round;
        self.refund_timeout_slots = params.refund_timeout_slots;
        self.max_exposure_bps = params.max_exposure_bps;
        self.vip_fee_discount_bps = params.vip_fee_discount_bps;
        self.referral_tier_rebate_bps = params.referral_tier_rebate_bps;
        self.disabled_games = params.disabled_games;
        self.paused = params.paused;
    }

    pub fn is_game_enabled(&self, kind: GameKind) -> bool {
        self.disabled_games & (1 << kind as u16) == 0
    }

    /// Bet fee in bps after the VIP discount of `vip_rank`.
    pub fn fee_bps_for(&self, vip_rank: u8) -> u64 {
        let discount = self.vip_fee_discount_bps[(vip_rank as usize).min(VIP_RANKS - 1)] as u64;
        self.bet_fee_bps as u64 * (BPS - discount) / BPS
    }
}

/// Per-token configuration and accounting. PDA: `["token", mint]`.
///
/// The vault holds `balance = free + locked + referral_owed`, where `locked`
/// reserves the worst-case payout of every pending bet.
#[account]
#[derive(InitSpace)]
pub struct TokenConfig {
    pub mint: Pubkey,
    pub enabled: bool,
    pub min_bet: u64,
    pub max_bet: u64,
    /// Liquidity reserved for pending bets.
    pub locked: u64,
    /// Referral rebates credited but not yet claimed.
    pub referral_owed: u64,
    pub total_wagered: u64,
    pub total_paid_out: u64,
    pub total_fees: u64,
    pub bets_settled: u64,
    pub bump: u8,
}

impl TokenConfig {
    /// Liquidity that is neither reserved for bets nor owed to referrers.
    pub fn free_liquidity(&self, vault_balance: u64) -> u64 {
        vault_balance
            .saturating_sub(self.locked)
            .saturating_sub(self.referral_owed)
    }
}

/// Per-player state. PDA: `["player", wallet]`.
#[account]
#[derive(InitSpace)]
pub struct Player {
    pub authority: Pubkey,
    /// 0 = Default, 1 = Bronze, 2 = Silver, 3 = Gold.
    pub vip_rank: u8,
    /// Referral code account the player signed up with.
    pub referral_code: Option<Pubkey>,
    pub total_bets: u64,
    pub bump: u8,
}

/// A referral code. PDA: `["referral_code", code]`.
#[account]
#[derive(InitSpace)]
pub struct ReferralCode {
    pub owner: Pubkey,
    pub code: [u8; 32],
    pub tier: u8,
    pub referred_players: u32,
    pub bump: u8,
}

/// Rebates of a referrer in one token. PDA: `["referral_rewards", referrer, mint]`.
#[account]
#[derive(InitSpace)]
pub struct ReferralRewards {
    pub referrer: Pubkey,
    pub mint: Pubkey,
    pub accrued: u64,
    pub claimed: u64,
    pub bump: u8,
}

/// A pending bet waiting for randomness. PDA: `["bet", player]`, so a player
/// has at most one pending bet (auto-bet packs several rounds into one).
#[account]
#[derive(InitSpace)]
pub struct Bet {
    pub player: Pubkey,
    pub mint: Pubkey,
    pub game: GameBet,
    /// Stake of each round.
    pub amount: u64,
    /// Number of rounds.
    pub count: u8,
    /// Fee paid on top of the stakes.
    pub fee: u64,
    /// Everything the player transferred: `amount * count + fee`. Returned on refund.
    pub escrow: u64,
    /// Liquidity reserved in the token config for this bet.
    pub reserved: u64,
    /// Referrer and the rebate they receive when the bet settles.
    pub referrer: Option<Pubkey>,
    pub referral_reward: u64,
    /// ORAO VRF request seed.
    pub vrf_seed: [u8; 32],
    pub placed_slot: u64,
    /// First slot at which the bet can be refunded if randomness never arrived.
    pub refundable_at_slot: u64,
    pub house_edge_bps: u16,
    pub nonce: u64,
    pub bump: u8,
}
