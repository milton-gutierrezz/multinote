import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { findAll } from "../../core/find";
import { noteFind } from "../../state/dialogs";
import { useObservable } from "../../state/observable";

const ALL = "note-find";
const CURRENT = "note-find-current";
const BLOCKS = "p, h1, h2, h3, pre, li, aside, blockquote";

// Coincidencias como rangos del documento. Se busca por bloques: una palabra a medias en negrita también cuenta.
function rangesIn(root: Element, query: string): Range[] {
  const blocks = new Map<Element, Text[]>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    const block = text.parentElement?.closest(BLOCKS) ?? root;
    blocks.set(block, [...(blocks.get(block) ?? []), text]);
  }
  return [...blocks.values()].flatMap((nodes) => {
    const place = (offset: number, end: boolean): [Text, number] | null => {
      let rest = offset;
      for (const node of nodes) {
        if (end ? rest <= node.length : rest < node.length) return [node, rest];
        rest -= node.length;
      }
      return null;
    };
    return findAll(nodes.map((node) => node.data).join(""), query).flatMap(([from, to]) => {
      const start = place(from, false);
      const end = place(to, true);
      if (!start || !end) return [];
      const range = document.createRange();
      range.setStart(...start);
      range.setEnd(...end);
      return [range];
    });
  });
}

function clearMarks(): void {
  CSS.highlights?.delete(ALL);
  CSS.highlights?.delete(CURRENT);
}

// Buscar dentro de la nota abierta, tanto al editar como al leer un cuaderno.
// Las marcas usan la API de resaltado del navegador: no tocan el documento ni su historial.
export function FindBar({ noteId }: { noteId: string }) {
  const request = useObservable(noteFind);
  return request > 0 ? <OpenFindBar noteId={noteId} request={request} /> : null;
}

function OpenFindBar({ noteId, request }: { noteId: string; request: number }) {
  const bar = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const ranges = useRef<Range[]>([]);
  const [query, setQuery] = useState("");
  const current = useRef(0);
  const [state, setState] = useState({ index: 0, total: 0 });
  const content = () => bar.current?.parentElement?.querySelector(".note-content") ?? null;

  useEffect(() => { input.current?.select(); }, [request]);
  useEffect(() => clearMarks, []);

  const show = useCallback((index: number, scroll: boolean) => {
    const range = ranges.current[index];
    current.current = index;
    setState({ index, total: ranges.current.length });
    clearMarks();
    if (!range) return;
    CSS.highlights?.set(ALL, new Highlight(...ranges.current));
    const mark = new Highlight(range);
    mark.priority = 1;
    CSS.highlights?.set(CURRENT, mark);
    const view = range.startContainer.parentElement?.closest(".sheet-scroll");
    if (!scroll || !view) return;
    const box = range.getBoundingClientRect();
    const frame = view.getBoundingClientRect();
    // Deja aire arriba y abajo: ahí flotan esta barra y la de formato
    if (box.top < frame.top + 80 || box.bottom > frame.bottom - 140) view.scrollBy({ top: box.top - frame.top - frame.height * 0.35 });
  }, []);

  useEffect(() => {
    const root = content();
    if (!root) return;
    const search = () => { ranges.current = rangesIn(root, query); };
    search();
    show(0, true);
    // Si el texto cambia mientras se busca, las marcas se recalculan sin mover la vista
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        search();
        show(Math.min(current.current, Math.max(0, ranges.current.length - 1)), false);
      });
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [noteId, query, show]);

  const step = (by: number) => { if (state.total) show((state.index + by + state.total) % state.total, true); };

  // Al cerrar, el cursor queda en la coincidencia que se estaba viendo
  const close = () => {
    const range = ranges.current[state.index];
    const root = content();
    noteFind.set(0);
    if (!(root instanceof HTMLElement) || !root.isContentEditable) return;
    root.focus({ preventScroll: true });
    if (range) document.getSelection()?.setBaseAndExtent(range.startContainer, range.startOffset, range.endContainer, range.endOffset);
  };

  return (
    <div
      ref={bar}
      className="find-bar"
      role="search"
      aria-label="Buscar en esta nota"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
        else if (event.key === "Enter" && event.target === input.current) step(event.shiftKey ? -1 : 1);
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <Search size={16} />
      <input ref={input} value={query} autoFocus onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en esta nota" aria-label="Buscar en esta nota" />
      <span className="tool-count" role="status">{query.trim() ? (state.total ? `${state.index + 1} de ${state.total}` : "Nada") : ""}</span>
      <button type="button" className="tool" disabled={!state.total} onClick={() => step(-1)} aria-label="Coincidencia anterior" data-tip="Anterior (Mayús+Intro)"><ChevronUp size={17} /></button>
      <button type="button" className="tool" disabled={!state.total} onClick={() => step(1)} aria-label="Coincidencia siguiente" data-tip="Siguiente (Intro)"><ChevronDown size={17} /></button>
      <button type="button" className="tool" onClick={close} aria-label="Cerrar la búsqueda" data-tip="Cerrar (Esc)"><X size={17} /></button>
    </div>
  );
}
