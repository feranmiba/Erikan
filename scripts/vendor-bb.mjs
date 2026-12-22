/**
 * Copy @aztec/bb.js's browser build into public/vendor/bb.
 *
 * bb.js starts its wasm worker from a URL next to its own module. If Vite
 * bundles that file into a hashed chunk, the worker path breaks and proving
 * hangs. The page loads bb.js as native ESM from /vendor/bb instead.
 */

import { cp, mkdir, readdir } from "node:fs/promises";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));

function findBrowserDir() {
  const manifest = require.resolve("stellar-confidential-token-sdk/circuits/manifest.json");
  const sdkDir = realpathSync(resolve(dirname(manifest), ".."));
  let dir = dirname(createRequire(join(sdkDir, "package.json")).resolve("@aztec/bb.js"));
  while (!existsSync(join(dir, "package.json")) || readPkg(dir).name !== "@aztec/bb.js") {
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`could not find @aztec/bb.js from ${sdkDir}`);
    dir = parent;
  }
  const browserDir = join(dir, "dest", "browser");
  if (!existsSync(join(browserDir, "index.js"))) {
    throw new Error(`@aztec/bb.js has no dest/browser/index.js under ${dir}`);
  }
  return browserDir;
}

function readPkg(dir) {
  return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
}

const srcDir = findBrowserDir();
const destDir = join(root, "public", "vendor", "bb");
await mkdir(destDir, { recursive: true });
await cp(srcDir, destDir, { recursive: true });
const files = await readdir(destDir);
console.log(`vendored bb.js browser build to public/vendor/bb (${files.length} files)`);
