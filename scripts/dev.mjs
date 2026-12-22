import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsx = join(root, "spike/stellar-confidential-token-demo/node_modules/.bin/tsx");
const vite = join(root, "node_modules/vite/bin/vite.js");

const children = [];

function start(command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });
  children.push(child);
  child.on("exit", (code, signal) => {
    if (signal) return;
    if (code && code !== 0) shutdown(code);
  });
  return child;
}

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

if (!existsSync(tsx)) {
  console.error(
    "The confidential-token demo is not installed, so the pay server cannot start. The site will still open.",
  );
} else {
  start(tsx, ["scripts/server.ts"]);
}

start(process.execPath, [vite]);
