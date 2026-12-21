/**
 * One employer pays the staff list on Stellar testnet, confidentially.
 *
 * The staff list is .pay-run/staff.json: names, work, amounts, and public
 * accounts. Each person’s secrets live in .pay-run/keys/. The staff list does
 * not contain those secrets.
 *
 * Run it again and anyone already paid is skipped. A crash after a transfer
 * is safe too: the next run reads the transfer event and will not send it twice.
 *
 * The employer account is generated for this script. It is not the Freighter
 * employer. Secrets stay in .pay-run/.
 *
 * After a transfer is on chain, the script marks that line paid on the
 * Paybook run contract. The contract cannot see the confidential transfer.
 * The script checks the transfer event first.
 *
 * Usage, from the paybook root, after the confidential-token demo is installed
 * in spike/stellar-confidential-token-demo:
 *   spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/pay-run.ts
 *   spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/pay-run.ts --stop-after=1
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  amountCommitment,
  lineId,
  loadPaybookDeployment,
  markPaid,
  newLineSalt,
  openRun,
  readStatus,
} from "./paybook-contract.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = join(ROOT, "spike/stellar-confidential-token-demo");

const sdk = await import(
  pathToFileURL(join(DEMO, "node_modules/stellar-confidential-token-sdk/dist/index.js")).href
);
const artifacts = await import(
  pathToFileURL(join(DEMO, "node_modules/stellar-confidential-token-sdk/dist/proving/artifacts.js")).href
);
const stellar = await import(
  pathToFileURL(join(DEMO, "node_modules/@stellar/stellar-sdk/lib/index.js")).href
);

const { Keypair } = stellar;
const { loadCircuit } = artifacts;
const {
  ChainClient,
  CircuitProver,
  MemoryStore,
  StateEngine,
  addressToField,
  buildRegisterWitness,
  buildTransferWitness,
  deriveKeys,
  fetchEvents,
  keypairSigner,
  randomScalar,
  submitDeposit,
  submitMerge,
  submitRegister,
  submitTransfer,
} = sdk;

type KeyPair = ReturnType<typeof deriveKeys>;
type Signer = ReturnType<typeof keypairSigner>;
type TransferEvent = { type: "transfer"; from: string; to: string; txHash: string };

const RUN_DIR = join(ROOT, ".pay-run");
const RUN_PATH = join(RUN_DIR, "run.json");
const PUBLIC_PATH = join(RUN_DIR, "public.json");
const STAFF_PATH = join(RUN_DIR, "staff.json");
const KEYS_DIR = join(RUN_DIR, "keys");
const BROWSER_RUN_PATH = join(ROOT, "public/run.json");
const DEPLOYMENT_PATH = join(DEMO, "deployments/testnet.json");
const PAYBOOK_DEPLOYMENT_PATH = join(ROOT, "deployments/paybook.json");

const RPC_URL = "https://soroban-testnet.stellar.org";
const PASSPHRASE = "Test SDF Network ; September 2015";
const FRIENDBOT = "https://friendbot.stellar.org";
const AUDITOR_ID = 0;

type StaffPerson = {
  name: string;
  work: string;
  amount: string;
  account: string | null;
};

type StaffFile = {
  period: string;
  people: StaffPerson[];
};

type Party = {
  name: string;
  publicKey: string;
  secret: string;
  sk: string;
};

type HeldKey = {
  name?: string;
  publicKey: string;
  secret: string;
  sk: string;
};

type EmployeeRecord = Party & {
  work: string;
  amount: string;
  transferTx: string | null;
  lineSalt: string;
  markPaidTx: string | null;
};

type RunFile = {
  period: string;
  fromLedger: number;
  employer: Party;
  employees: EmployeeRecord[];
  contractId?: string;
  contractRunId?: number;
  openRunTx?: string;
};

type DeploymentFile = {
  deployedAtLedger: number;
  contracts: { token: string; verifier: string; auditor: string };
};

const stopArg = process.argv.find((arg) => arg.startsWith("--stop-after="));
const stopAfter = stopArg ? Number(stopArg.split("=")[1]) : Number.POSITIVE_INFINITY;

function loadDeployment(): DeploymentFile {
  if (!existsSync(DEPLOYMENT_PATH)) {
    throw new Error(`Missing ${DEPLOYMENT_PATH}. The testnet contract ids belong in that file.`);
  }
  return JSON.parse(readFileSync(DEPLOYMENT_PATH, "utf8")) as DeploymentFile;
}

function loadRun(): RunFile | null {
  if (!existsSync(RUN_PATH)) return null;
  return JSON.parse(readFileSync(RUN_PATH, "utf8")) as RunFile;
}

function saveRun(run: RunFile): void {
  mkdirSync(RUN_DIR, { recursive: true });
  writeFileSync(RUN_PATH, JSON.stringify(run, null, 2), { mode: 0o600 });
  const visible = {
    period: run.period,
    employer: run.employer.publicKey,
    contractId: run.contractId ?? null,
    contractRunId: run.contractRunId ?? null,
    openRunTx: run.openRunTx ?? null,
    employees: run.employees.map((employee) => ({
      name: employee.name,
      work: employee.work,
      account: employee.publicKey,
      amount: employee.amount,
      transferTx: employee.transferTx,
      markPaidTx: employee.markPaidTx ?? null,
    })),
  };
  writeFileSync(PUBLIC_PATH, JSON.stringify(visible, null, 2));
  writeFileSync(BROWSER_RUN_PATH, JSON.stringify(visible, null, 2));
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "employee";
}

function isAccount(value: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(value);
}

function isAmount(value: string): boolean {
  return /^[1-9][0-9]*$/.test(value);
}

function loadStaff(): StaffFile | null {
  if (!existsSync(STAFF_PATH)) return null;
  const parsed = JSON.parse(readFileSync(STAFF_PATH, "utf8")) as StaffFile;
  if (!parsed || typeof parsed.period !== "string" || !Array.isArray(parsed.people) || parsed.people.length === 0) {
    throw new Error("staff.json needs a period and at least one person.");
  }
  const people = parsed.people.map((person, index) => {
    if (!person || typeof person.name !== "string" || !person.name.trim()) {
      throw new Error(`staff.json person ${index + 1} needs a name.`);
    }
    if (typeof person.work !== "string" || !person.work.trim()) {
      throw new Error(`${person.name} needs a work line.`);
    }
    if (typeof person.amount !== "string" || !isAmount(person.amount)) {
      throw new Error(`${person.name} needs a whole amount, 1 or more.`);
    }
    const account = person.account == null || person.account === "" ? null : String(person.account).trim().toUpperCase();
    if (account && !isAccount(account)) {
      throw new Error(`${person.name} has an account that is not a Stellar G address.`);
    }
    return { name: person.name.trim(), work: person.work.trim(), amount: person.amount, account };
  });
  const names = new Set<string>();
  const accounts = new Set<string>();
  for (const person of people) {
    const key = person.name.toLowerCase();
    if (names.has(key)) throw new Error(`${person.name} is on the staff list twice.`);
    names.add(key);
    if (person.account) {
      if (accounts.has(person.account)) throw new Error(`${person.account} is on the staff list twice.`);
      accounts.add(person.account);
    }
  }
  return { period: parsed.period.trim() || "December 2026", people };
}

function loadHeldKey(person: StaffPerson): HeldKey | null {
  mkdirSync(KEYS_DIR, { recursive: true });
  const named = join(KEYS_DIR, `${slug(person.name)}.json`);
  const candidates = [named];
  if (existsSync(KEYS_DIR)) {
    for (const file of readdirSync(KEYS_DIR)) {
      if (file.endsWith(".json")) candidates.push(join(KEYS_DIR, file));
    }
  }
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    const held = JSON.parse(readFileSync(path, "utf8")) as HeldKey;
    if (!held?.publicKey || !held.secret || !held.sk) continue;
    if (person.account && held.publicKey !== person.account) continue;
    if (held.name && held.name !== person.name && path !== named) continue;
    if (!person.account || held.publicKey === person.account) return held;
  }
  return null;
}

function saveHeldKey(person: StaffPerson, party: Party): void {
  mkdirSync(KEYS_DIR, { recursive: true });
  writeFileSync(
    join(KEYS_DIR, `${slug(person.name)}.json`),
    JSON.stringify(
      { name: person.name, publicKey: party.publicKey, secret: party.secret, sk: party.sk },
      null,
      2,
    ),
    { mode: 0o600 },
  );
}

function sameStaff(run: RunFile, staff: StaffFile): boolean {
  if (run.employees.length !== staff.people.length) return false;
  return staff.people.every((person, index) => {
    const employee = run.employees[index];
    if (!employee) return false;
    if (employee.name !== person.name || employee.work !== person.work || employee.amount !== person.amount) {
      return false;
    }
    return !person.account || employee.publicKey === person.account;
  });
}

function archiveRun(): void {
  if (!existsSync(RUN_PATH)) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  renameSync(RUN_PATH, join(RUN_DIR, `run-${stamp}.json`));
}

async function friendbotFund(publicKey: string): Promise<void> {
  const response = await fetch(`${FRIENDBOT}/?addr=${encodeURIComponent(publicKey)}`);
  if (!response.ok && response.status !== 400) {
    throw new Error(`Friendbot failed for ${publicKey}: ${response.status}`);
  }
}

function newParty(name: string): Party {
  const keys = Keypair.random();
  return {
    name,
    publicKey: keys.publicKey(),
    secret: keys.secret(),
    sk: randomScalar().toString(),
  };
}

async function createRun(fromLedger: number, staff: StaffFile): Promise<RunFile> {
  const employer = newParty("Employer");
  await friendbotFund(employer.publicKey);
  const employees: EmployeeRecord[] = [];
  for (const person of staff.people) {
    const held = loadHeldKey(person);
    let party: Party;
    if (held) {
      if (person.account && held.publicKey !== person.account) {
        throw new Error(`The key file for ${person.name} does not match the staff list.`);
      }
      party = { name: person.name, publicKey: held.publicKey, secret: held.secret, sk: held.sk };
      console.log(`${person.name} using their own key ${party.publicKey}`);
    } else if (person.account) {
      throw new Error(
        `${person.name} joined with ${person.account}, but their key file is not in .pay-run/keys/.`,
      );
    } else {
      party = newParty(person.name);
      saveHeldKey(person, party);
      console.log(`${person.name} had no key file, so this script created ${party.publicKey}`);
    }
    await friendbotFund(party.publicKey);
    employees.push({
      ...party,
      work: person.work,
      amount: person.amount,
      transferTx: null,
      lineSalt: newLineSalt(),
      markPaidTx: null,
    });
  }
  const run: RunFile = { period: staff.period, fromLedger, employer, employees };
  saveRun(run);
  console.log(`employer ${employer.publicKey}`);
  for (const employee of employees) {
    console.log(`${employee.name} ${employee.publicKey} amount ${employee.amount}`);
  }
  return run;
}

function keysFor(party: Party, addrF: bigint): KeyPair {
  return deriveKeys(BigInt(party.sk), addrF);
}

function signerFor(party: Party): Signer {
  return keypairSigner(party.secret, PASSPHRASE);
}

async function registerIfNeeded(
  client: ChainClient,
  prover: CircuitProver,
  party: Party,
  keys: KeyPair,
): Promise<void> {
  if (await client.isRegistered(party.publicKey)) {
    console.log(`  ${party.name} already registered`);
    return;
  }
  const witness = buildRegisterWitness(keys, party.publicKey);
  const { proof } = await prover.prove(witness.inputs);
  const result = await submitRegister(
    client,
    signerFor(party),
    party.publicKey,
    AUDITOR_ID,
    witness,
    proof,
  );
  console.log(`  ${party.name} registered ${result.hash}`);
}

function ensureLineSalts(run: RunFile): void {
  let changed = false;
  for (const employee of run.employees) {
    if (!employee.lineSalt) {
      employee.lineSalt = newLineSalt();
      changed = true;
    }
    if (employee.markPaidTx === undefined) {
      employee.markPaidTx = null;
      changed = true;
    }
  }
  if (changed) saveRun(run);
}

function employeeLineId(run: RunFile, employee: EmployeeRecord): Buffer {
  return lineId(run.period, employee.publicKey, employee.lineSalt);
}

async function ensureContractRun(run: RunFile, contractId: string): Promise<void> {
  if (run.contractRunId && run.contractId === contractId) return;
  const opened = await openRun({
    contractId,
    employerSecret: run.employer.secret,
    employerPublic: run.employer.publicKey,
    period: run.period,
    lineIds: run.employees.map((employee) => employeeLineId(run, employee)),
    commitments: run.employees.map((employee) => amountCommitment(employee.amount, employee.lineSalt)),
  });
  run.contractId = contractId;
  run.contractRunId = opened.runId;
  run.openRunTx = opened.hash;
  saveRun(run);
  console.log(`  opened contract run ${opened.runId} ${opened.hash}`);
}

async function markPaidIfNeeded(
  run: RunFile,
  employee: EmployeeRecord,
  contractId: string,
  paidIds: Set<string>,
): Promise<void> {
  if (!employee.transferTx || !run.contractRunId) return;
  const id = employeeLineId(run, employee).toString("hex");
  if (paidIds.has(id)) {
    if (!employee.markPaidTx) {
      console.log(`  ${employee.name} already marked paid on the contract`);
    }
    return;
  }
  const hash = await markPaid({
    contractId,
    employerSecret: run.employer.secret,
    employerPublic: run.employer.publicKey,
    runId: run.contractRunId,
    lineId: employeeLineId(run, employee),
    transferTx: employee.transferTx,
  });
  employee.markPaidTx = hash;
  paidIds.add(id);
  saveRun(run);
  console.log(`  ${employee.name} marked paid ${hash}`);
}

async function alreadyPaid(client: ChainClient, run: RunFile, employee: EmployeeRecord, token: string): Promise<string | null> {
  if (employee.transferTx) return employee.transferTx;
  const events = await fetchEvents(client, { startLedger: run.fromLedger, contractId: token });
  const found = events.events.find(
    (event): event is TransferEvent =>
      event.type === "transfer" &&
      event.from === run.employer.publicKey &&
      event.to === employee.publicKey,
  );
  return found?.txHash ?? null;
}

async function main(): Promise<void> {
  if (stopArg && (!Number.isInteger(stopAfter) || stopAfter < 1)) {
    throw new Error("--stop-after needs a whole number of 1 or more");
  }
  const deployment = loadDeployment();
  const paybook = loadPaybookDeployment(PAYBOOK_DEPLOYMENT_PATH);
  const client = new ChainClient({
    rpcUrl: RPC_URL,
    networkPassphrase: PASSPHRASE,
    contracts: {
      token: deployment.contracts.token,
      verifier: deployment.contracts.verifier,
      auditor: deployment.contracts.auditor,
    },
  });
  const addrF = addressToField(deployment.contracts.token);
  const auditor = await client.auditorKey(AUDITOR_ID);
  const registerProver = new CircuitProver(loadCircuit("register"));
  const transferProver = new CircuitProver(loadCircuit("transfer"));

  try {
    const staff = loadStaff();
    let run = loadRun();
    if (run && staff && !sameStaff(run, staff)) {
      console.log("\n[new staff list]");
      archiveRun();
      run = null;
    }
    if (!run) {
      if (!staff) {
        throw new Error("Save the staff list from the book as .pay-run/staff.json, then run this script.");
      }
      const ledger = await client.latestLedger();
      console.log("\n[new run]");
      run = await createRun(ledger, staff);
    } else {
      console.log("\n[resume]");
      console.log(`employer ${run.employer.publicKey}`);
    }
    ensureLineSalts(run);

    const employerKeys = keysFor(run.employer, addrF);
    console.log("\n[register]");
    await registerIfNeeded(client, registerProver, run.employer, employerKeys);
    for (const employee of run.employees) {
      await registerIfNeeded(client, registerProver, employee, keysFor(employee, addrF));
    }

    console.log("\n[contract run]");
    await ensureContractRun(run, paybook.contractId);
    const status = await readStatus({
      contractId: paybook.contractId,
      source: run.employer.publicKey,
      runId: run.contractRunId!,
    });
    const paidIds = new Set(status.paid);

    console.log("\n[who is unpaid]");
    for (const employee of run.employees) {
      const tx = await alreadyPaid(client, run, employee, deployment.contracts.token);
      if (tx && employee.transferTx !== tx) {
        employee.transferTx = tx;
        saveRun(run);
        console.log(`  ${employee.name} found on chain ${tx}`);
      } else if (tx) {
        console.log(`  ${employee.name} already paid ${tx}`);
      } else {
        console.log(`  ${employee.name} not paid`);
      }
      if (employee.transferTx) {
        await markPaidIfNeeded(run, employee, paybook.contractId, paidIds);
      }
    }

    const unpaid = run.employees.filter((employee) => !employee.transferTx);
    if (unpaid.length === 0) {
      const after = await readStatus({
        contractId: paybook.contractId,
        source: run.employer.publicKey,
        runId: run.contractRunId!,
      });
      console.log(`\nContract run ${run.contractRunId}: ${after.paid.length} paid, ${after.unpaid.length} unpaid.`);
      console.log("Nothing to send. A second run did not pay anyone again.");
      return;
    }

    const employerEngine = new StateEngine({
      client,
      store: new MemoryStore(),
      keys: employerKeys,
      address: run.employer.publicKey,
      fromLedger: run.fromLedger,
    });

    const needed = unpaid.reduce((sum, employee) => sum + BigInt(employee.amount), 0n);
    let employerState = await employerEngine.sync();
    if (employerState.receiving.v > 0n) {
      await submitMerge(client, signerFor(run.employer), run.employer.publicKey);
      employerState = await employerEngine.sync();
    }
    if (employerState.spendable.v < needed) {
      const shortfall = needed - employerState.spendable.v;
      console.log(`\n[deposit] ${shortfall.toString()}`);
      await submitDeposit(
        client,
        signerFor(run.employer),
        run.employer.publicKey,
        run.employer.publicKey,
        shortfall,
      );
      await submitMerge(client, signerFor(run.employer), run.employer.publicKey);
      employerState = await employerEngine.sync();
    }
    if (employerState.spendable.v < needed) {
      throw new Error(`Employer can spend ${employerState.spendable.v}, and the run needs ${needed}`);
    }

    let sent = 0;
    for (const employee of unpaid) {
      const amount = BigInt(employee.amount);
      const { v, r } = await employerEngine.spendableForProof();
      const witness = buildTransferWitness({
        keys: employerKeys,
        v,
        r,
        amount,
        pvkB: keysFor(employee, addrF).PVK,
        kAudR: auditor,
        kAudS: auditor,
      });
      const { proof } = await transferProver.prove(witness.inputs);
      const result = await submitTransfer(
        client,
        signerFor(run.employer),
        run.employer.publicKey,
        employee.publicKey,
        witness,
        proof,
      );
      employee.transferTx = result.hash;
      saveRun(run);
      sent += 1;
      console.log(`\n[paid] ${employee.name} ${amount.toString()} ${result.hash}`);
      await markPaidIfNeeded(run, employee, paybook.contractId, paidIds);
      await employerEngine.sync();
      if (sent >= stopAfter) {
        console.log(`\nStopped after ${sent} payment${sent === 1 ? "" : "s"}. Run again to continue.`);
        process.exitCode = 2;
        return;
      }
    }
    console.log("\nRun complete. Run the script again to see both payments skipped.");
  } finally {
    await Promise.all([registerProver.destroy(), transferProver.destroy()]);
  }
}

main().catch((error: unknown) => {
  console.error("\nPay run failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
