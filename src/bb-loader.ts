import { setUltraHonkBackendLoader } from "stellar-confidential-token-sdk";

let registered = false;

function bbUrl(): string {
  return `${import.meta.env.BASE_URL}vendor/bb/index.js`;
}

/** Load bb.js from the vendored browser build so its worker files stay intact. */
export function ensureBrowserBackend(): void {
  if (registered) return;
  registered = true;
  setUltraHonkBackendLoader(async () => {
    const mod = (await import(/* @vite-ignore */ bbUrl())) as {
      UltraHonkBackend: unknown;
    };
    return mod.UltraHonkBackend as never;
  });
}
