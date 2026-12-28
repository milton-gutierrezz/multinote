import { memo, useEffect, useRef, type KeyboardEvent } from "react";
import { BookCopy, BookOpenText, PanelLeft, Pin, PinOff, Plus, StickyNote, X } from "lucide-react";
import { previewOf } from "../../core/preview";
import { explorerOpen, manual, toggleManual } from "../../state/dialogs";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { tabs, togglePinnedTab, type OpenTab } from "../../state/tabs";
import { useTheme } from "../../state/theme";
import { PaperChip } from "../common/PaperChip";

interface TabStripProps {
  // Nota o grupo a la vista; vacío en el tablero
  activeId: string;
  onHome: () => void;
  onSelect: (tab: OpenTab) => void;
  onClose: (id: string) => void;
  onNew: () => void;
}

// Tira de pestañas. Una sola parada de Tab por la lista: las flechas pasan de una a otra y Supr cierra.
export const TabStrip = memo(function TabStrip({ activeId, onHome, onSelect, onClose, onNew }: TabStripProps) {
  const open = useObservable(tabs);
  const notes = useObservable(store.notes);
  const theme = useTheme();
  const manualOpen = useObservable(manual) !== null;
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.querySelector("[aria-current]")?.closest(".tab")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId, open.length]);

  const onKeyDown = (event: KeyboardEvent) => {
    const stops = [...(list.current?.querySelectorAll<HTMLElement>(".tab-open") ?? [])];
    const index = stops.indexOf(event.target as HTMLElement);
    if (index < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
    const id = stops[index]?.dataset.tab;
    if (event.key === "Delete" && id) {
      onClose(id);
      stops[index - 1]?.focus();
    } else {
      const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: stops.length - 1 }[event.key];
      if (target === undefined) return;
      stops[(target + stops.length) % stops.length]?.focus();
    }
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <header className="tab-strip">
      <button type="button" className="icon-button" onClick={() => explorerOpen.set(true)} aria-haspopup="dialog" aria-label="Todas las notas e historial" data-tip="Todas las notas e historial (Ctrl+O)"><PanelLeft size={17} /></button>
      <nav className="tab-list" ref={list} aria-label="Pestañas" onKeyDown={onKeyDown} onWheel={(event) => { if (!event.shiftKey) event.currentTarget.scrollLeft += event.deltaY; }}>
        <div className="tab tab-home">
          <button type="button" className="tab-open" tabIndex={activeId ? -1 : 0} aria-current={activeId ? undefined : "page"} aria-label="Mis notas" onClick={onHome}><StickyNote size={15} /><span className="tab-title">Mis notas</span></button>
        </div>
        {open.map((tab) => {
          const note = notes.find((item) => item.id === tab.id);
          if (!note) return null;
          const active = tab.id === activeId;
          const title = note.group ? note.title.trim() || "Grupo" : previewOf(note).title;
          return (
            // El botón central cierra, como en un navegador
            <div key={tab.id} className="tab" data-pinned={tab.pinned || undefined} onMouseDown={(event) => { if (event.button === 1) event.preventDefault(); }} onAuxClick={(event) => { if (event.button === 1) onClose(tab.id); }}>
              <button type="button" className="tab-open" data-tab={tab.id} tabIndex={active ? 0 : -1} aria-current={active ? "page" : undefined} aria-label={tab.pinned ? `${title}, pestaña fijada` : title} title={title} onClick={() => { if (!active) onSelect(tab); }}>
                {note.group ? <BookCopy size={14} /> : <PaperChip style={note.style} theme={theme} />}
                <span className="tab-title">{title}</span>
              </button>
              <button type="button" className="tab-action tab-pin" tabIndex={active ? 0 : -1} aria-pressed={tab.pinned} onClick={() => togglePinnedTab(tab.id)} aria-label={tab.pinned ? "Soltar pestaña" : "Fijar pestaña"} data-tip={tab.pinned ? "Soltar pestaña" : "Fijar pestaña"}>{tab.pinned ? <><Pin size={13} className="pin-on" /><PinOff size={13} className="pin-off" /></> : <Pin size={13} />}</button>
              {!tab.pinned && <button type="button" className="tab-action" tabIndex={active ? 0 : -1} onClick={() => onClose(tab.id)} aria-label="Cerrar pestaña" data-tip="Cerrar pestaña (Ctrl+W)"><X size={14} /></button>}
            </div>
          );
        })}
      </nav>
      <button type="button" className="icon-button" onClick={onNew} aria-label="Nueva nota en otra pestaña" data-tip="Nueva nota (Ctrl+N)"><Plus size={18} /></button>
      {/* En el tablero el manual tiene su propio botón. Pulsarlo no le quita el cursor a la nota. */}
      {activeId && <button type="button" className="icon-button strip-end" aria-expanded={manualOpen} onMouseDown={(event) => event.preventDefault()} onClick={(event) => toggleManual(event.detail === 0)} aria-label="Manual" data-tip="Manual (F1)"><BookOpenText size={17} /></button>}
    </header>
  );
});
