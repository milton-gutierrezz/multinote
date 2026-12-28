import { emptyGroup, type NoteGroup } from "../src/core/groups";
import { normalizeNote } from "../src/core/normalize";
import type { Note, SavedNoteStyle } from "../src/core/note";
import type { NoteRepository } from "../src/storage/NoteRepository";

const DAY = "2026-12-01T10:00:00.000Z";

export function makeNote(id: string, changes: Partial<Note> = {}): Note {
  const base = normalizeNote({ id, title: `Nota ${id}`, content: `<p>Texto de ${id}</p>`, createdAt: DAY, updatedAt: DAY });
  if (!base) throw new Error("Nota de prueba no válida");
  return { ...base, ...changes };
}

export const makeGroup = (ids: readonly string[], changes: Partial<NoteGroup> = {}): NoteGroup => ({
  ...emptyGroup("board"),
  members: ids.map((id, index) => ({ id, x: index * 300, y: 0 })),
  ...changes,
});

// Repositorio en memoria, para probar el almacén sin base de datos
export class MemoryRepository implements NoteRepository {
  readonly notes = new Map<string, Note>();
  readonly styles = new Map<string, SavedNoteStyle>();
  failing = false;

  constructor(notes: readonly Note[] = []) {
    notes.forEach((note) => this.notes.set(note.id, note));
  }

  private guard(): void {
    if (this.failing) throw new Error("Disco lleno");
  }
  async listNotes() { this.guard(); return [...this.notes.values()]; }
  async saveNotes(notes: readonly Note[]) { this.guard(); notes.forEach((note) => this.notes.set(note.id, note)); }
  async deleteNote(id: string) { this.guard(); this.notes.delete(id); }
  async listStyles() { return [...this.styles.values()]; }
  async saveStyles(styles: readonly SavedNoteStyle[]) { styles.forEach((style) => this.styles.set(style.id, style)); }
  async deleteStyle(id: string) { this.styles.delete(id); }
}
