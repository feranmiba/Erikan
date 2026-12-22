import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const vendor = spawn(process.execPath, [join(root, "scripts/vendor-bb.mjs")], {
  cwd: root,
  stdio: "inherit",
});

vendor.on("exit", (code) => {
  if (code && code !== 0) process.exit(code);
  const vite = spawn(process.execPath, [join(root, "node_modules/vite/bin/vite.js")], {
    cwd: root,
    stdio: "inherit",
  });
  vite.on("exit", (viteCode, signal) => {
    if (signal) return;
    process.exit(viteCode ?? 0);
  });
});
