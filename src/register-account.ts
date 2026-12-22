import "./buffer";
import { rpc } from "@stellar/stellar-sdk";
import {
  ChainClient,
  Grumpkin,
  addressToField,
  buildRegisterWitness,
  deriveKeys,
  proverFromArtifact,
  submitRegister,
} from "stellar-confidential-token-sdk";
import registerCircuit from "stellar-confidential-token-sdk/circuits/register.json";
import { ensureBrowserBackend } from "./bb-loader";
import { TESTNET } from "./deployments";
import type { HeldKey, ViewingKey } from "./store";
import { walletSigner } from "./wallet";

export function pointFromViewingKey(pvk: ViewingKey) {
  return Grumpkin.fromAffine({ x: BigInt(pvk.x), y: BigInt(pvk.y) });
}

export function viewingKeyFromPoint(point: { x: bigint; y: bigint }): ViewingKey {
  return { x: point.x.toString(), y: point.y.toString() };
}

export async function registerHeldAccount(
  held: HeldKey,
  onStep: (text: string) => void = () => {},
): Promise<{ pvk: ViewingKey; tx: string | null }> {
  if (!window.crossOriginIsolated) {
    throw new Error("This browser cannot prove the confidential register. Reload the page and try again.");
  }
  ensureBrowserBackend();
  await assertFunded(held.publicKey, onStep);
  const client = chainClient();
  const existing = await client.confidentialBalance(held.publicKey);
  if (existing) {
    return { pvk: viewingKeyFromPoint(existing.viewingPublicKey), tx: null };
  }

  const addrF = addressToField(TESTNET.contracts.token);
  const keys = deriveKeys(BigInt(held.sk), addrF);
  const prover = proverFromArtifact(registerCircuit, { zk: false });
  try {
    onStep("Registering the confidential account.");
    const witness = buildRegisterWitness(keys, held.publicKey);
    const { proof } = await prover.prove(witness.inputs);
    const result = await submitRegister(
      client,
      walletSigner(held.publicKey),
      held.publicKey,
      TESTNET.auditorId,
      witness,
      proof,
    );
    return { pvk: viewingKeyFromPoint(keys.PVK), tx: result.hash };
  } finally {
    await prover.destroy();
  }
}

export async function readRegisteredViewingKey(account: string): Promise<ViewingKey> {
  const onChain = await chainClient().confidentialBalance(account);
  if (!onChain) throw new Error("That account is not registered on the confidential token yet.");
  return viewingKeyFromPoint(onChain.viewingPublicKey);
}

export async function assertFunded(
  publicKey: string,
  onStep: (text: string) => void = () => {},
): Promise<void> {
  const server = new rpc.Server(TESTNET.rpcUrl);
  try {
    await server.getAccount(publicKey);
    return;
  } catch {
    // Account does not exist on Testnet yet — try funding automatically via Friendbot.
  }

  onStep("Funding this Testnet wallet via Friendbot…");
  try {
    const res = await fetch(`${TESTNET.friendbot}?addr=${encodeURIComponent(publicKey)}`);
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      if (!text.includes("createAccountAlreadyExist")) {
        throw new Error("Friendbot funding failed.");
      }
    }
    await server.getAccount(publicKey);
  } catch {
    throw new Error("This wallet needs a Testnet XLM balance before it can join. Click “Fund Testnet wallet (Friendbot)” and try again.");
  }
}

function chainClient(): ChainClient {
  return new ChainClient({
    rpcUrl: TESTNET.rpcUrl,
    networkPassphrase: TESTNET.passphrase,
    contracts: TESTNET.contracts,
  });
}
