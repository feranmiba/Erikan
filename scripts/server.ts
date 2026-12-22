/**
 * Local pay server for the Run page.
 *
 * POST /api/run takes the staff list and the keys held in the browser, writes
 * them under .pay-run/, and streams runPayroll() progress as server-sent events.
 * Secrets stay on this computer. The server listens on localhost only.
 *
 * Usage:
 *   spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/server.ts
 */

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runPayroll, type PayrollEvent } from "./pay-run.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const RUN_DIR = join(ROOT, ".pay-run");
const STAFF_PATH = join(RUN_DIR, "staff.json");
const KEYS_DIR = join(RUN_DIR, "keys");
const PORT = Number(process.env.PAY_PORT ?? 8787);
const HOST = "127.0.0.1";
const MAX_BODY = 1_000_000;

type StaffPerson = {
  name: string;
  work: string;
  amount: string;
  account: string;
};

type HeldKey = {
  name: string;
  publicKey: string;
  secret: string;
  sk: string;
};

type RunRequest = {
  period: string;
  people: StaffPerson[];
  keys: HeldKey[];
};

let running = false;

function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "employee"
  );
}

function isAccount(value: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(value);
}

function isSecret(value: string): boolean {
  return /^S[A-Z2-7]{55}$/.test(value);
}

function isAmount(value: string): boolean {
  return /^[1-9][0-9]*$/.test(value);
}

function isScalar(value: string): boolean {
  return /^[1-9][0-9]*$/.test(value);
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("The staff list is too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseRunRequest(raw: string): RunRequest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("The pay request is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("The pay request needs a period, a staff list, and the key files.");
  }
  const body = parsed as { period?: unknown; people?: unknown; keys?: unknown };
  if (typeof body.period !== "string" || !body.period.trim()) {
    throw new Error("Name the pay period.");
  }
  if (!Array.isArray(body.people) || body.people.length === 0) {
    throw new Error("Add people to the book before running payroll.");
  }
  if (!Array.isArray(body.keys)) {
    throw new Error("The key files held in this browser are missing.");
  }

  const people: StaffPerson[] = body.people.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`Staff line ${index + 1} is incomplete.`);
    }
    const person = item as Record<string, unknown>;
    if (typeof person.name !== "string" || !person.name.trim()) {
      throw new Error(`Staff line ${index + 1} needs a name.`);
    }
    if (typeof person.work !== "string" || !person.work.trim()) {
      throw new Error(`${person.name} needs a work line.`);
    }
    if (typeof person.amount !== "string" || !isAmount(person.amount)) {
      throw new Error(`${person.name} needs a whole amount, 1 or more.`);
    }
    if (typeof person.account !== "string" || !isAccount(person.account.trim().toUpperCase())) {
      throw new Error(`${person.name} has not joined yet.`);
    }
    return {
      name: person.name.trim(),
      work: person.work.trim(),
      amount: person.amount,
      account: person.account.trim().toUpperCase(),
    };
  });

  const names = new Set<string>();
  const accounts = new Set<string>();
  for (const person of people) {
    const key = person.name.toLowerCase();
    if (names.has(key)) throw new Error(`${person.name} is on the staff list twice.`);
    names.add(key);
    if (accounts.has(person.account)) throw new Error(`${person.account} is on the staff list twice.`);
    accounts.add(person.account);
  }

  const keys: HeldKey[] = body.keys.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`Key file ${index + 1} is incomplete.`);
    }
    const held = item as Record<string, unknown>;
    if (typeof held.name !== "string" || !held.name.trim()) {
      throw new Error(`Key file ${index + 1} needs a name.`);
    }
    if (typeof held.publicKey !== "string" || !isAccount(held.publicKey.trim().toUpperCase())) {
      throw new Error(`${held.name} has a key file with no public account.`);
    }
    if (typeof held.secret !== "string" || !isSecret(held.secret.trim().toUpperCase())) {
      throw new Error(`${held.name} has a key file that cannot sign.`);
    }
    if (typeof held.sk !== "string" || !isScalar(held.sk.trim())) {
      throw new Error(`${held.name} has a key file with no confidential scalar.`);
    }
    return {
      name: held.name.trim(),
      publicKey: held.publicKey.trim().toUpperCase(),
      secret: held.secret.trim().toUpperCase(),
      sk: held.sk.trim(),
    };
  });

  for (const person of people) {
    const held = keys.find((item) => item.publicKey === person.account);
    if (!held) {
      throw new Error(
        `${person.name}’s key is not in this browser. Create it on Join on this computer.`,
      );
    }
  }

  return { period: body.period.trim(), people, keys };
}

function writeRunFiles(request: RunRequest): void {
  mkdirSync(KEYS_DIR, { recursive: true });
  writeFileSync(
    STAFF_PATH,
    JSON.stringify(
      {
        period: request.period,
        people: request.people,
      },
      null,
      2,
    ),
  );
  for (const person of request.people) {
    const held = request.keys.find((item) => item.publicKey === person.account);
    if (!held) continue;
    writeFileSync(
      join(KEYS_DIR, `${slug(person.name)}.json`),
      JSON.stringify(
        {
          name: person.name,
          publicKey: held.publicKey,
          secret: held.secret,
          sk: held.sk,
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
}

function writeEvent(res: ServerResponse, event: PayrollEvent | { kind: "error"; text: string }): void {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

async function handleRun(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (running) {
    sendJson(res, 409, { error: "A pay run is already in progress." });
    return;
  }
  let request: RunRequest;
  try {
    request = parseRunRequest(await readBody(req));
  } catch (error) {
    sendJson(res, 400, { error: error instanceof Error ? error.message : "The pay request failed." });
    return;
  }

  running = true;
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
  });
  writeEvent(res, { kind: "step", text: "The pay server has the staff list and the keys held in this browser." });

  try {
    writeRunFiles(request);
    await runPayroll({
      onEvent: (event) => writeEvent(res, event),
    });
  } catch (error) {
    writeEvent(res, {
      kind: "error",
      text: error instanceof Error ? error.message : "The pay run failed.",
    });
  } finally {
    running = false;
    res.end();
  }
}

const server = createServer((req, res) => {
  const url = req.url ?? "/";
  if (req.method === "GET" && url === "/api/health") {
    sendJson(res, 200, { ok: true, running });
    return;
  }
  if (req.method === "POST" && url === "/api/run") {
    void handleRun(req, res);
    return;
  }
  sendJson(res, 404, { error: "Not found." });
});

server.listen(PORT, HOST, () => {
  console.log(`Pay server listening on http://${HOST}:${PORT}`);
});
