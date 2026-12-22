import { defineConfig } from "vite";

const pages = process.env.GITHUB_PAGES === "true";
const payServer = "http://127.0.0.1:8787";

export default defineConfig({
  base: pages ? "/Erikan/" : "/",
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": payServer,
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    proxy: {
      "/api": payServer,
    },
  },
});
