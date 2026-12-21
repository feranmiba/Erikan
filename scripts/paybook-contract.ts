/**
 * Call the Paybook run contract.
 *
 * The contract stores hashed line IDs, paid flags, and amount commitments.
 * It cannot see whether a confidential transfer happened. The pay script
 * checks the transfer event first, then calls mark_paid.
 */

import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
const PASSPHRASE = "Test SDF Network ; September 2015";

export type PaybookDeployment = {
  network: string;
  contractId: string;
  wasmHash: string;
  uploadTx: string;
  deployTx: string;
  deployer: string;
};

export type ContractStatus = {
  paid: string[];
  unpaid: string[];
};

export function loadPaybookDeployment(path: string): PaybookDeployment {
  if (!existsSync(path)) {
    throw new Error(`Missing ${path}. Deploy the Paybook contract and save its id there.`);
  }
  const parsed = JSON.parse(readFileSync(path, "utf8")) as PaybookDeployment;
  if (!parsed?.contractId || !/^C[A-Z2-7]{55}$/.test(parsed.contractId)) {
    throw new Error(`${path} needs a Stellar contract id.`);
  }
  return parsed;
}

export function newLineSalt(): string {
  return randomBytes(32).toString("hex");
}

export function lineId(period: string, account: string, salt: string): Buffer {
  return createHash("sha256").update(`paybook-line|${period}|${account}|${salt}`).digest();
}

export function amountCommitment(amount: string, salt: string): Buffer {
  return createHash("sha256").update(`paybook-amount|${amount}|${salt}`).digest();
}

export function hexOf(value: unknown): string {
  if (Buffer.isBuffer(value)) return value.toString("hex");
  if (value instanceof Uint8Array) return Buffer.from(value).toString("hex");
  if (typeof value === "string") return value.replace(/^0x/, "").toLowerCase();
  throw new Error("Expected a 32-byte line id from the contract.");
}

function bytesVal(bytes: Buffer): xdr.ScVal {
  return nativeToScVal(bytes, { type: "bytes" });
}

function bytesVec(items: Buffer[]): xdr.ScVal {
  return xdr.ScVal.scvVec(items.map(bytesVal));
}

function server(): rpc.Server {
  return new rpc.Server(RPC_URL);
}

async function readCall(contractId: string, source: string, method: string, args: xdr.ScVal[]): Promise<unknown> {
  const rpcServer = server();
  const account = await rpcServer.getAccount(source);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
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
  secret: string,
  method: string,
  args: xdr.ScVal[],
): Promise<{ hash: string; value: unknown }> {
  const rpcServer = server();
  const keys = Keypair.fromSecret(secret);
  const account = await rpcServer.getAccount(keys.publicKey());
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();
  const prepared = await rpcServer.prepareTransaction(tx);
  prepared.sign(keys);
  const sent = await rpcServer.sendTransaction(prepared);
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
  employerSecret: string;
  employerPublic: string;
  period: string;
  lineIds: Buffer[];
  commitments: Buffer[];
}): Promise<{ runId: number; hash: string }> {
  const result = await writeCall(opts.contractId, opts.employerSecret, "open_run", [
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
  employerSecret: string;
  employerPublic: string;
  runId: number;
  lineId: Buffer;
  transferTx: string;
}): Promise<string> {
  const result = await writeCall(opts.contractId, opts.employerSecret, "mark_paid", [
    new Address(opts.employerPublic).toScVal(),
    nativeToScVal(opts.runId, { type: "u32" }),
    bytesVal(opts.lineId),
    bytesVal(Buffer.from(opts.transferTx, "hex")),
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
