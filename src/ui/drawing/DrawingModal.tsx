import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Eraser, Highlighter, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  BASE_INK, DRAWING_HEIGHT, DRAWING_WIDTH, parseStrokes, serializeStrokes, simplify, strokeColor, strokeHit, strokeOpacity, strokePath,
  type Stroke,
} from "../../core/drawing";
import { INKS } from "../../core/palette";
import { Dialog } from "../common/Dialog";

interface DrawingModalProps {
  initial: string;
  paper: { className: string; style: CSSProperties };
  onClose: () => void;
  onSave: (data: string) => void;
}

const WIDTHS = [{ value: 3, label: "Fino" }, { value: 6, label: "Medio" }, { value: 12, label: "Grueso" }, { value: 20, label: "Muy grueso" }];
const PALETTE = [{ id: BASE_INK, label: "Color del texto" }, ...INKS];
const ERASER_RADIUS = 12;
const MIN_DISTANCE = 1.5;
// Cuánto se acerca el trazo al puntero en cada muestra: menos es más suave, más es más directo
const FOLLOW = 0.55;

interface History { past: Stroke[][]; strokes: Stroke[]; future: Stroke[][] }

export function DrawingModal({ initial, paper, onClose, onSave }: DrawingModalProps) {
  const livePath = useRef<SVGPathElement>(null);
  const live = useRef<number[] | null>(null);
  const erased = useRef<Set<Stroke> | null>(null);
  const [ink, setInk] = useState<string>("cian");
  const [width, setWidth] = useState(3);
  const [marker, setMarker] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<Stroke>>(new Set());
  const [history, setHistory] = useState<History>(() => ({ past: [], strokes: parseStrokes(initial), future: [] }));

  const changed = serializeStrokes(history.strokes) !== serializeStrokes(parseStrokes(initial));
  // Cerrar sin querer no debe costar el dibujo: con cambios, primero se pregunta
  const close = () => (changed && !leaving ? setLeaving(true) : onClose());

  // Historial por trazo completo
  const push = (strokes: Stroke[]) => {
    setLeaving(false);
    setHistory((h) => ({ past: [...h.past, h.strokes], strokes, future: [] }));
  };
  const undo = () => setHistory((h) => {
    const strokes = h.past.at(-1);
    return strokes ? { past: h.past.slice(0, -1), strokes, future: [h.strokes, ...h.future] } : h;
  });
  const redo = () => setHistory((h) => {
    const [strokes, ...future] = h.future;
    return strokes ? { past: [...h.past, h.strokes], strokes, future } : h;
  });

  // Entrada de puntero. El trazo en curso se pinta directo en el DOM, sin pasar por React.
  const pointsOf = (event: PointerEvent<SVGSVGElement>): number[] => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const samples = event.nativeEvent.getCoalescedEvents?.() ?? [];
    return (samples.length ? samples : [event.nativeEvent]).flatMap(({ clientX, clientY }) => [
      Math.round(Math.min(DRAWING_WIDTH, Math.max(0, ((clientX - bounds.left) * DRAWING_WIDTH) / bounds.width))),
      Math.round(Math.min(DRAWING_HEIGHT, Math.max(0, ((clientY - bounds.top) * DRAWING_HEIGHT) / bounds.height))),
    ]);
  };

  const erase = (points: number[]) => {
    const removed = erased.current;
    if (!removed) return;
    const before = removed.size;
    for (let i = 0; i < points.length; i += 2) {
      history.strokes.forEach((stroke) => {
        if (strokeHit(stroke, points[i] ?? 0, points[i + 1] ?? 0, ERASER_RADIUS)) removed.add(stroke);
      });
    }
    if (removed.size !== before) setHidden(new Set(removed));
  };

  const start = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const points = pointsOf(event).slice(0, 2);
    if (erasing) {
      erased.current = new Set();
      erase(points);
    } else {
      live.current = points;
      livePath.current?.setAttribute("d", strokePath(points));
    }
  };

  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (erased.current) return erase(pointsOf(event));
    const points = live.current;
    if (!points) return;
    const next = pointsOf(event);
    for (let i = 0; i < next.length; i += 2) {
      const lastX = points.at(-2) ?? 0;
      const lastY = points.at(-1) ?? 0;
      const x = lastX + ((next[i] ?? 0) - lastX) * FOLLOW;
      const y = lastY + ((next[i + 1] ?? 0) - lastY) * FOLLOW;
      if (Math.hypot(x - lastX, y - lastY) >= MIN_DISTANCE) points.push(x, y);
    }
    livePath.current?.setAttribute("d", strokePath(points));
  };

  const end = (event: PointerEvent<SVGSVGElement>) => {
    const removed = erased.current;
    if (removed?.size) push(history.strokes.filter((stroke) => !removed.has(stroke)));
    if (live.current) {
      // El suavizado va un poco por detrás: se cierra donde se levantó el puntero
      const points = event.type === "pointerup" && live.current.length > 2 ? [...live.current, ...pointsOf(event).slice(-2)] : live.current;
      push([...history.strokes, { ink, width, marker, points: simplify(points) }]);
    }
    erased.current = null;
    live.current = null;
    livePath.current?.setAttribute("d", "");
    setHidden(new Set());
  };

  return (
    <Dialog
      title={initial ? "Editar dibujo" : "Dibujo"}
      className="modal-drawing"
      onClose={close}
      onKeyDown={(event) => {
        if (!(event.ctrlKey || event.metaKey)) return;
        const key = event.key.toLowerCase();
        if (key !== "z" && key !== "y") return;
        event.preventDefault();
        if (key === "y" || event.shiftKey) redo(); else undo();
      }}
    >
      <div className={`drawing-tools ${paper.className}`} style={paper.style}>
        <div className="tool-set" role="group" aria-label="Color">
          {PALETTE.map((item) => (
            <button
              key={item.id}
              type="button"
              className="swatch"
              style={{ "--swatch": item.id === BASE_INK ? "var(--paper-text)" : strokeColor(item.id) } as CSSProperties}
              aria-label={item.label}
              data-tip={item.label}
              aria-pressed={ink === item.id && !erasing}
              onClick={() => { setInk(item.id); setErasing(false); }}
            />
          ))}
        </div>
        <div className="tool-set" role="group" aria-label="Grosor">
          {WIDTHS.map((item) => (
            <button key={item.value} type="button" className="tool" aria-label={item.label} data-tip={item.label} aria-pressed={width === item.value && !erasing} onClick={() => { setWidth(item.value); setErasing(false); }}>
              <span className="stroke-dot" style={{ width: item.value + 2, height: item.value + 2 }} />
            </button>
          ))}
        </div>
        <div className="tool-set">
          <button type="button" className="tool" aria-label="Marcador" data-tip="Marcador translúcido" aria-pressed={marker && !erasing} onClick={() => { setMarker(erasing || !marker); setErasing(false); }}><Highlighter size={17} /></button>
          <button type="button" className="tool" aria-label="Borrador" data-tip="Borrador" aria-pressed={erasing} onClick={() => setErasing(!erasing)}><Eraser size={17} /></button>
          <button type="button" className="tool" aria-label="Deshacer" data-tip="Deshacer (Ctrl+Z)" disabled={history.past.length === 0} onClick={undo}><Undo2 size={17} /></button>
          <button type="button" className="tool" aria-label="Rehacer" data-tip="Rehacer (Ctrl+Mayús+Z)" disabled={history.future.length === 0} onClick={redo}><Redo2 size={17} /></button>
          <button type="button" className="tool" aria-label="Limpiar" data-tip="Limpiar" disabled={history.strokes.length === 0} onClick={() => push([])}><Trash2 size={17} /></button>
        </div>
      </div>

      <svg
        className={`drawing-canvas ${paper.className} ${erasing ? "is-erasing" : ""}`}
        style={paper.style}
        viewBox={`0 0 ${DRAWING_WIDTH} ${DRAWING_HEIGHT}`}
        aria-label="Lienzo"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {history.strokes.map((stroke, index) => (
          <path key={index} d={strokePath(stroke.points)} strokeWidth={stroke.width} style={{ stroke: strokeColor(stroke.ink), opacity: hidden.has(stroke) ? 0.12 : strokeOpacity(stroke) }} />
        ))}
        <path ref={livePath} strokeWidth={width} style={{ stroke: strokeColor(ink), opacity: strokeOpacity({ marker }) }} />
      </svg>

      <footer className="modal-footer">
        {leaving && <p className="modal-footer-start" role="alert">Hay cambios sin insertar.</p>}
        <button type="button" className={`button ${leaving ? "button-danger" : ""}`} onClick={close}>{leaving ? "Descartar" : "Cancelar"}</button>
        <button type="button" className="button button-primary" disabled={history.strokes.length === 0} onClick={() => onSave(serializeStrokes(history.strokes))}>
          {initial ? "Actualizar dibujo" : "Insertar dibujo"}
        </button>
      </footer>
    </Dialog>
  );
}
