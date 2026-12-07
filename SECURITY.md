# Security Policy

A program or a signing flow ships once and can hold real money — this is the
org-wide default policy for handling that responsibly, adapted for this
repository.

## Reporting a Vulnerability

Please report security issues privately through GitHub Security Advisories on
this repository, rather than opening a public issue. If advisories aren't
enabled yet, contact the maintainers privately before publishing any details.

Note: enabling private vulnerability reporting is a separate, per-repository
setting (Settings → Security → Private vulnerability reporting) — this file
existing doesn't turn it on by itself.

## Scope

Security-sensitive areas in this repository include:

- The on-chain program: account validation, PDA seeds, signer and owner checks.
- Vault accounting: payout reservation, exposure limits, withdrawals and referral rebates.
- Randomness: ORAO VRF request seeds, reading fulfilled randomness, settlement and refunds.
- Game math: payout tables and the probability-based multipliers.
- Wallet connection, transaction building and signing in the SDK and the app.
- Admin authority and the two-step admin transfer.

## Important Notes

`main` is the only supported branch. The program has not been audited:
get an independent audit before holding real bankroll in the vault.
