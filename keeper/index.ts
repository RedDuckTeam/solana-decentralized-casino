/**
 * Keeper: settles fulfilled bets and refunds expired ones.
 *
 * Settlement is permissionless and the outcome is fixed by the VRF output,
 * so this process only saves players a second wallet confirmation. If it is
 * down, players can still settle their own bets from the app.
 *
 *   RPC_URL=... KEYPAIR=./keeper.json npm run keeper
 */
import type { PublicKey } from '@solana/web3.js';

import { CasinoClient, type BetAccount } from '../sdk/src';
import { RPC_URL, connection, loadKeypair, sendIxs } from '../scripts/env';

const POLL_MS = Number(process.env.POLL_MS ?? 1_500);

const keeper = loadKeypair();
const client = new CasinoClient(connection);
const inFlight = new Set<string>();

async function handle(player: PublicKey, bet: BetAccount, slot: number) {
  const key = player.toBase58();
  if (inFlight.has(key)) return;
  inFlight.add(key);
  try {
    if (await client.isRandomnessFulfilled(bet.vrfSeed)) {
      const sig = await sendIxs(await client.settleBetIxs(keeper.publicKey, player, bet), [keeper]);
      console.log(`settled  ${key} nonce=${bet.nonce.toString()} ${sig}`);
    } else if (slot >= bet.refundableAtSlot.toNumber()) {
      const sig = await sendIxs(await client.refundBet(keeper.publicKey, player), [keeper]);
      console.log(`refunded ${key} nonce=${bet.nonce.toString()} ${sig}`);
    }
  } catch (e) {
    // Another keeper or the player may have settled first; the next poll will tell.
    console.warn(`skip ${key}: ${(e as Error).message.split('\n')[0]}`);
  } finally {
    inFlight.delete(key);
  }
}

async function loop() {
  console.log(`Keeper ${keeper.publicKey.toBase58()} on ${RPC_URL}`);
  for (;;) {
    try {
      const [bets, slot] = await Promise.all([client.fetchPendingBets(), connection.getSlot()]);
      await Promise.all(bets.map(({ account }) => handle(account.player, account, slot)));
    } catch (e) {
      console.error('poll failed:', (e as Error).message);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

void loop();
