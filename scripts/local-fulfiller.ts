/**
 * Local development only: answers pending ORAO randomness requests with the
 * authority created by `scripts/localnet-accounts.ts`. Plays the role ORAO's
 * oracles play on devnet and mainnet.
 *
 *   RPC_URL=http://127.0.0.1:8899 npm run local:fulfiller
 */
import { ORAO_VRF_PROGRAM_ID, buildLocalFulfillIxs, decodeOraoRandomness } from '../sdk/src';
import { connection, loadKeypair, sendIxs } from './env';

const PENDING_ACCOUNT_SIZE = 8 + 1 + 32 + 32 + 4 + 96 * 7;

const authority = loadKeypair('.localnet/orao-authority.json');
const payer = loadKeypair();

async function loop() {
  console.log(`Local ORAO fulfiller ${authority.publicKey.toBase58()}`);
  for (;;) {
    const pending = await connection.getProgramAccounts(ORAO_VRF_PROGRAM_ID, {
      filters: [{ dataSize: PENDING_ACCOUNT_SIZE }, { memcmp: { offset: 8, bytes: '1' } }],
    });
    for (const { account } of pending) {
      const { seed, client } = decodeOraoRandomness(account.data);
      try {
        await sendIxs(
          buildLocalFulfillIxs({ payer: payer.publicKey, authoritySecretKey: authority.secretKey, seed, client }),
          [payer],
        );
        console.log(`fulfilled ${Buffer.from(seed).toString('hex').slice(0, 16)}…`);
      } catch (e) {
        console.warn(`fulfil failed: ${(e as Error).message.split('\n')[0]}`);
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

void loop();
