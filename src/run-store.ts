export type RunParty = {
  name: string;
  publicKey: string;
  secret?: string;
  sk: string;
};

export type RunEmployee = {
  name: string;
  publicKey: string;
  secret?: string;
  sk?: string;
  pvkX: string;
  pvkY: string;
  work: string;
  amount: string;
  targetAmount?: string;
  paidAmount?: string;
  transferTx: string | null;
  lineSalt: string;
  markPaidTx: string | null;
};

export type VisitorRun = {
  period: string;
  fromLedger: number;
  settlementFromLedger?: number;
  employer: RunParty;
  employees: RunEmployee[];
  contractId?: string;
  contractRunId?: number;
  openRunTx?: string;
};

export type PublicRun = {
  period: string;
  employer: string;
  contractId?: string | null;
  contractRunId?: number | null;
  openRunTx?: string | null;
  employees: Array<{
    name: string;
    work: string;
    account: string;
    transferTx: string | null;
    markPaidTx?: string | null;
  }>;
};

const RUN_KEY = "paybook.run.v1";
const HISTORY_KEY = "paybook.history.v1";

export function loadVisitorRun(): VisitorRun | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VisitorRun;
    if (!parsed || typeof parsed.period !== "string" || !parsed.employer || !Array.isArray(parsed.employees)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveVisitorRun(run: VisitorRun): void {
  localStorage.setItem(RUN_KEY, JSON.stringify(run));
}

export function clearVisitorRun(): void {
  localStorage.removeItem(RUN_KEY);
}

export function loadHistoryLedger(employer: string): number | null {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, number>;
    const ledger = parsed[employer];
    return typeof ledger === "number" && Number.isFinite(ledger) ? ledger : null;
  } catch {
    return null;
  }
}

export function rememberHistoryLedger(employer: string, ledger: number): void {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const current = parsed[employer];
    parsed[employer] = typeof current === "number" ? Math.min(current, ledger) : ledger;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(parsed));
  } catch {
    // A missing history record just means the next sync starts from this run.
  }
}

export function publicRun(run: VisitorRun): PublicRun {
  return {
    period: run.period,
    employer: run.employer.publicKey,
    contractId: run.contractId ?? null,
    contractRunId: run.contractRunId ?? null,
    openRunTx: run.openRunTx ?? null,
    employees: run.employees.map((employee) => ({
      name: employee.name,
      work: employee.work,
      account: employee.publicKey,
      transferTx: employee.transferTx,
      markPaidTx: employee.markPaidTx ?? null,
    })),
  };
}
