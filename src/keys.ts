import { Keypair } from "@stellar/stellar-sdk";
import type { HeldKey } from "./store";

/** BN254 scalar field used by the confidential-token library. */
const FR_MODULUS = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;

export function createHeldKey(): HeldKey {
  const pair = Keypair.random();
  return {
    publicKey: pair.publicKey(),
    secret: pair.secret(),
    sk: randomScalar().toString(),
  };
}

function randomScalar(): bigint {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    let value = 0n;
    for (const byte of bytes) value = (value << 8n) + BigInt(byte);
    if (value > 0n && value < FR_MODULUS) return value;
  }
}
