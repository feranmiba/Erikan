import { Keypair } from "@stellar/stellar-sdk";
import type { HeldKey } from "./store";

/** BN254 scalar field used by the confidential-token library. */
const FR_MODULUS = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;

export function createHeldKey(): HeldKey {
  const pair = Keypair.random();
  return {
    publicKey: pair.publicKey(),
    secret: pair.secret(),
    sk: createViewingSecret(),
  };
}

export function createViewingSecret(): string {
  return randomScalar().toString();
}

const EMPLOYER_KEY = "paybook.employer.v1";

export function employerViewingSecret(publicKey: string): string {
  try {
    const raw = localStorage.getItem(EMPLOYER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { publicKey?: string; sk?: string };
      if (parsed.publicKey === publicKey && parsed.sk) return parsed.sk;
    }
  } catch {
    // A missing or broken record just means this wallet needs a new viewing key.
  }
  const sk = createViewingSecret();
  localStorage.setItem(EMPLOYER_KEY, JSON.stringify({ publicKey, sk }));
  return sk;
}

function randomScalar(): bigint {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    let value = 0n;
    for (const byte of bytes) value = (value << 8n) + BigInt(byte);
    if (value > 0n && value < FR_MODULUS) return value;
  }
}
