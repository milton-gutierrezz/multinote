import { memo, useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, PencilLine } from "lucide-react";
import type { Theme } from "../../core/color";
import type { GroupPage } from "../../core/groups";
import { previewOf } from "../../core/preview";
import { announce } from "../../state/announcer";
import { bookmarkOf, setBookmark } from "../../state/bookmarks";
import { StaticSheet } from "../sheet/StaticSheet";
import { FindBar } from "../editor/FindBar";
import { Indice } from "./Indice";

interface GroupStackProps { groupId: string; locked: boolean; pages: GroupPage[]; theme: Theme; onOpen: (id: string) => void }

// Cuaderno: una página a la vista, el resto apilado detrás y el Índice para ordenarlas
export const GroupStack = memo(function GroupStack({ groupId, locked, pages, theme, onOpen }: GroupStackProps) {
  const [current, setCurrent] = useState(() => {
    const saved = bookmarkOf(groupId);
    return (pages.find((item) => item.note.id === saved) ?? pages[0])?.note.id ?? "";
  });
  const [direction, setDirection] = useState<"next" | "previous" | "none">("none");
  const index = Math.max(0, pages.findIndex((page) => page.note.id === current));
  const page = pages[index];
  const shownId = page?.note.id ?? "";
  // La captura y el editor preguntan qué página está a la vista
  useEffect(() => setBookmark(groupId, shownId), [groupId, shownId]);

  const goTo = useCallback((target: number) => {
    const next = pages[target];
    if (!next || target === index) return;
    setDirection(target > index ? "next" : "previous");
    setCurrent(next.note.id);
    announce(`Página ${target + 1} de ${pages.length}: ${previewOf(next.note).title}`);
  }, [groupId, index, pages]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open], .popover:not(.is-leaving)")) return;
      if ((event.target as Element).closest?.("input, textarea")) return;
      const target = { ArrowRight: index + 1, PageDown: index + 1, ArrowLeft: index - 1, PageUp: index - 1, Home: 0, End: pages.length - 1 }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      goTo(target);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, index, pages.length]);

  if (!page) return null;
  const { note } = page;

  return (
    <div className="stack">
      <Indice groupId={groupId} locked={locked} pages={pages} currentId={note.id} theme={theme} onSelect={(id) => goTo(pages.findIndex((item) => item.note.id === id))} />
      <section className="stack-stage" data-depth={Math.min(2, pages.length - 1 - index)}>
        <div className="stack-page" key={note.id} data-direction={direction} onDoubleClick={() => onOpen(note.id)}>
          <StaticSheet note={note} theme={theme} />
        </div>
        <FindBar noteId={note.id} />
        <div className="toolbar stack-bar" role="toolbar" aria-label="Pasar página">
          <button type="button" className="tool" disabled={index === 0} onClick={() => goTo(index - 1)} aria-label="Página anterior" data-tip="Página anterior (←)"><ChevronLeft size={18} /></button>
          <span className="tool-count">{index + 1} de {pages.length}</span>
          <button type="button" className="tool" disabled={index === pages.length - 1} onClick={() => goTo(index + 1)} aria-label="Página siguiente" data-tip="Página siguiente (→)"><ChevronRight size={18} /></button>
          <button type="button" className="tool tool-wide" onClick={() => onOpen(note.id)}><PencilLine size={16} />Editar</button>
        </div>
      </section>
    </div>
  );
});
