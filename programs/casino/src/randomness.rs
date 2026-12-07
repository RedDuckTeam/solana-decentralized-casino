//! ORAO VRF integration.
//!
//! A bet requests randomness through CPI when it is placed. Once ORAO's
//! fulfillment authorities have answered, anyone can settle the bet: the
//! outcome is fixed by the VRF output, so who sends the transaction does not
//! matter. If randomness never arrives, the bet is refundable after a timeout.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::hash::hashv;
use orao_solana_vrf::state::RandomnessAccountData;

use crate::errors::CasinoError;

/// Address of the ORAO randomness account for `seed`.
pub fn randomness_address(seed: &[u8; 32]) -> Pubkey {
    orao_solana_vrf::randomness_account_address(&orao_solana_vrf::ID, seed)
}

/// Reads the ORAO randomness account of a bet. Returns `None` while pending.
pub fn read_randomness(account: &AccountInfo, seed: &[u8; 32]) -> Result<Option<[u8; 64]>> {
    require_keys_eq!(*account.owner, orao_solana_vrf::ID, CasinoError::RandomnessMismatch);
    require_keys_eq!(account.key(), randomness_address(seed), CasinoError::RandomnessMismatch);
    let data = account.try_borrow_data()?;
    let parsed = RandomnessAccountData::try_deserialize(&mut &data[..])?;
    require!(parsed.seed() == seed, CasinoError::RandomnessMismatch);
    Ok(parsed.fulfilled_randomness().copied())
}

/// Independent random word for round `index`.
pub fn round_word(randomness: &[u8; 64], index: u8) -> u64 {
    let hash = hashv(&[randomness, &[index]]);
    u64::from_le_bytes(hash.to_bytes()[..8].try_into().unwrap())
}
