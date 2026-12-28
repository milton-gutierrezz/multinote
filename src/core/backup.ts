import type { Note, SavedNoteStyle } from "./note";
import { isRecord, normalizeNote, normalizeSavedStyle } from "./normalize";

const FORMAT = "notas-local";

export interface BackupData { notes: Note[]; styles: SavedNoteStyle[] }
// "skipped" cuenta las notas dañadas que no se pudieron leer
export interface ParsedBackup extends BackupData { skipped: number }

export function serializeBackup({ notes, styles }: BackupData): string {
  return JSON.stringify({ format: FORMAT, version: 2, exportedAt: new Date().toISOString(), notes, styles }, null, 2);
}

const compact = <T,>(values: Array<T | null>): T[] => values.filter((value): value is T => value !== null);

// Acepta el respaldo completo y también la copia de una sola nota de la versión 0.1
export function parseBackup(source: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    throw new Error("El archivo no es un respaldo de Multinote.");
  }
  if (isRecord(data) && data.format === FORMAT && Array.isArray(data.notes)) {
    const notes = compact(data.notes.map(normalizeNote));
    const styles = Array.isArray(data.styles) ? compact(data.styles.map(normalizeSavedStyle)) : [];
    if (notes.length + styles.length === 0) throw new Error(data.notes.length > 0 ? "El respaldo está dañado: no se pudo leer ninguna de sus notas." : "El respaldo está vacío: no contiene notas.");
    return { notes, styles, skipped: data.notes.length - notes.length };
  }
  const single = isRecord(data) && typeof data.content === "string" ? normalizeNote(data) : null;
  if (!single) throw new Error("El archivo no es un respaldo de Multinote.");
  return { notes: [single], styles: [], skipped: 0 };
}

export function safeFileName(value: string): string {
  const clean = value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80).replace(/[. ]+$/, "");
  // Windows reserva estos nombres de dispositivo
  return !clean || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean) ? "nota" : clean;
}
