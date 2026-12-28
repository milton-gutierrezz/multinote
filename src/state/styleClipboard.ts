import type { NoteStyle } from "../core/note";
import { Observable } from "./observable";
import { endSelection } from "./selection";
import { store } from "./session";
import { showToast } from "./toasts";

// Cuentagotas: el estilo de una nota, listo para aplicarlo a otras
export const copiedStyle = new Observable<{ style: NoteStyle; templateId: string } | null>(null);
// En el tablero, mientras está activo, pulsar una nota le aplica el estilo en lugar de abrirla
export const painting = new Observable(false);

export function copyStyle(noteId: string, paint = false): void {
  const note = store.find(noteId);
  if (!note) return;
  copiedStyle.set({ style: { ...note.style }, templateId: note.templateId });
  if (paint) {
    endSelection();
    painting.set(true);
  } else showToast("Estilo copiado");
}

export function pasteStyle(noteId: string): void {
  const copied = copiedStyle.get();
  const note = store.find(noteId);
  if (!copied || !note || note.deletedAt) return;
  const { style, templateId } = note;
  if (!store.update(noteId, { style: { ...copied.style }, templateId: copied.templateId })) return showToast("Esa nota es de solo lectura");
  showToast("Estilo aplicado", { label: "Deshacer", run: () => store.update(noteId, { style, templateId }) });
}

export const stopPainting = () => painting.set(false);
