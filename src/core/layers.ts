import { drawingBox, parseStrokes, serializeStrokes, type Stroke } from "./drawing";

// Capas de la hoja, de atrás hacia delante. El texto es una capa más: lo que va antes queda debajo.
// Las coordenadas usan un lienzo de ancho fijo que se escala con la hoja.
export const LAYER_WIDTH = 864;
export const LAYER_MAX_HEIGHT = 40_000;
export const TEXT_LAYER_ID = "text";
export const STICKER_SIZE = { min: 32, base: 104, max: 420 };
// Al leer una nota no se aceptan más: tampoco se dejan crear, o se perderían al volver a abrirla
export const MAX_LAYERS = 300;

export const STICKER_GROUPS = [
  { id: "estudio", label: "Estudio" },
  { id: "estado", label: "Estado" },
  { id: "cinta", label: "Cinta" },
  { id: "sellos", label: "Sellos" },
  { id: "detalles", label: "Detalles" },
] as const;

export const LAYER_STICKERS = [
  { id: "boligrafo", label: "Bolígrafo", group: "estudio" },
  { id: "libro", label: "Libro", group: "estudio" },
  { id: "foco", label: "Bombilla", group: "estudio" },
  { id: "lupa", label: "Lupa", group: "estudio" },
  { id: "regla", label: "Regla", group: "estudio" },
  { id: "birrete", label: "Birrete", group: "estudio" },
  { id: "papelito", label: "Papelito", group: "estudio" },
  { id: "matraz", label: "Matraz", group: "estudio" },
  { id: "visto", label: "Visto", group: "estado" },
  { id: "estrella", label: "Estrella", group: "estado" },
  { id: "flecha", label: "Flecha", group: "estado" },
  { id: "rayo", label: "Rayo", group: "estado" },
  { id: "alerta", label: "Alerta", group: "estado" },
  { id: "pregunta", label: "Pregunta", group: "estado" },
  { id: "reloj", label: "Reloj", group: "estado" },
  { id: "bandera", label: "Bandera", group: "estado" },
  { id: "cinta", label: "Cinta", group: "cinta" },
  { id: "lunares", label: "Cinta de lunares", group: "cinta" },
  { id: "rayas", label: "Cinta de rayas", group: "cinta" },
  { id: "esquinera", label: "Esquinera", group: "cinta" },
  { id: "clip", label: "Clip", group: "cinta" },
  { id: "chincheta", label: "Chincheta", group: "cinta" },
  { id: "sello", label: "Sello postal", group: "sellos" },
  { id: "matasellos", label: "Matasellos", group: "sellos" },
  { id: "lacre", label: "Lacre", group: "sellos" },
  { id: "aprobado", label: "Aprobado", group: "sellos" },
  { id: "urgente", label: "Urgente", group: "sellos" },
  { id: "revisar", label: "Revisar", group: "sellos" },
  { id: "corazon", label: "Corazón", group: "detalles" },
  { id: "flor", label: "Flor", group: "detalles" },
  { id: "hoja", label: "Hoja", group: "detalles" },
  { id: "sol", label: "Sol", group: "detalles" },
  { id: "luna", label: "Luna", group: "detalles" },
  { id: "taza", label: "Taza de café", group: "detalles" },
] as const satisfies ReadonlyArray<{ id: string; label: string; group: (typeof STICKER_GROUPS)[number]["id"] }>;

export type StickerShape = (typeof LAYER_STICKERS)[number]["id"];

export interface TextLayer { id: typeof TEXT_LAYER_ID; kind: "text" }
export interface InkLayer { id: string; kind: "ink"; data: string }
// x e y marcan el centro; el ángulo va en grados
export interface StickerLayer { id: string; kind: "sticker"; shape: StickerShape; x: number; y: number; size: number; angle: number }
export type NoteLayer = TextLayer | InkLayer | StickerLayer;

export const TEXT_LAYER: TextLayer = { id: TEXT_LAYER_ID, kind: "text" };
export type LayerMove = "front" | "back" | "up" | "down" | "above" | "below";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const parseInk = (data: string) => parseStrokes(data, LAYER_WIDTH, LAYER_MAX_HEIGHT);
export const hasArt = (layers: readonly NoteLayer[]) => layers.some((layer) => layer.kind !== "text");

export function layerName(layer: NoteLayer): string {
  if (layer.kind === "text") return "Texto";
  if (layer.kind === "ink") return "Trazos";
  return LAYER_STICKERS.find(({ id }) => id === layer.shape)?.label ?? "Pegatina";
}

export function fitSticker(layer: StickerLayer): StickerLayer {
  return {
    ...layer,
    x: Math.round(clamp(layer.x, 0, LAYER_WIDTH)),
    y: Math.round(clamp(layer.y, 0, LAYER_MAX_HEIGHT)),
    size: Math.round(clamp(layer.size, STICKER_SIZE.min, STICKER_SIZE.max)),
    angle: ((Math.round(layer.angle) % 360) + 360) % 360,
  };
}

// Orden: subir y bajar intercambian con la vecina; frente y fondo la llevan al extremo.
// "above" y "below" la dejan justo encima o justo debajo del texto.
export function moveLayer(layers: readonly NoteLayer[], id: string, move: LayerMove): NoteLayer[] {
  const from = layers.findIndex((layer) => layer.id === id);
  const layer = layers[from];
  if (!layer) return [...layers];
  const rest = layers.filter((item) => item.id !== id);
  const text = rest.findIndex((item) => item.kind === "text");
  const to = { front: rest.length, back: 0, up: Math.min(rest.length, from + 1), down: Math.max(0, from - 1), above: text + 1, below: Math.max(0, text) }[move];
  return [...rest.slice(0, to), layer, ...rest.slice(to)];
}

export const replaceLayer = (layers: readonly NoteLayer[], next: NoteLayer) => layers.map((layer) => (layer.id === next.id ? next : layer));
export const removeLayer = (layers: readonly NoteLayer[], id: string) => layers.filter((layer) => layer.id !== id || layer.kind === "text");

// El trazo va a la capa elegida; sin elección, a la capa de trazos más alta. Un id desconocido estrena capa.
export function addStroke(layers: readonly NoteLayer[], stroke: Stroke, targetId: string): NoteLayer[] {
  const inks = layers.filter((layer): layer is InkLayer => layer.kind === "ink");
  const fresh = targetId !== "" && layers.length < MAX_LAYERS && !layers.some((layer) => layer.id === targetId);
  const target = fresh ? undefined : inks.find((layer) => layer.id === targetId) ?? inks.at(-1);
  const data = serializeStrokes([stroke]);
  if (!target) return [...layers, { id: fresh ? targetId : crypto.randomUUID(), kind: "ink", data }];
  return replaceLayer(layers, { ...target, data: target.data ? `${target.data}|${data}` : data });
}

// Quita los trazos indicados; una capa que se queda sin trazos desaparece
export function eraseStrokes(layers: readonly NoteLayer[], erased: ReadonlySet<string>): NoteLayer[] {
  return layers.flatMap((layer): NoteLayer[] => {
    if (layer.kind !== "ink") return [layer];
    const strokes = parseInk(layer.data);
    const kept = strokes.filter((_, index) => !erased.has(`${layer.id}:${index}`));
    if (kept.length === strokes.length) return [layer];
    return kept.length ? [{ ...layer, data: serializeStrokes(kept) }] : [];
  });
}

export interface Box { x: number; y: number; width: number; height: number }

// Una pegatina girada ocupa más que su lado
function stickerBox({ x, y, size, angle }: StickerLayer): Box {
  const turn = (angle * Math.PI) / 180;
  const side = size * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn)));
  return { x: x - side / 2, y: y - side / 2, width: side, height: side };
}

// Rectángulo que ocupa lo dibujado o pegado; null si solo hay texto
export function artBox(layers: readonly NoteLayer[]): Box | null {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const layer of layers) {
    if (layer.kind === "text" || (layer.kind === "ink" && !layer.data)) continue;
    const box = layer.kind === "ink" ? drawingBox(parseInk(layer.data)) : stickerBox(layer);
    left = Math.min(left, box.x); top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width); bottom = Math.max(bottom, box.y + box.height);
  }
  return right > left ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}

// Alto que necesita la hoja para que quepan las capas, en proporción a su ancho
const ART_MARGIN = 40;
export function artRatio(layers: readonly NoteLayer[]): number {
  const box = artBox(layers);
  return box ? Math.max(0, box.y + box.height + ART_MARGIN) / LAYER_WIDTH : 0;
}

// Lectura de datos no fiables: siempre queda exactamente una capa de texto
export function normalizeLayers(value: unknown): NoteLayer[] {
  const seen = new Set<string>();
  const layers = (Array.isArray(value) ? value.slice(0, MAX_LAYERS) : []).flatMap((item: unknown): NoteLayer[] => {
    if (typeof item !== "object" || item === null) return [];
    const raw = item as Record<string, unknown>;
    if (typeof raw.id !== "string" || !raw.id || seen.has(raw.id)) return [];
    if (raw.kind === "text" && raw.id === TEXT_LAYER_ID) {
      seen.add(raw.id);
      return [TEXT_LAYER];
    }
    if (raw.id === TEXT_LAYER_ID) return [];
    if (raw.kind === "ink" && typeof raw.data === "string") {
      const data = serializeStrokes(parseInk(raw.data));
      if (!data) return [];
      seen.add(raw.id);
      return [{ id: raw.id, kind: "ink", data }];
    }
    const shape = LAYER_STICKERS.find(({ id }) => id === raw.shape)?.id;
    const [x, y, size, angle] = [raw.x, raw.y, raw.size, raw.angle].map((number) => (typeof number === "number" && Number.isFinite(number) ? number : null));
    if (raw.kind !== "sticker" || !shape || x == null || y == null) return [];
    seen.add(raw.id);
    return [fitSticker({ id: raw.id, kind: "sticker", shape, x, y, size: size ?? STICKER_SIZE.base, angle: angle ?? 0 })];
  });
  return seen.has(TEXT_LAYER_ID) ? layers : [TEXT_LAYER, ...layers];
}