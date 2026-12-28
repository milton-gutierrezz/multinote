import { parseBackup, safeFileName, serializeBackup } from "../core/backup";
import { indexNotes, pagesOf } from "../core/groups";
import { noteToMarkdown, notesToMarkdown } from "../core/markdown";
import type { Note } from "../core/note";
import { previewOf } from "../core/preview";
import { queryNotes } from "../core/query";
import { platform } from "../platform";
import type { ExportKind, FileContents } from "../platform/Platform";
import { store } from "../state/session";
import { currentTheme } from "../state/theme";
import { pulseCard } from "../ui/common/motion";
import { dismissToast, showToast } from "../state/toasts";

type TextKind = Extract<ExportKind, "json" | "md">;

// Entrada y salida de datos: exportar, copiar e importar
async function exportContents(name: string, kind: ExportKind, contents: FileContents): Promise<void> {
  try {
    if (await platform.exportFile(safeFileName(name), kind, contents)) showToast("Archivo exportado");
    else dismissToast();
  } catch (reason) {
    console.error(reason);
    dismissToast();
    store.error.set("No se pudo exportar el archivo. Prueba con otra carpeta.");
  }
}

// La nota y, si es un grupo, las que reúne
const withMembers = (note: Note): Note[] => [note, ...(note.group ? pagesOf(note.group, indexNotes(store.notes.get())).map((page) => page.note) : [])];

export const exportNote = (note: Note, kind: TextKind) =>
  exportContents(previewOf(note).title, kind, kind === "md" ? notesToMarkdown(withMembers(note)) : serializeBackup({ notes: withMembers(note), styles: [] }));

export async function exportAll(kind: TextKind): Promise<void> {
  await store.flush();
  const name = `Multinote ${new Date().toLocaleDateString("sv-SE")}`;
  // El respaldo lo incluye todo; el Markdown, solo lo que está en el tablero
  await exportContents(name, kind, kind === "json" ? store.exportAll() : notesToMarkdown(queryNotes(store.notes.get(), {})));
}

export async function copyMarkdown(note: Note): Promise<void> {
  try {
    await navigator.clipboard.writeText(note.group ? notesToMarkdown(withMembers(note)) : noteToMarkdown(note));
    pulseCard(note.id);
    showToast("Markdown copiado");
  } catch {
    store.error.set("No se pudo copiar. Prueba a exportar la nota.");
  }
}

// Captura (PNG) y Pliego (PDF). El módulo de captura se carga al usarlo: el tablero no lo necesita para arrancar.
async function captura(note: Note): Promise<Blob> {
  const { capturaPizarra, capturaNote } = await import("./captura");
  return note.group?.mode === "board" ? capturaPizarra(note, currentTheme()) : capturaNote(note, currentTheme());
}

async function prepared<T>(what: string, work: () => Promise<T>): Promise<T | null> {
  showToast(`Preparando ${what}`);
  try {
    return await work();
  } catch (reason) {
    console.error(reason);
    dismissToast();
    store.error.set(`No se pudo preparar ${what}. Prueba con otro formato.`);
    return null;
  }
}

export async function exportCaptura(note: Note): Promise<void> {
  const blob = await prepared("la captura", () => captura(note));
  if (blob) await exportContents(previewOf(note).title, "png", new Uint8Array(await blob.arrayBuffer()));
}

export async function copyCaptura(note: Note): Promise<void> {
  await prepared("la captura", async () => {
    // Se entrega la promesa, no el resultado: así el permiso del clic no caduca mientras se genera
    await navigator.clipboard.write([new ClipboardItem({ "image/png": captura(note) })]);
    pulseCard(note.id);
    showToast("Captura copiada. Pégala en WhatsApp con Ctrl+V.");
  });
}

export async function exportPliego(note: Note): Promise<void> {
  const pdf = await prepared("el pliego", async () => {
    const { pliegoNote } = await import("./captura");
    return pliegoNote(note, currentTheme(), (done, total) => { if (total > 1) showToast(`Preparando el pliego: nota ${done} de ${total}`); });
  });
  if (pdf) await exportContents(previewOf(note).title, "pdf", pdf);
}

export async function importFile(file: File): Promise<void> {
  try {
    const data = parseBackup(await file.text());
    const count = await store.importAll(data);
    if (count === null) return;
    const done = data.notes.length === 0 ? "Estilos importados" : count === 0 ? "Ya tenías todas esas notas al día" : count === 1 ? "1 nota importada" : `${count} notas importadas`;
    showToast(data.skipped === 0 ? done : `${done}. ${data.skipped === 1 ? "Otra estaba dañada y no se pudo leer." : `Otras ${data.skipped} estaban dañadas y no se pudieron leer.`}`);
  } catch (reason) {
    store.error.set(reason instanceof Error ? reason.message : "No se pudo leer el archivo.");
  }
}
