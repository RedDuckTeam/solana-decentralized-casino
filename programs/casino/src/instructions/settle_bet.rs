use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::errors::CasinoError;
use crate::events::{BetRefunded, BetSettled};
use crate::randomness::{read_randomness, round_word};
use crate::state::*;
use crate::token_utils::transfer_from_vault;

#[derive(Accounts)]
pub struct SettleBet<'info> {
    /// Anyone can settle: the result is fixed by the VRF output.
    #[account(mut)]
    pub caller: Signer<'info>,

    #[account(seeds = [CASINO_SEED], bump = casino.bump)]
    pub casino: Box<Account<'info, Casino>>,

    /// CHECK: the bet owner; receives the payout and the bet account rent.
    #[account(mut, address = bet.player)]
    pub player_wallet: UncheckedAccount<'info>,

    #[account(
        mut,
        close = player_wallet,
        seeds = [BET_SEED, player_wallet.key().as_ref()],
        bump = bet.bump,
    )]
    pub bet: Box<Account<'info, Bet>>,

    #[account(address = bet.mint)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut, seeds = [TOKEN_CONFIG_SEED, mint.key().as_ref()], bump = token_config.bump)]
    pub token_config: Box<Account<'info, TokenConfig>>,

    /// CHECK: vault authority PDA
    #[account(seeds = [VAULT_SEED], bump = casino.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program,
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = player_wallet,
        associated_token::token_program = token_program,
    )]
    pub player_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    /// CHECK: ORAO randomness account, validated in `read_randomness`.
    pub vrf_request: UncheckedAccount<'info>,

    /// Required when the bet has a referrer.
    #[account(mut)]
    pub referral_rewards: Option<Box<Account<'info, ReferralRewards>>>,

    pub token_program: Interface<'info, TokenInterface>,
}

pub fn settle_bet(ctx: Context<SettleBet>) -> Result<()> {
    let bet = &ctx.accounts.bet;
    let randomness = read_randomness(&ctx.accounts.vrf_request, &bet.vrf_seed)?
        .ok_or(CasinoError::RandomnessNotFulfilled)?;

    let mut rounds = Vec::with_capacity(bet.count as usize);
    let mut total_payout: u64 = 0;
    for i in 0..bet.count {
        let result = bet
            .game
            .resolve(bet.amount, bet.house_edge_bps, round_word(&randomness, i));
        total_payout = total_payout
            .checked_add(result.payout)
            .ok_or(CasinoError::MathOverflow)?;
        rounds.push(result);
    }

    let config = &mut ctx.accounts.token_config;
    if let Some(referrer) = bet.referrer {
        let rewards = ctx
            .accounts
            .referral_rewards
            .as_mut()
            .ok_or(CasinoError::MissingReferralAccount)?;
        require_keys_eq!(rewards.referrer, referrer, CasinoError::ReferralMismatch);
        require_keys_eq!(rewards.mint, bet.mint, CasinoError::ReferralMismatch);
        rewards.accrued = rewards.accrued.saturating_add(bet.referral_reward);
        config.referral_owed = config.referral_owed.saturating_add(bet.referral_reward);
    }
    config.locked = config.locked.saturating_sub(bet.reserved);
    config.total_paid_out = config.total_paid_out.saturating_add(total_payout);
    config.bets_settled = config.bets_settled.saturating_add(1);

    let a = &ctx.accounts;
    transfer_from_vault(
        &a.token_program,
        &a.vault,
        &a.player_token_account,
        &a.mint,
        &a.vault_authority.to_account_info(),
        a.casino.vault_bump,
        total_payout,
    )?;

    emit!(BetSettled {
        player: bet.player,
        mint: bet.mint,
        game: bet.game,
        amount: bet.amount,
        count: bet.count,
        fee: bet.fee,
        total_payout,
        rounds,
        randomness,
        vrf_seed: bet.vrf_seed,
        nonce: bet.nonce,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct RefundBet<'info> {
    /// Anyone can trigger the refund; funds always go back to the player.
    #[account(mut)]
    pub caller: Signer<'info>,

    #[account(seeds = [CASINO_SEED], bump = casino.bump)]
    pub casino: Box<Account<'info, Casino>>,

    /// CHECK: the bet owner; receives the refund and the bet account rent.
    #[account(mut, address = bet.player)]
    pub player_wallet: UncheckedAccount<'info>,

    #[account(
        mut,
        close = player_wallet,
        seeds = [BET_SEED, player_wallet.key().as_ref()],
        bump = bet.bump,
    )]
    pub bet: Box<Account<'info, Bet>>,

    #[account(address = bet.mint)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut, seeds = [TOKEN_CONFIG_SEED, mint.key().as_ref()], bump = token_config.bump)]
    pub token_config: Box<Account<'info, TokenConfig>>,

    /// CHECK: vault authority PDA
    #[account(seeds = [VAULT_SEED], bump = casino.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program,
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = player_wallet,
        associated_token::token_program = token_program,
    )]
    pub player_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    /// CHECK: ORAO randomness account, validated in `read_randomness`.
    pub vrf_request: UncheckedAccount<'info>,

    pub token_program: Interface<'info, TokenInterface>,
}

/// Returns stakes and fee when ORAO did not deliver randomness in time.
/// A fulfilled bet can never be refunded, so a losing player cannot back out.
pub fn refund_bet(ctx: Context<RefundBet>) -> Result<()> {
    let bet = &ctx.accounts.bet;
    require!(
        Clock::get()?.slot >= bet.refundable_at_slot,
        CasinoError::RefundTooEarly
    );
    let randomness = read_randomness(&ctx.accounts.vrf_request, &bet.vrf_seed)?;
    require!(randomness.is_none(), CasinoError::RandomnessAlreadyFulfilled);

    let config = &mut ctx.accounts.token_config;
    config.locked = config.locked.saturating_sub(bet.reserved);
    config.total_wagered = config.total_wagered.saturating_sub(bet.amount * bet.count as u64);
    config.total_fees = config.total_fees.saturating_sub(bet.fee);

    let a = &ctx.accounts;
    transfer_from_vault(
        &a.token_program,
        &a.vault,
        &a.player_token_account,
        &a.mint,
        &a.vault_authority.to_account_info(),
        a.casino.vault_bump,
        bet.escrow,
    )?;

    emit!(BetRefunded {
        player: bet.player,
        mint: bet.mint,
        game: bet.game,
        refunded: bet.escrow,
        vrf_seed: bet.vrf_seed,
        nonce: bet.nonce,
    });
    Ok(())
}
