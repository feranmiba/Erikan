import "./buffer";
import {
  ChainClient,
  MemoryStore,
  StateEngine,
  addressToField,
  auditTransferSenderChannel,
  auditorPublicKey,
  deriveKeys,
  fetchEvents,
  type TransferEvent,
} from "stellar-confidential-token-sdk";
import { AUDITOR_SECRET, TESTNET } from "./deployments";
import { loadLocalInvite } from "./invite";
import type { VisitorRun } from "./run-store";

export type AuditorLine = {
  name: string;
  work: string;
  amount: string;
  transferTx: string;
};

export type PayslipView = {
  name: string;
  work: string;
  amount: string;
  transferTx: string;
  otherName: string;
  otherKeyOpenedOtherAmount: boolean;
};

export async function openAuditorView(run: VisitorRun): Promise<AuditorLine[]> {
  const { client, transfers } = await loadTransfers(run);
  const onChainAuditor = await client.auditorKey(TESTNET.auditorId);
  const derivedAuditor = auditorPublicKey(AUDITOR_SECRET);
  if (onChainAuditor.x !== derivedAuditor.x || onChainAuditor.y !== derivedAuditor.y) {
    throw new Error("The auditor key does not match auditor 0 on this token.");
  }

  const lines: AuditorLine[] = [];
  for (const employee of run.employees) {
    const events = transfers.filter((item) => item.to === employee.publicKey);
    const event = events.at(-1);
    if (!event) throw new Error(`No transfer event for ${employee.name} yet.`);
    const amount = events.reduce(
      (sum, item) => sum + auditTransferSenderChannel(AUDITOR_SECRET, item).amount,
      0n,
    );
    lines.push({
      name: employee.name,
      work: employee.work,
      amount: amount.toString(),
      transferTx: event.txHash,
    });
  }
  return lines;
}

export async function openHeldPayslip(account: string, sk: string, name: string, work: string): Promise<PayslipView> {
  const client = new ChainClient({
    rpcUrl: TESTNET.rpcUrl,
    networkPassphrase: TESTNET.passphrase,
    contracts: TESTNET.contracts,
  });
  const latest = await client.latestLedger();
  const startLedger = await retainedStart(client, Math.max(TESTNET.deployedAtLedger, latest - 100_000));
  const fetched = await fetchEvents(client, {
    startLedger,
    contractId: TESTNET.contracts.token,
  });
  const transfers = fetched.events.filter(
    (event): event is TransferEvent => event.type === "transfer" && event.to === account,
  );
  const event = transfers.at(-1);
  if (!event) throw new Error(`No payment to ${name} is on chain yet.`);
  const addrF = addressToField(TESTNET.contracts.token);
  const own = new StateEngine({
    client,
    store: new MemoryStore(),
    keys: deriveKeys(BigInt(sk), addrF),
    address: account,
    fromLedger: startLedger,
  });
  const amount = transfers.reduce(
    (sum, item) => sum + own.decryptIncoming(item.rE, item.vTilde, item.sigma).vTransfer,
    0n,
  );
  const local = loadLocalInvite();
  return {
    name: local?.name || name,
    work: local?.work || work,
    amount: amount.toString(),
    transferTx: event.txHash,
    otherName: "",
    otherKeyOpenedOtherAmount: false,
  };
}

export async function openPayslip(run: VisitorRun, account: string, sk: string): Promise<PayslipView> {
  const employee = run.employees.find((person) => person.publicKey === account);
  if (!employee) throw new Error("That account is not in this browser’s run.");
  const { client, transfers } = await loadTransfers(run);
  const events = transfers.filter((item) => item.to === employee.publicKey);
  const event = events.at(-1);
  if (!event) throw new Error(`No transfer event for ${employee.name} yet.`);

  const addrF = addressToField(TESTNET.contracts.token);
  const own = new StateEngine({
    client,
    store: new MemoryStore(),
    keys: deriveKeys(BigInt(sk), addrF),
    address: employee.publicKey,
    fromLedger: run.fromLedger,
  });
  const amount = events.reduce(
    (sum, item) => sum + own.decryptIncoming(item.rE, item.vTilde, item.sigma).vTransfer,
    0n,
  );

  const other = run.employees.find((person) => person.publicKey !== employee.publicKey);
  let otherName = "";
  let otherKeyOpenedOtherAmount = false;
  if (other) {
    const otherEvent = transfers.find((item) => item.to === other.publicKey);
    if (!otherEvent) throw new Error(`No transfer event for ${other.name} yet.`);
    try {
      const wrong = own.decryptIncoming(otherEvent.rE, otherEvent.vTilde, otherEvent.sigma);
      otherKeyOpenedOtherAmount = wrong.vTransfer === BigInt(other.targetAmount ?? other.amount);
    } catch {
      otherKeyOpenedOtherAmount = false;
    }
    otherName = other.name;
  }

  return {
    name: employee.name,
    work: employee.work,
    amount: amount.toString(),
    transferTx: event.txHash,
    otherName,
    otherKeyOpenedOtherAmount,
  };
}

async function loadTransfers(run: VisitorRun): Promise<{ client: ChainClient; transfers: TransferEvent[] }> {
  const unpaid = run.employees.find((employee) => !employee.transferTx);
  if (unpaid) throw new Error(`${unpaid.name} is not paid yet. Finish the run first.`);
  const client = new ChainClient({
    rpcUrl: TESTNET.rpcUrl,
    networkPassphrase: TESTNET.passphrase,
    contracts: TESTNET.contracts,
  });
  const startLedger = await retainedStart(client, run.settlementFromLedger ?? run.fromLedger);
  const fetched = await fetchEvents(client, {
    startLedger,
    contractId: TESTNET.contracts.token,
  });
  const transfers = fetched.events.filter(
    (event): event is TransferEvent =>
      event.type === "transfer" &&
      event.from === run.employer.publicKey &&
      (!run.settledToLedger || event.ledger <= run.settledToLedger),
  );
  return { client, transfers };
}

async function retainedStart(client: ChainClient, wanted: number): Promise<number> {
  const latest = await client.latestLedger();
  let floor = Math.max(1, latest - 120960 + 2);
  try {
    const health = await client.server.getHealth();
    if (health.oldestLedger) floor = health.oldestLedger + 1;
  } catch {
    // Keep the retention estimate if health is unavailable.
  }
  return Math.min(latest, Math.max(wanted, floor));
}
