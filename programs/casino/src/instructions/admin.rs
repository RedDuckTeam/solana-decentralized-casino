use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::errors::CasinoError;
use crate::state::*;

// ---------------------------------------------------------------------------
// initialize
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        init,
        payer = admin,
        space = 8 + Casino::INIT_SPACE,
        seeds = [CASINO_SEED],
        bump,
    )]
    pub casino: Account<'info, Casino>,

    /// CHECK: PDA that owns the vault token accounts; holds no data.
    #[account(seeds = [VAULT_SEED], bump)]
    pub vault_authority: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

pub fn initialize(ctx: Context<Initialize>, params: CasinoParams) -> Result<()> {
    params.validate()?;
    let casino = &mut ctx.accounts.casino;
    casino.admin = ctx.accounts.admin.key();
    casino.pending_admin = None;
    casino.total_bets = 0;
    casino.bump = ctx.bumps.casino;
    casino.vault_bump = ctx.bumps.vault_authority;
    casino.apply(&params);
    Ok(())
}

// ---------------------------------------------------------------------------
// update_config / admin transfer
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    pub admin: Signer<'info>,

    #[account(
        mut,
        seeds = [CASINO_SEED],
        bump = casino.bump,
        has_one = admin @ CasinoError::Unauthorized,
    )]
    pub casino: Account<'info, Casino>,
}

pub fn update_config(ctx: Context<AdminOnly>, params: CasinoParams) -> Result<()> {
    params.validate()?;
    ctx.accounts.casino.apply(&params);
    Ok(())
}

pub fn propose_admin(ctx: Context<AdminOnly>, new_admin: Pubkey) -> Result<()> {
    ctx.accounts.casino.pending_admin = Some(new_admin);
    Ok(())
}

#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    pub new_admin: Signer<'info>,

    #[account(mut, seeds = [CASINO_SEED], bump = casino.bump)]
    pub casino: Account<'info, Casino>,
}

pub fn accept_admin(ctx: Context<AcceptAdmin>) -> Result<()> {
    let casino = &mut ctx.accounts.casino;
    require!(
        casino.pending_admin == Some(ctx.accounts.new_admin.key()),
        CasinoError::NoPendingAdmin
    );
    casino.admin = ctx.accounts.new_admin.key();
    casino.pending_admin = None;
    Ok(())
}

// ---------------------------------------------------------------------------
// configure_token
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct ConfigureToken<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        seeds = [CASINO_SEED],
        bump = casino.bump,
        has_one = admin @ CasinoError::Unauthorized,
    )]
    pub casino: Account<'info, Casino>,

    pub mint: InterfaceAccount<'info, Mint>,

    #[account(
        init_if_needed,
        payer = admin,
        space = 8 + TokenConfig::INIT_SPACE,
        seeds = [TOKEN_CONFIG_SEED, mint.key().as_ref()],
        bump,
    )]
    pub token_config: Account<'info, TokenConfig>,

    /// CHECK: vault authority PDA
    #[account(seeds = [VAULT_SEED], bump = casino.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        init_if_needed,
        payer = admin,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn configure_token(
    ctx: Context<ConfigureToken>,
    enabled: bool,
    min_bet: u64,
    max_bet: u64,
) -> Result<()> {
    require!(min_bet > 0 && min_bet <= max_bet, CasinoError::InvalidConfig);
    let config = &mut ctx.accounts.token_config;
    config.mint = ctx.accounts.mint.key();
    config.enabled = enabled;
    config.min_bet = min_bet;
    config.max_bet = max_bet;
    config.bump = ctx.bumps.token_config;
    Ok(())
}

// ---------------------------------------------------------------------------
// VIP and referral tiers
// ---------------------------------------------------------------------------

#[derive(Accounts)]
#[instruction(wallet: Pubkey)]
pub struct SetVipRank<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        seeds = [CASINO_SEED],
        bump = casino.bump,
        has_one = admin @ CasinoError::Unauthorized,
    )]
    pub casino: Account<'info, Casino>,

    #[account(
        init_if_needed,
        payer = admin,
        space = 8 + Player::INIT_SPACE,
        seeds = [PLAYER_SEED, wallet.as_ref()],
        bump,
    )]
    pub player: Account<'info, Player>,

    pub system_program: Program<'info, System>,
}

pub fn set_vip_rank(ctx: Context<SetVipRank>, wallet: Pubkey, rank: u8) -> Result<()> {
    require!((rank as usize) < VIP_RANKS, CasinoError::InvalidConfig);
    let player = &mut ctx.accounts.player;
    player.authority = wallet;
    player.vip_rank = rank;
    player.bump = ctx.bumps.player;
    Ok(())
}

#[derive(Accounts)]
pub struct SetReferralTier<'info> {
    pub admin: Signer<'info>,

    #[account(
        seeds = [CASINO_SEED],
        bump = casino.bump,
        has_one = admin @ CasinoError::Unauthorized,
    )]
    pub casino: Account<'info, Casino>,

    #[account(mut, seeds = [REFERRAL_CODE_SEED, referral_code.code.as_ref()], bump = referral_code.bump)]
    pub referral_code: Account<'info, ReferralCode>,
}

pub fn set_referral_tier(ctx: Context<SetReferralTier>, tier: u8) -> Result<()> {
    require!((tier as usize) < REFERRAL_TIERS, CasinoError::InvalidConfig);
    ctx.accounts.referral_code.tier = tier;
    Ok(())
}
