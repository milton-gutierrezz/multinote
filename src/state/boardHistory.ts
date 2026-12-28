import { groupedIds, travel, type GroupStep, type NoteGroup } from "../core/groups";
import { Observable } from "./observable";
import { store } from "./session";

const MAX_STEPS = 100;
// Teclear un nombre o repetir una flecha cuenta como un solo paso
const JOIN_MS = 1200;

interface History { past: GroupStep[]; future: GroupStep[]; tag: string; at: number }

// Deshacer y rehacer de cada pizarra. Dura mientras la app esté abierta, también al entrar en una nota y volver.
const histories = new Map<string, History>();
export const boardSteps = new Observable(0);

function historyOf(groupId: string): History {
  const known = histories.get(groupId);
  if (known) return known;
  const fresh: History = { past: [], future: [], tag: "", at: 0 };
  histories.set(groupId, fresh);
  return fresh;
}

const groupOf = (groupId: string) => store.find(groupId)?.group ?? null;
const notify = () => boardSteps.set(boardSteps.get() + 1);

// Cambia la pizarra y lo apunta. Con la misma etiqueta y poco tiempo entre medias, amplía el paso anterior.
export function commitBoard(groupId: string, change: (group: NoteGroup) => NoteGroup, tag = ""): void {
  const from = groupOf(groupId);
  if (!from || !store.updateGroup(groupId, change)) return;
  const to = groupOf(groupId);
  if (!to || to === from) return;
  const history = historyOf(groupId);
  const last = history.past.at(-1);
  const now = Date.now();
  if (last && tag && tag === history.tag && now - history.at < JOIN_MS && last.to === from) history.past[history.past.length - 1] = { from: last.from, to };
  else history.past = [...history.past.slice(1 - MAX_STEPS), { from, to }];
  Object.assign(history, { future: [], tag, at: now });
  notify();
}

function walk(groupId: string, back: boolean): boolean {
  const history = historyOf(groupId);
  const source = back ? history.past : history.future;
  const step = source.at(-1);
  if (!step) return false;
  // Una nota que mientras tanto entró en otro grupo no vuelve a este
  const taken = groupedIds(store.notes.get().filter((note) => note.id !== groupId));
  const direction = back ? { from: step.to, to: step.from } : step;
  if (!store.updateGroup(groupId, (group) => travel(group, direction, (id) => !taken.has(id)))) return false;
  source.pop();
  (back ? history.future : history.past).push(step);
  history.tag = "";
  notify();
  return true;
}

export const undoBoard = (groupId: string): boolean => walk(groupId, true);
export const redoBoard = (groupId: string): boolean => walk(groupId, false);
export const canUndoBoard = (groupId: string): boolean => (histories.get(groupId)?.past.length ?? 0) > 0;
export const canRedoBoard = (groupId: string): boolean => (histories.get(groupId)?.future.length ?? 0) > 0;
