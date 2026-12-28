import { ArrowDown, ArrowUp, X } from "lucide-react";
import type { Theme } from "../../core/color";
import { removeMembers, swapMembers, type GroupPage } from "../../core/groups";
import { previewOf } from "../../core/preview";
import { announce } from "../../state/announcer";
import { store } from "../../state/session";
import { PaperChip } from "../common/PaperChip";

interface IndiceProps { groupId: string; locked: boolean; pages: GroupPage[]; currentId: string; theme: Theme; onSelect: (id: string) => void }

// Índice: el lateral de un cuaderno, con sus páginas y su orden. Lo comparten el cuaderno y el editor de una de sus páginas.
export function Indice({ groupId, locked, pages, currentId, theme, onSelect }: IndiceProps) {
  const index = pages.findIndex((page) => page.note.id === currentId);
  const current = pages[index]?.note;

  const swap = (neighbor: GroupPage | undefined, message: string) => {
    if (!neighbor || !current) return;
    store.updateGroup(groupId, (group) => swapMembers(group, current.id, neighbor.note.id));
    announce(message);
  };
  const remove = () => {
    if (!current) return;
    const neighbor = pages[index === 0 ? 1 : index - 1];
    if (neighbor) onSelect(neighbor.note.id);
    store.updateGroup(groupId, (group) => removeMembers(group, new Set([current.id])));
    announce("Nota fuera del grupo");
  };

  return (
    <nav className="indice" aria-label="Índice">
      <h2 className="indice-title">Índice<span>{pages.length}</span></h2>
      <ol>
        {pages.map(({ note }, position) => (
          <li key={note.id}>
            <button type="button" className="note-row" aria-current={note.id === currentId ? "page" : undefined} onClick={() => { if (note.id !== currentId) onSelect(note.id); }}>
              <span className="indice-number">{position + 1}</span>
              <PaperChip style={note.style} theme={theme} />
              <span className="note-row-title">{previewOf(note).title}</span>
            </button>
          </li>
        ))}
      </ol>
      {!locked && <div className="indice-order" role="group" aria-label={current ? `Ordenar: ${previewOf(current).title}` : "Ordenar"}>
        <button type="button" className="icon-button" disabled={index < 1} onClick={() => swap(pages[index - 1], `Ahora es la página ${index}`)} aria-label="Adelantar esta página" data-tip="Adelantar esta página"><ArrowUp size={17} /></button>
        <button type="button" className="icon-button" disabled={!current || index === pages.length - 1} onClick={() => swap(pages[index + 1], `Ahora es la página ${index + 2}`)} aria-label="Atrasar esta página" data-tip="Atrasar esta página"><ArrowDown size={17} /></button>
        <button type="button" className="icon-button" disabled={!current} onClick={remove} aria-label="Sacar del grupo" data-tip="Sacar del grupo"><X size={17} /></button>
      </div>}
    </nav>
  );
}
