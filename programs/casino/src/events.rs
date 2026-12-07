use anchor_lang::prelude::*;

use crate::games::{GameBet, RoundResult};

#[event]
pub struct BetPlaced {
    pub player: Pubkey,
    pub mint: Pubkey,
    pub game: GameBet,
    pub amount: u64,
    pub count: u8,
    pub fee: u64,
    pub vrf_seed: [u8; 32],
    pub nonce: u64,
    pub slot: u64,
}

#[event]
pub struct BetSettled {
    pub player: Pubkey,
    pub mint: Pubkey,
    pub game: GameBet,
    pub amount: u64,
    pub count: u8,
    pub fee: u64,
    pub total_payout: u64,
    pub rounds: Vec<RoundResult>,
    pub randomness: [u8; 64],
    pub vrf_seed: [u8; 32],
    pub nonce: u64,
}

#[event]
pub struct BetRefunded {
    pub player: Pubkey,
    pub mint: Pubkey,
    pub game: GameBet,
    pub refunded: u64,
    pub vrf_seed: [u8; 32],
    pub nonce: u64,
}

#[event]
pub struct LiquidityChanged {
    pub mint: Pubkey,
    pub amount: u64,
    pub deposit: bool,
    pub vault_balance: u64,
}

#[event]
pub struct ReferralCodeRegistered {
    pub owner: Pubkey,
    pub code: [u8; 32],
}

#[event]
pub struct ReferralCodeUsed {
    pub player: Pubkey,
    pub code: [u8; 32],
    pub referrer: Pubkey,
}

#[event]
pub struct ReferralRewardsClaimed {
    pub referrer: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
}
