import { Observable } from "./observable";
import { readPreference, writePreference } from "./preferences";

// Pestañas abiertas e historial de visitas. Son preferencias de la ventana: no forman parte de las notas ni del respaldo.
export interface OpenTab {
  id: string;
  // Grupo desde el que se abrió; vacío si es una nota suelta o el propio grupo
  from: string;
  pinned: boolean;
}
export interface Visit { id: string; at: string }

const TABS_KEY = "multinote-tabs";
const HISTORY_KEY = "multinote-history";
const MAX_TABS = 24;
const MAX_VISITS = 60;

// Lo guardado puede estar dañado: se descarta lo que no se entienda y lo repetido
function read<T extends { id: string }>(key: string, parse: (item: Record<string, unknown>) => T | null): T[] {
  try {
    const saved: unknown = JSON.parse(readPreference(key) ?? "[]");
    const items = Array.isArray(saved) ? saved.flatMap((item: unknown) => (item && typeof item === "object" ? parse(item as Record<string, unknown>) ?? [] : [])) : [];
    return items.filter((item, index) => items.findIndex(({ id }) => id === item.id) === index);
  } catch {
    return [];
  }
}

export const tabs = new Observable<readonly OpenTab[]>(
  read(TABS_KEY, ({ id, from, pinned }) => (typeof id === "string" ? { id, from: typeof from === "string" ? from : "", pinned: pinned === true } : null)),
);
export const visits = new Observable<readonly Visit[]>(
  read(HISTORY_KEY, ({ id, at }) => (typeof id === "string" && typeof at === "string" && !Number.isNaN(Date.parse(at)) ? { id, at } : null)),
);

const save = (key: string, value: unknown): void => writePreference(key, JSON.stringify(value));
// Las fijadas van siempre delante
function setTabs(next: readonly OpenTab[]): void {
  const ordered = [...next.filter((tab) => tab.pinned), ...next.filter((tab) => !tab.pinned)];
  tabs.set(ordered);
  save(TABS_KEY, ordered);
}

// Abre o activa. "replace" reutiliza la pestaña de otra nota, como al pasar de página desde el Índice.
export function openTab(id: string, from = "", replace = ""): void {
  const now = { id, at: new Date().toISOString() };
  visits.set([now, ...visits.get().filter((visit) => visit.id !== id)].slice(0, MAX_VISITS));
  save(HISTORY_KEY, visits.get());

  const current = tabs.get();
  if (current.some((tab) => tab.id === id)) return setTabs(current.map((tab) => (tab.id === id ? { ...tab, from } : tab)));
  if (current.some((tab) => tab.id === replace && !tab.pinned)) return setTabs(current.map((tab) => (tab.id === replace ? { id, from, pinned: false } : tab)));
  // Con demasiadas abiertas se cierra la más antigua sin fijar
  const oldest = current.length >= MAX_TABS ? current.find((tab) => !tab.pinned) : undefined;
  setTabs([...current.filter((tab) => tab !== oldest), { id, from, pinned: false }]);
}

// Cierra y devuelve la vecina que debería quedar activa
export function dropTab(id: string): OpenTab | undefined {
  const current = tabs.get();
  const index = current.findIndex((tab) => tab.id === id);
  if (index < 0) return undefined;
  setTabs(current.filter((tab) => tab.id !== id));
  return current[index + 1] ?? current[index - 1];
}

export const togglePinnedTab = (id: string): void => setTabs(tabs.get().map((tab) => (tab.id === id ? { ...tab, pinned: !tab.pinned } : tab)));

// Olvida lo que ya no existe
export function keepTabs(exists: (id: string) => boolean): void {
  if (tabs.get().some((tab) => !exists(tab.id))) setTabs(tabs.get().filter((tab) => exists(tab.id)));
  if (visits.get().some((visit) => !exists(visit.id))) {
    visits.set(visits.get().filter((visit) => exists(visit.id)));
    save(HISTORY_KEY, visits.get());
  }
}
