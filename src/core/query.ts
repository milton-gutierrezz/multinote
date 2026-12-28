import { sectionOf, type Note, type NoteSection } from "./note";
import { previewOf } from "./preview";

export type SortMode = "updated" | "created" | "title";

// Los grupos se combinan entre sí (Y); dentro de etiquetas o plantillas basta con una (O)
export interface BoardFilter {
  pinned: boolean;
  drawing: boolean;
  openTasks: boolean;
  groups: boolean;
  tags: readonly string[];
  templates: readonly string[];
}

export const NO_FILTER: BoardFilter = { pinned: false, drawing: false, openTasks: false, groups: false, tags: [], templates: [] };

export const countFilters = (filter: BoardFilter) =>
  Number(filter.pinned) + Number(filter.drawing) + Number(filter.openTasks) + Number(filter.groups) + filter.tags.length + filter.templates.length;

export const toggleItem = (items: readonly string[], item: string) =>
  items.includes(item) ? items.filter((current) => current !== item) : [...items, item];

export const fold = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es");

// Las notas son inmutables: su texto de búsqueda se prepara una sola vez
const haystacks = new WeakMap<Note, string>();

function haystackOf(note: Note): string {
  const known = haystacks.get(note);
  if (known !== undefined) return known;
  const text = fold(`${note.title} ${note.tags.join(" ")} ${previewOf(note).text}`);
  haystacks.set(note, text);
  return text;
}

function matchesSearch(note: Note, terms: readonly string[]): boolean {
  if (terms.length === 0) return true;
  const haystack = haystackOf(note);
  return terms.every((term) => haystack.includes(term));
}

function matchesFilter(note: Note, filter: BoardFilter): boolean {
  if (filter.pinned && !note.pinned) return false;
  if (filter.groups && !note.group) return false;
  if (filter.tags.length > 0 && !filter.tags.some((tag) => note.tags.includes(tag))) return false;
  if (filter.templates.length > 0 && !filter.templates.includes(note.templateId)) return false;
  if (filter.drawing && !previewOf(note).drawing && !previewOf(note).image && !previewOf(note).art) return false;
  if (filter.openTasks && previewOf(note).tasksDone >= previewOf(note).tasksTotal) return false;
  return true;
}

const comparators: Record<SortMode, (a: Note, b: Note) => number> = {
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  created: (a, b) => b.createdAt.localeCompare(a.createdAt),
  title: (a, b) => previewOf(a).title.localeCompare(previewOf(b).title, "es", { numeric: true }),
};

export interface NoteQuery {
  section?: NoteSection; search?: string; filter?: BoardFilter; sort?: SortMode;
  // Notas que no deben salir, como las que ya están dentro de un grupo
  hidden?: ReadonlySet<string>;
}

// Única ruta de búsqueda, filtro y orden: la usan el tablero y la barra lateral
export function queryNotes(notes: readonly Note[], { section = "board", search = "", filter = NO_FILTER, sort = "updated", hidden }: NoteQuery): Note[] {
  const terms = fold(search).split(/\s+/).filter(Boolean);
  const byPin = section === "board";
  const compare = comparators[sort];
  return notes
    .filter((note) => sectionOf(note) === section && !hidden?.has(note.id) && matchesFilter(note, filter) && matchesSearch(note, terms))
    .sort((a, b) => (byPin ? Number(b.pinned) - Number(a.pinned) : 0) || compare(a, b));
}

export function collectTags(notes: readonly Note[]): string[] {
  return [...new Set(notes.filter((note) => !note.deletedAt).flatMap((note) => note.tags))].sort((a, b) => a.localeCompare(b, "es"));
}
