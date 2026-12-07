use anchor_lang::prelude::*;
use anchor_lang::solana_program::hash::hashv;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};
use orao_solana_vrf::program::OraoVrf;

use crate::constants::*;
use crate::errors::CasinoError;
use crate::events::BetPlaced;
use crate::games::GameBet;
use crate::randomness::randomness_address;
use crate::state::*;
use crate::token_utils::transfer_from_user;

#[derive(Accounts)]
pub struct PlaceBet<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,

    #[account(mut, seeds = [CASINO_SEED], bump = casino.bump)]
    pub casino: Box<Account<'info, Casino>>,

    #[account(address = token_config.mint)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut, seeds = [TOKEN_CONFIG_SEED, mint.key().as_ref()], bump = token_config.bump)]
    pub token_config: Box<Account<'info, TokenConfig>>,

    #[account(
        init_if_needed,
        payer = wallet,
        space = 8 + Player::INIT_SPACE,
        seeds = [PLAYER_SEED, wallet.key().as_ref()],
        bump,
    )]
    pub player: Box<Account<'info, Player>>,

    #[account(
        init,
        payer = wallet,
        space = 8 + Bet::INIT_SPACE,
        seeds = [BET_SEED, wallet.key().as_ref()],
        bump,
    )]
    pub bet: Box<Account<'info, Bet>>,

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

    #[account(mut, token::mint = mint, token::authority = wallet, token::token_program = token_program)]
    pub player_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    /// Required when the player signed up with a referral code.
    pub referral_code: Option<Box<Account<'info, ReferralCode>>>,

    /// Required when the player signed up with a referral code.
    pub referral_rewards: Option<Box<Account<'info, ReferralRewards>>>,

    /// CHECK: ORAO network configuration, validated by the ORAO program.
    #[account(mut)]
    pub vrf_network_state: UncheckedAccount<'info>,

    /// CHECK: ORAO treasury, validated by the ORAO program.
    #[account(mut)]
    pub vrf_treasury: UncheckedAccount<'info>,

    /// CHECK: ORAO randomness request for this bet; its address is checked below.
    #[account(mut)]
    pub vrf_request: UncheckedAccount<'info>,

    pub vrf_program: Program<'info, OraoVrf>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

/// VRF seed of a bet: unique per wallet and client seed, unknown to others
/// until the transaction lands.
pub fn vrf_seed(wallet: &Pubkey, client_seed: &[u8; 32]) -> [u8; 32] {
    hashv(&[VRF_SEED_DOMAIN, wallet.as_ref(), client_seed]).to_bytes()
}

pub fn place_bet(
    ctx: Context<PlaceBet>,
    game: GameBet,
    amount: u64,
    count: u8,
    client_seed: [u8; 32],
) -> Result<()> {
    let wallet = ctx.accounts.wallet.key();
    let casino = &ctx.accounts.casino;
    let config = &ctx.accounts.token_config;

    require!(!casino.paused, CasinoError::Paused);
    require!(casino.is_game_enabled(game.kind()), CasinoError::GameDisabled);
    require!(
        count >= 1 && count <= casino.max_bets_per_round,
        CasinoError::InvalidBetCount
    );
    require!(config.enabled, CasinoError::TokenNotAllowed);
    require!(amount >= config.min_bet, CasinoError::BetTooSmall);
    require!(amount <= config.max_bet, CasinoError::BetTooLarge);
    game.validate(amount)?;

    // Stakes, fee and worst-case payout.
    let player = &mut ctx.accounts.player;
    if player.authority == Pubkey::default() {
        player.authority = wallet;
        player.bump = ctx.bumps.player;
    }
    let stakes = amount
        .checked_mul(count as u64)
        .ok_or(CasinoError::MathOverflow)?;
    let fee = (stakes as u128 * casino.fee_bps_for(player.vip_rank) as u128 / BPS as u128) as u64;
    let escrow = stakes.checked_add(fee).ok_or(CasinoError::MathOverflow)?;
    let max_payout = game
        .max_payout(amount, casino.house_edge_bps)
        .checked_mul(count as u64)
        .ok_or(CasinoError::MathOverflow)?;
    let reserved = max_payout.max(escrow);

    let free = config.free_liquidity(ctx.accounts.vault.amount);
    require!(
        max_payout as u128 * BPS as u128 <= free as u128 * casino.max_exposure_bps as u128,
        CasinoError::ExposureTooHigh
    );

    // Referral rebate, credited to the referrer when the bet settles.
    let (referrer, referral_reward) = match player.referral_code {
        None => (None, 0),
        Some(code_key) => {
            let code = ctx
                .accounts
                .referral_code
                .as_ref()
                .ok_or(CasinoError::MissingReferralAccount)?;
            let rewards = ctx
                .accounts
                .referral_rewards
                .as_ref()
                .ok_or(CasinoError::MissingReferralAccount)?;
            require_keys_eq!(code.key(), code_key, CasinoError::ReferralMismatch);
            require_keys_eq!(rewards.referrer, code.owner, CasinoError::ReferralMismatch);
            require_keys_eq!(rewards.mint, config.mint, CasinoError::ReferralMismatch);
            let tier = (code.tier as usize).min(REFERRAL_TIERS - 1);
            let rebate_bps = casino.referral_tier_rebate_bps[tier] as u128;
            (Some(code.owner), (fee as u128 * rebate_bps / BPS as u128) as u64)
        }
    };

    // Escrow the stakes and the fee in the vault.
    transfer_from_user(
        &ctx.accounts.token_program,
        &ctx.accounts.player_token_account,
        &ctx.accounts.vault,
        &ctx.accounts.mint,
        &ctx.accounts.wallet,
        escrow,
    )?;

    // Request randomness from ORAO; the player pays the VRF fee.
    let seed = vrf_seed(&wallet, &client_seed);
    require_keys_eq!(
        ctx.accounts.vrf_request.key(),
        randomness_address(&seed),
        CasinoError::RandomnessMismatch
    );
    orao_solana_vrf::cpi::request_v2(
        CpiContext::new(
            ctx.accounts.vrf_program.to_account_info(),
            orao_solana_vrf::cpi::accounts::RequestV2 {
                payer: ctx.accounts.wallet.to_account_info(),
                network_state: ctx.accounts.vrf_network_state.to_account_info(),
                treasury: ctx.accounts.vrf_treasury.to_account_info(),
                request: ctx.accounts.vrf_request.to_account_info(),
                system_program: ctx.accounts.system_program.to_account_info(),
            },
        ),
        seed,
    )?;

    // Bookkeeping.
    let slot = Clock::get()?.slot;
    let casino = &mut ctx.accounts.casino;
    let nonce = casino.total_bets;
    casino.total_bets = casino.total_bets.saturating_add(1);

    let config = &mut ctx.accounts.token_config;
    config.locked = config.locked.checked_add(reserved).ok_or(CasinoError::MathOverflow)?;
    config.total_wagered = config.total_wagered.saturating_add(stakes);
    config.total_fees = config.total_fees.saturating_add(fee);

    ctx.accounts.player.total_bets = ctx.accounts.player.total_bets.saturating_add(1);

    let bet = &mut ctx.accounts.bet;
    bet.player = wallet;
    bet.mint = config.mint;
    bet.game = game;
    bet.amount = amount;
    bet.count = count;
    bet.fee = fee;
    bet.escrow = escrow;
    bet.reserved = reserved;
    bet.referrer = referrer;
    bet.referral_reward = referral_reward;
    bet.vrf_seed = seed;
    bet.placed_slot = slot;
    bet.refundable_at_slot = slot.saturating_add(casino.refund_timeout_slots);
    bet.house_edge_bps = casino.house_edge_bps;
    bet.nonce = nonce;
    bet.bump = ctx.bumps.bet;

    emit!(BetPlaced {
        player: wallet,
        mint: bet.mint,
        game,
        amount,
        count,
        fee,
        vrf_seed: seed,
        nonce,
        slot,
    });
    Ok(())
}
