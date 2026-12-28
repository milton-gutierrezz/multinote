import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Platform } from "./Platform";

const CLOSE_LIMIT_MS = 2500;
// AAAA-MM-DD en hora local
const localDay = () => new Date().toLocaleDateString("sv-SE");
const report = (reason: unknown) => console.error(reason);

export const tauriPlatform: Platform = {
  // El contenido viaja como bytes; el nombre va en una cabecera, codificado porque solo admiten ASCII
  exportFile: (name, kind, contents) =>
    invoke<boolean>("export_file", typeof contents === "string" ? new TextEncoder().encode(contents) : contents, {
      headers: { "x-name": encodeURIComponent(name), "x-kind": kind },
    }),
  writeBackup: (contents) => invoke<void>("write_backup", { day: localDay(), contents }),

  // La barra de título nativa acompaña al tema de la app
  syncTheme(theme) {
    getCurrentWindow().setTheme(theme).catch(report);
  },

  // Tauri espera a este manejador antes de destruir la ventana
  beforeClose(task) {
    getCurrentWindow()
      .onCloseRequested(async () => {
        const limit = new Promise<void>((resolve) => window.setTimeout(resolve, CLOSE_LIMIT_MS));
        await Promise.race([task().catch(report), limit]);
      })
      .catch(report);
  },
};
