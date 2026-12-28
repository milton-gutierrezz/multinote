import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { resolveStyle, type Theme } from "../../core/color";
import { groupedIds, type NoteGroup } from "../../core/groups";
import { previewOf } from "../../core/preview";
import { queryNotes, toggleItem } from "../../core/query";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { shortDate } from "../common/dates";
import { Dialog } from "../common/Dialog";

interface AddNotesDialogProps { group: NoteGroup; theme: Theme; onAdd: (ids: readonly string[]) => void; onClose: () => void }

export function AddNotesDialog({ group, theme, onAdd, onClose }: AddNotesDialogProps) {
  const notes = useObservable(store.notes);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const query = useDeferredValue(search);
  const elsewhere = useMemo(() => groupedIds(notes), [notes]);
  const held = useMemo(() => groupedIds(notes.filter((note) => note.group && note.locked)), [notes]);
  const options = useMemo(() => {
    const present = new Set(group.members.map(({ id }) => id));
    return queryNotes(notes, { search: query }).filter((note) => !note.group && !present.has(note.id));
  }, [group.members, notes, query]);

  return (
    <Dialog title="Añadir notas al grupo" className="modal-small add-notes" onClose={onClose}>
      <label className="search">
        <Search size={16} />
        <input data-focus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar notas" aria-label="Buscar notas" />
      </label>
      <div className="add-list">
        {options.map((note) => (
          <label className="add-row" key={note.id}>
            <input type="checkbox" className="check" checked={chosen.includes(note.id)} disabled={held.has(note.id)} onChange={() => setChosen(toggleItem(chosen, note.id))} />
            <span className="note-row-chip" style={{ backgroundColor: resolveStyle(note.style, theme).backgroundColor }} />
            <span className="note-row-title">{previewOf(note).title}</span>
            <small>{held.has(note.id) ? "En un grupo de solo lectura" : elsewhere.has(note.id) ? "Está en otro grupo" : shortDate(note.updatedAt)}</small>
          </label>
        ))}
        {options.length === 0 && <p className="hint">{search ? "Ninguna nota coincide." : "No quedan notas sueltas en el tablero."}</p>}
      </div>
      <footer className="modal-footer">
        <button type="button" className="button" onClick={onClose}>Cancelar</button>
        <button type="button" className="button button-primary" disabled={chosen.length === 0} onClick={() => onAdd(chosen)}>{chosen.length > 1 ? `Añadir ${chosen.length} notas` : "Añadir nota"}</button>
      </footer>
    </Dialog>
  );
}
