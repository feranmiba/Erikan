import "./buffer";
import { Keypair } from "@stellar/stellar-sdk";
import {
  ChainClient,
  MemoryStore,
  StateEngine,
  addressToField,
  buildRegisterWitness,
  buildTransferWitness,
  deriveKeys,
  fetchEvents,
  Grumpkin,
  keypairSigner,
  proverFromArtifact,
  randomScalar,
  submitDeposit,
  submitMerge,
  submitRegister,
  submitTransfer,
  type TransferEvent,
} from "stellar-confidential-token-sdk";
import registerCircuit from "stellar-confidential-token-sdk/circuits/register.json";
import transferCircuit from "stellar-confidential-token-sdk/circuits/transfer.json";
import { ensureBrowserBackend } from "./bb-loader";
import { TESTNET } from "./deployments";
import {
  amountCommitment,
  lineId,
  markPaid,
  newLineSalt,
  openRun,
  readStatus,
} from "./run-contract";
import {
  loadVisitorRun,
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
  people: PayrollPerson[];
};

type KeyPair = ReturnType<typeof deriveKeys>;
type Signer = ReturnType<typeof keypairSigner>;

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
    if (run && !sameStaff(run, input)) {
      onEvent({ kind: "step", text: "The staff list changed, so this is a new run." });
      run = null;
    }
    if (!run) {
      const ledger = await client.latestLedger();
      onEvent({ kind: "step", text: "Starting a new run." });
      run = await createRun(ledger, input, addrF, onEvent);
    } else {
      onEvent({ kind: "step", text: "Continuing the run already in this browser." });
      onEvent({ kind: "step", text: `Employer account ${run.employer.publicKey}` });
    }

    const employerKeys = keysFor(run.employer, addrF);
    onEvent({ kind: "step", text: "Checking confidential accounts." });
    await registerIfNeeded(client, registerProver, run.employer, employerKeys, onEvent);
    for (const employee of run.employees) {
      await registerEmployeeIfNeeded(client, registerProver, employee, addrF, onEvent);
    }

    onEvent({ kind: "step", text: "Opening the contract run if needed." });
    await ensureContractRun(run, onEvent);
    const status = await readStatus({
      contractId: TESTNET.paybookContractId,
      source: run.employer.publicKey,
      runId: run.contractRunId!,
    });
    const paidIds = new Set(status.paid);

    onEvent({ kind: "step", text: "Checking who is already paid." });
    for (const employee of run.employees) {
      const tx = await alreadyPaid(client, run, employee);
      if (tx && employee.transferTx !== tx) {
        employee.transferTx = tx;
        saveVisitorRun(run);
        onEvent({
          kind: "line",
          name: employee.name,
          account: employee.publicKey,
          state: "paid",
          tx,
        });
      } else if (tx) {
        onEvent({
          kind: "line",
          name: employee.name,
          account: employee.publicKey,
          state: "skipped",
          tx,
        });
      } else {
        onEvent({
          kind: "line",
          name: employee.name,
          account: employee.publicKey,
          state: "checking",
        });
      }
      if (employee.transferTx) {
        await markPaidIfNeeded(run, employee, paidIds, onEvent);
      }
    }

    const unpaid = run.employees.filter((employee) => !employee.transferTx);
    if (unpaid.length === 0) {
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
      onEvent({ kind: "step", text: "Depositing testnet funds for the unpaid lines." });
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

    onEvent({
      kind: "done",
      text: "Run complete. Run payroll again to see the paid lines skipped.",
      contractId: run.contractId ?? TESTNET.paybookContractId,
      openRunTx: run.openRunTx ?? null,
      skippedAll: false,
    });
    return { stopped: false };
  } finally {
    await Promise.all([registerProver.destroy(), transferProver.destroy()]);
  }
}

function sameStaff(run: VisitorRun, input: PayrollInput): boolean {
  if (run.period !== input.period || run.employees.length !== input.people.length) return false;
  return input.people.every((person, index) => {
    const employee = run.employees[index];
    return (
      employee?.name === person.name &&
      employee.work === person.work &&
      employee.amount === person.amount &&
      employee.publicKey === person.account
    );
  });
}

async function createRun(
  fromLedger: number,
  input: PayrollInput,
  addrF: bigint,
  onEvent: (event: PayrollEvent) => void,
): Promise<VisitorRun> {
  const employer = newParty("Employer");
  await friendbotFund(employer.publicKey);
  const employees: RunEmployee[] = [];
  for (const person of input.people) {
    if (person.secret && person.account !== Keypair.fromSecret(person.secret).publicKey()) {
      throw new Error(`${person.name}’s key does not match the account in the book.`);
    }
    if (person.secret) await friendbotFund(person.account);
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
      transferTx: null,
      lineSalt: newLineSalt(),
      markPaidTx: null,
    });
  }
  const run: VisitorRun = { period: input.period, fromLedger, employer, employees };
  saveVisitorRun(run);
  onEvent({ kind: "step", text: `Employer account ${employer.publicKey}` });
  return run;
}

function newParty(name: string): RunParty {
  const keys = Keypair.random();
  return {
    name,
    publicKey: keys.publicKey(),
    secret: keys.secret(),
    sk: randomScalar().toString(),
  };
}

async function friendbotFund(publicKey: string): Promise<void> {
  const response = await fetch(`${TESTNET.friendbot}/?addr=${encodeURIComponent(publicKey)}`);
  if (!response.ok && response.status !== 400) {
    throw new Error(`Friendbot failed for ${publicKey}: ${response.status}`);
  }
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
  prover: ReturnType<typeof proverFromArtifact>,
  employee: RunEmployee,
  addrF: bigint,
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
  if (!employee.secret || !employee.sk) {
    throw new Error(`${employee.name} has not finished Join on their computer.`);
  }
  await registerIfNeeded(
    client,
    prover,
    {
      name: employee.name,
      publicKey: employee.publicKey,
      secret: employee.secret,
      sk: employee.sk,
    },
    keysFor(
      {
        name: employee.name,
        publicKey: employee.publicKey,
        secret: employee.secret,
        sk: employee.sk,
      },
      addrF,
    ),
    onEvent,
  );
}

function signerFor(party: RunParty): Signer {
  return keypairSigner(party.secret, TESTNET.passphrase);
}

async function registerIfNeeded(
  client: ChainClient,
  prover: ReturnType<typeof proverFromArtifact>,
  party: RunParty,
  keys: KeyPair,
  onEvent: (event: PayrollEvent) => void,
): Promise<void> {
  if (await client.isRegistered(party.publicKey)) {
    onEvent({
      kind: "line",
      name: party.name,
      account: party.publicKey,
      state: "registered",
    });
    return;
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
    employerSecret: run.employer.secret,
    employerPublic: run.employer.publicKey,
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
    employerSecret: run.employer.secret,
    employerPublic: run.employer.publicKey,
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

async function alreadyPaid(client: ChainClient, run: VisitorRun, employee: RunEmployee): Promise<string | null> {
  if (employee.transferTx) return employee.transferTx;
  const events = await fetchEvents(client, { startLedger: run.fromLedger, contractId: TESTNET.contracts.token });
  const found = events.events.find(
    (event): event is TransferEvent =>
      event.type === "transfer" &&
      event.from === run.employer.publicKey &&
      event.to === employee.publicKey,
  );
  return found?.txHash ?? null;
}

function hexOfBytes(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
