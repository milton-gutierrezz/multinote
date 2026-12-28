import { useEffect } from "react";
import { Archive, BookCopy, Trash2, X } from "lucide-react";
import { endSelection, useSelection } from "../../state/selection";

interface SelectionBarProps { onGroup: (ids: readonly string[]) => void; onArchive: (ids: readonly string[]) => void; onTrash: (ids: readonly string[]) => void }

// Barra que aparece al seleccionar varias notas del tablero
export function SelectionBar({ onGroup, onArchive, onTrash }: SelectionBarProps) {
  const selection = useSelection();
  const active = selection !== null;

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open], .popover:not(.is-leaving)")) return;
      event.preventDefault();
      endSelection();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  if (!selection) return null;
  const ids = [...selection];
  const none = ids.length === 0;
  const finish = (action: (ids: readonly string[]) => void) => () => { endSelection(); action(ids); };
  return (
    <div className="toolbar selection-bar" role="toolbar" aria-label="Notas seleccionadas">
      <span className="board-hint" role="status">{none ? "Elige las notas" : ids.length === 1 ? "1 nota elegida" : `${ids.length} notas elegidas`}</span>
      <div className="tool-set">
        <button type="button" className="button button-primary" disabled={none} onClick={finish(onGroup)} data-tip="Agrupar (Ctrl+G)"><BookCopy size={16} />Agrupar</button>
        <button type="button" className="tool" disabled={none} onClick={finish(onArchive)} aria-label="Archivar las elegidas" data-tip="Archivar"><Archive size={17} /></button>
        <button type="button" className="tool" disabled={none} onClick={finish(onTrash)} aria-label="Mover a la papelera las elegidas" data-tip="Mover a la papelera"><Trash2 size={17} /></button>
        <button type="button" className="tool" onClick={endSelection} aria-label="Dejar de seleccionar" data-tip="Dejar de seleccionar (Esc)"><X size={17} /></button>
      </div>
    </div>
  );
}
