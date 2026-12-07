import {
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  type AccountInfo,
  type Connection,
  type TransactionInstruction,
} from '@solana/web3.js';
import { address, getTransactionDecoder, lamports, type Address } from '@solana/kit';
import { FailedTransactionMetadata, LiteSVM, type TransactionMetadata } from 'litesvm';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  CASINO_PROGRAM_ID,
  CasinoClient,
  ORAO_VRF_PROGRAM_ID,
  buildLocalFulfillIxs,
  decodeOraoRandomness,
  encodeOraoNetworkState,
  oraoNetworkStatePda,
  oraoRandomnessPda,
} from '../sdk/src';

const ROOT = path.resolve(__dirname, '..');
export const ORAO_REQUEST_FEE = 300_000n;

const addr = (key: PublicKey): Address => address(key.toBase58());

/** Reads an account from LiteSVM in web3.js v1 shape. */
const readAccount = (svm: LiteSVM, key: PublicKey): AccountInfo<Buffer> | null => {
  const acc = svm.getAccount(addr(key));
  if (!acc.exists) return null;
  return {
    data: Buffer.from(acc.data),
    lamports: Number(acc.lamports),
    owner: new PublicKey(acc.programAddress),
    executable: acc.executable,
    rentEpoch: 0,
  };
};

/** Minimal `Connection` backed by LiteSVM, enough for the SDK's reads. */
const svmConnection = (svm: LiteSVM): Connection =>
  ({
    async getAccountInfo(key: PublicKey) {
      return readAccount(svm, key);
    },
    async getAccountInfoAndContext(key: PublicKey) {
      return { context: { slot: Number(svm.getClock().slot) }, value: readAccount(svm, key) };
    },
    async getTokenAccountBalance(key: PublicKey) {
      const acc = readAccount(svm, key);
      if (!acc) throw new Error('token account not found');
      const amount = acc.data.readBigUInt64LE(64);
      return { context: { slot: 0 }, value: { amount: amount.toString(), decimals: 0, uiAmount: null } };
    },
  }) as unknown as Connection;

export class Harness {
  readonly svm: LiteSVM;
  readonly client: CasinoClient;
  readonly oraoAuthority = Keypair.generate();
  readonly oraoTreasury = Keypair.generate().publicKey;

  constructor() {
    this.svm = new LiteSVM();
    this.svm.addProgram(addr(CASINO_PROGRAM_ID), readFileSync(path.join(ROOT, 'target/deploy/casino.so')));
    this.svm.addProgram(addr(ORAO_VRF_PROGRAM_ID), readFileSync(path.join(ROOT, 'tests/fixtures/orao_vrf.so')));
    this.client = new CasinoClient(svmConnection(this.svm));

    // ORAO network config with a local fulfillment authority.
    const data = encodeOraoNetworkState({
      authority: this.oraoAuthority.publicKey,
      treasury: this.oraoTreasury,
      requestFee: ORAO_REQUEST_FEE,
      fulfillmentAuthorities: [this.oraoAuthority.publicKey],
    });
    this.svm.setAccount({
      address: addr(oraoNetworkStatePda()),
      lamports: lamports(this.svm.minimumBalanceForRentExemption(BigInt(data.length))),
      data,
      programAddress: addr(ORAO_VRF_PROGRAM_ID),
      executable: false,
      space: BigInt(data.length),
    });
    this.svm.airdrop(addr(this.oraoTreasury), lamports(BigInt(LAMPORTS_PER_SOL)));
  }

  wallet(sol = 100): Keypair {
    const kp = Keypair.generate();
    this.svm.airdrop(addr(kp.publicKey), lamports(BigInt(sol * LAMPORTS_PER_SOL)));
    return kp;
  }

  /** Sends a transaction; throws with program logs if it fails. */
  send(ixs: TransactionInstruction[], signers: Keypair[]): TransactionMetadata {
    const result = this.trySend(ixs, signers);
    if (result instanceof FailedTransactionMetadata) {
      throw new Error(`${result.toString()}\n${result.meta().logs().join('\n')}`);
    }
    return result;
  }

  trySend(ixs: TransactionInstruction[], signers: Keypair[]) {
    const tx = new Transaction();
    tx.recentBlockhash = this.svm.latestBlockhash();
    tx.feePayer = signers[0].publicKey;
    tx.add(...ixs);
    tx.sign(...signers);
    const result = this.svm.sendTransaction(getTransactionDecoder().decode(tx.serialize()));
    this.svm.expireBlockhash();
    return result;
  }

  /** Error logs of a transaction expected to fail. */
  expectFailure(ixs: TransactionInstruction[], signers: Keypair[]): string {
    const result = this.trySend(ixs, signers);
    if (!(result instanceof FailedTransactionMetadata)) {
      throw new Error('Transaction unexpectedly succeeded');
    }
    return result.meta().logs().join('\n');
  }

  createMint(authority: Keypair, decimals = 6): PublicKey {
    const mint = Keypair.generate();
    this.send(
      [
        SystemProgram.createAccount({
          fromPubkey: authority.publicKey,
          newAccountPubkey: mint.publicKey,
          lamports: Number(this.svm.minimumBalanceForRentExemption(BigInt(MINT_SIZE))),
          space: MINT_SIZE,
          programId: TOKEN_PROGRAM_ID,
        }),
        createInitializeMint2Instruction(mint.publicKey, decimals, authority.publicKey, null),
      ],
      [authority, mint],
    );
    return mint.publicKey;
  }

  mintTo(mint: PublicKey, authority: Keypair, owner: PublicKey, amount: bigint) {
    const ata = getAssociatedTokenAddressSync(mint, owner, true);
    this.send(
      [
        createAssociatedTokenAccountIdempotentInstruction(authority.publicKey, ata, owner, mint),
        createMintToInstruction(mint, ata, authority.publicKey, amount),
      ],
      [authority],
    );
    return ata;
  }

  account(key: PublicKey) {
    return readAccount(this.svm, key);
  }

  lamports(key: PublicKey) {
    return BigInt(this.account(key)?.lamports ?? 0);
  }

  tokenBalance(mint: PublicKey, owner: PublicKey): bigint {
    const acc = this.account(getAssociatedTokenAddressSync(mint, owner, true));
    return acc ? acc.data.readBigUInt64LE(64) : 0n;
  }

  /** Answers an ORAO request the way a fulfillment authority would. */
  fulfill(seed: Uint8Array, payer: Keypair) {
    const request = this.account(oraoRandomnessPda(seed));
    if (!request) throw new Error('randomness request not found');
    const { client } = decodeOraoRandomness(request.data);
    this.send(
      buildLocalFulfillIxs({
        payer: payer.publicKey,
        authoritySecretKey: this.oraoAuthority.secretKey,
        seed,
        client,
      }),
      [payer],
    );
    const fulfilled = decodeOraoRandomness(this.account(oraoRandomnessPda(seed))!.data);
    if (!fulfilled.randomness) throw new Error('ORAO did not mark the request fulfilled');
    return fulfilled.randomness;
  }

  warpSlots(n: number) {
    const clock = this.svm.getClock();
    this.svm.warpToSlot(clock.slot + BigInt(n));
  }
}
