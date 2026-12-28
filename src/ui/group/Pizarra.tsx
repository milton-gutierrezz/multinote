import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ExternalLink, Frame, Grid2x2, GripVertical, LocateFixed, Map as MapIcon, Maximize, MoreHorizontal, Redo2, Spline, Trash2, Type, Undo2, Unlink, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Theme } from "../../core/color";
import {
  BOARD_CARD, GRID, addFrame, alignment, boardBounds, changeFrame, isBlank, moveFrame, placeMember, putText, removeMembers, removePiece, restorePiece, snapTo, textArea, toggleLink,
  type Area, type GroupFrame, type GroupPage, type GroupText, type NoteGroup,
} from "../../core/groups";
import type { Note } from "../../core/note";
import { previewOf } from "../../core/preview";
import { announce } from "../../state/announcer";
import { boardSteps, canRedoBoard, canUndoBoard, commitBoard, redoBoard, undoBoard } from "../../state/boardHistory";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { gridSnap, miniMap, useTextScale } from "../../state/settings";
import { showToast } from "../../state/toasts";
import { MenuItem, Popover } from "../common/Menu";
import { Mapa } from "./Mapa";
import { PizarraCard, PizarraLinks, linkKey } from "./PizarraScene";

interface PizarraProps { groupId: string; locked: boolean; group: NoteGroup; pages: GroupPage[]; theme: Theme; morphKey: string; onOpen: (id: string) => void }
interface Camera { x: number; y: number; zoom: number }

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const MARGIN = 56;
const DRAG_START = 4;
const REST_MS = 500;
const NUDGE = 16;
const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const limitZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
const plainKey = (event: KeyboardEvent) => event.target === event.currentTarget && !event.ctrlKey && !event.metaKey && !event.altKey;

interface NoteHands {
  grab: (event: PointerEvent, note: Note, x: number, y: number) => void;
  key: (event: KeyboardEvent, note: Note, x: number, y: number) => void;
  open: (id: string) => void;
  link: (id: string) => void;
  drop: (id: string) => void;
}
interface PizarraNoteProps { note: Note; x: number; y: number; theme: Theme; morph: boolean; dragging: boolean; source: boolean; linking: boolean; locked: boolean; hands: NoteHands }

// Una nota de la pizarra. Desplazar, acercar o mover otra pieza no la vuelve a pintar.
const PizarraNote = memo(function PizarraNote({ note, x, y, theme, morph, dragging, source, linking, locked, hands }: PizarraNoteProps) {
  const tools = useMemo(() => !locked && (
    <div className="miniatura-actions">
      <button type="button" onClick={() => hands.link(note.id)} aria-label="Conectar con otra nota" data-tip="Conectar con otra nota"><Spline size={14} /></button>
      <Popover label="Más acciones" title="Más acciones" align="end" trigger={<MoreHorizontal size={15} />}>
        {(close) => (
          <>
            <MenuItem icon={<ExternalLink size={16} />} onSelect={() => { close(); hands.open(note.id); }}>Abrir</MenuItem>
            <MenuItem icon={<X size={16} />} onSelect={() => { close(); hands.drop(note.id); }}>Sacar del grupo</MenuItem>
          </>
        )}
      </Popover>
    </div>
  ), [hands, locked, note.id]);
  return (
    <div
      className="pizarra-item"
      data-note={note.id}
      data-dragging={dragging || undefined}
      data-source={source || undefined}
      tabIndex={0}
      role="group"
      aria-label={`${previewOf(note).title}. ${locked ? "Intro para abrir." : `Flechas para mover, Intro para ${linking ? "conectar" : "abrir"}.`}`}
      style={{ width: BOARD_CARD.width, height: BOARD_CARD.height, transform: `translate(${x}px, ${y}px)` }}
      onPointerDown={(event) => hands.grab(event, note, x, y)}
      onDoubleClick={(event) => { if (!(event.target as Element).closest("button")) hands.open(note.id); }}
      onKeyDown={(event) => hands.key(event, note, x, y)}
    >
      <PizarraCard note={note} theme={theme} morph={morph}>{tools}</PizarraCard>
    </div>
  );
});

// Pizarra: lienzo libre para colocar notas, unirlas con flechas, agruparlas en marcos y anotar
export const Pizarra = memo(function Pizarra({ groupId, locked, group, pages, theme, morphKey, onOpen }: PizarraProps) {
  const frame = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const textScale = useTextScale();
  const grid = useObservable(gridSnap.value);
  const showMap = useObservable(miniMap.value);
  const [camera, setCamera] = useState<Camera>({ x: MARGIN, y: MARGIN, zoom: 1 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Mientras se arrastra solo cambia este borrador; al soltar se guarda un único paso
  const [draft, setDraft] = useState<{ id: string; group: NoteGroup } | null>(null);
  const [linkFrom, setLinkFrom] = useState("");
  // Pieza elegida: una conexión, un marco o un texto
  const [selected, setSelected] = useState("");
  const [writing, setWriting] = useState<GroupText | null>(null);
  const shown = draft?.group ?? group;
  const update = (change: (current: NoteGroup) => NoteGroup, tag?: string) => commitBoard(groupId, change, tag);
  useObservable(boardSteps);
  const undo = () => { if (undoBoard(groupId)) announce("Deshecho"); };
  const redo = () => { if (redoBoard(groupId)) announce("Rehecho"); };

  const placed = useMemo(() => {
    if (!draft) return pages;
    const places = new Map(shown.members.map((member) => [member.id, member]));
    return pages.map((page) => ({ ...page, ...(({ x, y }) => ({ x, y }))(places.get(page.note.id) ?? page) }));
  }, [draft, pages, shown]);

  // Cámara
  const latest = useRef({ pages, group });
  latest.current = { pages, group };
  const look = useCallback((zoomFor: (bounds: Area, box: DOMRect) => number | null) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    const bounds = boardBounds(latest.current.pages, latest.current.group);
    const wanted = zoomFor(bounds, box);
    setCamera((current) => {
      const zoom = wanted ?? current.zoom;
      return { zoom, x: (box.width - bounds.width * zoom) / 2 - bounds.x * zoom, y: (box.height - MARGIN * 0.6 - bounds.height * zoom) / 2 - bounds.y * zoom };
    });
  }, []);
  // Ver todo nunca amplía por encima del tamaño de lectura elegido; centrar conserva el zoom
  const fit = useCallback(() => look((bounds, box) => limitZoom(Math.min(textScale, (box.width - MARGIN * 2) / bounds.width, (box.height - MARGIN * 2.4) / bounds.height))), [look, textScale]);
  const center = () => { look(() => null); announce("Vista centrada"); };
  useLayoutEffect(fit, [fit, groupId]);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    const px = clientX === undefined ? box.width / 2 : clientX - box.left;
    const py = clientY === undefined ? box.height / 2 : clientY - box.top;
    setCamera(({ x, y, zoom }) => {
      const next = limitZoom(zoom * factor);
      const ratio = next / zoom;
      return { zoom: next, x: px - (px - x) * ratio, y: py - (py - y) * ratio };
    });
  }, []);

  // La rueda desplaza y, con Ctrl, acerca. React registra la rueda como pasiva: aquí hace falta cancelarla.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.ctrlKey) zoomAt(Math.exp(-event.deltaY * 0.0022), event.clientX, event.clientY);
      else setCamera((current) => ({ ...current, x: current.x - (event.shiftKey ? event.deltaY : event.deltaX), y: current.y - (event.shiftKey ? 0 : event.deltaY) }));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // Mientras la cámara se mueve, el lienzo va en su propia capa; al parar se vuelve a pintar nítido
  useLayoutEffect(() => {
    const element = world.current;
    if (!element) return;
    element.dataset.moving = "true";
    const timer = window.setTimeout(() => { delete element.dataset.moving; }, REST_MS);
    return () => window.clearTimeout(timer);
  }, [camera]);

  const view: Area = { x: -camera.x / camera.zoom, y: -camera.y / camera.zoom, width: size.width / camera.zoom, height: size.height / camera.zoom };
  const lookAt = (x: number, y: number) => setCamera(({ zoom }) => ({ zoom, x: size.width / 2 - x * zoom, y: size.height / 2 - y * zoom }));

  // Sigue el puntero hasta soltarlo; "done" recibe si se soltó de verdad o se interrumpió
  const track = (event: PointerEvent, onMove: (dx: number, dy: number) => void, done: (released: boolean) => void) => {
    const move = (moved: globalThis.PointerEvent) => onMove(moved.clientX - event.clientX, moved.clientY - event.clientY);
    const stop = (ended: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      done(ended.type === "pointerup");
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const pan = (event: PointerEvent) => {
    if (event.button > 1) return;
    setSelected("");
    const start = camera;
    track(event, (dx, dy) => setCamera({ ...start, x: start.x + dx, y: start.y + dy }), () => undefined);
  };

  // Arrastra una pieza. "place" calcula el grupo resultante a partir de su nueva esquina.
  const drag = (event: PointerEvent, id: string, from: { x: number; y: number }, place: (current: NoteGroup, x: number, y: number) => NoteGroup) => {
    let last: { x: number; y: number } | null = null;
    track(event, (dx, dy) => {
      if (!last && Math.hypot(dx, dy) < DRAG_START) return;
      last = { x: snapTo(from.x + dx / camera.zoom, grid), y: snapTo(from.y + dy / camera.zoom, grid) };
      setDraft({ id, group: place(group, last.x, last.y) });
    }, (released) => {
      if (released && last && (last.x !== from.x || last.y !== from.y)) {
        const { x, y } = last;
        update((current) => place(current, x, y));
      }
      setDraft(null);
    });
  };
  const nudge = (key: string, id: string, from: { x: number; y: number }, place: (current: NoteGroup, x: number, y: number) => NoteGroup) => {
    const step = ARROWS[key];
    if (!step) return false;
    const amount = grid ? GRID : NUDGE;
    update((current) => place(current, snapTo(from.x + step[0] * amount, grid), snapTo(from.y + step[1] * amount, grid)), `nudge-${id}`);
    return true;
  };

  // Notas y conexiones
  const connect = (id: string) => {
    if (linkFrom && linkFrom !== id) {
      const linked = group.links.length;
      update((current) => toggleLink(current, linkFrom, id));
      announce((store.find(groupId)?.group?.links.length ?? 0) > linked ? "Notas conectadas" : "Conexión quitada");
    }
    setLinkFrom("");
  };
  const placeNote = (id: string) => (current: NoteGroup, x: number, y: number) => placeMember(current, id, x, y);
  // Con la pizarra en solo lectura, arrastrar una pieza desplaza el lienzo
  const handlers: NoteHands = {
    grab: (event, { id }, x, y) => {
      if (event.button !== 0 || (event.target as Element).closest("button") || locked) return;
      event.stopPropagation();
      setSelected("");
      if (linkFrom) return connect(id);
      drag(event, id, { x, y }, placeNote(id));
    },
    key: (event, { id }, x, y) => {
      if (!plainKey(event)) return;
      if (event.key === "Enter" || event.key === " ") {
        if (linkFrom) connect(id); else onOpen(id);
      } else if (locked || !nudge(event.key, id, { x, y }, placeNote(id))) return;
      event.preventDefault();
    },
    open: onOpen,
    link: (id) => { setLinkFrom(id); announce("Elige la nota de destino"); },
    drop: (id) => { update((current) => removeMembers(current, new Set([id]))); announce("Nota fuera del grupo"); },
  };
  const unlink = ({ from, to }: { from: string; to: string }) => {
    update((current) => toggleLink(current, from, to));
    setSelected("");
    announce("Conexión quitada");
  };
  // Mismas funciones durante toda la vida de la pizarra: así las notas y las conexiones no se repintan con cada movimiento
  const fresh = useRef({ handlers, unlink });
  fresh.current = { handlers, unlink };
  const [stable] = useState(() => ({
    hands: {
      grab: (...args) => fresh.current.handlers.grab(...args),
      key: (...args) => fresh.current.handlers.key(...args),
      open: (id) => fresh.current.handlers.open(id),
      link: (id) => fresh.current.handlers.link(id),
      drop: (id) => fresh.current.handlers.drop(id),
    } satisfies NoteHands as NoteHands,
    unlink: (link: { from: string; to: string }) => fresh.current.unlink(link),
  }));

  // Marcos y textos
  const middle = () => ({ x: snapTo(view.x + view.width / 2, grid), y: snapTo(view.y + view.height / 2, grid) });
  const focusPiece = (id: string, selector = "") => requestAnimationFrame(() => frame.current?.querySelector<HTMLElement>(`[data-piece="${id}"] ${selector}`)?.focus());
  const newFrame = () => {
    const id = crypto.randomUUID();
    update((current) => addFrame(current, id, middle()));
    setSelected(id);
    focusPiece(id, "input");
    announce("Marco añadido. Escribe su nombre.");
  };
  const newText = (at = middle()) => {
    if (locked) return;
    setSelected("");
    setWriting({ id: crypto.randomUUID(), ...at, text: "" });
  };
  const saveText = (text: string, refocus: boolean) => {
    if (!writing) return;
    const item = { ...writing, text };
    setWriting(null);
    update((current) => putText(current, item));
    if (refocus && text.trim()) focusPiece(item.id);
  };
  const remove = (piece: GroupFrame | GroupText) => {
    update((current) => removePiece(current, piece.id));
    setSelected("");
    const isFrame = "title" in piece;
    showToast(isFrame ? "Marco quitado. Sus notas siguen en la pizarra." : "Texto quitado", {
      label: "Deshacer",
      run: () => update((current) => restorePiece(current, piece)),
    });
  };
  const grabFrame = (event: PointerEvent, item: GroupFrame) => {
    if (event.button !== 0 || (event.target as Element).closest("input") || locked) return;
    event.stopPropagation();
    setSelected(item.id);
    drag(event, item.id, item, (current, x, y) => moveFrame(current, item.id, x, y));
  };
  const resizeFrame = (event: PointerEvent, item: GroupFrame) => {
    if (event.button !== 0 || locked) return;
    event.stopPropagation();
    setSelected(item.id);
    drag(event, item.id, { x: item.x + item.width, y: item.y + item.height }, (current, x, y) => changeFrame(current, item.id, { width: x - item.x, height: y - item.y }));
  };
  const onFrameKey = (event: KeyboardEvent, item: GroupFrame) => {
    if (!plainKey(event) || locked) return;
    if (event.key === "Delete" || event.key === "Backspace") remove(item);
    else if (event.key === "Enter") focusPiece(item.id, "input");
    else if (event.shiftKey && ARROWS[event.key]) nudge(event.key, item.id, { x: item.x + item.width, y: item.y + item.height }, (current, x, y) => changeFrame(current, item.id, { width: x - item.x, height: y - item.y }));
    else if (!nudge(event.key, item.id, item, (current, x, y) => moveFrame(current, item.id, x, y))) return;
    event.preventDefault();
  };
  const placeText = (item: GroupText) => (current: NoteGroup, x: number, y: number) => putText(current, { ...item, x, y });
  const onTextKey = (event: KeyboardEvent, item: GroupText) => {
    if (!plainKey(event) || locked) return;
    if (event.key === "Delete" || event.key === "Backspace") remove(item);
    else if (event.key === "Enter") setWriting(item);
    else if (!nudge(event.key, item.id, item, placeText(item))) return;
    event.preventDefault();
  };

  // Esc suelta lo elegido antes de que el grupo lo entienda como "volver"
  useEffect(() => {
    if (!linkFrom && !selected) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open], .popover:not(.is-leaving)")) return;
      event.preventDefault();
      event.stopPropagation();
      setLinkFrom("");
      setSelected("");
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [linkFrom, selected]);

  // Deshacer y rehacer, salvo mientras se escribe
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!(event.ctrlKey || event.metaKey) || event.altKey || (key !== "z" && key !== "y") || event.defaultPrevented) return;
      if ((event.target as Element).closest?.("input:not([readonly]), textarea") || document.querySelector("dialog[open], .popover:not(.is-leaving)")) return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) redoBoard(groupId); else undoBoard(groupId);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [groupId]);

  // Guías: líneas en las que la pieza arrastrada coincide con las demás
  const guides = useMemo(() => {
    if (!draft || !grid) return null;
    const areas = new Map<string, Area>([
      ...draft.group.members.map((member) => [member.id, { x: member.x, y: member.y, ...BOARD_CARD }] as const),
      ...draft.group.frames.map((item) => [item.id, item] as const),
      ...draft.group.texts.map((item) => [item.id, textArea(item)] as const),
    ]);
    const own = areas.get(draft.id);
    areas.delete(draft.id);
    return own ? alignment(own, [...areas.values()]) : null;
  }, [draft, grid]);

  const chosenLink = locked ? undefined : group.links.find((link) => linkKey(link) === selected);
  const chosenPiece = locked ? undefined : group.frames.find(({ id }) => id === selected) ?? group.texts.find(({ id }) => id === selected);
  const step = GRID * camera.zoom;
  const editor = writing && (
    <textarea
      key={`write-${writing.id}`}
      className="pizarra-text pizarra-write"
      style={{ transform: `translate(${writing.x}px, ${writing.y}px)` }}
      defaultValue={writing.text}
      autoFocus
      rows={Math.max(1, writing.text.split("\n").length)}
      maxLength={600}
      placeholder="Escribe una anotación"
      aria-label="Anotación de texto"
      onPointerDown={(event) => event.stopPropagation()}
      onFocus={(event) => event.target.select()}
      onBlur={(event) => saveText(event.target.value, false)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" && !(event.key === "Enter" && (event.ctrlKey || event.metaKey))) return;
        event.preventDefault();
        event.stopPropagation();
        saveText(event.currentTarget.value, true);
      }}
    />
  );

  return (
    <div
      className="pizarra"
      ref={frame}
      data-linking={linkFrom ? true : undefined}
      data-grid={grid || undefined}
      onPointerDown={pan}
      onDoubleClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        newText({ x: snapTo(view.x + (event.clientX - box.left) / camera.zoom, grid), y: snapTo(view.y + (event.clientY - box.top) / camera.zoom, grid) });
      }}
      style={{ backgroundPosition: `${camera.x}px ${camera.y}px`, backgroundSize: `${step}px ${step}px` }}
    >
      <div className="pizarra-world" ref={world} style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }}>
        {shown.frames.map((item) => (
          <div
            key={item.id}
            className="pizarra-frame"
            data-piece={item.id}
            data-selected={selected === item.id || undefined}
            tabIndex={0}
            role="group"
            aria-label={`Marco ${item.title || "sin nombre"}.${locked ? "" : " Flechas para mover, Mayúsculas y flechas para el tamaño, Intro para el nombre, Suprimir para quitar."}`}
            style={{ width: item.width, height: item.height, transform: `translate(${item.x}px, ${item.y}px)` }}
            onFocus={() => setSelected(item.id)}
            onKeyDown={(event) => onFrameKey(event, item)}
          >
            <div className="frame-head" onPointerDown={(event) => grabFrame(event, item)}>
              <GripVertical size={15} />
              <input
                className="frame-title"
                value={item.title}
                maxLength={80}
                readOnly={locked}
                size={Math.max(12, item.title.length + 1)}
                placeholder="Nombre del marco"
                aria-label="Nombre del marco"
                onPointerDown={(event) => event.stopPropagation()}
                onChange={(event) => { const title = event.target.value; update((current) => changeFrame(current, item.id, { title }), `title-${item.id}`); }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== "Escape") return;
                  event.preventDefault();
                  event.stopPropagation();
                  focusPiece(item.id);
                }}
              />
            </div>
            {!locked && <span className="frame-corner" onPointerDown={(event) => resizeFrame(event, item)} />}
          </div>
        ))}
        {locked
          ? <PizarraLinks pages={placed} links={group.links} />
          : <PizarraLinks pages={placed} links={group.links} selected={selected} onSelect={setSelected} onRemove={stable.unlink} />}
        {placed.map(({ note, x, y }) => (
          <PizarraNote
            key={note.id}
            note={note}
            x={x}
            y={y}
            theme={theme}
            morph={note.id === morphKey}
            dragging={draft?.id === note.id}
            source={linkFrom === note.id}
            linking={linkFrom !== ""}
            locked={locked}
            hands={stable.hands}
          />
        ))}
        {shown.texts.filter((item) => item.id !== writing?.id).map((item) => (
          <div
            key={item.id}
            className="pizarra-text"
            data-piece={item.id}
            data-selected={selected === item.id || undefined}
            tabIndex={0}
            role="group"
            aria-label={`Anotación: ${item.text}.${locked ? "" : " Flechas para mover, Intro para editar, Suprimir para quitar."}`}
            style={{ transform: `translate(${item.x}px, ${item.y}px)` }}
            onFocus={() => setSelected(item.id)}
            onPointerDown={(event) => {
              if (event.button !== 0 || locked) return;
              event.stopPropagation();
              setSelected(item.id);
              drag(event, item.id, item, placeText(item));
            }}
            onDoubleClick={() => { if (!locked) setWriting(item); }}
            onKeyDown={(event) => onTextKey(event, item)}
          >{item.text}</div>
        ))}
        {editor}
        {guides && (
          <>
            {guides.x.map((x) => <i key={`x${x}`} className="pizarra-guide" style={{ transform: `translate(${x}px, ${view.y}px)`, width: 1 / camera.zoom, height: view.height }} />)}
            {guides.y.map((y) => <i key={`y${y}`} className="pizarra-guide" style={{ transform: `translate(${view.x}px, ${y}px)`, width: view.width, height: 1 / camera.zoom }} />)}
          </>
        )}
      </div>

      {isBlank(group, pages) && !writing && (
        <div className="pizarra-empty">
          <h2>La pizarra está vacía</h2>
          <p>{locked ? "Está en solo lectura. Permite cambios para añadir notas." : "Añade notas con el botón Añadir, crea un marco o haz doble clic para escribir."}</p>
        </div>
      )}
      {showMap && !isBlank(group, pages) && size.width > 0 && (
        <div className="mapa-box" onPointerDown={(event) => event.stopPropagation()}><Mapa group={group} pages={pages} theme={theme} view={view} onPick={lookAt} /></div>
      )}

      <div className="toolbar pizarra-bar" role="toolbar" aria-label="Pizarra" onPointerDown={(event) => event.stopPropagation()}>
        {linkFrom ? (
          <><span className="board-hint">Elige la nota de destino</span><button type="button" className="tool tool-wide" onClick={() => setLinkFrom("")}>Cancelar</button></>
        ) : (
          <>
            <div className="tool-set">
              <button type="button" className="tool" onClick={() => zoomAt(1 / 1.2)} aria-label="Alejar" data-tip="Alejar"><ZoomOut size={17} /></button>
              <span className="tool-count">{Math.round(camera.zoom * 100)} %</span>
              <button type="button" className="tool" onClick={() => zoomAt(1.2)} aria-label="Acercar" data-tip="Acercar"><ZoomIn size={17} /></button>
              <button type="button" className="tool" onClick={fit} aria-label="Ver todo" data-tip="Ver todo"><Maximize size={16} /></button>
              <button type="button" className="tool" onClick={center} aria-label="Centrar la vista" data-tip="Centrar la vista"><LocateFixed size={17} /></button>
            </div>
            {!locked && <div className="tool-set">
              <button type="button" className="tool" disabled={!canUndoBoard(groupId)} onClick={undo} aria-label="Deshacer" data-tip="Deshacer (Ctrl+Z)"><Undo2 size={17} /></button>
              <button type="button" className="tool" disabled={!canRedoBoard(groupId)} onClick={redo} aria-label="Rehacer" data-tip="Rehacer (Ctrl+Mayús+Z)"><Redo2 size={17} /></button>
            </div>}
            {!locked && <div className="tool-set">
              <button type="button" className="tool tool-wide" onClick={newFrame} aria-label="Marco" data-tip="Delimitar una sección"><Frame size={16} /><span className="tool-label">Marco</span></button>
              <button type="button" className="tool tool-wide" onClick={() => newText()} aria-label="Texto" data-tip="Texto suelto (doble clic)"><Type size={16} /><span className="tool-label">Texto</span></button>
            </div>}
            <div className="tool-set">
              <button type="button" className="tool" aria-pressed={grid} disabled={locked} onClick={gridSnap.toggle} aria-label="Ajustar a la cuadrícula" data-tip="Ajustar a la cuadrícula"><Grid2x2 size={17} /></button>
              <button type="button" className="tool" aria-pressed={showMap} onClick={miniMap.toggle} aria-label="Mostrar el mapa" data-tip="Mostrar el mapa"><MapIcon size={17} /></button>
            </div>
            {chosenLink && <div className="tool-set"><button type="button" className="tool tool-wide" onClick={() => unlink(chosenLink)}><Unlink size={16} />Quitar conexión</button></div>}
            {chosenPiece && <div className="tool-set"><button type="button" className="tool tool-wide" onClick={() => remove(chosenPiece)}><Trash2 size={16} />{"title" in chosenPiece ? "Quitar marco" : "Quitar texto"}</button></div>}
          </>
        )}
      </div>
    </div>
  );
});
