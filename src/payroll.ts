import "./buffer";
import {
  ChainClient,
  MemoryStore,
  StateEngine,
  addressToField,
  auditTransferSenderChannel,
  buildRegisterWitness,
  buildTransferWitness,
  deriveKeys,
  fetchEvents,
  Grumpkin,
  proverFromArtifact,
  StateDivergedError,
  submitDeposit,
  submitMerge,
  submitRegister,
  submitTransfer,
  type Signer,
} from "stellar-confidential-token-sdk";
import registerCircuit from "stellar-confidential-token-sdk/circuits/register.json";
import transferCircuit from "stellar-confidential-token-sdk/circuits/transfer.json";
import { ensureBrowserBackend } from "./bb-loader";
import { AUDITOR_SECRET, TESTNET } from "./deployments";
import { employerViewingSecret, saveEmployerViewingSecret } from "./keys";
import { loadKeys } from "./store";
import { assertFunded } from "./register-account";
import { walletSigner } from "./wallet";
import {
  amountCommitment,
  lineId,
  markPaid,
  newLineSalt,
  openRun,
  readStatus,
} from "./run-contract";
import {
  archiveVisitorRun,
  loadAllVisitorRuns,
  loadHistoryLedger,
  loadVisitorRun,
  rememberHistoryLedger,
  saveVisitorRun,
  type RunEmployee,
  type RunParty,
  type VisitorRun,
} from "./run-store";

export type PayrollEvent =
  | { kind: "step"; text: string }
  | { kind: "line"; name: string; account: string; state: "registered" | "checking" | "paid" | "skipped" | "marked"; tx?: string }
  | { kind: "tx"; text: string; hash: string }
  | { kind: "done"; text: string; contractId: string | null; openRunTx: string | null; skippedAll: boolean }
  | { kind: "stopped"; text: string };

export type PayrollPerson = {
  name: string;
  work: string;
  amount: string;
  account: string;
  secret?: string;
  sk?: string;
  pvkX?: string;
  pvkY?: string;
};

export type PayrollInput = {
  period: string;
  cadence?: string;
  employer: string;
  people: PayrollPerson[];
};

type KeyPair = ReturnType<typeof deriveKeys>;

export async function runPayroll(
  input: PayrollInput,
  onEvent: (event: PayrollEvent) => void = () => {},
): Promise<{ stopped: boolean }> {
  if (!window.crossOriginIsolated) {
    throw new Error("This browser cannot prove the confidential transfers. Reload the page and try again.");
  }
  ensureBrowserBackend();

  const client = new ChainClient({
    rpcUrl: TESTNET.rpcUrl,
    networkPassphrase: TESTNET.passphrase,
    contracts: TESTNET.contracts,
  });
  const addrF = addressToField(TESTNET.contracts.token);
  const auditor = await client.auditorKey(TESTNET.auditorId);
  const registerProver = proverFromArtifact(registerCircuit, { zk: false });
  const transferProver = proverFromArtifact(transferCircuit, { zk: false });

  try {
    let run = loadVisitorRun();
    const previous = run;
    if (run && (run.employer.publicKey !== input.employer || !samePeople(run, input))) {
      onEvent({ kind: "step", text: "The staff list or the employer wallet changed, so this is a new run." });
      run = null;
    }
    if (!run) {
      const latest = await client.latestLedger();
      const carried =
        previous?.employer.publicKey === input.employer
          ? previous.fromLedger
          : loadHistoryLedger(input.employer);
      const fromLedger = carried ? Math.min(carried, latest) : latest;
      onEvent({ kind: "step", text: "Starting a new run." });
      run = await createRun(fromLedger, latest, input, addrF, onEvent);
    } else {
      onEvent({
        kind: "step",
        text: sameSettlement(run, input)
          ? "Continuing the run already in this browser."
          : "Continuing this period and paying only what is still owed.",
      });
      onEvent({ kind: "step", text: `Employer account ${run.employer.publicKey}` });
    }
    const recovered = await recoverFromLedger(client, run);
    if (recovered < run.fromLedger) {
      run.fromLedger = recovered;
      saveVisitorRun(run);
    }
    rememberHistoryLedger(run.employer.publicKey, run.fromLedger);
    if (run.period !== input.period || !sameSettlement(run, input)) {
      run = await beginSettlement(client, run, input);
    }

    let employerKeys = keysFor(run.employer, addrF);
    onEvent({ kind: "step", text: "Checking confidential accounts." });
    employerKeys = await registerIfNeeded(client, registerProver, run.employer, employerKeys, addrF, onEvent);
    for (const employee of run.employees) {
      await registerEmployeeIfNeeded(client, employee, onEvent);
    }

    onEvent({ kind: "step", text: "Checking who is already paid." });
    for (const employee of run.employees) {
      const settled = await alreadyPaid(client, run, employee);
      if (settled && employee.transferTx !== settled.tx) {
        employee.transferTx = settled.tx;
        employee.paidAmount = settled.amount.toString();
        saveVisitorRun(run);
        onEvent({
          kind: "line",
          name: employee.name,
          account: employee.publicKey,
          state: "paid",
          tx: settled.tx,
        });
      } else if (settled) {
        onEvent({
          kind: "line",
          name: employee.name,
          account: employee.publicKey,
          state: "skipped",
          tx: settled.tx,
        });
      } else {
        const due = await amountDue(client, run, employee);
        employee.amount = due.toString();
        if (due === 0n) {
          const paid = await paidOnChain(client, run, employee);
          employee.transferTx = paid.tx;
        }
        saveVisitorRun(run);
        onEvent({
          kind: "line",
          name: employee.name,
          account: employee.publicKey,
          state: due === 0n ? "skipped" : "checking",
          tx: employee.transferTx ?? undefined,
        });
      }
    }

    onEvent({ kind: "step", text: "Opening the contract run if needed." });
    await ensureContractRun(run, onEvent);
    const status = await readStatus({
      contractId: TESTNET.paybookContractId,
      source: run.employer.publicKey,
      runId: run.contractRunId!,
    });
    const paidIds = new Set(status.paid);
    for (const employee of run.employees) {
      if (employee.transferTx) {
        await markPaidIfNeeded(run, employee, paidIds, onEvent);
      }
    }

    const unpaid = run.employees.filter((employee) => !employee.transferTx);
    if (unpaid.length === 0) {
      if (!run.settledToLedger) {
        run.settledToLedger = await client.latestLedger();
        saveVisitorRun(run);
      }
      const after = await readStatus({
        contractId: TESTNET.paybookContractId,
        source: run.employer.publicKey,
        runId: run.contractRunId!,
      });
      onEvent({
        kind: "done",
        text: `Nothing to send. ${after.paid.length} paid, ${after.unpaid.length} unpaid. A second run did not pay anyone again.`,
        contractId: run.contractId ?? TESTNET.paybookContractId,
        openRunTx: run.openRunTx ?? null,
        skippedAll: true,
      });
      return { stopped: false };
    }

    const needed = unpaid.reduce((sum, employee) => sum + BigInt(employee.amount), 0n);
    let { engine: employerEngine, state: employerState } = await syncEmployer(
      client,
      run,
      employerKeys,
      onEvent,
    );
    if (employerState.receiving.v > 0n) {
      await submitMerge(client, signerFor(run.employer), run.employer.publicKey);
      employerState = await employerEngine.sync();
    }
    if (employerState.spendable.v < needed) {
      const shortfall = needed - employerState.spendable.v;
      onEvent({ kind: "step", text: "Depositing funds for the unpaid lines." });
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

    for (const employee of unpaid) {
      const amount = BigInt(employee.amount);
      if (amount === 0n) continue;
      onEvent({ kind: "step", text: `Paying ${employee.name}.` });
      const { v, r } = await employerEngine.spendableForProof();
      const witness = buildTransferWitness({
        keys: employerKeys,
        v,
        r,
        amount,
        pvkB: employeePvk(employee, addrF),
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
      employee.paidAmount = (BigInt(employee.paidAmount ?? "0") + amount).toString();
      saveVisitorRun(run);
      onEvent({
        kind: "line",
        name: employee.name,
        account: employee.publicKey,
        state: "paid",
        tx: result.hash,
      });
      await markPaidIfNeeded(run, employee, paidIds, onEvent);
      await employerEngine.sync();
    }

    run.settledToLedger = await client.latestLedger();
    saveVisitorRun(run);
    onEvent({
      kind: "done",
      text: "Run complete. Run payroll again to see the paid lines skipped, or start the next recurring period.",
      contractId: run.contractId ?? TESTNET.paybookContractId,
      openRunTx: run.openRunTx ?? null,
      skippedAll: false,
    });
    return { stopped: false };
  } finally {
    await Promise.all([registerProver.destroy(), transferProver.destroy()]);
  }
}

function samePeople(run: VisitorRun, input: PayrollInput): boolean {
  if (run.employees.length !== input.people.length) return false;
  return input.people.every((person, index) => {
    const employee = run.employees[index];
    return (
      employee?.name === person.name &&
      employee.work === person.work &&
      employee.publicKey === person.account
    );
  });
}

function sameSettlement(run: VisitorRun, input: PayrollInput): boolean {
  if (run.period !== input.period) return false;
  return input.people.every((person, index) => {
    const employee = run.employees[index];
    return (employee?.targetAmount ?? employee?.amount) === person.amount;
  });
}

function periodFamily(period: string): string {
  return period.replace(/ · Accrued \d+%$/, "");
}

async function beginSettlement(
  client: ChainClient,
  run: VisitorRun,
  input: PayrollInput,
): Promise<VisitorRun> {
  if (periodFamily(run.period) !== periodFamily(input.period)) {
    const latest = await client.latestLedger();
    if (run.employees.some((employee) => employee.transferTx)) {
      archiveVisitorRun({
        ...run,
        settledToLedger: run.settledToLedger ?? latest,
        employees: run.employees.map((employee) => ({ ...employee })),
      });
    }
    run.settlementFromLedger = latest;
    run.settledToLedger = undefined;
  }
  run.period = input.period;
  run.cadence = input.cadence ?? run.cadence;
  run.contractId = undefined;
  run.contractRunId = undefined;
  run.openRunTx = undefined;
  for (const [index, person] of input.people.entries()) {
    const employee = run.employees[index];
    const paid = await paidOnChain(client, run, employee);
    const target = BigInt(person.amount);
    const due = target > paid.amount ? target - paid.amount : 0n;
    employee.work = person.work;
    employee.targetAmount = person.amount;
    employee.paidAmount = paid.amount.toString();
    employee.amount = due.toString();
    employee.transferTx = due === 0n ? paid.tx : null;
    employee.markPaidTx = null;
    employee.lineSalt = newLineSalt();
  }
  saveVisitorRun(run);
  return run;
}

async function createRun(
  fromLedger: number,
  settlementFromLedger: number,
  input: PayrollInput,
  addrF: bigint,
  onEvent: (event: PayrollEvent) => void,
): Promise<VisitorRun> {
  await assertFunded(input.employer);
  const employer: RunParty = {
    name: "Employer",
    publicKey: input.employer,
    sk: employerViewingSecret(input.employer),
  };
  const employees: RunEmployee[] = [];
  for (const person of input.people) {
    await assertFunded(person.account);
    onEvent({ kind: "step", text: `${person.name} is using their own account.` });
    const pvk = personPvk(person, addrF);
    employees.push({
      name: person.name,
      publicKey: person.account,
      secret: person.secret,
      sk: person.sk,
      pvkX: pvk.x.toString(),
      pvkY: pvk.y.toString(),
      work: person.work,
      amount: person.amount,
      targetAmount: person.amount,
      paidAmount: "0",
      transferTx: null,
      lineSalt: newLineSalt(),
      markPaidTx: null,
    });
  }
  const run: VisitorRun = {
    period: input.period,
    cadence: input.cadence,
    fromLedger,
    settlementFromLedger,
    employer,
    employees,
  };
  saveVisitorRun(run);
  onEvent({ kind: "step", text: `Employer account ${employer.publicKey}` });
  return run;
}

function keysFor(party: RunParty, addrF: bigint): KeyPair {
  return deriveKeys(BigInt(party.sk), addrF);
}

function personPvk(person: PayrollPerson, addrF: bigint): { x: bigint; y: bigint } {
  if (person.pvkX && person.pvkY) return { x: BigInt(person.pvkX), y: BigInt(person.pvkY) };
  if (person.sk) {
    const pvk = deriveKeys(BigInt(person.sk), addrF).PVK;
    return { x: pvk.x, y: pvk.y };
  }
  throw new Error(`${person.name} has no viewing key. Finish Join on that person’s computer.`);
}

function employeePvk(employee: RunEmployee, addrF: bigint) {
  if (employee.pvkX && employee.pvkY) {
    return Grumpkin.fromAffine({ x: BigInt(employee.pvkX), y: BigInt(employee.pvkY) });
  }
  if (employee.sk) return deriveKeys(BigInt(employee.sk), addrF).PVK;
  throw new Error(`${employee.name} has no viewing key. Finish Join on that person’s computer.`);
}

async function registerEmployeeIfNeeded(
  client: ChainClient,
  employee: RunEmployee,
  onEvent: (event: PayrollEvent) => void,
): Promise<void> {
  if (await client.isRegistered(employee.publicKey)) {
    onEvent({
      kind: "line",
      name: employee.name,
      account: employee.publicKey,
      state: "registered",
    });
    return;
  }
  throw new Error(`${employee.name} has not finished Join with their wallet.`);
}

function signerFor(party: RunParty): Signer {
  return walletSigner(party.publicKey);
}

function findMatchingLocalSecret(
  publicKey: string,
  targetX: bigint,
  targetY: bigint,
  addrF: bigint,
): string | null {
  const candidates = new Set<string>();
  for (const held of Object.values(loadKeys())) {
    if (held.publicKey === publicKey && held.sk) candidates.add(held.sk);
  }
  for (const past of loadAllVisitorRuns()) {
    if (past.employer.publicKey === publicKey && past.employer.sk) candidates.add(past.employer.sk);
    for (const emp of past.employees) {
      if (emp.publicKey === publicKey && emp.sk) candidates.add(emp.sk);
    }
  }
  for (const sk of candidates) {
    try {
      const pvk = deriveKeys(BigInt(sk), addrF).PVK;
      if (pvk.x === targetX && pvk.y === targetY) return sk;
    } catch {
      // Skip malformed secret candidates.
    }
  }
  return null;
}

async function registerIfNeeded(
  client: ChainClient,
  prover: ReturnType<typeof proverFromArtifact>,
  party: RunParty,
  keys: KeyPair,
  addrF: bigint,
  onEvent: (event: PayrollEvent) => void,
): Promise<KeyPair> {
  const existing = await client.confidentialBalance(party.publicKey);
  if (existing) {
    const onChain = existing.viewingPublicKey;
    if (onChain.x !== keys.PVK.x || onChain.y !== keys.PVK.y) {
      const recoveredSk = findMatchingLocalSecret(party.publicKey, onChain.x, onChain.y, addrF);
      if (recoveredSk) {
        party.sk = recoveredSk;
        saveEmployerViewingSecret(party.publicKey, recoveredSk);
        keys = deriveKeys(BigInt(recoveredSk), addrF);
      } else {
        throw new Error(
          `This employer wallet (${party.publicKey.slice(0, 6)}…${party.publicKey.slice(-4)}) was already registered on the confidential token in another browser or session, so this browser does not hold its original viewing secret. Switch to a fresh Testnet account in Freighter (or open the browser where this wallet first registered), then run payroll again.`,
        );
      }
    }
    onEvent({
      kind: "line",
      name: party.name,
      account: party.publicKey,
      state: "registered",
    });
    return keys;
  }
  onEvent({ kind: "step", text: `Registering ${party.name}.` });
  const witness = buildRegisterWitness(keys, party.publicKey);
  const { proof } = await prover.prove(witness.inputs);
  const result = await submitRegister(
    client,
    signerFor(party),
    party.publicKey,
    TESTNET.auditorId,
    witness,
    proof,
  );
  onEvent({
    kind: "line",
    name: party.name,
    account: party.publicKey,
    state: "registered",
    tx: result.hash,
  });
  return keys;
}

async function employeeLineId(run: VisitorRun, employee: RunEmployee): Promise<Uint8Array> {
  return lineId(run.period, employee.publicKey, employee.lineSalt);
}

async function ensureContractRun(run: VisitorRun, onEvent: (event: PayrollEvent) => void): Promise<void> {
  if (run.contractRunId && run.contractId === TESTNET.paybookContractId) return;
  const lineIds = [];
  const commitments = [];
  for (const employee of run.employees) {
    lineIds.push(await employeeLineId(run, employee));
    commitments.push(await amountCommitment(employee.amount, employee.lineSalt));
  }
  const opened = await openRun({
    contractId: TESTNET.paybookContractId,
    employerPublic: run.employer.publicKey,
    sign: (txXdr) => signerFor(run.employer).sign(txXdr),
    period: run.period,
    lineIds,
    commitments,
  });
  run.contractId = TESTNET.paybookContractId;
  run.contractRunId = opened.runId;
  run.openRunTx = opened.hash;
  saveVisitorRun(run);
  onEvent({ kind: "tx", text: `Opened contract run ${opened.runId}`, hash: opened.hash });
}

async function markPaidIfNeeded(
  run: VisitorRun,
  employee: RunEmployee,
  paidIds: Set<string>,
  onEvent: (event: PayrollEvent) => void,
): Promise<void> {
  if (!employee.transferTx || !run.contractRunId) return;
  const id = hexOfBytes(await employeeLineId(run, employee));
  if (paidIds.has(id)) {
    if (!employee.markPaidTx) {
      onEvent({
        kind: "line",
        name: employee.name,
        account: employee.publicKey,
        state: "marked",
      });
    }
    return;
  }
  const hash = await markPaid({
    contractId: TESTNET.paybookContractId,
    employerPublic: run.employer.publicKey,
    sign: (txXdr) => signerFor(run.employer).sign(txXdr),
    runId: run.contractRunId,
    lineId: await employeeLineId(run, employee),
    transferTx: employee.transferTx,
  });
  employee.markPaidTx = hash;
  paidIds.add(id);
  saveVisitorRun(run);
  onEvent({
    kind: "line",
    name: employee.name,
    account: employee.publicKey,
    state: "marked",
    tx: hash,
  });
}

async function alreadyPaid(
  client: ChainClient,
  run: VisitorRun,
  employee: RunEmployee,
): Promise<{ amount: bigint; tx: string } | null> {
  const paid = await paidOnChain(client, run, employee);
  const target = BigInt(employee.targetAmount ?? employee.amount);
  if (paid.amount >= target && paid.tx) return { amount: paid.amount, tx: paid.tx };
  return null;
}

async function amountDue(client: ChainClient, run: VisitorRun, employee: RunEmployee): Promise<bigint> {
  const paid = await paidOnChain(client, run, employee);
  const target = BigInt(employee.targetAmount ?? employee.amount);
  employee.paidAmount = paid.amount.toString();
  return target > paid.amount ? target - paid.amount : 0n;
}

async function paidOnChain(
  client: ChainClient,
  run: VisitorRun,
  employee: RunEmployee,
): Promise<{ amount: bigint; tx: string | null }> {
  const startLedger = await retainedStart(client, run.settlementFromLedger ?? run.fromLedger);
  const events = await fetchEvents(client, { startLedger, contractId: TESTNET.contracts.token });
  let amount = 0n;
  let tx: string | null = employee.transferTx;
  for (const event of events.events) {
    if (event.type !== "transfer" || event.from !== run.employer.publicKey || event.to !== employee.publicKey) {
      continue;
    }
    amount += auditTransferSenderChannel(AUDITOR_SECRET, event).amount;
    tx = event.txHash;
  }
  return { amount, tx };
}

async function recoverFromLedger(client: ChainClient, run: VisitorRun): Promise<number> {
  const floor = await retainedStart(client, 1);
  let start = run.fromLedger;
  const remembered = loadHistoryLedger(run.employer.publicKey);
  if (remembered) start = Math.min(start, remembered);
  start = Math.max(start, floor);
  const fetched = await fetchEvents(client, { startLedger: floor, contractId: TESTNET.contracts.token });
  let earliest = start;
  for (const event of fetched.events) {
    if (event.ledger >= run.fromLedger) continue;
    if (!employerEvent(event, run.employer.publicKey)) continue;
    earliest = Math.min(earliest, event.ledger);
  }
  return Math.max(floor, Math.min(start, earliest));
}

function employerEvent(
  event: { type: string; account?: string; from?: string; to?: string },
  employer: string,
): boolean {
  return event.account === employer || event.from === employer || event.to === employer;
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

async function syncEmployer(
  client: ChainClient,
  run: VisitorRun,
  keys: KeyPair,
  onEvent: (event: PayrollEvent) => void,
): Promise<{ engine: StateEngine; state: Awaited<ReturnType<StateEngine["sync"]>> }> {
  const open = (fromLedger: number) =>
    new StateEngine({
      client,
      store: new MemoryStore(),
      keys,
      address: run.employer.publicKey,
      fromLedger,
    });
  let engine = open(run.fromLedger);
  try {
    return { engine, state: await engine.sync() };
  } catch (error) {
    if (!(error instanceof StateDivergedError)) throw error;
    const earlier = await recoverFromLedger(client, { ...run, fromLedger: Math.max(1, run.fromLedger - 1) });
    const rewind = earlier < run.fromLedger ? earlier : await retainedStart(client, 1);
    if (rewind >= run.fromLedger) throw error;
    onEvent({ kind: "step", text: "Rebuilding the employer balance from earlier chain events." });
    run.fromLedger = rewind;
    saveVisitorRun(run);
    rememberHistoryLedger(run.employer.publicKey, rewind);
    engine = open(rewind);
    return { engine, state: await engine.sync() };
  }
}

function hexOfBytes(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
