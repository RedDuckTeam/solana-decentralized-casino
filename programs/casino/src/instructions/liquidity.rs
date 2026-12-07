use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::errors::CasinoError;
use crate::events::LiquidityChanged;
use crate::state::*;
use crate::token_utils::{transfer_from_user, transfer_from_vault};

#[derive(Accounts)]
pub struct DepositLiquidity<'info> {
    pub depositor: Signer<'info>,

    #[account(seeds = [CASINO_SEED], bump = casino.bump)]
    pub casino: Account<'info, Casino>,

    #[account(address = token_config.mint)]
    pub mint: InterfaceAccount<'info, Mint>,

    #[account(seeds = [TOKEN_CONFIG_SEED, mint.key().as_ref()], bump = token_config.bump)]
    pub token_config: Account<'info, TokenConfig>,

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

    #[account(mut, token::mint = mint, token::authority = depositor, token::token_program = token_program)]
    pub depositor_token_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
}

/// Adds house liquidity. Anyone may fund the vault; only the admin can withdraw.
pub fn deposit_liquidity(ctx: Context<DepositLiquidity>, amount: u64) -> Result<()> {
    require!(amount > 0, CasinoError::InvalidConfig);
    let a = &ctx.accounts;
    transfer_from_user(
        &a.token_program,
        &a.depositor_token_account,
        &a.vault,
        &a.mint,
        &a.depositor,
        amount,
    )?;
    ctx.accounts.vault.reload()?;
    emit!(LiquidityChanged {
        mint: ctx.accounts.mint.key(),
        amount,
        deposit: true,
        vault_balance: ctx.accounts.vault.amount,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct WithdrawLiquidity<'info> {
    pub admin: Signer<'info>,

    #[account(
        seeds = [CASINO_SEED],
        bump = casino.bump,
        has_one = admin @ CasinoError::Unauthorized,
    )]
    pub casino: Account<'info, Casino>,

    #[account(address = token_config.mint)]
    pub mint: InterfaceAccount<'info, Mint>,

    #[account(seeds = [TOKEN_CONFIG_SEED, mint.key().as_ref()], bump = token_config.bump)]
    pub token_config: Account<'info, TokenConfig>,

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

/// Withdraws free liquidity: funds reserved for pending bets and unclaimed
/// referral rebates stay in the vault.
pub fn withdraw_liquidity(ctx: Context<WithdrawLiquidity>, amount: u64) -> Result<()> {
    let a = &ctx.accounts;
    let free = a.token_config.free_liquidity(a.vault.amount);
    require!(amount > 0 && amount <= free, CasinoError::InsufficientLiquidity);
    transfer_from_vault(
        &a.token_program,
        &a.vault,
        &a.destination,
        &a.mint,
        &a.vault_authority.to_account_info(),
        a.casino.vault_bump,
        amount,
    )?;
    ctx.accounts.vault.reload()?;
    emit!(LiquidityChanged {
        mint: ctx.accounts.mint.key(),
        amount,
        deposit: false,
        vault_balance: ctx.accounts.vault.amount,
    });
    Ok(())
}
