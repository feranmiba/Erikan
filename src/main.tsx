import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Buffer } from "buffer";
import App from "./App";
import { initTheme } from "./theme";
import "./index.css";
import "./buffer";

if (!globalThis.Buffer) globalThis.Buffer = Buffer;

initTheme();

const root = document.querySelector("#app");
if (!root) throw new Error("Missing #app");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
