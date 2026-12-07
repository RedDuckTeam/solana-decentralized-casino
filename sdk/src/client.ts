import {
  BN,
  EventParser,
  Program,
  type IdlAccounts,
  type IdlEvents,
  type IdlTypes,
  type Provider,
} from '@coral-xyz/anchor';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  NATIVE_MINT,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createSyncNativeInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import {
  ComputeBudgetProgram,
  PublicKey,
  SystemProgram,
  type Connection,
  type TransactionInstruction,
} from '@solana/web3.js';

import {
  CASINO_PROGRAM_ID,
  ORAO_VRF_PROGRAM_ID,
  PLACE_BET_COMPUTE_UNITS,
  SETTLE_COMPUTE_UNITS,
} from './constants';
import { type GameBet } from './games';
import type { Casino } from './idl/casino';
import idl from './idl/casino.json';
import { decodeOraoRandomness, fetchOraoNetworkState, type OraoNetworkState } from './orao';
import {
  betPda,
  casinoPda,
  encodeReferralCode,
  oraoNetworkStatePda,
  oraoRandomnessPda,
  playerPda,
  referralCodePda,
  referralRewardsPda,
  tokenConfigPda,
  vaultAuthorityPda,
  vrfSeed,
} from './pda';

export type CasinoAccount = IdlAccounts<Casino>['casino'];
export type TokenConfigAccount = IdlAccounts<Casino>['tokenConfig'];
export type PlayerAccount = IdlAccounts<Casino>['player'];
export type BetAccount = IdlAccounts<Casino>['bet'];
export type ReferralCodeAccount = IdlAccounts<Casino>['referralCode'];
export type ReferralRewardsAccount = IdlAccounts<Casino>['referralRewards'];
export type CasinoParams = IdlTypes<Casino>['casinoParams'];
export type BetSettledEvent = IdlEvents<Casino>['betSettled'];
export type BetPlacedEvent = IdlEvents<Casino>['betPlaced'];
export type BetRefundedEvent = IdlEvents<Casino>['betRefunded'];

export type CasinoEvent =
  | { name: 'betPlaced'; data: BetPlacedEvent }
  | { name: 'betSettled'; data: BetSettledEvent }
  | { name: 'betRefunded'; data: BetRefundedEvent }
  | { name: string; data: Record<string, unknown> };

export const DEFAULT_CASINO_PARAMS: CasinoParams = {
  houseEdgeBps: 100,
  betFeeBps: 100,
  maxBetsPerRound: 100,
  refundTimeoutSlots: new BN(750),
  maxExposureBps: 2_500,
  vipFeeDiscountBps: [0, 1_000, 2_500, 5_000],
  referralTierRebateBps: [1_000, 2_000, 3_000],
  disabledGames: 0,
  paused: false,
};

const toBN = (v: bigint | number | BN) => (BN.isBN(v) ? (v as BN) : new BN(v.toString()));

const randomBytes = (n: number) => {
  const bytes = new Uint8Array(n);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
};

export interface PlaceBetParams {
  wallet: PublicKey;
  mint: PublicKey;
  game: GameBet;
  /** Stake of one round, in base units. */
  amount: bigint;
  /** Number of rounds (auto-bet). */
  count: number;
  /** 32 random bytes; generated when omitted. */
  clientSeed?: Uint8Array;
  /** Optional priority fee in micro-lamports per compute unit. */
  priorityFee?: number;
}

export interface PlaceBetResult {
  instructions: TransactionInstruction[];
  vrfSeed: Uint8Array;
  randomnessAccount: PublicKey;
  escrow: bigint;
}

/**
 * Typed access to the casino program: account fetchers and instruction
 * builders. It never signs: callers put the instructions in a transaction and
 * sign with a wallet adapter or a keypair.
 */
export class CasinoClient {
  readonly program: Program<Casino>;
  private oraoState?: OraoNetworkState;
  private readonly mintPrograms = new Map<string, PublicKey>();

  constructor(readonly connection: Connection) {
    this.program = new Program<Casino>(idl as Casino, { connection } as Provider);
  }

  get programId() {
    return CASINO_PROGRAM_ID;
  }

  // -------------------------------------------------------------------------
  // Accounts
  // -------------------------------------------------------------------------

  fetchCasino(): Promise<CasinoAccount | null> {
    return this.program.account.casino.fetchNullable(casinoPda());
  }

  fetchTokenConfig(mint: PublicKey): Promise<TokenConfigAccount | null> {
    return this.program.account.tokenConfig.fetchNullable(tokenConfigPda(mint));
  }

  async fetchTokenConfigs() {
    const all = await this.program.account.tokenConfig.all();
    return all.map(({ account }) => account);
  }

  fetchPlayer(wallet: PublicKey): Promise<PlayerAccount | null> {
    return this.program.account.player.fetchNullable(playerPda(wallet));
  }

  async fetchPlayers() {
    return this.program.account.player.all();
  }

  fetchBet(wallet: PublicKey): Promise<BetAccount | null> {
    return this.program.account.bet.fetchNullable(betPda(wallet));
  }

  async fetchPendingBets() {
    return this.program.account.bet.all();
  }

  fetchReferralCode(code: string | Uint8Array): Promise<ReferralCodeAccount | null> {
    const bytes = typeof code === 'string' ? encodeReferralCode(code) : code;
    return this.program.account.referralCode.fetchNullable(referralCodePda(bytes));
  }

  async fetchReferralCodesOf(owner: PublicKey) {
    return this.program.account.referralCode.all([
      { memcmp: { offset: 8, bytes: owner.toBase58() } },
    ]);
  }

  fetchReferralRewards(referrer: PublicKey, mint: PublicKey) {
    return this.program.account.referralRewards.fetchNullable(
      referralRewardsPda(referrer, mint),
    );
  }

  async fetchReferralRewardsOf(referrer: PublicKey) {
    const all = await this.program.account.referralRewards.all([
      { memcmp: { offset: 8, bytes: referrer.toBase58() } },
    ]);
    return all.map(({ account }) => account);
  }

  async vaultBalance(mint: PublicKey): Promise<bigint> {
    const tokenProgram = await this.tokenProgramOf(mint);
    const vault = getAssociatedTokenAddressSync(mint, vaultAuthorityPda(), true, tokenProgram);
    const balance = await this.connection.getTokenAccountBalance(vault).catch(() => null);
    return balance ? BigInt(balance.value.amount) : 0n;
  }

  /** Token program that owns `mint` (SPL Token or Token-2022). */
  async tokenProgramOf(mint: PublicKey): Promise<PublicKey> {
    const cached = this.mintPrograms.get(mint.toBase58());
    if (cached) return cached;
    const info = await this.connection.getAccountInfo(mint);
    if (!info) throw new Error(`Mint ${mint.toBase58()} not found`);
    this.mintPrograms.set(mint.toBase58(), info.owner);
    return info.owner;
  }

  async isRandomnessFulfilled(seed: Uint8Array | number[]): Promise<boolean> {
    const info = await this.connection.getAccountInfo(
      oraoRandomnessPda(Uint8Array.from(seed)),
    );
    return !!info && decodeOraoRandomness(info.data).randomness !== null;
  }

  // -------------------------------------------------------------------------
  // Player instructions
  // -------------------------------------------------------------------------

  async placeBet(params: PlaceBetParams): Promise<PlaceBetResult> {
    const { wallet, mint, game, amount, count } = params;
    const [casino, player, tokenProgram, orao] = await Promise.all([
      this.fetchCasino(),
      this.fetchPlayer(wallet),
      this.tokenProgramOf(mint),
      this.oraoNetworkState(),
    ]);
    if (!casino) throw new Error('Casino is not initialized on this cluster');

    const instructions: TransactionInstruction[] = [
      ComputeBudgetProgram.setComputeUnitLimit({ units: PLACE_BET_COMPUTE_UNITS }),
    ];
    if (params.priorityFee) {
      instructions.push(
        ComputeBudgetProgram.setComputeUnitPrice({ microLamports: params.priorityFee }),
      );
    }

    const playerTokenAccount = getAssociatedTokenAddressSync(mint, wallet, false, tokenProgram);
    const stakes = amount * BigInt(count);
    const feeBps = this.feeBps(casino, player?.vipRank ?? 0);
    const escrow = stakes + (stakes * BigInt(feeBps)) / 10_000n;

    if (mint.equals(NATIVE_MINT)) {
      instructions.push(...(await this.wrapSolIxs(wallet, escrow)));
    }

    // Referral accounts, when the player signed up with a code.
    let referralCode: PublicKey | null = null;
    let referralRewards: PublicKey | null = null;
    if (player?.referralCode) {
      referralCode = player.referralCode;
      const code = await this.program.account.referralCode.fetch(referralCode);
      referralRewards = referralRewardsPda(code.owner, mint);
      const exists = await this.connection.getAccountInfo(referralRewards);
      if (!exists) {
        instructions.push(
          await this.program.methods
            .initReferralRewards(code.owner)
            .accountsPartial({
              payer: wallet,
              mint,
              referralRewards,
              systemProgram: SystemProgram.programId,
            })
            .instruction(),
        );
      }
    }

    const clientSeed = params.clientSeed ?? randomBytes(32);
    const seed = vrfSeed(wallet, clientSeed);
    const randomnessAccount = oraoRandomnessPda(seed);

    instructions.push(
      await this.program.methods
        .placeBet(game as never, toBN(amount), count, Array.from(clientSeed))
        .accountsPartial({
          wallet,
          casino: casinoPda(),
          mint,
          tokenConfig: tokenConfigPda(mint),
          player: playerPda(wallet),
          bet: betPda(wallet),
          vaultAuthority: vaultAuthorityPda(),
          vault: getAssociatedTokenAddressSync(mint, vaultAuthorityPda(), true, tokenProgram),
          playerTokenAccount,
          referralCode,
          referralRewards,
          vrfNetworkState: oraoNetworkStatePda(),
          vrfTreasury: orao.treasury,
          vrfRequest: randomnessAccount,
          vrfProgram: ORAO_VRF_PROGRAM_ID,
          tokenProgram,
          systemProgram: SystemProgram.programId,
        })
        .instruction(),
    );

    return { instructions, vrfSeed: seed, randomnessAccount, escrow };
  }

  /** Settles the pending bet of `player`. Anyone can send it once VRF is fulfilled. */
  async settleBet(caller: PublicKey, player: PublicKey): Promise<TransactionInstruction[]> {
    const bet = await this.fetchBet(player);
    if (!bet) throw new Error('No pending bet');
    return this.settleBetIxs(caller, player, bet);
  }

  async settleBetIxs(
    caller: PublicKey,
    player: PublicKey,
    bet: BetAccount,
  ): Promise<TransactionInstruction[]> {
    const tokenProgram = await this.tokenProgramOf(bet.mint);
    const playerTokenAccount = getAssociatedTokenAddressSync(bet.mint, player, true, tokenProgram);
    return [
      ComputeBudgetProgram.setComputeUnitLimit({ units: SETTLE_COMPUTE_UNITS }),
      createAssociatedTokenAccountIdempotentInstruction(
        caller,
        playerTokenAccount,
        player,
        bet.mint,
        tokenProgram,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      ),
      await this.program.methods
        .settleBet()
        .accountsPartial({
          caller,
          casino: casinoPda(),
          playerWallet: player,
          bet: betPda(player),
          mint: bet.mint,
          tokenConfig: tokenConfigPda(bet.mint),
          vaultAuthority: vaultAuthorityPda(),
          vault: getAssociatedTokenAddressSync(bet.mint, vaultAuthorityPda(), true, tokenProgram),
          playerTokenAccount,
          vrfRequest: oraoRandomnessPda(Uint8Array.from(bet.vrfSeed)),
          referralRewards: bet.referrer ? referralRewardsPda(bet.referrer, bet.mint) : null,
          tokenProgram,
        })
        .instruction(),
    ];
  }

  /** Refunds a bet whose randomness never arrived. Anyone can send it after the timeout. */
  async refundBet(caller: PublicKey, player: PublicKey): Promise<TransactionInstruction[]> {
    const bet = await this.fetchBet(player);
    if (!bet) throw new Error('No pending bet');
    const tokenProgram = await this.tokenProgramOf(bet.mint);
    const playerTokenAccount = getAssociatedTokenAddressSync(bet.mint, player, true, tokenProgram);
    return [
      createAssociatedTokenAccountIdempotentInstruction(
        caller,
        playerTokenAccount,
        player,
        bet.mint,
        tokenProgram,
      ),
      await this.program.methods
        .refundBet()
        .accountsPartial({
          caller,
          casino: casinoPda(),
          playerWallet: player,
          bet: betPda(player),
          mint: bet.mint,
          tokenConfig: tokenConfigPda(bet.mint),
          vaultAuthority: vaultAuthorityPda(),
          vault: getAssociatedTokenAddressSync(bet.mint, vaultAuthorityPda(), true, tokenProgram),
          playerTokenAccount,
          vrfRequest: oraoRandomnessPda(Uint8Array.from(bet.vrfSeed)),
          tokenProgram,
        })
        .instruction(),
    ];
  }

  async createReferralCode(owner: PublicKey, code: string) {
    const bytes = encodeReferralCode(code);
    return this.program.methods
      .createReferralCode(Array.from(bytes))
      .accountsPartial({
        owner,
        referralCode: referralCodePda(bytes),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  async useReferralCode(wallet: PublicKey, code: string) {
    return this.program.methods
      .useReferralCode()
      .accountsPartial({
        wallet,
        player: playerPda(wallet),
        referralCode: referralCodePda(encodeReferralCode(code)),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  async claimReferralRewards(referrer: PublicKey, mint: PublicKey) {
    const tokenProgram = await this.tokenProgramOf(mint);
    const destination = getAssociatedTokenAddressSync(mint, referrer, true, tokenProgram);
    return [
      createAssociatedTokenAccountIdempotentInstruction(
        referrer,
        destination,
        referrer,
        mint,
        tokenProgram,
      ),
      await this.program.methods
        .claimReferralRewards()
        .accountsPartial({
          referrer,
          casino: casinoPda(),
          mint,
          tokenConfig: tokenConfigPda(mint),
          referralRewards: referralRewardsPda(referrer, mint),
          vaultAuthority: vaultAuthorityPda(),
          vault: getAssociatedTokenAddressSync(mint, vaultAuthorityPda(), true, tokenProgram),
          destination,
          tokenProgram,
        })
        .instruction(),
    ];
  }

  // -------------------------------------------------------------------------
  // Admin instructions
  // -------------------------------------------------------------------------

  initialize(admin: PublicKey, params: CasinoParams = DEFAULT_CASINO_PARAMS) {
    return this.program.methods
      .initialize(params)
      .accountsPartial({
        admin,
        casino: casinoPda(),
        vaultAuthority: vaultAuthorityPda(),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  updateConfig(admin: PublicKey, params: CasinoParams) {
    return this.program.methods
      .updateConfig(params)
      .accountsPartial({ admin, casino: casinoPda() })
      .instruction();
  }

  proposeAdmin(admin: PublicKey, newAdmin: PublicKey) {
    return this.program.methods
      .proposeAdmin(newAdmin)
      .accountsPartial({ admin, casino: casinoPda() })
      .instruction();
  }

  acceptAdmin(newAdmin: PublicKey) {
    return this.program.methods
      .acceptAdmin()
      .accountsPartial({ newAdmin, casino: casinoPda() })
      .instruction();
  }

  async configureToken(
    admin: PublicKey,
    mint: PublicKey,
    opts: { enabled: boolean; minBet: bigint; maxBet: bigint },
  ) {
    const tokenProgram = await this.tokenProgramOf(mint);
    return this.program.methods
      .configureToken(opts.enabled, toBN(opts.minBet), toBN(opts.maxBet))
      .accountsPartial({
        admin,
        casino: casinoPda(),
        mint,
        tokenConfig: tokenConfigPda(mint),
        vaultAuthority: vaultAuthorityPda(),
        vault: getAssociatedTokenAddressSync(mint, vaultAuthorityPda(), true, tokenProgram),
        tokenProgram,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  async depositLiquidity(depositor: PublicKey, mint: PublicKey, amount: bigint) {
    const tokenProgram = await this.tokenProgramOf(mint);
    const ixs: TransactionInstruction[] = [];
    if (mint.equals(NATIVE_MINT)) ixs.push(...(await this.wrapSolIxs(depositor, amount)));
    ixs.push(
      await this.program.methods
        .depositLiquidity(toBN(amount))
        .accountsPartial({
          depositor,
          casino: casinoPda(),
          mint,
          tokenConfig: tokenConfigPda(mint),
          vaultAuthority: vaultAuthorityPda(),
          vault: getAssociatedTokenAddressSync(mint, vaultAuthorityPda(), true, tokenProgram),
          depositorTokenAccount: getAssociatedTokenAddressSync(mint, depositor, true, tokenProgram),
          tokenProgram,
        })
        .instruction(),
    );
    return ixs;
  }

  async withdrawLiquidity(admin: PublicKey, mint: PublicKey, amount: bigint) {
    const tokenProgram = await this.tokenProgramOf(mint);
    const destination = getAssociatedTokenAddressSync(mint, admin, true, tokenProgram);
    return [
      createAssociatedTokenAccountIdempotentInstruction(admin, destination, admin, mint, tokenProgram),
      await this.program.methods
        .withdrawLiquidity(toBN(amount))
        .accountsPartial({
          admin,
          casino: casinoPda(),
          mint,
          tokenConfig: tokenConfigPda(mint),
          vaultAuthority: vaultAuthorityPda(),
          vault: getAssociatedTokenAddressSync(mint, vaultAuthorityPda(), true, tokenProgram),
          destination,
          tokenProgram,
        })
        .instruction(),
    ];
  }

  setVipRank(admin: PublicKey, wallet: PublicKey, rank: number) {
    return this.program.methods
      .setVipRank(wallet, rank)
      .accountsPartial({
        admin,
        casino: casinoPda(),
        player: playerPda(wallet),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  setReferralTier(admin: PublicKey, code: string, tier: number) {
    return this.program.methods
      .setReferralTier(tier)
      .accountsPartial({
        admin,
        casino: casinoPda(),
        referralCode: referralCodePda(encodeReferralCode(code)),
      })
      .instruction();
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  /** Bet fee in bps for a VIP rank. */
  feeBps(casino: CasinoAccount, vipRank: number): number {
    const discount = casino.vipFeeDiscountBps[Math.min(vipRank, 3)];
    return Math.floor((casino.betFeeBps * (10_000 - discount)) / 10_000);
  }

  /** Parses casino events from transaction logs. */
  parseEvents(logs: string[]): CasinoEvent[] {
    const parser = new EventParser(CASINO_PROGRAM_ID, this.program.coder);
    return Array.from(parser.parseLogs(logs)).map((e) => ({
      ...e,
      name: e.name.charAt(0).toLowerCase() + e.name.slice(1),
    })) as CasinoEvent[];
  }

  /**
   * Recent casino events, newest first. Pass `player` to read the history of
   * one wallet (its bet account address is stable across bets).
   */
  async fetchRecentEvents(opts: { player?: PublicKey; limit?: number } = {}) {
    const address = opts.player ? betPda(opts.player) : CASINO_PROGRAM_ID;
    const signatures = await this.connection.getSignaturesForAddress(address, {
      limit: opts.limit ?? 50,
    });
    const ok = signatures.filter((s) => !s.err);
    const txs = await this.connection.getTransactions(
      ok.map((s) => s.signature),
      { maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
    );
    const events: (CasinoEvent & { signature: string; blockTime: number | null })[] = [];
    txs.forEach((tx, i) => {
      if (!tx?.meta?.logMessages) return;
      for (const event of this.parseEvents(tx.meta.logMessages)) {
        events.push({ ...event, signature: ok[i].signature, blockTime: ok[i].blockTime ?? null });
      }
    });
    return events;
  }

  private async oraoNetworkState() {
    this.oraoState ??= await fetchOraoNetworkState(this.connection);
    return this.oraoState;
  }

  private async wrapSolIxs(owner: PublicKey, lamports: bigint) {
    const ata = getAssociatedTokenAddressSync(NATIVE_MINT, owner, false, TOKEN_PROGRAM_ID);
    const balance = await this.connection.getTokenAccountBalance(ata).catch(() => null);
    const shortfall = lamports - BigInt(balance?.value.amount ?? '0');
    const ixs: TransactionInstruction[] = [
      createAssociatedTokenAccountIdempotentInstruction(owner, ata, owner, NATIVE_MINT),
    ];
    if (shortfall > 0n) {
      ixs.push(
        SystemProgram.transfer({ fromPubkey: owner, toPubkey: ata, lamports: shortfall }),
        createSyncNativeInstruction(ata),
      );
    }
    return ixs;
  }
}
