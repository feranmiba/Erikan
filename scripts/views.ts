/**
 * Open the latest pay run two ways:
 *   - the demo auditor key reads both payment amounts from the chain events
 *   - each employee's own key reads only that employee's payment
 *
 * Writes .pay-run/views.json. Amounts stay off the public site. No secrets go
 * into that file.
 *
 * Usage:
 *   spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/views.ts
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = join(ROOT, "spike/stellar-confidential-token-demo");
const RUN_PATH = join(ROOT, ".pay-run/run.json");
const VIEWS_PATH = join(ROOT, ".pay-run/views.json");
const DEPLOYMENT_PATH = join(DEMO, "deployments/testnet.json");

const sdk = await import(
  pathToFileURL(join(DEMO, "node_modules/stellar-confidential-token-sdk/dist/index.js")).href
);
const {
  ChainClient,
  MemoryStore,
  StateEngine,
  addressToField,
  auditTransferSenderChannel,
  auditorPublicKey,
  deriveKeys,
  fetchEvents,
} = sdk;

/** Published demo auditor secret for the default testnet token. Not a user key. */
const AUDITOR_SECRET = 0x170362dadcd2d53d47da38556a13ae04f12164d0726d0042d8170c990fcddc17n;

type Party = { name: string; publicKey: string; sk: string };
type Employee = Party & { work: string; amount: string; transferTx: string | null };
type RunFile = {
  period: string;
  fromLedger: number;
  employer: Party;
  employees: Employee[];
};
type TransferEvent = {
  type: "transfer";
  from: string;
  to: string;
  txHash: string;
  rE: { x: bigint; y: bigint };
  vTilde: bigint;
  sigma: bigint;
  vAudS: bigint;
  bAudS: bigint;
  rAudS: bigint;
};

function samePoint(a: { x: bigint; y: bigint }, b: { x: bigint; y: bigint }): boolean {
  return a.x === b.x && a.y === b.y;
}

async function main(): Promise<void> {
  if (!existsSync(RUN_PATH)) throw new Error("No pay run yet. Run scripts/pay-run.ts first.");
  const run = JSON.parse(readFileSync(RUN_PATH, "utf8")) as RunFile;
  const deployment = JSON.parse(readFileSync(DEPLOYMENT_PATH, "utf8")) as {
    contracts: { token: string; verifier: string; auditor: string };
  };
  const client = new ChainClient({
    rpcUrl: "https://soroban-testnet.stellar.org",
    networkPassphrase: "Test SDF Network ; September 2015",
    contracts: deployment.contracts,
  });

  const onChainAuditor = await client.auditorKey(0);
  const derivedAuditor = auditorPublicKey(AUDITOR_SECRET);
  if (!samePoint(onChainAuditor, derivedAuditor)) {
    throw new Error("The published demo auditor key does not match auditor 0 on this token.");
  }

  const fetched = await fetchEvents(client, {
    startLedger: run.fromLedger,
    contractId: deployment.contracts.token,
  });
  const transfers = fetched.events.filter(
    (event: TransferEvent) =>
      event.type === "transfer" && event.from === run.employer.publicKey,
  ) as TransferEvent[];

  const addrF = addressToField(deployment.contracts.token);
  const auditorLines = [];
  const payslips = [];

  for (const employee of run.employees) {
    const event = transfers.find((item) => item.to === employee.publicKey);
    if (!event) throw new Error(`No transfer event for ${employee.name}`);

    const audited = auditTransferSenderChannel(AUDITOR_SECRET, event);
    if (audited.amount !== BigInt(employee.amount)) {
      throw new Error(`Auditor read ${audited.amount} for ${employee.name}, expected ${employee.amount}`);
    }
    auditorLines.push({
      name: employee.name,
      work: employee.work,
      amount: audited.amount.toString(),
      transferTx: event.txHash,
    });

    const own = new StateEngine({
      client,
      store: new MemoryStore(),
      keys: deriveKeys(BigInt(employee.sk), addrF),
      address: employee.publicKey,
      fromLedger: run.fromLedger,
    });
    const opened = own.decryptIncoming(event.rE, event.vTilde, event.sigma);
    if (opened.vTransfer !== BigInt(employee.amount)) {
      throw new Error(`${employee.name} could not open their own payment`);
    }

    const other = run.employees.find((person) => person.publicKey !== employee.publicKey);
    let otherName = "";
    if (other) {
      const otherEvent = transfers.find((item) => item.to === other.publicKey);
      if (!otherEvent) throw new Error(`No transfer event for ${other.name}`);
      const wrong = own.decryptIncoming(otherEvent.rE, otherEvent.vTilde, otherEvent.sigma);
      if (wrong.vTransfer === BigInt(other.amount)) {
        throw new Error(`${employee.name}'s key opened ${other.name}'s payment`);
      }
      otherName = other.name;
      console.log(`${employee.name} opens ${opened.vTransfer.toString()} and cannot open ${other.name}'s payment`);
    } else {
      console.log(`${employee.name} opens ${opened.vTransfer.toString()}`);
    }

    payslips.push({
      name: employee.name,
      work: employee.work,
      amount: opened.vTransfer.toString(),
      transferTx: event.txHash,
      otherName,
      otherKeyOpenedOtherAmount: false,
    });
  }

  const views = {
    period: run.period,
    auditor: "Demo auditor 0 on the testnet token",
    payments: auditorLines,
    payslips,
  };
  mkdirSync(join(ROOT, ".pay-run"), { recursive: true });
  writeFileSync(VIEWS_PATH, JSON.stringify(views, null, 2));
  console.log(`\nAuditor view`);
  for (const line of auditorLines) {
    console.log(`  ${line.name} ${line.amount} ${line.transferTx}`);
  }
  console.log(`Wrote ${VIEWS_PATH}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
