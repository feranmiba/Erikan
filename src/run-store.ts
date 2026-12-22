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
  transferTx: string | null;
  lineSalt: string;
  markPaidTx: string | null;
};

export type VisitorRun = {
  period: string;
  fromLedger: number;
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
