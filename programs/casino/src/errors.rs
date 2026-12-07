use anchor_lang::prelude::*;

#[error_code]
pub enum CasinoError {
    #[msg("Only the casino admin can do this")]
    Unauthorized,
    #[msg("No admin transfer is pending for this signer")]
    NoPendingAdmin,
    #[msg("A config value is out of its allowed range")]
    InvalidConfig,
    #[msg("Betting is paused")]
    Paused,
    #[msg("This game is disabled")]
    GameDisabled,
    #[msg("This token is not accepted")]
    TokenNotAllowed,
    #[msg("Bet amount is below the minimum for this token")]
    BetTooSmall,
    #[msg("Bet amount is above the maximum for this token")]
    BetTooLarge,
    #[msg("Number of bets must be between 1 and the configured maximum")]
    InvalidBetCount,
    #[msg("Game parameters are invalid")]
    InvalidGameParams,
    #[msg("The house cannot cover the potential payout of this bet")]
    ExposureTooHigh,
    #[msg("Not enough free liquidity")]
    InsufficientLiquidity,
    #[msg("The randomness account does not match this bet")]
    RandomnessMismatch,
    #[msg("Randomness has not been fulfilled yet")]
    RandomnessNotFulfilled,
    #[msg("Randomness is already fulfilled: settle the bet instead")]
    RandomnessAlreadyFulfilled,
    #[msg("The refund timeout has not passed yet")]
    RefundTooEarly,
    #[msg("The referral code is empty or malformed")]
    InvalidReferralCode,
    #[msg("Players cannot refer themselves")]
    SelfReferral,
    #[msg("The player already uses a referral code")]
    ReferralAlreadySet,
    #[msg("A referral rewards account is required for this player")]
    MissingReferralAccount,
    #[msg("Referral account does not match the player's referrer")]
    ReferralMismatch,
    #[msg("Nothing to claim")]
    NothingToClaim,
    #[msg("Arithmetic overflow")]
    MathOverflow,
}
