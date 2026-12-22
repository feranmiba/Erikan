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

export type Book = {
  period: string;
  people: Person[];
};

const STORAGE_KEY = "paybook.book.v1";

const emptyBook = (): Book => ({
  period: "December 2026",
  people: [],
});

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
