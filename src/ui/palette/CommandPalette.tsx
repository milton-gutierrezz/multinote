import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { fold } from "../../core/query";
import { trapFocus } from "../common/focus";
import { fadeOutCopy } from "../common/motion";

export interface Command {
  id: string;
  group: string;
  label: string;
  icon: ReactNode;
  hint?: string;
  keys?: string;
  keywords?: string;
  run: () => void;
}

interface CommandPaletteProps {
  placeholder: string;
  commands: readonly Command[];
  // Notas para la búsqueda actual; sin texto devuelve las recientes
  findNotes: (query: string) => Command[];
  onClose: () => void;
}

// Paleta de comandos: el foco no sale del campo y la opción activa se anuncia con aria-activedescendant
export function CommandPalette({ placeholder, commands, findNotes, onClose }: CommandPaletteProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const deferred = useDeferredValue(query);

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      if (!element) return;
      fadeOutCopy(element);
      element.close();
    };
  }, []);

  const results = useMemo(() => {
    const terms = fold(deferred).split(/\s+/).filter(Boolean);
    const matching = commands.filter((command) => {
      const text = fold(`${command.label} ${command.group} ${command.keywords ?? ""}`);
      return terms.every((term) => text.includes(term));
    });
    // Con texto mandan las notas; sin él, las acciones
    return terms.length ? [...findNotes(deferred), ...matching] : [...matching, ...findNotes("")];
  }, [commands, deferred, findNotes]);

  const current = Math.min(active, results.length - 1);
  useEffect(() => {
    list.current?.querySelector("[aria-selected='true']")?.scrollIntoView({ block: "nearest" });
  }, [current, results]);

  const choose = (command: Command | undefined) => {
    if (!command) return;
    onClose();
    // Deja que el diálogo devuelva el foco antes de actuar
    window.setTimeout(command.run, 0);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const last = results.length - 1;
    const target = { ArrowDown: current >= last ? 0 : current + 1, ArrowUp: current <= 0 ? last : current - 1, PageDown: Math.min(last, current + 6), PageUp: Math.max(0, current - 6) }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      setActive(target);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[current]);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="modal palette"
      aria-label="Buscar o ejecutar"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={trapFocus}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="palette-body">
        <label className="palette-field">
          <Search size={19} />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls={`${baseId}-list`}
            aria-activedescendant={results[current] ? `${baseId}-${current}` : undefined}
            aria-label={placeholder}
            placeholder={placeholder}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
          />
          <kbd>Esc</kbd>
        </label>
        <div className="palette-list" ref={list} id={`${baseId}-list`} role="listbox" aria-label="Resultados">
          {results.map((command, index) => (
            <div key={command.id} role="presentation">
              {command.group !== results[index - 1]?.group && <div className="menu-heading" role="presentation">{command.group}</div>}
              <div
                id={`${baseId}-${index}`}
                className="palette-item"
                role="option"
                aria-selected={index === current}
                onPointerMove={() => { if (index !== current) setActive(index); }}
                onClick={() => choose(command)}
              >
                {command.icon}
                <span className="palette-label">{command.label}</span>
                {command.hint && <span className="palette-hint">{command.hint}</span>}
                {command.keys ? <kbd>{command.keys}</kbd> : index === current && <CornerDownLeft size={14} />}
              </div>
            </div>
          ))}
          {results.length === 0 && <p className="hint">Nada coincide. Prueba con otra palabra.</p>}
        </div>
        <div className="visually-hidden" role="status">{results.length === 1 ? "1 resultado" : `${results.length} resultados`}</div>
      </div>
    </dialog>
  );
}
