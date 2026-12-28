import type { Theme } from "../core/color";

export type ExportKind = "json" | "md" | "png" | "pdf";
export type FileContents = string | Uint8Array<ArrayBuffer>;

// Lo que cambia entre navegador, escritorio y móvil. La UI solo conoce esta interfaz.
export interface Platform {
  // Devuelve false si la persona cancela
  exportFile(name: string, kind: ExportKind, contents: FileContents): Promise<boolean>;
  // Copia automática fuera de la base principal; en el navegador no hace nada
  writeBackup(contents: string): Promise<void>;
  syncTheme(theme: Theme): void;
  // Registra el trabajo que debe terminar antes de cerrar
  beforeClose(task: () => Promise<void>): void;
}
