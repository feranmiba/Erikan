import { getAddress, getNetwork, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import type { Signer } from "stellar-confidential-token-sdk";
import { TESTNET } from "./deployments";
import { isStellarAccount } from "./store";

const WALLET_KEY = "paybook.wallet.v1";
const DISCONNECTED_KEY = "paybook.wallet.disconnected.v1";

export async function connectWallet(): Promise<string> {
  const connected = await isConnected();
  if (connected.error || !connected.isConnected) {
    throw new Error("Install Freighter, then connect the wallet.");
  }
  const access = await requestAccess();
  if (access.error || !isStellarAccount(access.address)) {
    throw new Error(access.error?.message || "Freighter did not share a wallet.");
  }
  await assertWalletNetwork();
  try {
    localStorage.removeItem(DISCONNECTED_KEY);
    localStorage.setItem(WALLET_KEY, access.address);
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return access.address;
}

export function disconnectWallet(): void {
  try {
    localStorage.removeItem(WALLET_KEY);
    localStorage.setItem(DISCONNECTED_KEY, "1");
  } catch {
    // Storage may be unavailable in private browsing.
  }
}

export async function restoreWallet(): Promise<string> {
  try {
    if (localStorage.getItem(DISCONNECTED_KEY) === "1") return "";
    const connected = await isConnected();
    if (connected.error || !connected.isConnected) return "";
    const current = await getAddress();
    if (current.error || !isStellarAccount(current.address)) return "";
    await assertWalletNetwork();
    localStorage.setItem(WALLET_KEY, current.address);
    return current.address;
  } catch {
    return "";
  }
}

export function walletSigner(address: string): Signer {
  return {
    publicKey: address,
    async sign(txXdrBase64: string) {
      await assertWalletNetwork();
      const signed = await signTransaction(txXdrBase64, {
        networkPassphrase: TESTNET.passphrase,
        address,
      });
      if (signed.error || !signed.signedTxXdr) {
        throw new Error(signed.error?.message || "The wallet did not sign.");
      }
      if (signed.signerAddress && signed.signerAddress !== address) {
        throw new Error("Freighter signed with a different wallet.");
      }
      return signed.signedTxXdr;
    },
  };
}

async function assertWalletNetwork(): Promise<void> {
  const network = await getNetwork();
  if (network.error) throw new Error(network.error.message);
  if (network.networkPassphrase && network.networkPassphrase !== TESTNET.passphrase) {
    throw new Error("Switch Freighter to the network this pay run uses.");
  }
}
