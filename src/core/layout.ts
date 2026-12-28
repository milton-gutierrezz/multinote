import type { NoteFont, NoteStyle } from "./note";
import type { NotePreview, PreviewLine } from "./preview";

// Disposición del tablero. Las alturas se calculan a partir del texto, sin medir el DOM.
export interface CardBox { x: number; y: number; width: number; height: number; lines: number }
export interface BoardLayout { boxes: CardBox[]; height: number }
// Con "compact" se ocultan los adornos y se muestran menos líneas por miniatura
export interface LayoutOptions { width: number; compact: boolean; scale: number }

interface Metrics { members: number; gap: number; column: number; media: number; min: number; max: number; lines: number; titleRows: number }

const STUDIO: Metrics = { members: 88, gap: 22, column: 246, media: 108, min: 158, max: 336, lines: 8, titleRows: 5 };
const COMPACT: Metrics = { members: 0, gap: 12, column: 214, media: 68, min: 118, max: 204, lines: 3, titleRows: 2 };

// Medidas con el texto a tamaño normal; se multiplican por la escala elegida
const PADDING_X = 34;
const GUTTER = 18;
const CHROME = 104; // cabecera, márgenes y pie de la miniatura
const TITLE_LINE = 23;
const TEXT_LINE = 20;
const LINE_GAP = 3;
const PROGRESS = 8;
const CHAR_WIDTH: Record<NoteFont, number> = { sans: 7.5, serif: 6.8, hand: 7.1, mono: 7.4 };

const hasMedia = ({ drawing, image, art }: NotePreview) => Boolean(drawing || image || art);

// Una nota de una sola frase puede ocupar más renglones de título
export const titleRowsFor = (preview: NotePreview, compact: boolean) =>
  preview.lines.length || hasMedia(preview) ? 2 : (compact ? COMPACT : STUDIO).titleRows;

const rowsFor = (line: PreviewLine, perRow: number) =>
  line.kind === "task" ? 1 : Math.min(3, Math.ceil(line.text.length / (line.kind === "bullet" ? perRow - 2 : perRow)));

function measure({ preview, style, grouped = false }: LayoutCard, columnWidth: number, metrics: Metrics, { compact, scale }: LayoutOptions): { height: number; lines: number } {
  // Se mide como si el texto fuera de tamaño normal en una miniatura proporcionalmente más estrecha
  const width = columnWidth / scale;
  const gutter = style.heading === "margin" || (style.trim === "holes" && !compact) ? GUTTER : 0;
  const perRow = Math.max(12, Math.floor((width - PADDING_X - gutter) / CHAR_WIDTH[style.font]));
  const titleRows = Math.min(titleRowsFor(preview, compact), Math.ceil((preview.title.length * 1.28) / perRow));
  let height = CHROME + titleRows * TITLE_LINE;
  // Un grupo enseña sus notas en lugar del texto
  if (grouped) return { height: Math.round((height + metrics.members) * scale), lines: 0 };
  if (hasMedia(preview)) height += metrics.media;
  if (preview.tasksTotal > 0) height += PROGRESS;
  let lines = 0;
  // Solo entran líneas completas: ninguna queda cortada por la mitad
  for (const line of preview.lines.slice(0, metrics.lines)) {
    const next = height + rowsFor(line, perRow) * TEXT_LINE + LINE_GAP;
    if (next > metrics.max) break;
    height = next;
    lines += 1;
  }
  return { height: Math.round(Math.max(metrics.min, height) * scale), lines };
}

export interface LayoutCard { preview: NotePreview; style: NoteStyle; grouped?: boolean }

export function layoutBoard(cards: readonly LayoutCard[], options: LayoutOptions): BoardLayout {
  const { width, compact, scale } = options;
  if (width <= 0) return { boxes: [], height: 0 };
  const metrics = compact ? COMPACT : STUDIO;
  const columns = Math.max(1, Math.floor((width + metrics.gap) / (metrics.column * scale + metrics.gap)));
  const columnWidth = Math.floor((width - metrics.gap * (columns - 1)) / columns);
  const bottoms = new Array<number>(columns).fill(0);
  const boxes = cards.map((card) => {
    const { height, lines } = measure(card, columnWidth, metrics, options);
    const top = Math.min(...bottoms);
    const column = bottoms.indexOf(top);
    bottoms[column] = top + height + metrics.gap;
    return { x: column * (columnWidth + metrics.gap), y: top, width: columnWidth, height, lines };
  });
  return { boxes, height: Math.max(0, ...bottoms) - (cards.length ? metrics.gap : 0) };
}

export type Direction = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

// Miniatura vecina en una dirección: la más cercana, dando prioridad a la que está alineada
export function neighbor(boxes: readonly CardBox[], from: number, direction: Direction): number {
  const origin = boxes[from];
  if (!origin) return boxes.length ? 0 : -1;
  const horizontal = direction === "ArrowLeft" || direction === "ArrowRight";
  const sign = direction === "ArrowRight" || direction === "ArrowDown" ? 1 : -1;
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((box, index) => {
    const forward = sign * (horizontal ? box.x - origin.x : box.y - origin.y);
    if (index === from || forward <= 0) return;
    const aside = horizontal ? Math.abs(box.y - origin.y) : Math.abs(box.x - origin.x);
    if (!horizontal && aside > origin.width / 2) return;
    const score = forward + aside * (horizontal ? 2 : 1);
    if (score < bestScore) { bestScore = score; best = index; }
  });
  return best;
}
