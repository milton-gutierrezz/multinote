import type { Note, SavedNoteStyle } from "../core/note";
import { normalizeNote, normalizeSavedStyle } from "../core/normalize";
import type { NoteRepository } from "./NoteRepository";

// Mismo nombre y versión que la 0.1: las notas existentes se conservan
const DATABASE_NAME = "notas-local";
const DATABASE_VERSION = 2;
type StoreName = "notes" | "styles";

export class IndexedDbRepository implements NoteRepository {
  private connection: Promise<IDBDatabase> | null = null;

  async listNotes(): Promise<Note[]> {
    return (await this.readAll("notes")).map(normalizeNote).filter((note) => note !== null);
  }

  saveNotes(notes: readonly Note[]): Promise<void> {
    return this.write("notes", (store) => notes.forEach((note) => store.put(note)));
  }

  deleteNote(id: string): Promise<void> {
    return this.write("notes", (store) => store.delete(id));
  }

  async listStyles(): Promise<SavedNoteStyle[]> {
    return (await this.readAll("styles")).map(normalizeSavedStyle).filter((style) => style !== null);
  }

  saveStyles(styles: readonly SavedNoteStyle[]): Promise<void> {
    return this.write("styles", (store) => styles.forEach((style) => store.put(style)));
  }

  deleteStyle(id: string): Promise<void> {
    return this.write("styles", (store) => store.delete(id));
  }

  // Conexión: se reutiliza, y se descarta si falla o se cierra para poder reintentar
  private open(): Promise<IDBDatabase> {
    this.connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        for (const name of ["notes", "styles"] satisfies StoreName[]) {
          if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: "id" });
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          this.connection = null;
        };
        database.onclose = () => { this.connection = null; };
        resolve(database);
      };
      request.onerror = () => reject(request.error ?? new Error("No se pudo abrir la base local."));
    }).catch((reason: unknown) => {
      this.connection = null;
      throw reason;
    });
    return this.connection;
  }

  private async readAll(name: StoreName): Promise<unknown[]> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const request = database.transaction(name, "readonly").objectStore(name).getAll();
      request.onsuccess = () => resolve(request.result as unknown[]);
      request.onerror = () => reject(request.error ?? new Error("No se pudieron leer los datos locales."));
    });
  }

  private async write(name: StoreName, action: (store: IDBObjectStore) => void): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      // "strict" espera a que el sistema confirme la escritura en disco
      const transaction = database.transaction(name, "readwrite", { durability: "strict" });
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error("No se pudo guardar en la base local."));
      action(transaction.objectStore(name));
      // Confirmar de forma explícita permite que el último guardado sobreviva al cierre de la página
      transaction.commit();
    });
  }
}
