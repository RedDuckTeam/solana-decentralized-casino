/**
 * Places one bet and waits until it is settled (by the keeper or by itself).
 * Checks a deployment end to end.
 *
 *   RPC_URL=... KEYPAIR=player.json npm run smoke -- --mint <MINT> --amount 1
 */
import { getMint } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';

import { Bets, CasinoClient, betPda } from '../sdk/src';
import { arg, connection, loadKeypair, sendIxs } from './env';

async function main() {
  const player = loadKeypair();
  const mint = new PublicKey(arg('mint')!);
  const client = new CasinoClient(connection);
  const { decimals } = await getMint(connection, mint, 'confirmed', await client.tokenProgramOf(mint));
  const amount = BigInt(Math.round(Number(arg('amount', '1')) * 10 ** decimals));

  const placed = await client.placeBet({ wallet: player.publicKey, mint, game: Bets.dice(5_000, true), amount, count: 3 });
  const placeSig = await sendIxs(placed.instructions, [player]);
  console.log(`placed  ${placeSig}`);

  const started = Date.now();
  for (;;) {
    if (!(await connection.getAccountInfo(betPda(player.publicKey)))) break;
    if (Date.now() - started > 20_000 && (await client.isRandomnessFulfilled(placed.vrfSeed))) {
      console.log('no keeper answered, settling myself');
      await sendIxs(await client.settleBet(player.publicKey, player.publicKey), [player]);
      break;
    }
    if (Date.now() - started > 120_000) throw new Error('Bet not settled after 2 minutes');
    await new Promise((r) => setTimeout(r, 1_000));
  }
  const [settled] = (await client.fetchRecentEvents({ player: player.publicKey, limit: 5 })).filter(
    (e) => e.name === 'betSettled',
  );
  const data = settled?.data as { totalPayout: { toString(): string }; rounds: { outcome: { toString(): string } }[] } | undefined;
  console.log(`settled in ${((Date.now() - started) / 1000).toFixed(1)}s, rolls ${data?.rounds.map((r) => r.outcome.toString()).join(', ')}, payout ${data?.totalPayout.toString()}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
