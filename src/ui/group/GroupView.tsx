import { useEffect, useMemo, useState } from "react";
import { Archive, ArrowLeft, BookOpen, FilePlus2, Lock, LockOpen, MoreHorizontal, Network, NotebookPen, Pin, Plus, Share2, Trash2, Ungroup } from "lucide-react";
import { GROUP_MODES, indexNotes, pagesOf } from "../../core/groups";
import { bookmarkOf } from "../../state/bookmarks";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { useTheme } from "../../state/theme";
import { showToast } from "../../state/toasts";
import type { NoteActions } from "../board/Miniatura";
import { ExportItems } from "../common/ExportItems";
import { MenuItem, Popover } from "../common/Menu";
import { ThemeButton } from "../common/ThemeButton";
import { AddNotesDialog } from "./AddNotesDialog";
import { GroupStack } from "./GroupStack";
import { Pizarra } from "./Pizarra";

export interface GroupViewProps {
  noteId: string;
  // Nota que se transforma en miniatura durante la transición
  morphKey: string;
  actions: NoteActions;
  onBack: () => void;
  onOpen: (id: string) => void;
  onNewPage: () => void;
}

const MODE_ICONS = { stack: BookOpen, board: Network };

// Un grupo abierto. Los dos modos comparten las mismas notas: cambiar de uno a otro no pierde nada.
export function GroupView({ noteId, morphKey, actions, onBack, onOpen, onNewPage }: GroupViewProps) {
  const notes = useObservable(store.notes);
  const theme = useTheme();
  const [adding, setAdding] = useState(false);
  const lookup = useMemo(() => indexNotes(notes), [notes]);
  const note = lookup.get(noteId);
  const group = note?.group;
  const pages = useMemo(() => (group ? pagesOf(group, lookup) : []), [group, lookup]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open], .popover:not(.is-leaving)")) return;
      event.preventDefault();
      onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);

  if (!note || !group) return null;

  const { locked } = note;
  const add = (ids: readonly string[]) => {
    const added = store.addToGroup(noteId, ids);
    setAdding(false);
    if (added > 0) showToast(added === 1 ? "Nota añadida al grupo" : `${added} notas añadidas al grupo`);
  };
  // La página del cuaderno que se está viendo
  const visiblePage = () => (group.mode === "stack" ? pages.find((page) => page.note.id === bookmarkOf(noteId)) ?? pages[0] : undefined)?.note;

  return (
    <div className="workspace">
      <header className="workspace-bar">
        <button type="button" className="button button-quiet" onClick={onBack} data-tip="Volver al tablero (Esc)"><ArrowLeft size={17} /><span className="button-label">Mis notas</span></button>
        <input className="group-title" value={note.title} placeholder="Nombre del grupo" aria-label="Nombre del grupo" maxLength={120} readOnly={locked} onChange={(event) => store.update(noteId, { title: event.target.value })} />
        <div className="workspace-actions">
          <div className="segmented" role="group" aria-label="Organizar como">
            {GROUP_MODES.map(({ id, label }) => {
              const Icon = MODE_ICONS[id];
              return <button key={id} type="button" aria-pressed={group.mode === id} onClick={() => store.setGroupMode(noteId, id)}><Icon size={15} /><span>{label}</span></button>;
            })}
          </div>
          {!locked && <Popover label="Añadir al grupo" className="button button-primary group-add" align="end" trigger={<><Plus size={16} /><span className="button-label">Añadir</span></>}>
            {(close) => (
              <>
                <MenuItem icon={<FilePlus2 size={16} />} onSelect={() => { close(); onNewPage(); }}>Nota nueva</MenuItem>
                <MenuItem icon={<Plus size={16} />} onSelect={() => { close(); setAdding(true); }}>Notas que ya existen</MenuItem>
              </>
            )}
          </Popover>}
          <ThemeButton />
          <Popover label="Compartir" title="Compartir" className="icon-button" align="end" trigger={<Share2 size={18} />}>
            {(close) => <ExportItems note={() => note} group={group} page={visiblePage} close={close} />}
          </Popover>
          <Popover label="Más acciones" title="Más acciones" className="icon-button" align="end" trigger={<MoreHorizontal size={18} />}>
            {(close) => (
              <>
                <MenuItem icon={<NotebookPen size={16} />} onSelect={() => { close(); actions.cover(noteId); }}>Editar portada</MenuItem>
                <MenuItem icon={<Pin size={16} />} onSelect={() => { close(); actions.pin(noteId); }}>{note.pinned ? "Desfijar grupo" : "Fijar grupo"}</MenuItem>
                <MenuItem icon={locked ? <LockOpen size={16} /> : <Lock size={16} />} onSelect={() => { close(); actions.lock(noteId); }}>{locked ? "Permitir cambios" : "Solo lectura"}</MenuItem>
                <MenuItem icon={<Archive size={16} />} onSelect={() => { close(); actions.archive(noteId); }}>Archivar grupo</MenuItem>
                {!locked && <MenuItem icon={<Ungroup size={16} />} onSelect={() => { close(); actions.ungroup(noteId); }}>Deshacer grupo</MenuItem>}
                <MenuItem icon={<Trash2 size={16} />} danger onSelect={() => { close(); actions.trash(noteId); }}>Mover a la papelera</MenuItem>
              </>
            )}
          </Popover>
        </div>
      </header>
      {locked && (
        <div className="place-banner">
          <span>Solo lectura: el nombre, el orden y la pizarra están protegidos.</span>
          <button type="button" onClick={() => actions.lock(noteId)}>Permitir cambios</button>
        </div>
      )}
      <main className="group-body">
        {group.mode === "board" ? (
          <Pizarra key={noteId} groupId={noteId} locked={locked} group={group} pages={pages} theme={theme} morphKey={morphKey} onOpen={onOpen} />
        ) : pages.length === 0 ? (
          <div className="empty group-empty">
            <h2>Este grupo está vacío</h2>
            <p>Añade notas que ya tengas o escribe una nueva. En el tablero se verán como un solo cuaderno.</p>
            {!locked && <div className="empty-actions">
              <button type="button" className="button button-primary" onClick={() => setAdding(true)}>Añadir notas</button>
              <button type="button" className="button" onClick={onNewPage}>Nota nueva</button>
            </div>}
          </div>
        ) : (
          <GroupStack groupId={noteId} locked={locked} pages={pages} theme={theme} onOpen={onOpen} />
        )}
      </main>
      {adding && <AddNotesDialog group={group} theme={theme} onAdd={add} onClose={() => setAdding(false)} />}
    </div>
  );
}
