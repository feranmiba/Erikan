import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const pages = process.env.GITHUB_PAGES === "true";
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
};

const confidentialSdkRequire = createRequire(
  path.resolve(__dirname, "node_modules/stellar-confidential-token-sdk/package.json"),
);
const confidentialStellarSdkEntry = path.resolve(
  __dirname,
  "node_modules/stellar-confidential-token-sdk/node_modules/@stellar/stellar-sdk/dist/stellar-sdk.min.js",
);
const confidentialStellarSdkExports = Object.keys(confidentialSdkRequire("@stellar/stellar-sdk")).filter(
  (name) => name !== "default" && /^[A-Za-z_$][\w$]*$/.test(name),
);
const VIRTUAL_STELLAR_SDK = "\0confidential-stellar-sdk";

function optimizedStellarSdkUrl(): string {
  const metadata = JSON.parse(
    readFileSync(path.resolve(__dirname, "node_modules/.vite/deps/_metadata.json"), "utf8"),
  ) as { optimized: Record<string, { file: string }> };
  const file = metadata.optimized[confidentialStellarSdkEntry]?.file;
  if (!file) {
    throw new Error("Nested Stellar SDK 14 was not prebundled for the confidential-token SDK.");
  }
  return `/node_modules/.vite/deps/${file}`;
}

/** The confidential-token SDK calls Stellar SDK 14 XDR methods. The app uses 17. */
function confidentialStellarSdk(): Plugin {
  let serve = false;
  return {
    name: "confidential-stellar-sdk",
    enforce: "pre",
    configResolved(config) {
      serve = config.command === "serve";
    },
    resolveId(source, importer) {
      if (!importer?.includes(`${path.sep}stellar-confidential-token-sdk${path.sep}`)) return;
      if (source === "@stellar/stellar-sdk") return VIRTUAL_STELLAR_SDK;
      if (source.startsWith("@stellar/stellar-sdk/")) return confidentialSdkRequire.resolve(source);
    },
    load(id) {
      if (id !== VIRTUAL_STELLAR_SDK) return;
      const target = serve ? optimizedStellarSdkUrl() : confidentialStellarSdkEntry;
      return [
        `import * as rawSdk from ${JSON.stringify(target)};`,
        `const sdk = rawSdk && rawSdk.default && rawSdk.default.xdr ? rawSdk.default : rawSdk;`,
        "export default sdk;",
        ...confidentialStellarSdkExports.map(
          (name) => `export const ${name} = sdk[${JSON.stringify(name)}];`,
        ),
      ].join("\n");
    },
  };
}

export default defineConfig({
  base: pages ? "/Erikan/" : "/",
  plugins: [confidentialStellarSdk(), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    headers: isolation,
  },
  preview: {
    port: 4173,
    strictPort: true,
    headers: isolation,
  },
  optimizeDeps: {
    // Nested Stellar SDK 14 is CommonJS. Prebundle it so the browser can import it.
    include: [confidentialStellarSdkEntry],
    // These packages load .wasm next to their own module URL. Prebundling them
    // into .vite/deps leaves the wasm behind, and the SPA fallback serves HTML.
    exclude: [
      "@aztec/bb.js",
      "stellar-confidential-token-sdk",
      "@noir-lang/noir_js",
      "@noir-lang/acvm_js",
      "@noir-lang/noirc_abi",
    ],
  },
  build: {
    rollupOptions: {
      external: ["@aztec/bb.js"],
    },
  },
});
