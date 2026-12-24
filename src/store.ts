export type ViewingKey = {
  x: string;
  y: string;
};

export type Person = {
  id: string;
  name: string;
  work: string;
  amount: string;
  account: string | null;
  paid: boolean;
  pvk?: ViewingKey | null;
};

export type HeldKey = {
  publicKey: string;
  secret?: string;
  sk: string;
};

export type PayMode = "fixed" | "streaming";

export type PayCadence = "one-time" | "weekly" | "biweekly" | "monthly";

export type PaySchedule = {
  mode: PayMode;
  cadence?: PayCadence;
  startAt: string;
  endAt: string;
};

export type Book = {
  period: string;
  people: Person[];
  schedule?: PaySchedule;
};

const STORAGE_KEY = "paybook.book.v1";

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function defaultSchedule(
  mode: PayMode = "fixed",
  cadence: PayCadence = "monthly",
): PaySchedule {
  const now = new Date();
  const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const end = new Date(now.getTime() + 23 * 24 * 60 * 60 * 1000);
  return {
    mode,
    cadence,
    startAt: toLocalInputValue(start),
    endAt: toLocalInputValue(end),
  };
}

export function cadenceLabel(cadence?: PayCadence): string {
  switch (cadence) {
    case "weekly":
      return "Weekly";
    case "biweekly":
      return "Bi-weekly";
    case "monthly":
      return "Monthly";
    case "one-time":
      return "One-time";
    default:
      return "Monthly";
  }
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function advancePeriodName(current: string, cadence: PayCadence = "monthly"): string {
  const clean = current.trim().replace(/\s*·\s*Accrued \d+%$/, "");
  if (cadence === "monthly" || cadence === "one-time") {
    const monthMatch = clean.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (monthMatch) {
      const idx = MONTHS.findIndex((m) => m.toLowerCase() === monthMatch[1].toLowerCase());
      if (idx !== -1) {
        const year = Number(monthMatch[2]);
        const nextIdx = (idx + 1) % 12;
        const nextYear = idx === 11 ? year + 1 : year;
        return `${MONTHS[nextIdx]} ${nextYear}`;
      }
    }
  }
  const cycleMatch = clean.match(/^(.*?)\s*·\s*Cycle\s+(\d+)$/i);
  if (cycleMatch) {
    return `${cycleMatch[1].trim()} · Cycle ${Number(cycleMatch[2]) + 1}`;
  }
  const hashMatch = clean.match(/^(.*?)\s+#(\d+)$/);
  if (hashMatch) {
    return `${hashMatch[1].trim()} #${Number(hashMatch[2]) + 1}`;
  }
  return `${clean} · Cycle 2`;
}

export function advanceScheduleWindow(
  schedule: PaySchedule | undefined,
  cadence: PayCadence = schedule?.cadence ?? "monthly",
): PaySchedule {
  const base = schedule ?? defaultSchedule("fixed", cadence);
  const effectiveCadence = cadence === "one-time" ? "monthly" : cadence;
  const startMs = Date.parse(base.startAt);
  const endMs = Date.parse(base.endAt);
  const prevEnd = Number.isFinite(endMs) ? new Date(endMs) : new Date();
  const nextStart = new Date(prevEnd.getTime());
  const nextEnd = new Date(prevEnd.getTime());

  if (effectiveCadence === "weekly") {
    nextEnd.setDate(nextEnd.getDate() + 7);
  } else if (effectiveCadence === "biweekly") {
    nextEnd.setDate(nextEnd.getDate() + 14);
  } else {
    nextEnd.setMonth(nextEnd.getMonth() + 1);
  }

  if (!Number.isFinite(startMs) || nextEnd.getTime() <= nextStart.getTime()) {
    return defaultSchedule(base.mode, base.cadence ?? cadence);
  }

  return {
    mode: base.mode,
    cadence: base.cadence ?? cadence,
    startAt: toLocalInputValue(nextStart),
    endAt: toLocalInputValue(nextEnd),
  };
}

export function rolloverBookForNextPeriod(book: Book): Book {
  const cadence = book.schedule?.cadence ?? "monthly";
  return {
    period: advancePeriodName(book.period, cadence),
    schedule: advanceScheduleWindow(book.schedule, cadence),
    people: book.people.map((person) => ({
      ...person,
      paid: false,
    })),
  };
}

export function accrualProgress(schedule: PaySchedule | undefined, nowMs: number): number {
  if (!schedule) return 1;
  const start = Date.parse(schedule.startAt);
  const end = Date.parse(schedule.endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;
  if (nowMs <= start) return 0;
  if (nowMs >= end) return 1;
  return (nowMs - start) / (end - start);
}

export function accruedExact(fullAmount: string, progress: number): number {
  if (!isAmount(fullAmount)) return 0;
  return Number(fullAmount) * Math.min(1, Math.max(0, progress));
}

export function accruedWhole(fullAmount: string, progress: number): number {
  return Math.floor(accruedExact(fullAmount, progress));
}

export function formatCountdown(targetIso: string, nowMs: number): string {
  const target = Date.parse(targetIso);
  if (!Number.isFinite(target)) return "No date set";
  const diff = target - nowMs;
  if (diff <= 0) return "Pay window complete · Due now";
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  parts.push(`${String(hours).padStart(2, "0")}h`);
  parts.push(`${String(minutes).padStart(2, "0")}m`);
  parts.push(`${String(seconds).padStart(2, "0")}s`);
  return parts.join(" ");
}

const emptyBook = (): Book => ({
  period: "December 2026",
  people: [],
  schedule: defaultSchedule("fixed"),
});

function isCadence(value: unknown): value is PayCadence {
  return value === "one-time" || value === "weekly" || value === "biweekly" || value === "monthly";
}

function isSchedule(value: unknown): value is PaySchedule {
  if (!value || typeof value !== "object") return false;
  const s = value as PaySchedule;
  return (
    (s.mode === "fixed" || s.mode === "streaming") &&
    (s.cadence === undefined || isCadence(s.cadence)) &&
    typeof s.startAt === "string" &&
    typeof s.endAt === "string"
  );
}

export function loadBook(): Book {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyBook();
    const parsed = JSON.parse(raw) as Book;
    if (!parsed || typeof parsed.period !== "string" || !Array.isArray(parsed.people)) {
      return emptyBook();
    }
    return {
      period: parsed.period.trim() || emptyBook().period,
      people: parsed.people.filter(isPerson).map((person) => ({
        ...person,
        amount: typeof person.amount === "string" ? person.amount : "",
        pvk: isViewingKey(person.pvk) ? person.pvk : null,
      })),
      schedule: isSchedule(parsed.schedule) ? parsed.schedule : defaultSchedule("fixed"),
    };
  } catch {
    return emptyBook();
  }
}

export function saveBook(book: Book): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(book));
}

function isPerson(value: unknown): value is Person {
  if (!value || typeof value !== "object") return false;
  const person = value as Person;
  return (
    typeof person.id === "string" &&
    typeof person.name === "string" &&
    typeof person.work === "string" &&
    (person.amount === undefined || typeof person.amount === "string") &&
    (person.account === null || typeof person.account === "string") &&
    typeof person.paid === "boolean"
  );
}

function isViewingKey(value: unknown): value is ViewingKey {
  if (!value || typeof value !== "object") return false;
  const key = value as ViewingKey;
  return typeof key.x === "string" && typeof key.y === "string" && key.x.length > 0 && key.y.length > 0;
}

export function isStellarAccount(value: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(value);
}

export function newId(): string {
  return crypto.randomUUID();
}

const KEYS_KEY = "paybook.keys.v1";

export function loadKeys(): Record<string, HeldKey> {
  try {
    const raw = localStorage.getItem(KEYS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, HeldKey>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveKey(personId: string, key: HeldKey): void {
  const keys = loadKeys();
  keys[personId] = key;
  localStorage.setItem(KEYS_KEY, JSON.stringify(keys));
}

export function dropKey(personId: string): void {
  const keys = loadKeys();
  delete keys[personId];
  localStorage.setItem(KEYS_KEY, JSON.stringify(keys));
}

export function clearBook(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(KEYS_KEY);
}

export function isAmount(value: string): boolean {
  return /^[1-9][0-9]*$/.test(value);
}
