import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import type { SaveStatus as Status } from "../../state/NotesStore";

const LABELS: Record<Status, string> = { saved: "Guardado", pending: "Guardar ahora", saving: "Guardando", error: "Reintentar guardado" };

// Estado y acción en un mismo control: con cambios pendientes, pulsarlo guarda al momento
export function SaveStatus({ noteId }: { noteId: string }) {
  const status = useObservable(store.saves, (saves) => saves[noteId] ?? "saved");
  return (
    <button
      type="button"
      className={`save-status is-${status}`}
      onClick={() => (status === "error" ? store.retry(noteId) : void store.flush())}
      data-tip="Se guarda solo. Ctrl+S guarda al momento"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M6.4 10.3l2.5 2.5 4.8-5.2" pathLength="1" />
      </svg>
      <span>{LABELS[status]}</span>
    </button>
  );
}
