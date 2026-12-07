import { BN } from '@coral-xyz/anchor';
import { Keypair, type PublicKey } from '@solana/web3.js';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  Bets,
  DEFAULT_CASINO_PARAMS,
  PlinkoRisk,
  ROULETTE_NUMBERS,
  WheelRisk,
  betPda,
  resolveRound,
  roundWord,
  type BetSettledEvent,
  type GameBet,
} from '../sdk/src';
import { Harness, ORAO_REQUEST_FEE } from './harness';

const UNIT = 1_000_000n; // 1 token with 6 decimals
const EDGE = DEFAULT_CASINO_PARAMS.houseEdgeBps;

describe('casino program', () => {
  let h: Harness;
  let admin: Keypair;
  let player: Keypair;
  let keeper: Keypair;
  let mint: PublicKey;

  const settledEvent = (logs: string[]) => {
    const event = h.client.parseEvents(logs).find((e) => e.name === 'betSettled');
    expect(event, 'BetSettled event').toBeTruthy();
    return event!.data as BetSettledEvent;
  };

  /** Places a bet, fulfils it through ORAO and settles it from a third-party keeper. */
  const playRound = async (wallet: Keypair, game: GameBet, amount: bigint, count = 1) => {
    const placed = await h.client.placeBet({ wallet: wallet.publicKey, mint, game, amount, count });
    h.send(placed.instructions, [wallet]);
    const randomness = h.fulfill(placed.vrfSeed, keeper);
    const before = h.tokenBalance(mint, wallet.publicKey);
    const meta = h.send(await h.client.settleBet(keeper.publicKey, wallet.publicKey), [keeper]);
    const event = settledEvent(meta.logs());
    const paid = h.tokenBalance(mint, wallet.publicKey) - before;
    return { placed, randomness, event, paid };
  };

  beforeEach(async () => {
    h = new Harness();
    admin = h.wallet();
    player = h.wallet();
    keeper = h.wallet();
    mint = h.createMint(admin);
    h.mintTo(mint, admin, admin.publicKey, 1_000_000n * UNIT);
    h.mintTo(mint, admin, player.publicKey, 10_000n * UNIT);

    h.send([await h.client.initialize(admin.publicKey)], [admin]);
    h.send(
      [
        await h.client.configureToken(admin.publicKey, mint, {
          enabled: true,
          minBet: UNIT / 10n,
          maxBet: 10_000n * UNIT,
        }),
      ],
      [admin],
    );
    h.send(await h.client.depositLiquidity(admin.publicKey, mint, 500_000n * UNIT), [admin]);
  });

  it('places, fulfils through ORAO and settles a coinflip bet', async () => {
    const amount = 10n * UNIT;
    const startBalance = h.tokenBalance(mint, player.publicKey);
    const placed = await h.client.placeBet({
      wallet: player.publicKey,
      mint,
      game: Bets.coinflip(0),
      amount,
      count: 1,
    });
    const treasuryBefore = h.lamports(h.oraoTreasury);
    h.send(placed.instructions, [player]);

    // stake + 1% fee left the wallet, VRF fee went to the ORAO treasury
    const fee = amount / 100n;
    expect(h.tokenBalance(mint, player.publicKey)).toBe(startBalance - amount - fee);
    expect(h.lamports(h.oraoTreasury) - treasuryBefore).toBe(ORAO_REQUEST_FEE);

    const bet = await h.client.fetchBet(player.publicKey);
    expect(bet?.escrow.toString()).toBe((amount + fee).toString());
    const config = await h.client.fetchTokenConfig(mint);
    expect(config?.locked.toString()).toBe(((amount * 2n * 9_900n) / 10_000n).toString());

    // cannot settle before randomness arrives
    const early = h.expectFailure(await h.client.settleBet(keeper.publicKey, player.publicKey), [keeper]);
    expect(early).toContain('RandomnessNotFulfilled');

    const randomness = h.fulfill(placed.vrfSeed, keeper);
    const meta = h.send(await h.client.settleBet(keeper.publicKey, player.publicKey), [keeper]);
    const event = settledEvent(meta.logs());

    const expected = resolveRound(Bets.coinflip(0), amount, EDGE, roundWord(randomness, 0));
    expect(event.rounds[0].outcome.toString()).toBe(expected.outcome.toString());
    expect(event.totalPayout.toString()).toBe(expected.payout.toString());
    expect(h.tokenBalance(mint, player.publicKey)).toBe(startBalance - amount - fee + expected.payout);

    // bet account closed, reservation released
    expect(h.account(betPda(player.publicKey))).toBeNull();
    expect((await h.client.fetchTokenConfig(mint))?.locked.toString()).toBe('0');
  });

  it('allows only one pending bet per player', async () => {
    const first = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.slots(), amount: UNIT, count: 1 });
    h.send(first.instructions, [player]);
    const second = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.slots(), amount: UNIT, count: 1 });
    expect(h.expectFailure(second.instructions, [player])).toContain('already in use');
  });

  it('resolves every game exactly like the off-chain mirror', async () => {
    const stakes = Array(ROULETTE_NUMBERS).fill(0n);
    stakes[0] = UNIT;
    stakes[17] = 2n * UNIT;
    const games: [GameBet, bigint][] = [
      [Bets.coinflip(1), UNIT],
      [Bets.dice(4_200, true), UNIT],
      [Bets.limbo(25_000), UNIT],
      [Bets.blastOff(15_000), UNIT],
      [Bets.slide(30_000), UNIT],
      [Bets.rockPaperScissors(2), UNIT],
      [Bets.roulette(stakes), 3n * UNIT],
      [Bets.wheel(WheelRisk.Medium), UNIT],
      [Bets.plinko(16, PlinkoRisk.High), UNIT],
      [Bets.slots(), UNIT],
    ];
    for (const [game, amount] of games) {
      const count = 5;
      const { randomness, event, paid } = await playRound(player, game, amount, count);
      let expectedTotal = 0n;
      for (let i = 0; i < count; i++) {
        const expected = resolveRound(game, amount, EDGE, roundWord(randomness, i));
        expect(event.rounds[i].outcome.toString(), JSON.stringify(game)).toBe(expected.outcome.toString());
        expect(event.rounds[i].payout.toString()).toBe(expected.payout.toString());
        expectedTotal += expected.payout;
      }
      expect(paid).toBe(expectedTotal);
    }
  });

  it('refunds only after the timeout and only while randomness is missing', async () => {
    const amount = 5n * UNIT;
    const startBalance = h.tokenBalance(mint, player.publicKey);
    const placed = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.dice(5_000, false), amount, count: 1 });
    h.send(placed.instructions, [player]);

    const early = h.expectFailure(await h.client.refundBet(keeper.publicKey, player.publicKey), [keeper]);
    expect(early).toContain('RefundTooEarly');

    h.warpSlots(Number(DEFAULT_CASINO_PARAMS.refundTimeoutSlots) + 1);
    h.send(await h.client.refundBet(keeper.publicKey, player.publicKey), [keeper]);
    expect(h.tokenBalance(mint, player.publicKey)).toBe(startBalance);
    expect(h.account(betPda(player.publicKey))).toBeNull();
    expect((await h.client.fetchTokenConfig(mint))?.locked.toString()).toBe('0');

    // a fulfilled bet can never be refunded, even after the timeout
    const next = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.dice(5_000, false), amount, count: 1 });
    h.send(next.instructions, [player]);
    h.fulfill(next.vrfSeed, keeper);
    h.warpSlots(Number(DEFAULT_CASINO_PARAMS.refundTimeoutSlots) + 1);
    const refund = h.expectFailure(await h.client.refundBet(keeper.publicKey, player.publicKey), [keeper]);
    expect(refund).toContain('RandomnessAlreadyFulfilled');
  });

  it('rejects bets the vault cannot cover', async () => {
    // 100x limbo: 10_000 tokens * 100 = 1_000_000 > 25% of 500_000 free liquidity
    const placed = await h.client.placeBet({
      wallet: player.publicKey,
      mint,
      game: Bets.limbo(1_000_000),
      amount: 10_000n * UNIT,
      count: 1,
    });
    expect(h.expectFailure(placed.instructions, [player])).toContain('ExposureTooHigh');
  });

  it('validates game parameters and token limits', async () => {
    const bad = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.dice(100, false), amount: UNIT, count: 1 });
    expect(h.expectFailure(bad.instructions, [player])).toContain('InvalidGameParams');
    const tooSmall = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.coinflip(0), amount: 1n, count: 1 });
    expect(h.expectFailure(tooSmall.instructions, [player])).toContain('BetTooSmall');
    const tooMany = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.coinflip(0), amount: UNIT, count: 101 });
    expect(h.expectFailure(tooMany.instructions, [player])).toContain('InvalidBetCount');
  });

  it('credits referral rebates and applies VIP discounts', async () => {
    const referrer = h.wallet();
    h.send([await h.client.createReferralCode(referrer.publicKey, 'duck_42')], [referrer]);
    h.send([await h.client.useReferralCode(player.publicKey, 'duck_42')], [player]);
    expect(
      h.expectFailure([await h.client.useReferralCode(player.publicKey, 'duck_42')], [player]),
    ).toContain('ReferralAlreadySet');

    // Gold VIP: 50% off the 1% fee
    h.send([await h.client.setVipRank(admin.publicKey, player.publicKey, 3)], [admin]);
    const amount = 100n * UNIT;
    const { event } = await playRound(player, Bets.coinflip(0), amount);
    const fee = (amount * 50n) / 10_000n;
    expect(event.fee.toString()).toBe(fee.toString());

    // tier 0 rebate: 10% of the fee
    const rewards = await h.client.fetchReferralRewards(referrer.publicKey, mint);
    expect(rewards?.accrued.toString()).toBe((fee / 10n).toString());

    h.send(await h.client.claimReferralRewards(referrer.publicKey, mint), [referrer]);
    expect(h.tokenBalance(mint, referrer.publicKey)).toBe(fee / 10n);
    expect((await h.client.fetchTokenConfig(mint))?.referralOwed.toString()).toBe('0');

    // higher tier set by the admin
    h.send([await h.client.setReferralTier(admin.publicKey, 'duck_42', 2)], [admin]);
    expect((await h.client.fetchReferralCode('duck_42'))?.tier).toBe(2);
  });

  it('protects admin functions and reserved liquidity', async () => {
    const outsider = h.wallet();
    const params = { ...DEFAULT_CASINO_PARAMS, paused: true };
    const unauthorized = h.expectFailure([await h.client.updateConfig(outsider.publicKey, params)], [outsider]);
    expect(unauthorized).toContain('Unauthorized');

    // a pending 100x bet reserves liquidity that cannot be withdrawn
    const placed = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.limbo(1_000_000), amount: 1_000n * UNIT, count: 1 });
    h.send(placed.instructions, [player]);
    const config = (await h.client.fetchTokenConfig(mint))!;
    const vault = await h.client.vaultBalance(mint);
    const free = vault - BigInt(config.locked.toString());
    expect(
      h.expectFailure(await h.client.withdrawLiquidity(admin.publicKey, mint, free + 1n), [admin]),
    ).toContain('InsufficientLiquidity');
    h.send(await h.client.withdrawLiquidity(admin.publicKey, mint, free), [admin]);

    // pausing blocks new bets but settlement still works
    h.send([await h.client.updateConfig(admin.publicKey, params)], [admin]);
    h.fulfill(placed.vrfSeed, keeper);
    h.send(await h.client.settleBet(keeper.publicKey, player.publicKey), [keeper]);
    const paused = await h.client.placeBet({ wallet: player.publicKey, mint, game: Bets.coinflip(0), amount: UNIT, count: 1 });
    expect(h.expectFailure(paused.instructions, [player])).toContain('Paused');

    // two-step admin transfer
    const next = h.wallet();
    h.send([await h.client.proposeAdmin(admin.publicKey, next.publicKey)], [admin]);
    h.send([await h.client.acceptAdmin(next.publicKey)], [next]);
    expect((await h.client.fetchCasino())?.admin.toBase58()).toBe(next.publicKey.toBase58());
  });

  it('keeps the vault solvent over many random rounds', async () => {
    const wallets = [player, h.wallet(), h.wallet()];
    for (const w of wallets.slice(1)) h.mintTo(mint, admin, w.publicKey, 10_000n * UNIT);
    const games = [Bets.plinko(8, PlinkoRisk.ExtraHigh), Bets.limbo(50_000), Bets.wheel(WheelRisk.High), Bets.slots()];
    for (let i = 0; i < 12; i++) {
      const w = wallets[i % wallets.length];
      await playRound(w, games[i % games.length], 20n * UNIT, 10);
      const config = (await h.client.fetchTokenConfig(mint))!;
      const vault = await h.client.vaultBalance(mint);
      expect(vault >= BigInt(config.locked.toString()) + BigInt(config.referralOwed.toString())).toBe(true);
    }
    const config = (await h.client.fetchTokenConfig(mint))!;
    expect(config.betsSettled.toString()).toBe('12');
    expect(config.locked.toString()).toBe('0');
    expect(new BN(config.totalWagered).toString()).toBe((12n * 200n * UNIT).toString());
  });
});
