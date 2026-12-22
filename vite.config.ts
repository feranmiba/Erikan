import { defineConfig } from "vite";

const pages = process.env.GITHUB_PAGES === "true";
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
};

export default defineConfig({
  base: pages ? "/Erikan/" : "/",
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
    exclude: ["@aztec/bb.js"],
  },
  build: {
    rollupOptions: {
      external: ["@aztec/bb.js"],
    },
  },
});
