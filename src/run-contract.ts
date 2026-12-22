import "./buffer";
import {
  Address,
  BASE_FEE,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { TESTNET } from "./deployments";

export type ContractStatus = {
  paid: string[];
  unpaid: string[];
};

export function newLineSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function lineId(period: string, account: string, salt: string): Promise<Uint8Array> {
  return sha256(`paybook-line|${period}|${account}|${salt}`);
}

export async function amountCommitment(amount: string, salt: string): Promise<Uint8Array> {
  return sha256(`paybook-amount|${amount}|${salt}`);
}

export function hexOf(value: unknown): string {
  if (value instanceof Uint8Array) return [...value].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  if (typeof value === "string") return value.replace(/^0x/, "").toLowerCase();
  if (value && typeof value === "object" && "data" in value && (value as { data: unknown }).data instanceof Uint8Array) {
    return hexOf((value as { data: Uint8Array }).data);
  }
  throw new Error("Expected a 32-byte line id from the contract.");
}

async function sha256(text: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return new Uint8Array(digest);
}

function bytesVal(bytes: Uint8Array): xdr.ScVal {
  return nativeToScVal(bytes, { type: "bytes" });
}

function bytesVec(items: Uint8Array[]): xdr.ScVal {
  return xdr.ScVal.scvVec(items.map(bytesVal));
}

function server(): rpc.Server {
  return new rpc.Server(TESTNET.rpcUrl);
}

async function readCall(contractId: string, source: string, method: string, args: xdr.ScVal[]): Promise<unknown> {
  const rpcServer = server();
  const account = await rpcServer.getAccount(source);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: TESTNET.passphrase })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await rpcServer.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
    const detail = rpc.Api.isSimulationError(sim) ? sim.error : "simulation failed";
    throw new Error(`${method} failed: ${detail}`);
  }
  return scValToNative(sim.result.retval);
}

async function writeCall(
  contractId: string,
  source: string,
  sign: (txXdr: string) => Promise<string>,
  method: string,
  args: xdr.ScVal[],
): Promise<{ hash: string; value: unknown }> {
  const rpcServer = server();
  const account = await rpcServer.getAccount(source);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: TESTNET.passphrase })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();
  const prepared = await rpcServer.prepareTransaction(tx);
  const signedXdr = await sign(prepared.toXDR());
  const signed = TransactionBuilder.fromXDR(signedXdr, TESTNET.passphrase);
  const sent = await rpcServer.sendTransaction(signed);
  if (sent.status === "ERROR") {
    throw new Error(`${method} was rejected by the RPC`);
  }
  const done = await rpcServer.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`${method} did not succeed: ${done.status}`);
  }
  return {
    hash: sent.hash,
    value: done.returnValue ? scValToNative(done.returnValue) : null,
  };
}

export async function openRun(opts: {
  contractId: string;
  employerPublic: string;
  sign: (txXdr: string) => Promise<string>;
  period: string;
  lineIds: Uint8Array[];
  commitments: Uint8Array[];
}): Promise<{ runId: number; hash: string }> {
  const result = await writeCall(opts.contractId, opts.employerPublic, opts.sign, "open_run", [
    new Address(opts.employerPublic).toScVal(),
    nativeToScVal(opts.period, { type: "string" }),
    bytesVec(opts.lineIds),
    bytesVec(opts.commitments),
  ]);
  const runId = Number(result.value);
  if (!Number.isInteger(runId) || runId < 1) {
    throw new Error("open_run did not return a run id.");
  }
  return { runId, hash: result.hash };
}

export async function markPaid(opts: {
  contractId: string;
  employerPublic: string;
  sign: (txXdr: string) => Promise<string>;
  runId: number;
  lineId: Uint8Array;
  transferTx: string;
}): Promise<string> {
  const result = await writeCall(opts.contractId, opts.employerPublic, opts.sign, "mark_paid", [
    new Address(opts.employerPublic).toScVal(),
    nativeToScVal(opts.runId, { type: "u32" }),
    bytesVal(opts.lineId),
    bytesVal(hexToBytes(opts.transferTx)),
  ]);
  return result.hash;
}

export async function readStatus(opts: {
  contractId: string;
  source: string;
  runId: number;
}): Promise<ContractStatus> {
  const value = (await readCall(opts.contractId, opts.source, "status", [
    nativeToScVal(opts.runId, { type: "u32" }),
  ])) as { paid?: unknown[]; unpaid?: unknown[] };
  return {
    paid: (value.paid ?? []).map(hexOf),
    unpaid: (value.unpaid ?? []).map(hexOf),
  };
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/, "");
  if (clean.length % 2 !== 0) throw new Error("Expected a hex transaction hash.");
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}
