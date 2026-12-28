import { memo, useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { BookCopy, History, NotebookText, Pin, Search, X } from "lucide-react";
import type { Theme } from "../../core/color";
import type { Note } from "../../core/note";
import { previewOf } from "../../core/preview";
import { queryNotes } from "../../core/query";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { visits } from "../../state/tabs";
import { useTheme } from "../../state/theme";
import { shortDate } from "../common/dates";
import { fadeOutCopy } from "../common/motion";
import { PaperChip } from "../common/PaperChip";

interface ExplorerProps { activeId: string; onOpen: (id: string) => void; onClose: () => void }

const DAY_MS = 86_400_000;
const startOfToday = () => new Date().setHours(0, 0, 0, 0);
function period(at: string): string {
  const age = startOfToday() - Date.parse(at);
  return age <= 0 ? "Hoy" : age <= DAY_MS ? "Ayer" : age <= DAY_MS * 7 ? "Esta semana" : "Antes";
}

const Row = memo(function Row({ note, at, active, theme, onOpen }: { note: Note; at: string; active: boolean; theme: Theme; onOpen: (id: string) => void }) {
  return (
    <button type="button" className="note-row" aria-current={active ? "page" : undefined} onClick={() => onOpen(note.id)}>
      {note.group ? <BookCopy size={13} /> : <PaperChip style={note.style} theme={theme} />}
      <span className="note-row-title">{previewOf(note).title}</span>
      {note.pinned && <Pin size={13} aria-label="Fijada" />}
      {note.archivedAt ? <small>Archivada</small> : <time dateTime={at}>{shortDate(at)}</time>}
    </button>
  );
});

// Cajón superpuesto con todas las notas y las últimas visitadas. No desplaza el lienzo.
export function Explorer({ activeId, onOpen, onClose }: ExplorerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const notes = useObservable(store.notes);
  const log = useObservable(visits);
  const theme = useTheme();
  const [mode, setMode] = useState<"all" | "history">("all");
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search);

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Con ratón se puede escribir ya; en táctil el teclado taparía la lista
    if (window.matchMedia("(hover: hover)").matches) element?.querySelector("input")?.focus();
    return () => {
      if (!element) return;
      fadeOutCopy(element, 1);
      element.close();
    };
  }, []);

  const found = useMemo(() => [...queryNotes(notes, { search: query }), ...queryNotes(notes, { section: "archive", search: query })], [notes, query]);
  const sections = useMemo(() => {
    if (mode === "all") return [{ name: "", items: found.map((note) => ({ note, at: note.updatedAt })) }];
    const available = new Map(found.map((note) => [note.id, note]));
    const groups = new Map<string, Array<{ note: Note; at: string }>>();
    for (const visit of log) {
      const note = available.get(visit.id);
      if (!note) continue;
      const name = period(visit.at);
      groups.set(name, [...(groups.get(name) ?? []), { note, at: visit.at }]);
    }
    return [...groups].map(([name, items]) => ({ name, items }));
  }, [found, log, mode]);
  const empty = sections.every((section) => section.items.length === 0);

  // Las flechas bajan del buscador a la lista y la recorren
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = [...(dialog.current?.querySelectorAll<HTMLElement>(".note-row") ?? [])];
    const index = rows.indexOf(document.activeElement as HTMLElement);
    const next = index + (event.key === "ArrowDown" ? 1 : -1);
    event.preventDefault();
    if (next < 0) dialog.current?.querySelector("input")?.focus();
    else rows[Math.min(next, rows.length - 1)]?.focus();
  };

  return (
    <dialog
      ref={dialog}
      className="modal drawer"
      aria-label="Todas las notas e historial"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={onKeyDown}
    >
      <div className="drawer-body">
        <header className="modal-header">
          <h2>Explorador</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <label className="search">
          <Search size={15} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por título o texto" aria-label="Buscar en todas las notas" />
        </label>
        <div className="segmented" role="group" aria-label="Mostrar">
          <button type="button" aria-pressed={mode === "all"} onClick={() => setMode("all")}><NotebookText size={15} />Todas</button>
          <button type="button" aria-pressed={mode === "history"} onClick={() => setMode("history")}><History size={15} />Historial</button>
        </div>
        <nav className="note-list" aria-label={mode === "all" ? "Todas las notas" : "Historial"}>
          {sections.map((section) => (
            <section key={section.name} className="note-section">
              {section.name && <h3 className="menu-heading">{section.name}</h3>}
              {section.items.map(({ note, at }) => <Row key={note.id} note={note} at={at} active={note.id === activeId} theme={theme} onOpen={onOpen} />)}
            </section>
          ))}
          {empty && <p className="hint">{search ? "Ninguna nota coincide." : mode === "all" ? "Aún no hay notas." : "Aquí verás las notas que vayas abriendo."}</p>}
        </nav>
      </div>
    </dialog>
  );
}
