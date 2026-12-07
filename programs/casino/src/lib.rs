//! Solana GameFi casino: ten provably fair games in a single program.
//!
//! Players bet SPL tokens straight from their wallets into a house vault.
//! Each bet requests randomness from ORAO VRF; once it is fulfilled anyone can
//! settle the bet and the program pays out from the vault. Bets that never
//! receive randomness can be refunded after a timeout.
#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod events;
pub mod games;
pub mod instructions;
pub mod randomness;
pub mod state;
pub mod token_utils;

use games::GameBet;
use instructions::*;
use state::CasinoParams;

declare_id!("HaqAqZEsWebUbt2E3XGZ5pR4VAPuWGZesKXRXBsUd8Uk");

#[program]
pub mod casino {
    use super::*;

    // ----- admin -----

    pub fn initialize(ctx: Context<Initialize>, params: CasinoParams) -> Result<()> {
        instructions::admin::initialize(ctx, params)
    }

    pub fn update_config(ctx: Context<AdminOnly>, params: CasinoParams) -> Result<()> {
        instructions::admin::update_config(ctx, params)
    }

    pub fn propose_admin(ctx: Context<AdminOnly>, new_admin: Pubkey) -> Result<()> {
        instructions::admin::propose_admin(ctx, new_admin)
    }

    pub fn accept_admin(ctx: Context<AcceptAdmin>) -> Result<()> {
        instructions::admin::accept_admin(ctx)
    }

    pub fn configure_token(
        ctx: Context<ConfigureToken>,
        enabled: bool,
        min_bet: u64,
        max_bet: u64,
    ) -> Result<()> {
        instructions::admin::configure_token(ctx, enabled, min_bet, max_bet)
    }

    pub fn set_vip_rank(ctx: Context<SetVipRank>, wallet: Pubkey, rank: u8) -> Result<()> {
        instructions::admin::set_vip_rank(ctx, wallet, rank)
    }

    pub fn set_referral_tier(ctx: Context<SetReferralTier>, tier: u8) -> Result<()> {
        instructions::admin::set_referral_tier(ctx, tier)
    }

    // ----- liquidity -----

    pub fn deposit_liquidity(ctx: Context<DepositLiquidity>, amount: u64) -> Result<()> {
        instructions::liquidity::deposit_liquidity(ctx, amount)
    }

    pub fn withdraw_liquidity(ctx: Context<WithdrawLiquidity>, amount: u64) -> Result<()> {
        instructions::liquidity::withdraw_liquidity(ctx, amount)
    }

    // ----- referrals -----

    pub fn create_referral_code(ctx: Context<CreateReferralCode>, code: [u8; 32]) -> Result<()> {
        instructions::referral::create_referral_code(ctx, code)
    }

    pub fn use_referral_code(ctx: Context<UseReferralCode>) -> Result<()> {
        instructions::referral::use_referral_code(ctx)
    }

    pub fn init_referral_rewards(ctx: Context<InitReferralRewards>, referrer: Pubkey) -> Result<()> {
        instructions::referral::init_referral_rewards(ctx, referrer)
    }

    pub fn claim_referral_rewards(ctx: Context<ClaimReferralRewards>) -> Result<()> {
        instructions::referral::claim_referral_rewards(ctx)
    }

    // ----- games -----

    pub fn place_bet(
        ctx: Context<PlaceBet>,
        game: GameBet,
        amount: u64,
        count: u8,
        client_seed: [u8; 32],
    ) -> Result<()> {
        instructions::place_bet::place_bet(ctx, game, amount, count, client_seed)
    }

    pub fn settle_bet(ctx: Context<SettleBet>) -> Result<()> {
        instructions::settle_bet::settle_bet(ctx)
    }

    pub fn refund_bet(ctx: Context<RefundBet>) -> Result<()> {
        instructions::settle_bet::refund_bet(ctx)
    }
}
