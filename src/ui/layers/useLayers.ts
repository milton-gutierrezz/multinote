import { useCallback, useMemo, useRef, useState } from "react";
import type { NoteLayer } from "../../core/layers";
import { store } from "../../state/session";

const MAX_STEPS = 100;

export interface LayerHistory {
  commit: (next: NoteLayer[]) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

// Historial propio de las capas, separado del que lleva el editor de texto.
// Cada paso guarda la lista completa: son datos inmutables, así que solo se copian referencias.
export function useLayers(noteId: string): LayerHistory {
  const past = useRef<NoteLayer[][]>([]);
  const future = useRef<NoteLayer[][]>([]);
  const [, setVersion] = useState(0);

  const apply = useCallback((next: NoteLayer[]) => {
    const saved = store.update(noteId, { layers: next });
    if (saved) setVersion((version) => version + 1);
    return saved;
  }, [noteId]);

  const commit = useCallback((next: NoteLayer[]) => {
    const current = store.find(noteId)?.layers;
    if (!current || !apply(next)) return;
    past.current = [...past.current.slice(1 - MAX_STEPS), current];
    future.current = [];
  }, [apply, noteId]);

  const step = useCallback((from: typeof past, to: typeof past) => {
    const target = from.current.at(-1);
    const current = store.find(noteId)?.layers;
    if (!target || !current || !apply(target)) return;
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, current];
  }, [apply, noteId]);

  const undo = useCallback(() => step(past, future), [step]);
  const redo = useCallback(() => step(future, past), [step]);
  const canUndo = past.current.length > 0;
  const canRedo = future.current.length > 0;
  return useMemo(() => ({ commit, undo, redo, canUndo, canRedo }), [commit, undo, redo, canUndo, canRedo]);
}
