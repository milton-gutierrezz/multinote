import type { Note, SavedNoteStyle } from "../core/note";

// Contrato de persistencia. Otra plataforma (SQLite en Android, por ejemplo) solo implementa esto.
export interface NoteRepository {
  listNotes(): Promise<Note[]>;
  saveNotes(notes: readonly Note[]): Promise<void>;
  deleteNote(id: string): Promise<void>;
  listStyles(): Promise<SavedNoteStyle[]>;
  saveStyles(styles: readonly SavedNoteStyle[]): Promise<void>;
  deleteStyle(id: string): Promise<void>;
}
