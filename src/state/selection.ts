import { Observable, useObservable } from "./observable";

// Selección de notas en el tablero; null cuando no se está seleccionando
export const selection = new Observable<ReadonlySet<string> | null>(null);

export const startSelection = (ids: readonly string[] = []) => selection.set(new Set(ids));
export const endSelection = () => selection.set(null);

export function toggleSelected(id: string): void {
  const next = new Set(selection.get() ?? []);
  if (!next.delete(id)) next.add(id);
  selection.set(next);
}

export const useSelection = () => useObservable(selection);
