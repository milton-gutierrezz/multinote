import { INKS } from "./palette";

// Los dibujos se guardan como trazos vectoriales: pesan poco, se pueden reeditar y siguen el tema.
export const DRAWING_WIDTH = 900;
export const DRAWING_HEIGHT = 520;
export const BASE_INK = "base";

export interface Stroke { ink: string; width: number; marker: boolean; points: number[] }

const VALID_INKS = new Set<string>([BASE_INK, ...INKS.map((ink) => ink.id)]);
const clamp = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value)));

export const strokeColor = (ink: string) => (ink === BASE_INK ? "currentColor" : `var(--ink-${ink})`);
export const strokeOpacity = (stroke: Pick<Stroke, "marker">) => (stroke.marker ? 0.38 : 1);

// Formato: tinta:grosor[m]:x,y,x,y… separados por | (la "m" marca un trazo de marcador)
export function serializeStrokes(strokes: readonly Stroke[]): string {
  return strokes.map(({ ink, width, marker, points }) => `${ink}:${width}${marker ? "m" : ""}:${points.join(",")}`).join("|");
}

// Valida todo lo que lee: el contenido puede venir de un respaldo importado
export function parseStrokes(data: string, maxX = DRAWING_WIDTH, maxY = DRAWING_HEIGHT): Stroke[] {
  return data.split("|").flatMap((chunk) => {
    const [ink = "", width = "", raw = ""] = chunk.split(":");
    const values = raw.split(",").map(Number);
    if (!VALID_INKS.has(ink) || values.length < 2 || values.length % 2 !== 0 || values.some((v) => !Number.isFinite(v))) return [];
    const points = values.map((value, index) => clamp(value, index % 2 === 0 ? maxX : maxY));
    return [{ ink, width: Math.min(40, Math.max(1, Number.parseInt(width, 10) || 3)), marker: width.endsWith("m"), points }];
  });
}

// Curva suavizada por puntos medios
export function strokePath(points: readonly number[]): string {
  const x0 = points[0] ?? 0;
  const y0 = points[1] ?? 0;
  if (points.length <= 2) return `M${x0} ${y0}h.01`;
  let path = `M${x0} ${y0}`;
  for (let i = 2; i < points.length - 2; i += 2) {
    const x = points[i] ?? 0;
    const y = points[i + 1] ?? 0;
    path += `Q${x} ${y} ${(x + (points[i + 2] ?? x)) / 2} ${(y + (points[i + 3] ?? y)) / 2}`;
  }
  return `${path}L${points[points.length - 2]} ${points[points.length - 1]}`;
}

function segmentDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const length = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = length ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
}

// Ramer-Douglas-Peucker: quita el temblor y reduce el peso sin cambiar la forma
export function simplify(points: readonly number[], tolerance = 0.9): number[] {
  const count = points.length / 2;
  if (count < 3) return points.map(Math.round);
  const at = (index: number): [number, number] => [points[index * 2] ?? 0, points[index * 2 + 1] ?? 0];
  const keep = new Set([0, count - 1]);
  const stack: Array<[number, number]> = [[0, count - 1]];
  for (let range = stack.pop(); range; range = stack.pop()) {
    const [first, last] = range;
    const [ax, ay] = at(first);
    const [bx, by] = at(last);
    let farthest = 0;
    let index = -1;
    for (let i = first + 1; i < last; i += 1) {
      const distance = segmentDistance(...at(i), ax, ay, bx, by);
      if (distance > farthest) { farthest = distance; index = i; }
    }
    if (index > 0 && farthest > tolerance) {
      keep.add(index);
      stack.push([first, index], [index, last]);
    }
  }
  return [...keep].sort((a, b) => a - b).flatMap(at).map(Math.round);
}

export function drawingBox(strokes: readonly Stroke[]): { x: number; y: number; width: number; height: number } {
  if (strokes.length === 0) return { x: 0, y: 0, width: 48, height: 48 };
  let left = Infinity, top = Infinity, right = 0, bottom = 0, widest = 0;
  for (const { points, width } of strokes) {
    widest = Math.max(widest, width);
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i] ?? 0;
      const y = points[i + 1] ?? 0;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  const pad = 10 + widest / 2;
  return { x: left - pad, y: top - pad, width: Math.max(48, right - left + pad * 2), height: Math.max(48, bottom - top + pad * 2) };
}

// Borrador por trazo: indica si un punto toca el trazo
export function strokeHit({ points, width }: Stroke, x: number, y: number, radius: number): boolean {
  for (let i = 0; i < points.length; i += 2) {
    const ax = points[i] ?? 0, ay = points[i + 1] ?? 0;
    if (segmentDistance(x, y, ax, ay, points[i + 2] ?? ax, points[i + 3] ?? ay) <= radius + width / 2) return true;
  }
  return false;
}
