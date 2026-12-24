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
const EMPLOYER_MAP_KEY = "paybook.employers.v1";

function loadEmployerSecrets(): Record<string, string> {
  const map: Record<string, string> = {};
  try {
    const legacyRaw = localStorage.getItem(EMPLOYER_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as { publicKey?: string; sk?: string };
      if (parsed.publicKey && parsed.sk) map[parsed.publicKey] = parsed.sk;
    }
  } catch {
    // Ignore corrupt legacy entry.
  }
  try {
    const raw = localStorage.getItem(EMPLOYER_MAP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "string" && v) map[k] = v;
        }
      }
    }
  } catch {
    // Ignore corrupt map entry.
  }
  return map;
}

export function saveEmployerViewingSecret(publicKey: string, sk: string): void {
  const map = loadEmployerSecrets();
  map[publicKey] = sk;
  localStorage.setItem(EMPLOYER_MAP_KEY, JSON.stringify(map));
  localStorage.setItem(EMPLOYER_KEY, JSON.stringify({ publicKey, sk }));
}

export function employerViewingSecret(publicKey: string): string {
  const map = loadEmployerSecrets();
  if (map[publicKey]) return map[publicKey];
  const sk = createViewingSecret();
  saveEmployerViewingSecret(publicKey, sk);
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
