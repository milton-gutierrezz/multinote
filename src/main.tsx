import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { manual } from "./state/dialogs";
import { startSession, store } from "./state/session";
import { hideManual, initSettings, isFirstRun, manualHidden } from "./state/settings";
import { initTheme } from "./state/theme";
import { dismissBoot } from "./ui/common/boot";
import "./styles/index.css";

initTheme();
initSettings();
void startSession();
void dismissBoot(store.phase).then(() => {
  if (!isFirstRun() && manualHidden.get()) return;
  if (isFirstRun()) hideManual(true);
  manual.set({ focus: false });
});

const root = document.getElementById("root");
if (!root) throw new Error("Falta el contenedor #root en index.html.");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
