import { memo, useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { simplify, strokeHit, strokePath } from "../../core/drawing";
import {
  LAYER_WIDTH, addStroke, eraseStrokes, fitSticker, layerName, moveLayer, parseInk, removeLayer, replaceLayer,
  type NoteLayer, type StickerLayer,
} from "../../core/layers";
import { announce } from "../../state/announcer";
import { LayerStack, stickerTransform } from "./LayerArt";

export type InkTool = "pencil" | "brush" | "eraser";
export interface InkSettings { tool: InkTool; ink: string; pencil: number; brush: number }

interface LayerCanvasProps {
  layers: readonly NoteLayer[];
  selected: string;
  // Con ajustes, la hoja recibe trazos; sin ellos, se seleccionan y mueven pegatinas
  drawing: InkSettings | null;
  editable: boolean;
  onSelect: (id: string) => void;
  onCommit: (layers: NoteLayer[]) => void;
}

const ERASER_RADIUS = 11;
const MIN_DISTANCE = 1.4;
// Cuánto se acerca el trazo al puntero en cada muestra: menos es más suave, más es más directo
const FOLLOW = 0.6;
const NUDGE = 8;
const NONE: ReadonlySet<string> = new Set();
type Handle = "move" | "resize" | "rotate";

// Solo se repinta si cambian las capas o la herramienta: escribir el título o las etiquetas no la toca
export const LayerCanvas = memo(function LayerCanvas({ layers, selected, drawing, editable, onSelect, onCommit }: LayerCanvasProps) {
  // SVG vacío que siempre existe: da la escala entre la pantalla y el lienzo
  const ruler = useRef<SVGSVGElement>(null);
  const [draft, setDraft] = useState<StickerLayer | null>(null);
  const [erased, setErased] = useState(NONE);
  const visible = draft ? replaceLayer(layers, draft) : layers;
  const current = visible.find((layer): layer is StickerLayer => layer.id === selected && layer.kind === "sticker");

  const pointAt = useCallback(({ clientX, clientY }: { clientX: number; clientY: number }): [number, number] => {
    const box = ruler.current?.getBoundingClientRect();
    if (!box?.width) return [0, 0];
    const ratio = LAYER_WIDTH / box.width;
    return [(clientX - box.left) * ratio, (clientY - box.top) * ratio];
  }, []);

  // Pegatinas: mientras se arrastra solo cambia un borrador; al soltar se guarda un único paso
  const grab = (event: PointerEvent, layer: StickerLayer, handle: Handle) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(layer.id);
    const [startX, startY] = pointAt(event);
    const reach = Math.hypot(startX - layer.x, startY - layer.y) || 1;
    let next = layer;
    const move = (moved: globalThis.PointerEvent) => {
      const [x, y] = pointAt(moved);
      if (handle === "move") next = fitSticker({ ...layer, x: layer.x + x - startX, y: layer.y + y - startY });
      else if (handle === "resize") next = fitSticker({ ...layer, size: layer.size * (Math.hypot(x - layer.x, y - layer.y) / reach) });
      else {
        const angle = (Math.atan2(y - layer.y, x - layer.x) * 180) / Math.PI + 90;
        // Con Mayúsculas gira de 15 en 15 grados
        next = fitSticker({ ...layer, angle: moved.shiftKey ? Math.round(angle / 15) * 15 : angle });
      }
      setDraft(next);
    };
    const finish = (ended: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      setDraft(null);
      if (ended.type === "pointerup" && next !== layer) onCommit(replaceLayer(layers, next));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  };

  const onKeyDown = (event: KeyboardEvent, layer: StickerLayer) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? NUDGE * 4 : NUDGE;
    const change: Partial<StickerLayer> | undefined = {
      ArrowLeft: { x: layer.x - step }, ArrowRight: { x: layer.x + step }, ArrowUp: { y: layer.y - step }, ArrowDown: { y: layer.y + step },
      "+": { size: layer.size * 1.1 }, "=": { size: layer.size * 1.1 }, "-": { size: layer.size / 1.1 },
      ",": { angle: layer.angle - 15 }, ".": { angle: layer.angle + 15 },
    }[event.key];
    if (change) onCommit(replaceLayer(layers, fitSticker({ ...layer, ...change })));
    else if (event.key === "PageUp" || event.key === "PageDown") onCommit(moveLayer(layers, layer.id, event.key === "PageUp" ? "up" : "down"));
    else if (event.key === "Delete" || event.key === "Backspace") {
      onCommit(removeLayer(layers, layer.id));
      onSelect("");
      announce("Pegatina quitada");
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <>
      <svg ref={ruler} className="layer" viewBox={`0 0 ${LAYER_WIDTH} 100`} aria-hidden="true" />
      <LayerStack layers={visible} faded={erased} onStickerDown={editable && !drawing ? (event, layer) => grab(event, layer, "move") : undefined} />
      {current && editable && !drawing && (
        <svg className="layer layer-frame" viewBox={`0 0 ${LAYER_WIDTH} 100`}>
          <g
            transform={stickerTransform(current)}
            tabIndex={0}
            role="group"
            ref={(element) => { if (element && !element.dataset.seen) { element.dataset.seen = "1"; element.focus({ preventScroll: true }); } }}
            key={current.id}
            aria-label={`Pegatina ${layerName(current)}. Flechas para mover, más y menos para el tamaño, coma y punto para girar, Suprimir para quitar.`}
            onKeyDown={(event) => onKeyDown(event, current)}
          >
            <rect className="frame-box" x="-4" y="-4" width="108" height="108" rx="6" onPointerDown={(event) => grab(event, current, "move")} />
            <path className="frame-stem" d="M50 -4V-20" />
            <circle className="frame-handle frame-rotate" cx="50" cy="-22" r={700 / current.size} onPointerDown={(event) => grab(event, current, "rotate")} />
            <circle className="frame-handle frame-resize" cx="104" cy="104" r={700 / current.size} onPointerDown={(event) => grab(event, current, "resize")} />
          </g>
        </svg>
      )}
      {drawing && editable && <InkSurface layers={layers} settings={drawing} target={selected} pointAt={pointAt} onErase={setErased} onCommit={onCommit} />}
    </>
  );
});

interface InkSurfaceProps {
  layers: readonly NoteLayer[];
  settings: InkSettings;
  target: string;
  pointAt: (event: { clientX: number; clientY: number }) => [number, number];
  onErase: (strokes: ReadonlySet<string>) => void;
  onCommit: (layers: NoteLayer[]) => void;
}

// Superficie transparente que recoge el puntero. El trazo en curso se pinta directo en el DOM, sin pasar por React.
function InkSurface({ layers, settings, target, pointAt, onErase, onCommit }: InkSurfaceProps) {
  const live = useRef<number[] | null>(null);
  const livePath = useRef<SVGPathElement>(null);
  const removed = useRef<Set<string> | null>(null);
  const strokes = useRef<Array<{ key: string; stroke: ReturnType<typeof parseInk>[number] }>>([]);
  const { tool, ink } = settings;
  const marker = tool === "brush";
  const width = marker ? settings.brush : settings.pencil;

  const samples = ({ nativeEvent }: PointerEvent): number[] => {
    const events = nativeEvent.getCoalescedEvents?.() ?? [];
    return (events.length ? events : [nativeEvent]).flatMap(pointAt);
  };

  const erase = (points: number[]) => {
    const found = removed.current;
    if (!found) return;
    const before = found.size;
    for (let i = 0; i < points.length; i += 2) {
      for (const { key, stroke } of strokes.current) if (!found.has(key) && strokeHit(stroke, points[i] ?? 0, points[i + 1] ?? 0, ERASER_RADIUS)) found.add(key);
    }
    if (found.size !== before) onErase(new Set(found));
  };

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || live.current || removed.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const points = pointAt(event);
    if (tool === "eraser") {
      strokes.current = layers.flatMap((layer) => (layer.kind === "ink" ? parseInk(layer.data).map((stroke, index) => ({ key: `${layer.id}:${index}`, stroke })) : []));
      removed.current = new Set();
      erase(points);
      return;
    }
    live.current = [...points];
    livePath.current?.setAttribute("d", strokePath(points));
  };

  const move = (event: PointerEvent) => {
    if (removed.current) return erase(samples(event));
    const points = live.current;
    if (!points) return;
    const next = samples(event);
    for (let i = 0; i < next.length; i += 2) {
      const lastX = points.at(-2) ?? 0;
      const lastY = points.at(-1) ?? 0;
      const x = lastX + ((next[i] ?? 0) - lastX) * FOLLOW;
      const y = lastY + ((next[i + 1] ?? 0) - lastY) * FOLLOW;
      if (Math.hypot(x - lastX, y - lastY) >= MIN_DISTANCE) points.push(x, y);
    }
    livePath.current?.setAttribute("d", strokePath(points));
  };

  const end = (event: PointerEvent) => {
    const found = removed.current;
    const points = live.current;
    removed.current = null;
    live.current = null;
    livePath.current?.setAttribute("d", "");
    onErase(NONE);
    if (found?.size) onCommit(eraseStrokes(layers, found));
    if (points) {
      // El suavizado va un poco por detrás: se cierra donde se levantó el puntero
      const closed = event.type === "pointerup" && points.length > 2 ? [...points, ...pointAt(event)] : points;
      onCommit(addStroke(layers, { ink, width, marker, points: simplify(closed, 0.7) }, target));
    }
  };

  return (
    <div className="ink-surface" data-tool={tool} role="img" aria-label="Hoja en modo dibujo" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <svg className="layer" viewBox={`0 0 ${LAYER_WIDTH} 100`} aria-hidden="true">
        <g className="ink"><path ref={livePath} strokeWidth={width} style={{ stroke: ink === "base" ? "currentColor" : `var(--ink-${ink})`, opacity: marker ? 0.44 : 1 }} /></g>
      </svg>
    </div>
  );
}
