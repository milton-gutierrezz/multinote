import type { SavedNoteStyle } from "../core/note";
import { Observable } from "./observable";

// Diálogos globales: confirmación, editor de estilos, atajos y explorador
interface Confirmation { title: string; message: string; actionLabel: string; resolve: (accepted: boolean) => void }

export const confirmation = new Observable<Confirmation | null>(null);
export const styleStudio = new Observable<{ draft: SavedNoteStyle; isNew: boolean } | null>(null);
export const palette = new Observable<"all" | "templates" | null>(null);
export const shortcutsOpen = new Observable(false);
export const explorerOpen = new Observable(false);
// Manual: "focus" lleva el foco al panel; sin él, sigue en la nota
export const manual = new Observable<{ focus: boolean } | null>(null);
export const toggleManual = (focus: boolean) => manual.set(manual.get() ? null : { focus });
// Búsqueda dentro de la nota: 0 es cerrada y cada petición suma uno para volver a enfocar el campo
export const noteFind = new Observable(0);

export function askConfirmation(options: Omit<Confirmation, "resolve">): Promise<boolean> {
  return new Promise((resolve) => {
    confirmation.set({ ...options, resolve: (accepted) => { confirmation.set(null); resolve(accepted); } });
  });
}
