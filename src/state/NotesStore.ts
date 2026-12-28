import { serializeBackup, type BackupData } from "../core/backup";
import { addMembers, emptyGroup, groupedIds, removeMembers, type NoteGroup } from "../core/groups";
import { trashExpired, type Note, type NoteUpdate, type SavedNoteStyle } from "../core/note";
import { forgetPreview } from "../core/preview";
import type { NoteRepository } from "../storage/NoteRepository";
import { Observable } from "./observable";

export type SaveStatus = "saved" | "pending" | "saving" | "error";
export type Phase = "loading" | "ready" | "failed";

const QUIET_MS = 500;
const MAX_WAIT_MS = 4000;
const PROTECTED = ["title", "content", "tags", "layers", "group", "style", "templateId"] as const satisfies ReadonlyArray<keyof NoteUpdate>;

// Solo lectura y papelera protegen el contenido y el estilo. Fijar, archivar, tirar o quitar el candado siempre se puede.
const isSealed = (note: Note, changes: NoteUpdate = {}) =>
  (note.locked && changes.locked !== false) || (note.deletedAt !== null && !("deletedAt" in changes));

interface PendingSave { timer: number; since: number }

// Fuente única de verdad: notas en memoria, cola de guardado y errores
export class NotesStore {
  readonly phase = new Observable<Phase>("loading");
  readonly notes = new Observable<readonly Note[]>([]);
  readonly styles = new Observable<readonly SavedNoteStyle[]>([]);
  readonly saves = new Observable<Readonly<Record<string, SaveStatus>>>({});
  readonly error = new Observable<string>("");

  private readonly pending = new Map<string, PendingSave>();
  private readonly drafts = new Map<string, () => string>();
  private readonly running = new Map<string, Promise<void>>();

  constructor(private readonly repository: NoteRepository) {}

  // Carga
  async load(): Promise<void> {
    this.phase.set("loading");
    try {
      const [notes, styles] = await Promise.all([this.repository.listNotes(), this.repository.listStyles()]);
      const expired = notes.filter((note) => trashExpired(note));
      this.notes.set(notes.filter((note) => !expired.includes(note)));
      this.setStyles(styles);
      // Vaciar lo caducado no debe retrasar ni impedir el arranque
      expired.forEach((note) => void this.repository.deleteNote(note.id).catch(console.error));
      this.error.set("");
      this.phase.set("ready");
    } catch (reason) {
      this.fail(reason, "No se pudieron cargar las notas.");
      this.phase.set("failed");
    }
  }

  find(id: string): Note | undefined {
    return this.notes.get().find((note) => note.id === id);
  }

  // Edición. Solo el contenido (texto, etiquetas, capas y grupo) cambia la fecha: fijar o recolorear no reordena.
  // Devuelve false si la nota está protegida: es la última barrera, aunque la interfaz ya lo impida.
  update(id: string, changes: NoteUpdate): boolean {
    const target = this.find(id);
    if (!target || (isSealed(target, changes) && PROTECTED.some((key) => key in changes))) return false;
    this.write(id, changes);
    return true;
  }

  private write(id: string, changes: NoteUpdate): void {
    const touched = ["title", "content", "tags", "layers", "group"].some((key) => key in changes);
    this.replace(id, (note) => ({ ...note, ...changes, updatedAt: touched ? new Date().toISOString() : note.updatedAt }));
    this.schedule(id);
  }

  // El editor entrega una función y el HTML se serializa solo al guardar, no en cada tecla
  draft(id: string, read: () => string): void {
    this.drafts.set(id, read);
    this.schedule(id);
  }

  commitDraft(id: string): void {
    const read = this.drafts.get(id);
    if (!read) return;
    this.drafts.delete(id);
    const content = read();
    if (this.find(id)?.content === content) return;
    this.replace(id, (note) => ({ ...note, content, updatedAt: new Date().toISOString() }));
  }

  // Guarda ya todo lo pendiente. El estado en memoria queda al día antes de devolver la promesa.
  flush(): Promise<void> {
    return Promise.all([...this.pending.keys()].map((id) => this.persist(id))).then(() => undefined);
  }

  // Colección
  add(note: Note): Promise<boolean> {
    return this.addAll([note]);
  }

  addAll(notes: readonly Note[]): Promise<boolean> {
    return this.attempt(notes.length === 1 ? "No se pudo guardar la nota." : "No se pudieron guardar las notas.", async () => {
      await this.repository.saveNotes(notes);
      this.notes.set([...notes, ...this.notes.get()]);
    });
  }

  // Grupos. Una nota está como mucho en uno: al entrar en otro, sale del anterior.
  updateGroup(id: string, change: (group: NoteGroup) => NoteGroup): boolean {
    const note = this.find(id);
    if (!note?.group || isSealed(note)) return false;
    const next = change(note.group);
    if (next !== note.group) this.write(id, { group: next });
    return true;
  }

  // Ver un grupo como cuaderno o pizarra no cambia su contenido: también se puede en solo lectura
  setGroupMode(id: string, mode: NoteGroup["mode"]): void {
    const note = this.find(id);
    if (note?.group && !note.deletedAt && note.group.mode !== mode) this.write(id, { group: { ...note.group, mode } });
  }

  // Devuelve cuántas entraron: un grupo de solo lectura ni recibe ni suelta notas
  addToGroup(id: string, noteIds: readonly string[]): number {
    const target = this.find(id);
    if (!target?.group || isSealed(target)) return 0;
    const held = this.heldIds();
    const moving = new Set(noteIds.filter((noteId) => noteId !== id && !held.has(noteId) && this.find(noteId)?.group === null));
    this.leaveGroups(moving, id);
    this.updateGroup(id, (group) => addMembers(group, [...moving]));
    return moving.size;
  }

  // Notas que pertenecen a un grupo de solo lectura
  heldIds(): ReadonlySet<string> {
    return groupedIds(this.notes.get().filter((note) => note.group && note.locked));
  }

  // Convierte una nota en grupo vacío. Un grupo no puede estar dentro de otro.
  makeGroup(id: string): boolean {
    const note = this.find(id);
    if (!note || note.group || isSealed(note) || this.heldIds().has(id)) return false;
    this.leaveGroups(new Set([id]));
    return this.update(id, { group: emptyGroup() });
  }

  private leaveGroups(ids: ReadonlySet<string>, except = ""): void {
    for (const other of this.notes.get()) {
      if (other.id !== except && other.group?.members.some((member) => ids.has(member.id))) {
        this.write(other.id, { group: removeMembers(other.group, ids) });
      }
    }
  }

  // Archivo y papelera: la nota conserva su contenido y su fecha de edición
  archive(id: string): void {
    this.update(id, { archivedAt: new Date().toISOString(), deletedAt: null, pinned: false });
    void this.flush();
  }

  trash(id: string): void {
    this.commitDraft(id);
    this.update(id, { deletedAt: new Date().toISOString(), pinned: false });
    void this.flush();
  }

  // Devuelve la nota al estado que tenía antes de archivarla o tirarla
  restore(id: string, previous: Pick<Note, "archivedAt" | "deletedAt" | "pinned"> = { archivedAt: null, deletedAt: null, pinned: false }): void {
    this.update(id, { archivedAt: previous.archivedAt, deletedAt: previous.deletedAt, pinned: previous.pinned });
    void this.flush();
  }

  // Borrado definitivo, solo desde la papelera
  async purge(id: string): Promise<boolean> {
    this.cancel(id);
    await this.running.get(id);
    return this.attempt("No se pudo eliminar la nota.", async () => {
      await this.repository.deleteNote(id);
      this.notes.set(this.notes.get().filter((item) => item.id !== id));
      forgetPreview(id);
    });
  }

  // Estilos propios
  async saveStyle(saved: SavedNoteStyle): Promise<boolean> {
    return this.attempt("No se pudo guardar el estilo.", async () => {
      await this.repository.saveStyles([saved]);
      this.setStyles([...this.styles.get().filter((item) => item.id !== saved.id), saved]);
    });
  }

  async removeStyle(id: string): Promise<boolean> {
    return this.attempt("No se pudo eliminar el estilo.", async () => {
      await this.repository.deleteStyle(id);
      this.styles.set(this.styles.get().filter((item) => item.id !== id));
    });
  }

  // Respaldo. Al importar, si una nota ya existe gana la versión más reciente.
  exportAll(): string {
    return serializeBackup({ notes: [...this.notes.get()], styles: [...this.styles.get()] });
  }

  async importAll(data: BackupData): Promise<number | null> {
    const current = new Map(this.notes.get().map((note) => [note.id, note]));
    const incoming = data.notes.filter((note) => {
      const existing = current.get(note.id);
      return !existing || note.updatedAt > existing.updatedAt;
    });
    const imported = await this.attempt("No se pudo importar el respaldo.", async () => {
      await this.repository.saveNotes(incoming);
      await this.repository.saveStyles(data.styles);
      incoming.forEach((note) => current.set(note.id, note));
      this.notes.set([...current.values()]);
      this.setStyles([...new Map([...this.styles.get(), ...data.styles].map((style) => [style.id, style])).values()]);
    });
    return imported ? incoming.length : null;
  }

  // Cola de guardado: espera una pausa al escribir, con un máximo para no acumular cambios
  private schedule(id: string): void {
    const previous = this.pending.get(id);
    if (previous) window.clearTimeout(previous.timer);
    const since = previous?.since ?? Date.now();
    const delay = Math.max(0, Math.min(QUIET_MS, since + MAX_WAIT_MS - Date.now()));
    this.pending.set(id, { since, timer: window.setTimeout(() => void this.persist(id), delay) });
    this.setStatus(id, "pending");
  }

  private cancel(id: string): void {
    const entry = this.pending.get(id);
    if (entry) window.clearTimeout(entry.timer);
    this.pending.delete(id);
    this.drafts.delete(id);
  }

  // Los guardados de una misma nota van en fila para que nunca gane uno antiguo
  private persist(id: string): Promise<void> {
    this.commitDraft(id);
    this.cancel(id);
    this.setStatus(id, "saving");
    const task = (this.running.get(id) ?? Promise.resolve()).then(async () => {
      const note = this.find(id);
      if (!note) return;
      try {
        await this.repository.saveNotes([note]);
        if (!this.pending.has(id)) this.setStatus(id, "saved");
      } catch (reason) {
        this.fail(reason, "No se pudo guardar la nota.");
        this.setStatus(id, "error");
      }
    });
    this.running.set(id, task);
    void task.finally(() => {
      if (this.running.get(id) === task) this.running.delete(id);
    });
    return task;
  }

  retry(id: string): void {
    this.error.set("");
    void this.persist(id);
  }

  // Utilidades internas
  private replace(id: string, change: (note: Note) => Note): void {
    this.notes.set(this.notes.get().map((note) => (note.id === id ? change(note) : note)));
  }

  private setStyles(styles: SavedNoteStyle[]): void {
    this.styles.set(styles.sort((a, b) => a.name.localeCompare(b.name, "es")));
  }

  private setStatus(id: string, status: SaveStatus): void {
    const saves = this.saves.get();
    if (saves[id] !== status) this.saves.set({ ...saves, [id]: status });
  }

  private async attempt(message: string, action: () => Promise<void>): Promise<boolean> {
    try {
      await action();
      this.error.set("");
      return true;
    } catch (reason) {
      this.fail(reason, message);
      return false;
    }
  }

  private fail(reason: unknown, message: string): void {
    console.error(reason);
    const full = reason instanceof DOMException && reason.name === "QuotaExceededError";
    this.error.set(full ? "No queda espacio en el disco para guardar. Libera espacio y vuelve a intentarlo." : message);
  }
}
