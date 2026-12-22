import { setUltraHonkBackendLoader } from "stellar-confidential-token-sdk";

let registered = false;

function bbUrl(): string {
  return `${import.meta.env.BASE_URL}vendor/bb/index.js`;
}

/**
 * Vite rewrites `import(url)` to `import(url + "?import")`, then refuses to
 * transform files from public/. A native import keeps the worker files next
 * to bb.js.
 */
const nativeImport = new Function("url", "return import(url)") as (
  url: string,
) => Promise<{ UltraHonkBackend: unknown }>;

/** Load bb.js from the vendored browser build so its worker files stay intact. */
export function ensureBrowserBackend(): void {
  if (registered) return;
  registered = true;
  setUltraHonkBackendLoader(async () => {
    const mod = await nativeImport(bbUrl());
    return mod.UltraHonkBackend as never;
  });
}
