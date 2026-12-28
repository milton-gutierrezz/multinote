import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject } from "react";
import type { Theme } from "../../core/color";
import { pagesOf } from "../../core/groups";
import { layoutBoard, neighbor, type Direction } from "../../core/layout";
import type { Note } from "../../core/note";
import { previewOf } from "../../core/preview";
import { useSelection } from "../../state/selection";
import { useDensity, useTextScale } from "../../state/settings";
import { Miniatura, type NoteActions } from "./Miniatura";

interface NoteWallProps {
  notes: Note[];
  // Todas las notas, para enseñar las que reúne cada grupo
  lookup: ReadonlyMap<string, Note>;
  theme: Theme;
  morphKey: string;
  label: string;
  // Posición de la página: se recupera aquí, cuando el muro ya tiene su altura
  scrollMemory: MutableRefObject<number>;
  // Última miniatura usada: es la parada de Tab y recupera el foco al volver del editor
  cursor: MutableRefObject<string>;
  // Entrada escalonada al abrir la app o cambiar de vista, no al volver del editor
  staggered: boolean;
  actions: NoteActions;
}

const OVERSCAN = 700;
const STEP = 200;
const STAGGERED_CARDS = 16;
const ENTRANCE_MS = 900;
const ARROWS = new Set<string>(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

// El último ancho conocido permite calcular el muro en el primer pintado al volver del editor
let knownWidth = 0;

// Muro de miniaturas: columnas de altura libre y solo se montan las que están cerca de la vista
export const NoteWall = memo(function NoteWall({ notes, lookup, theme, morphKey, label, scrollMemory, cursor, staggered, actions }: NoteWallProps) {
  const wall = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(knownWidth);
  const [viewport, setViewport] = useState({ top: 0, bottom: 1600 });
  const [entering, setEntering] = useState(staggered);
  // Las recolocaciones se animan una vez situado el muro, nunca al redimensionar
  const [settled, setSettled] = useState(false);
  const [active, setActive] = useState(cursor.current);
  const wantsFocus = useRef(false);
  const compact = useDensity() === "clean";
  const scale = useTextScale();
  const selection = useSelection();

  const layout = useMemo(
    () => layoutBoard(notes.map((note) => ({ preview: previewOf(note), style: note.style, grouped: note.group !== null })), { width, compact, scale }),
    [notes, width, compact, scale],
  );

  const groupPages = useMemo(() => new Map(notes.flatMap((note) => (note.group ? [[note.id, pagesOf(note.group, lookup)] as const] : []))), [notes, lookup]);

  useLayoutEffect(() => {
    const element = wall.current;
    if (!element) return;
    let timer = 0;
    const measure = () => {
      setSettled(false);
      knownWidth = element.clientWidth;
      setWidth(knownWidth);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setSettled(true), 120);
    };
    measure();
    const observer = new ResizeObserver(() => {
      if (element.clientWidth !== knownWidth) measure();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  // La ventana visible avanza por tramos para no volver a pintar en cada píxel
  useLayoutEffect(() => {
    const container = wall.current?.closest<HTMLElement>(".page");
    if (!container) return;
    container.scrollTop = scrollMemory.current;
    const update = () => {
      const offset = (wall.current?.getBoundingClientRect().top ?? 0) - container.getBoundingClientRect().top;
      const top = Math.floor((-offset - OVERSCAN) / STEP) * STEP;
      const bottom = Math.ceil((-offset + container.clientHeight + OVERSCAN) / STEP) * STEP;
      setViewport((current) => (current.top === top && current.bottom === bottom ? current : { top, bottom }));
    };
    update();
    container.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      container.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [scrollMemory]);

  useEffect(() => {
    if (!entering) return;
    const timer = window.setTimeout(() => setEntering(false), ENTRANCE_MS);
    return () => window.clearTimeout(timer);
  }, [entering]);

  // Teclado: una sola parada de Tab para el muro y flechas para moverse entre miniaturas
  const focusCard = useCallback((id: string) => {
    wall.current?.querySelector<HTMLElement>(`[data-note="${CSS.escape(id)}"] .miniatura-open`)?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (cursor.current && (document.activeElement === document.body || !document.activeElement)) focusCard(cursor.current);
  }, [cursor, focusCard]);

  useEffect(() => {
    if (!wantsFocus.current) return;
    wantsFocus.current = false;
    focusCard(active);
    wall.current?.querySelector(`[data-note="${CSS.escape(active)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, focusCard]);

  const select = (id: string) => {
    cursor.current = id;
    setActive(id);
  };

  const stop = notes.some((note) => note.id === active) ? active : notes[0]?.id;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || !(event.target instanceof HTMLElement) || !event.currentTarget.contains(event.target)) return;
    const origin = notes.findIndex((note) => note.id === stop);
    let next = -1;
    if (ARROWS.has(event.key)) next = neighbor(layout.boxes, Math.max(0, origin), event.key as Direction);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = notes.length - 1;
    else return;
    event.preventDefault();
    const target = notes[next];
    if (!target) return;
    wantsFocus.current = true;
    select(target.id);
  };

  return (
    <div
      className="wall"
      ref={wall}
      role="list"
      aria-label={label}
      style={{ height: layout.height }}
      data-settled={settled || undefined}
      data-compact={compact || undefined}
      data-selecting={selection ? true : undefined}
      onKeyDown={onKeyDown}
      onFocus={(event) => {
        const id = (event.target as HTMLElement).closest<HTMLElement>("[data-note]")?.dataset.note;
        if (id && id !== active) select(id);
      }}
    >
      {notes.map((note, index) => {
        const box = layout.boxes[index];
        if (!box) return null;
        const near = box.y + box.height > viewport.top && box.y < viewport.bottom;
        if (!near && note.id !== morphKey && note.id !== stop) return null;
        return (
          <Miniatura
            key={note.id}
            note={note}
            theme={theme}
            morph={note.id === morphKey}
            order={entering && index < STAGGERED_CARDS ? index : -1}
            position={index + 1}
            total={notes.length}
            reachable={note.id === stop}
            compact={compact}
            pages={groupPages.get(note.id)}
            selected={selection && selection.has(note.id)}
            actions={actions}
            {...box}
          />
        );
      })}
    </div>
  );
});
