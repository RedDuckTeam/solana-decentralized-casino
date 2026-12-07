<p align="center">
  <a href="https://redduck.io/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=solana-decentralized-casino">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/redduck-logo-dark.svg">
      <img src=".github/assets/redduck-logo.svg" alt="RedDuck" width="240">
    </picture>
  </a>
</p>

<h1 align="center">Onchain Arcade · Solana</h1>

<p align="center">
  <b>The Solana edition of RedDuck's GameFi decentralized casino: ten games in one Anchor program, every round settled on-chain with ORAO VRF.</b>
</p>

---

A **fully on-chain, non-custodial casino** on Solana. Players bet SPL tokens or SOL straight from their wallets. The house bankroll sits in a program-owned vault, and every result comes from **ORAO VRF** (a verifiable random function). The program computes and pays every round itself: no game server and no house backend decide anything, and anyone can recompute any round from the data on-chain.

This is the Solana version of our [GameFi decentralized casino for EVM](https://github.com/RedDuckTeam/gamefi-decentralized-casino). It has the same ten games, the same frontend and the same feature set (auto-bet, refunds, VIP ranks, referrals, admin panel), rebuilt for Solana's account model.

## Live on devnet

| | |
| --- | --- |
| Program | [`HaqAqZEsWebUbt2E3XGZ5pR4VAPuWGZesKXRXBsUd8Uk`](https://solscan.io/account/HaqAqZEsWebUbt2E3XGZ5pR4VAPuWGZesKXRXBsUd8Uk?cluster=devnet) |
| Betting tokens | SOL and the test token TUSD [`4Q7rz9QyNtU3AMo7XGdw4h2LaFWNCEmzNivxfALBbnX1`](https://solscan.io/token/4Q7rz9QyNtU3AMo7XGdw4h2LaFWNCEmzNivxfALBbnX1?cluster=devnet) |
| Randomness | ORAO VRF on devnet |

The addresses are also in [`deployments/devnet.json`](deployments/devnet.json). To play, run the app (see below) with a wallet switched to devnet, and bet devnet SOL from [faucet.solana.com](https://faucet.solana.com).

## Built with

| Area | Technology |
| --- | --- |
| Program | Rust, Anchor 0.31, SPL Token and Token-2022 |
| Randomness | ORAO VRF v2 (CPI request, permissionless settlement) |
| SDK | TypeScript, `@coral-xyz/anchor`, `@solana/web3.js` |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Solana Wallet Adapter, TanStack Query, Zustand, Matter.js (Plinko) |
| Tests | Rust unit tests, LiteSVM integration tests against the real ORAO binary, Playwright end-to-end test |
| Keeper | Node.js settlement crank |
| Tooling | npm workspaces, ESLint, Prettier, Vitest, GitHub Actions |

## About this repository

Unlike the EVM repository, which publishes the frontend only, this one is the **complete product**: the on-chain program, the TypeScript SDK, the keeper, deployment scripts, tests and the frontend. Fork it and deploy it to devnet with a single command.

If you'd like to launch your own casino on top of this stack, Solana, EVM or both, [reach out to us](https://redduck.io/?utm_source=github&utm_medium=readme&utm_campaign=solana-decentralized-casino).

### From EVM to Solana

| | EVM edition | Solana edition |
| --- | --- | --- |
| Contracts | One contract per game | One Anchor program for all ten games |
| Randomness | Chainlink VRF callback | ORAO VRF request; anyone settles once it is fulfilled |
| Betting | ERC-20 `approve` + `playGame` | One transaction, no approval step; SOL is wrapped automatically |
| Bankroll | GMX-style liquidity pool | Program-owned vault with per-bet payout reservation |
| History and stats | The Graph subgraphs | Program events read over RPC |
| Admin access | Contract roles plus a signed-message backend | On-chain admin authority; no backend |
| Wallets | Reown AppKit (EVM wallets) | Solana Wallet Adapter (Phantom, Solflare, Backpack and other Wallet Standard wallets) |

## Why on-chain?

- **Provably fair.** Randomness comes from ORAO VRF: an independent oracle network signs each request seed, and the program reads the fulfilled value. The SDK has an off-chain mirror of every game (`resolveRound`), so anyone can recompute a round from the VRF output stored with the bet.
- **Non-custodial.** The casino keeps no player balances. Stakes move from the player's wallet into the vault when the bet is placed, and winnings go straight back when it settles.
- **The house cannot back out.** Settlement is permissionless and fixed by the VRF output, so neither the house nor the player can choose which rounds count. A bet can only be refunded while its randomness is *missing*; once randomness is fulfilled, the bet can only be settled.
- **Solvency is enforced on-chain.** Every pending bet reserves its worst-case payout in the vault. A bet whose maximum payout exceeds a share of the free liquidity is rejected, and the admin can only withdraw liquidity that is not reserved.

## How a game round works

1. The player sends `place_bet` with the game parameters, the stake per round, the number of rounds (auto-bet) and 32 random bytes. The stake plus fee moves into the vault, and the program requests randomness from ORAO through CPI. The player pays ORAO's fee (0.0003 SOL on devnet at the time of writing).
2. ORAO's fulfillment authorities answer the request within seconds.
3. Anyone sends `settle_bet`: usually the keeper, or the player's own app if the keeper is slow. The program derives one random word per round (`sha256(vrf_output ‖ round_index)`), resolves every round, pays out, credits the referrer, closes the bet and emits `BetSettled` with each round's outcome.
4. If randomness never arrives, `refund_bet` returns the stake and fee once `refund_timeout_slots` have passed.

A player has at most one pending bet at a time. Auto-bet packs up to 100 rounds into that single bet and a single VRF request.

## Games

| Game | The gist | Return to player |
|---|---|---|
| **Dice** | Roll 00.00–99.99 under or over a target; win chance 2%–98% | 1 − edge |
| **Coinflip** | Heads or tails; pays 2 × (1 − edge) | 1 − edge |
| **Limbo** | Name a target multiplier (1.01x–100x); win if the generated multiplier reaches it | 1 − edge |
| **Blast Off** | Crash-style: cash out at your target before the rocket explodes | 1 − edge |
| **Slide** | A ticker stops on a multiplier; win if it is at least your target | 1 − edge |
| **Rock-Paper-Scissors** | A win pays 2 × (1 − edge); a draw returns 1 × (1 − edge) | 1 − edge |
| **Roulette** | European single-zero wheel; spread stakes over the 37 numbers; straight-up pays 36x | 97.3% |
| **Wheel** | 18 segments, 3 risk levels | 97.2% |
| **Plinko** | 8–16 rows, 4 risk levels, binomial ball path | 86%–98%, depending on the table |
| **Classic Slots** | 18 winning combinations, 31% hit rate, up to 500x | 95.1% |

`edge` is the configurable house edge, 1% by default. Roulette, Wheel, Plinko and Slots carry their edge in their payout tables. The tables live in [`programs/casino/src/constants.rs`](programs/casino/src/constants.rs) and are mirrored in the SDK, and unit tests simulate every game to check its RTP against them.

## Beyond the games

- **Fees and VIP ranks.** A bet fee (1% by default) is charged on top of the stake. Bronze, Silver and Gold ranks lower it. The admin sets ranks.
- **Referral program.** Players create codes and others sign up with them. The referrer earns a share of the fee of every referred bet, by tier. Rebates accrue on-chain per token and can be claimed at any time.
- **Multi-token.** Any SPL or Token-2022 mint can be enabled, each with its own minimum and maximum bet. SOL works through wrapped SOL, which the SDK wraps automatically.
- **Admin panel.** From the admin panel you can:
  - change the house edge, fees, limits and refund timeout;
  - pause betting or disable individual games;
  - manage tokens and vault liquidity;
  - set VIP ranks and referral tiers;
  - transfer the admin role in two steps.
- **Keeper.** A small crank settles fulfilled bets and refunds expired ones, so players confirm a single transaction per bet.

## Getting started

Requirements:
- Node.js 22+ and Rust.
- The Agave (Solana) CLI, 3.0 or later. Devnet and mainnet only accept new programs built for SBPF v3 (`cargo build-sbf --arch v3`).
- Anchor CLI 0.31.1, for the IDL.

```bash
npm install
npm run build:program      # target/deploy/casino.so
npm run build:idl          # target/idl and sdk/src/idl
npm run test:unit          # game math and RTP
npm run fetch:orao         # ORAO's program from devnet, for the integration tests
npm test                   # LiteSVM integration tests
```

### Deploy in one command

```bash
RPC_URL=<your devnet RPC> KEYPAIR=~/.config/solana/deployer.json npm run deploy -- --cluster devnet
```

The command does everything in one go:
1. Builds the program and the IDL.
2. Deploys or upgrades the program.
3. Initializes the casino.
4. Creates a 6-decimal test token (`TUSD`) and enables TUSD and SOL with their bet limits.
5. Funds both vaults.
6. Writes `deployments/<cluster>.json` and `app/.env.local`.

Re-running it only does what is missing: it upgrades the program only when the binary changes, tops the vaults up only to their targets, and reuses the same upload buffer after a failed upload, so no SOL is left behind in abandoned buffers.

Options:
- `--skip-build`
- `--liquidity <TUSD>`
- `--sol-liquidity <SOL>`
- `--mint <address>` to use an existing token instead of the test token.

Use a dedicated RPC: the public devnet endpoint rate-limits program uploads. For a deployment of your own, run `anchor keys sync` first to generate your program id.

Run the keeper with any funded keypair, and send players test tokens from the faucet:

```bash
RPC_URL=<rpc> KEYPAIR=./keeper.json npm run keeper
RPC_URL=<rpc> KEYPAIR=~/.config/solana/deployer.json npm run faucet -- --to <WALLET> --amount 1000 --sol 0.5
```

### Run the app

```bash
npm run dev
```

The deploy writes `app/.env.local`; see [`app/.env.example`](app/.env.example) for all options. Without a keeper, the app asks the player to confirm a second transaction that reveals the result. `VITE_SETTLE_GRACE_MS` sets how long it waits for a keeper first.

### End-to-end test against a deployment

```bash
RPC_URL=<rpc> KEYPAIR=<admin> KEEPER_KEYPAIR=<keeper> npm run e2e -- --cluster devnet
```

The test:
- creates and funds a fresh player;
- starts the app with a development-only test wallet (`VITE_ENABLE_TEST_WALLET`);
- places bets through the UI in Chrome and waits for ORAO and the keeper;
- checks every balance and result against the chain;
- opens the admin panel with the admin wallet.

### Localnet

`npm run localnet` starts a validator with both programs and an ORAO network config that trusts a local authority. `npm run local:fulfiller` then answers VRF requests the way ORAO's oracles do. The validator must support SBPF v3, so use Agave 3.0 or later.

## Project structure

```
programs/casino/      Anchor program (Rust)
  src/games.rs        game rules: validation, max payout, resolution, RTP unit tests
  src/constants.rs    limits and payout tables
  src/instructions/   admin, liquidity, referrals, place / settle / refund
sdk/                  TypeScript client: PDAs, instruction builders, ORAO helpers, round verifier
tests/                LiteSVM integration tests (the real program and the real ORAO binary)
keeper/               settlement crank
scripts/              deploy, faucet, localnet, local ORAO fulfiller, smoke test
e2e/                  browser test of a live deployment
app/                  React frontend
  src/hooks/          wallet, bets, balances, referrals, admin
  src/providers/      Solana connection and wallets, bet lifecycle events
  src/pages/          one page per game, plus landing, referrals, dashboard and admin
```

## Costs

Measured in the integration tests:

| | |
|---|---|
| Player's SOL cost per bet | ≈ 0.00165 SOL: ORAO's fee plus the rent left in ORAO's randomness account. The bet account's rent comes back at settlement. An auto-bet of up to 100 rounds costs the same. |
| `place_bet` | ≈ 52k compute units |
| `settle_bet` | ≈ 31k compute units for 1 round, ≈ 100k for 100 rounds |

## Security notes

- The program has not been audited. Get an independent audit before holding real bankroll in the vault. See [SECURITY.md](SECURITY.md).
- Keep `max_exposure_bps` at 50% or below. Vault solvency relies on it, and the program enforces the cap.
- The admin key controls fees, limits and withdrawals of free liquidity. Hold it in a multisig (Squads, for example) and use the two-step admin transfer.
- Game history in the app comes from RPC transaction history, which is enough for moderate traffic. For production volume, index the `BetSettled` events (Helius webhooks, Geyser or your own indexer).
- `VITE_ENABLE_TEST_WALLET` signs without confirmation. Never enable it in a build that real players use.

## License

[MIT](LICENSE) © RedDuck Limited
