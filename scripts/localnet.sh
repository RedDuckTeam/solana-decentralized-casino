#!/usr/bin/env bash
# Starts a local validator with the casino and ORAO VRF programs.
# ORAO's on-chain binary is built for SBPF v3, so the validator must support it.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f target/deploy/casino.so ] || { echo "Build the program first: npm run build:program"; exit 1; }
[ -f tests/fixtures/orao_vrf.so ] || npm run fetch:orao
npx tsx scripts/localnet-accounts.ts

PROGRAM_ID=$(solana-keygen pubkey target/deploy/casino-keypair.json)
ORAO_NETWORK_STATE=$(node -e "console.log(require('./.localnet/orao-network-state.json').pubkey)")
exec solana-test-validator --reset --ledger .localnet/ledger \
  --bpf-program "$PROGRAM_ID" target/deploy/casino.so \
  --bpf-program VRFzZoJdhFWL8rkvu87LpKM3RbcVezpMEc6X5GVDr7y tests/fixtures/orao_vrf.so \
  --account "$ORAO_NETWORK_STATE" .localnet/orao-network-state.json \
  "$@"
