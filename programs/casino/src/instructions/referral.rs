use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::errors::CasinoError;
use crate::events::{ReferralCodeRegistered, ReferralCodeUsed, ReferralRewardsClaimed};
use crate::state::*;
use crate::token_utils::transfer_from_vault;

/// A code is 1–32 bytes of `[a-zA-Z0-9_-]`, right-padded with zeros.
fn validate_code(code: &[u8; 32]) -> Result<()> {
    let len = code.iter().position(|b| *b == 0).unwrap_or(32);
    let valid = len > 0
        && code[..len]
            .iter()
            .all(|b| b.is_ascii_alphanumeric() || *b == b'_' || *b == b'-')
        && code[len..].iter().all(|b| *b == 0);
    require!(valid, CasinoError::InvalidReferralCode);
    Ok(())
}

#[derive(Accounts)]
#[instruction(code: [u8; 32])]
pub struct CreateReferralCode<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(
        init,
        payer = owner,
        space = 8 + ReferralCode::INIT_SPACE,
        seeds = [REFERRAL_CODE_SEED, code.as_ref()],
        bump,
    )]
    pub referral_code: Account<'info, ReferralCode>,

    pub system_program: Program<'info, System>,
}

pub fn create_referral_code(ctx: Context<CreateReferralCode>, code: [u8; 32]) -> Result<()> {
    validate_code(&code)?;
    let referral = &mut ctx.accounts.referral_code;
    referral.owner = ctx.accounts.owner.key();
    referral.code = code;
    referral.tier = 0;
    referral.referred_players = 0;
    referral.bump = ctx.bumps.referral_code;
    emit!(ReferralCodeRegistered {
        owner: referral.owner,
        code,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct UseReferralCode<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,

    #[account(
        init_if_needed,
        payer = wallet,
        space = 8 + Player::INIT_SPACE,
        seeds = [PLAYER_SEED, wallet.key().as_ref()],
        bump,
    )]
    pub player: Account<'info, Player>,

    #[account(mut, seeds = [REFERRAL_CODE_SEED, referral_code.code.as_ref()], bump = referral_code.bump)]
    pub referral_code: Account<'info, ReferralCode>,

    pub system_program: Program<'info, System>,
}

/// Links the player to a referrer. A player can use one code, once.
pub fn use_referral_code(ctx: Context<UseReferralCode>) -> Result<()> {
    let wallet = ctx.accounts.wallet.key();
    let referral = &mut ctx.accounts.referral_code;
    let player = &mut ctx.accounts.player;
    require!(player.referral_code.is_none(), CasinoError::ReferralAlreadySet);
    require_keys_neq!(referral.owner, wallet, CasinoError::SelfReferral);

    player.authority = wallet;
    player.bump = ctx.bumps.player;
    player.referral_code = Some(referral.key());
    referral.referred_players = referral.referred_players.saturating_add(1);

    emit!(ReferralCodeUsed {
        player: wallet,
        code: referral.code,
        referrer: referral.owner,
    });
    Ok(())
}

#[derive(Accounts)]
#[instruction(referrer: Pubkey)]
pub struct InitReferralRewards<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    pub mint: InterfaceAccount<'info, Mint>,

    #[account(
        init,
        payer = payer,
        space = 8 + ReferralRewards::INIT_SPACE,
        seeds = [REFERRAL_REWARDS_SEED, referrer.as_ref(), mint.key().as_ref()],
        bump,
    )]
    pub referral_rewards: Account<'info, ReferralRewards>,

    pub system_program: Program<'info, System>,
}

/// Creates the account that collects a referrer's rebates in one token.
/// Permissionless: the first referred player to bet in a token pays its rent.
pub fn init_referral_rewards(ctx: Context<InitReferralRewards>, referrer: Pubkey) -> Result<()> {
    let rewards = &mut ctx.accounts.referral_rewards;
    rewards.referrer = referrer;
    rewards.mint = ctx.accounts.mint.key();
    rewards.accrued = 0;
    rewards.claimed = 0;
    rewards.bump = ctx.bumps.referral_rewards;
    Ok(())
}

#[derive(Accounts)]
pub struct ClaimReferralRewards<'info> {
    pub referrer: Signer<'info>,

    #[account(seeds = [CASINO_SEED], bump = casino.bump)]
    pub casino: Account<'info, Casino>,

    #[account(address = token_config.mint)]
    pub mint: InterfaceAccount<'info, Mint>,

    #[account(mut, seeds = [TOKEN_CONFIG_SEED, mint.key().as_ref()], bump = token_config.bump)]
    pub token_config: Account<'info, TokenConfig>,

    #[account(
        mut,
        seeds = [REFERRAL_REWARDS_SEED, referrer.key().as_ref(), mint.key().as_ref()],
        bump = referral_rewards.bump,
    )]
    pub referral_rewards: Account<'info, ReferralRewards>,

    /// CHECK: vault authority PDA
    #[account(seeds = [VAULT_SEED], bump = casino.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    #[account(mut, token::mint = mint, token::token_program = token_program)]
    pub destination: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
}

pub fn claim_referral_rewards(ctx: Context<ClaimReferralRewards>) -> Result<()> {
    let rewards = &mut ctx.accounts.referral_rewards;
    let amount = rewards.accrued - rewards.claimed;
    require!(amount > 0, CasinoError::NothingToClaim);
    rewards.claimed = rewards.accrued;

    let config = &mut ctx.accounts.token_config;
    config.referral_owed = config.referral_owed.saturating_sub(amount);

    let a = &ctx.accounts;
    transfer_from_vault(
        &a.token_program,
        &a.vault,
        &a.destination,
        &a.mint,
        &a.vault_authority.to_account_info(),
        a.casino.vault_bump,
        amount,
    )?;
    emit!(ReferralRewardsClaimed {
        referrer: a.referrer.key(),
        mint: a.mint.key(),
        amount,
    });
    Ok(())
}
