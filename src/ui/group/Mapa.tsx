import { memo, type PointerEvent, type ReactElement } from "react";
import { resolveStyle, type Theme } from "../../core/color";
import { BOARD_CARD, boardBounds, linkPath, textArea, type Area, type GroupPage, type NoteGroup } from "../../core/groups";

const MARGIN = 24;
const BAND = 34;

interface Drawing { box: Area; art: ReactElement }
interface Entry { theme: Theme; pages: readonly GroupPage[]; drawing: Drawing }

// El grupo es inmutable: mientras sea el mismo objeto y sus notas no cambien de papel, el dibujo se reutiliza
const cache = new WeakMap<NoteGroup, Entry>();
const samePages = (a: readonly GroupPage[], b: readonly GroupPage[]) =>
  a.length === b.length && a.every((page, index) => page.note.id === b[index]?.note.id && page.note.style === b[index]?.note.style);

function draw(group: NoteGroup, pages: readonly GroupPage[], theme: Theme): Drawing {
  const { x, y, width, height } = boardBounds(pages, group);
  const places = new Map(pages.map((page) => [page.note.id, page]));
  const art = (
    <>
      {group.frames.map((frame) => <rect key={frame.id} className="mapa-frame" x={frame.x} y={frame.y} width={frame.width} height={frame.height} rx="18" />)}
      {group.links.map((link) => {
        const from = places.get(link.from);
        const to = places.get(link.to);
        return from && to && <path key={`${link.from}>${link.to}`} className="mapa-link" d={linkPath(from, to)} />;
      })}
      {pages.map((page) => {
        const paper = resolveStyle(page.note.style, theme);
        return (
          <g key={page.note.id} transform={`translate(${page.x} ${page.y})`}>
            <rect className="mapa-node" width={BOARD_CARD.width} height={BOARD_CARD.height} rx="14" fill={paper.backgroundColor} />
            <path d={`M20 ${BAND + 18}h132M20 ${BAND + 52}h176M20 ${BAND + 82}h112`} stroke={paper.textColor} strokeOpacity=".45" strokeWidth="9" strokeLinecap="round" />
            <path d={`M14 0h${BOARD_CARD.width - 28}a14 14 0 0 1 14 14v${BAND - 14}H0V14A14 14 0 0 1 14 0z`} fill={paper.accentColor} fillOpacity=".7" />
          </g>
        );
      })}
      {group.texts.map((item) => {
        const area = textArea(item);
        const rows = Math.min(4, Math.max(1, Math.round(area.height / 24)));
        return <path key={item.id} className="mapa-text" d={Array.from({ length: rows }, (_, row) => `M${area.x + 8} ${area.y + 14 + row * 24}h${(area.width - 16) * (row === rows - 1 && rows > 1 ? 0.6 : 1)}`).join("")} />;
      })}
    </>
  );
  return { box: { x: x - MARGIN, y: y - MARGIN, width: width + MARGIN * 2, height: height + MARGIN * 2 }, art };
}

function drawingOf(group: NoteGroup, pages: readonly GroupPage[], theme: Theme): Drawing {
  const hit = cache.get(group);
  if (hit && hit.theme === theme && samePages(hit.pages, pages)) return hit.drawing;
  const drawing = draw(group, pages, theme);
  cache.set(group, { theme, pages, drawing });
  return drawing;
}

interface MapaProps {
  group: NoteGroup;
  pages: readonly GroupPage[];
  theme: Theme;
  className?: string;
  // Parte de la pizarra que está a la vista; el mapa crece para que siempre se vea
  view?: Area;
  onPick?: (x: number, y: number) => void;
}

const union = (a: Area, b: Area): Area => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
};

// Mapa: miniatura SVG de una pizarra, con sus notas, conexiones, marcos y textos
export const Mapa = memo(function Mapa({ group, pages, theme, className = "", view, onPick }: MapaProps) {
  const { box, art } = drawingOf(group, pages, theme);
  const shown = view ? union(box, view) : box;
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM()?.inverse();
    if (!onPick || !matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    onPick(point.x, point.y);
  };
  return (
    <svg className={`mapa ${className}`} viewBox={`${shown.x} ${shown.y} ${shown.width} ${shown.height}`} aria-hidden="true" onPointerDown={onPick && pick}>
      {art}
      {view && <rect className="mapa-view" x={view.x} y={view.y} width={view.width} height={view.height} rx="10" />}
    </svg>
  );
});
