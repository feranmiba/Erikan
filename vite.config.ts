import { defineConfig } from "vite";

const pages = process.env.GITHUB_PAGES === "true";

export default defineConfig({
  base: pages ? "/Paybook/" : "/",
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
