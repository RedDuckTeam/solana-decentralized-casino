import { Buffer } from 'buffer';

// @solana/web3.js, spl-token and Anchor expect Node's Buffer. This module is
// imported first in main.tsx so it runs before any of them is evaluated.
globalThis.Buffer ??= Buffer;
