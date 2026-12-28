import type { Note } from "./note";

// Un grupo es una nota que además reúne otras. Al deshacerlo o tirarlo, sus notas vuelven al tablero.
export type GroupMode = "stack" | "board";
export interface GroupMember { id: string; x: number; y: number }
export interface GroupLink { from: string; to: string }
// Marco que delimita una sección y texto suelto: solo se ven en la pizarra
export interface GroupFrame { id: string; x: number; y: number; width: number; height: number; title: string }
export interface GroupText { id: string; x: number; y: number; text: string }
export interface NoteGroup { mode: GroupMode; members: GroupMember[]; links: GroupLink[]; frames: GroupFrame[]; texts: GroupText[] }

export const GROUP_MODES: ReadonlyArray<{ id: GroupMode; label: string }> = [
  { id: "stack", label: "Cuaderno" },
  { id: "board", label: "Pizarra" },
];
export const groupLabel = (mode: GroupMode) => (mode === "stack" ? "Cuaderno" : "Pizarra");

// Medidas de la pizarra, en unidades propias
export const BOARD_CARD = { width: 224, height: 172 };
const GAP = 64;
const PER_ROW = 3;
const LIMIT = 20_000;
export const GRID = 28;
export const FRAME_MIN = { width: 196, height: 140 };
const FRAME_SIZE = { width: 560, height: 364 };
// Tope de marcos y de textos, igual al crear que al leer
const MAX_PIECES = 400;
const MAX_TEXT = 600;
// El texto suelto se mide por sus letras, sin leer el DOM
const TEXT_BOX = { width: 252, char: 8.2, line: 22, pad: 16 };

const clamp = (value: number) => Math.min(LIMIT, Math.max(-LIMIT, Math.round(value)));

export const emptyGroup = (mode: GroupMode = "stack"): NoteGroup => ({ mode, members: [], links: [], frames: [], texts: [] });

const overlaps = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) < BOARD_CARD.width + 12 && Math.abs(a.y - b.y) < BOARD_CARD.height + 12;

// Cada nota nueva ocupa el primer hueco libre de una cuadrícula
export function addMembers(group: NoteGroup, ids: readonly string[]): NoteGroup {
  const members = [...group.members];
  const present = new Set(members.map((member) => member.id));
  // Los huecos ya descartados siguen ocupados para la nota siguiente
  let slot = 0;
  for (const id of ids) {
    if (present.has(id)) continue;
    present.add(id);
    for (; ; slot += 1) {
      const place = { x: (slot % PER_ROW) * (BOARD_CARD.width + GAP), y: Math.floor(slot / PER_ROW) * (BOARD_CARD.height + GAP) };
      if (members.some((member) => overlaps(member, place))) continue;
      members.push({ id, ...place });
      break;
    }
  }
  return { ...group, members };
}

export const removeMembers = (group: NoteGroup, ids: ReadonlySet<string>): NoteGroup => ({
  ...group,
  members: group.members.filter(({ id }) => !ids.has(id)),
  links: group.links.filter(({ from, to }) => !ids.has(from) && !ids.has(to)),
});

export const placeMember = (group: NoteGroup, id: string, x: number, y: number): NoteGroup => ({
  ...group,
  members: group.members.map((member) => (member.id === id ? { id, x: clamp(x), y: clamp(y) } : member)),
});

// Cambia dos páginas de sitio. Usa identificadores porque puede haber miembros en la papelera que no se ven.
export function swapMembers(group: NoteGroup, first: string, second: string): NoteGroup {
  const a = group.members.find(({ id }) => id === first);
  const b = group.members.find(({ id }) => id === second);
  if (!a || !b) return group;
  return { ...group, members: group.members.map((member) => (member === a ? b : member === b ? a : member)) };
}

const joins = (link: GroupLink, a: string, b: string) => (link.from === a && link.to === b) || (link.from === b && link.to === a);

// Une dos notas; si ya estaban unidas, quita la conexión
export function toggleLink(group: NoteGroup, from: string, to: string): NoteGroup {
  if (from === to) return group;
  const kept = group.links.filter((link) => !joins(link, from, to));
  return { ...group, links: kept.length < group.links.length ? kept : [...kept, { from, to }] };
}

export interface GroupPage { note: Note; x: number; y: number }

export const indexNotes = (notes: readonly Note[]): ReadonlyMap<string, Note> => new Map(notes.map((note) => [note.id, note]));

// Mientras el grupo y sus notas no cambien se devuelve la misma lista: así no se repintan sus miniaturas
const pageCache = new WeakMap<NoteGroup, GroupPage[]>();

// Miembros que existen y no están en la papelera, en el orden del cuaderno
export function pagesOf(group: NoteGroup, lookup: ReadonlyMap<string, Note>): GroupPage[] {
  const pages = group.members.flatMap(({ id, x, y }) => {
    const note = lookup.get(id);
    return note && !note.deletedAt && !note.group ? [{ note, x, y }] : [];
  });
  const known = pageCache.get(group);
  if (known && known.length === pages.length && known.every((page, index) => page.note === pages[index]?.note)) return known;
  pageCache.set(group, pages);
  return pages;
}

// Notas que ya viven dentro de un grupo activo: el tablero no las repite. Un grupo no es página de otro,
// así que nunca se oculta, aunque un respaldo dañado lo ponga como miembro.
export function groupedIds(notes: readonly Note[]): ReadonlySet<string> {
  const hidden = new Set(notes.flatMap((note) => (note.group && !note.deletedAt && !note.archivedAt ? note.group.members.map(({ id }) => id) : [])));
  for (const note of notes) if (note.group) hidden.delete(note.id);
  return hidden;
}

// Historial de la pizarra. Un paso guarda el grupo antes y después; al recorrerlo solo se aplica lo que ese paso cambió,
// así que no deshace lo que haya ocurrido por otra vía, como borrar una nota o cambiar de modo.
export interface GroupStep { from: NoteGroup; to: NoteGroup }

function shiftItems<T>(current: readonly T[], from: readonly T[], to: readonly T[], keyOf: (item: T) => string): T[] {
  const before = new Map(from.map((item) => [keyOf(item), item]));
  const after = new Map(to.map((item) => [keyOf(item), item]));
  const present = new Set(current.map(keyOf));
  const next = current.flatMap((item) => {
    const target = after.get(keyOf(item));
    if (!target) return before.has(keyOf(item)) ? [] : [item];
    return [before.get(keyOf(item)) === target ? item : target];
  });
  // Lo que el paso había quitado vuelve a su sitio en la lista
  to.forEach((item, index) => {
    if (!present.has(keyOf(item)) && !before.has(keyOf(item))) next.splice(Math.min(index, next.length), 0, item);
  });
  return next;
}

export function travel(current: NoteGroup, { from, to }: GroupStep, isFree: (id: string) => boolean): NoteGroup {
  const own = new Set(current.members.map(({ id }) => id));
  const members = shiftItems(current.members, from.members, to.members, ({ id }) => id).filter(({ id }) => own.has(id) || isFree(id));
  const present = new Set(members.map(({ id }) => id));
  return {
    ...current,
    members,
    links: shiftItems(current.links, from.links, to.links, (link) => `${link.from}>${link.to}`).filter((link) => present.has(link.from) && present.has(link.to)),
    frames: shiftItems(current.frames, from.frames, to.frames, ({ id }) => id),
    texts: shiftItems(current.texts, from.texts, to.texts, ({ id }) => id),
  };
}

export interface Area { x: number; y: number; width: number; height: number }

export function textArea({ x, y, text }: GroupText): Area {
  const rows = text.split("\n").map((row) => row.length * TEXT_BOX.char);
  const inner = TEXT_BOX.width - TEXT_BOX.pad;
  return {
    x, y,
    width: Math.min(TEXT_BOX.width, Math.max(...rows, 24) + TEXT_BOX.pad),
    height: rows.reduce((total, row) => total + Math.max(1, Math.ceil(row / inner)), 0) * TEXT_BOX.line + TEXT_BOX.pad / 2,
  };
}

const memberArea = ({ x, y }: { x: number; y: number }): Area => ({ x, y, ...BOARD_CARD });
export const isBlank = (group: NoteGroup, pages: readonly unknown[]) => pages.length + group.frames.length + group.texts.length === 0;

// Rectángulo que ocupa todo lo que hay en la pizarra
export function boardBounds(pages: ReadonlyArray<{ x: number; y: number }>, { frames, texts }: Pick<NoteGroup, "frames" | "texts">): Area {
  const areas: Area[] = [...pages.map(memberArea), ...frames, ...texts.map(textArea)];
  if (areas.length === 0) return { x: 0, y: 0, ...BOARD_CARD };
  const x = Math.min(...areas.map((area) => area.x));
  const y = Math.min(...areas.map((area) => area.y));
  return { x, y, width: Math.max(...areas.map((area) => area.x + area.width)) - x, height: Math.max(...areas.map((area) => area.y + area.height)) - y };
}

// Marcos y textos
export const snapTo = (value: number, grid: boolean) => (grid ? Math.round(value / GRID) * GRID : value);

export function addFrame(group: NoteGroup, id: string, center: { x: number; y: number }): NoteGroup {
  if (group.frames.length >= MAX_PIECES) return group;
  const frame: GroupFrame = { id, ...FRAME_SIZE, x: clamp(center.x - FRAME_SIZE.width / 2), y: clamp(center.y - FRAME_SIZE.height / 2), title: "" };
  return { ...group, frames: [...group.frames, frame] };
}

export const changeFrame = (group: NoteGroup, id: string, changes: Partial<Omit<GroupFrame, "id">>): NoteGroup => ({
  ...group,
  frames: group.frames.map((frame) => (frame.id === id ? fitFrame({ ...frame, ...changes }) : frame)),
});

const fitFrame = (frame: GroupFrame): GroupFrame => ({
  id: frame.id, x: clamp(frame.x), y: clamp(frame.y), title: frame.title.slice(0, 80),
  width: Math.min(LIMIT, Math.max(FRAME_MIN.width, Math.round(frame.width))),
  height: Math.min(LIMIT, Math.max(FRAME_MIN.height, Math.round(frame.height))),
});

// Mover un marco arrastra lo que tiene dentro: notas y textos cuyo centro cae en él
export function moveFrame(group: NoteGroup, id: string, x: number, y: number): NoteGroup {
  const frame = group.frames.find((item) => item.id === id);
  if (!frame) return group;
  const dx = clamp(x) - frame.x, dy = clamp(y) - frame.y;
  const inside = (area: Area) => {
    const cx = area.x + area.width / 2, cy = area.y + area.height / 2;
    return cx >= frame.x && cx <= frame.x + frame.width && cy >= frame.y && cy <= frame.y + frame.height;
  };
  const shift = <T extends { x: number; y: number }>(item: T): T => ({ ...item, x: clamp(item.x + dx), y: clamp(item.y + dy) });
  return {
    ...group,
    frames: group.frames.map((item) => (item.id === id ? shift(item) : item)),
    members: group.members.map((member) => (inside(memberArea(member)) ? shift(member) : member)),
    texts: group.texts.map((text) => (inside(textArea(text)) ? shift(text) : text)),
  };
}

// Escribe un texto suelto; vacío, se quita
export function putText(group: NoteGroup, item: GroupText): NoteGroup {
  const text = item.text.trim().slice(0, MAX_TEXT);
  const next = { id: item.id, x: clamp(item.x), y: clamp(item.y), text };
  const known = group.texts.some(({ id }) => id === item.id);
  if (!text) return known ? { ...group, texts: group.texts.filter(({ id }) => id !== item.id) } : group;
  if (!known && group.texts.length >= MAX_PIECES) return group;
  return { ...group, texts: known ? group.texts.map((current) => (current.id === item.id ? next : current)) : [...group.texts, next] };
}

// Devuelve un marco o un texto quitado, salvo que ya esté de vuelta
export function restorePiece(group: NoteGroup, piece: GroupFrame | GroupText): NoteGroup {
  if ([...group.frames, ...group.texts].some(({ id }) => id === piece.id)) return group;
  return "title" in piece ? { ...group, frames: [...group.frames, piece] } : { ...group, texts: [...group.texts, piece] };
}

export const removePiece = (group: NoteGroup, id: string): NoteGroup => ({
  ...group,
  frames: group.frames.filter((frame) => frame.id !== id),
  texts: group.texts.filter((text) => text.id !== id),
});

// Líneas en las que una pieza coincide con otras: bordes y centros
export function alignment(area: Area, others: readonly Area[]): { x: number[]; y: number[] } {
  const edges = (start: number, size: number) => [start, start + size / 2, start + size];
  const near = (own: number[], other: number[]) => own.filter((value) => other.some((edge) => Math.abs(edge - value) < 1));
  const own = { x: edges(area.x, area.width), y: edges(area.y, area.height) };
  return {
    x: [...new Set(others.flatMap((other) => near(own.x, edges(other.x, other.width))))],
    y: [...new Set(others.flatMap((other) => near(own.y, edges(other.y, other.height))))],
  };
}

// Punto donde la recta hacia "to" sale de la miniatura "from"
function edgePoint(from: { x: number; y: number }, to: { x: number; y: number }, margin: number): [number, number] {
  const cx = from.x + BOARD_CARD.width / 2, cy = from.y + BOARD_CARD.height / 2;
  const dx = to.x - from.x, dy = to.y - from.y;
  const ratio = Math.min(
    dx ? (BOARD_CARD.width / 2 + margin) / Math.abs(dx) : Infinity,
    dy ? (BOARD_CARD.height / 2 + margin) / Math.abs(dy) : Infinity,
  );
  return Number.isFinite(ratio) ? [cx + dx * ratio, cy + dy * ratio] : [cx, cy];
}

export function linkPath(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const [ax, ay] = edgePoint(from, to, 4);
  const [bx, by] = edgePoint(to, from, 10);
  // Una curva leve, como dibujada a mano
  const bend = 0.12;
  const mx = (ax + bx) / 2 - (by - ay) * bend, my = (ay + by) / 2 + (bx - ax) * bend;
  return `M${Math.round(ax)} ${Math.round(ay)}Q${Math.round(mx)} ${Math.round(my)} ${Math.round(bx)} ${Math.round(by)}`;
}

export function normalizeGroup(value: unknown): NoteGroup | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.members)) return null;
  const number = (coordinate: unknown) => (typeof coordinate === "number" && Number.isFinite(coordinate) ? clamp(coordinate) : 0);
  const members = new Map<string, GroupMember>();
  for (const item of raw.members as unknown[]) {
    if (typeof item !== "object" || item === null) continue;
    const { id, x, y } = item as Record<string, unknown>;
    if (typeof id !== "string" || !id) continue;
    members.set(id, { id, x: number(x), y: number(y) });
  }
  const links: GroupLink[] = [];
  const joined = new Set<string>();
  for (const item of Array.isArray(raw.links) ? (raw.links as unknown[]) : []) {
    if (typeof item !== "object" || item === null) continue;
    const { from, to } = item as Record<string, unknown>;
    if (typeof from !== "string" || typeof to !== "string" || from === to || !members.has(from) || !members.has(to)) continue;
    const key = JSON.stringify([from, to].sort());
    if (joined.has(key)) continue;
    joined.add(key);
    links.push({ from, to });
  }
  const seen = new Set<string>();
  const pieces = (list: unknown) => (Array.isArray(list) ? (list.slice(0, MAX_PIECES) as unknown[]) : []).flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const piece = item as Record<string, unknown>;
    if (typeof piece.id !== "string" || !piece.id || members.has(piece.id) || seen.has(piece.id)) return [];
    seen.add(piece.id);
    return [{ piece, id: piece.id, x: number(piece.x), y: number(piece.y) }];
  });
  const words = (text: unknown) => (typeof text === "string" ? text : "");
  const frames = pieces(raw.frames).map(({ piece, id, x, y }) => fitFrame({ id, x, y, width: number(piece.width), height: number(piece.height), title: words(piece.title) }));
  const texts = pieces(raw.texts).flatMap(({ piece, id, x, y }) => (words(piece.text).trim() ? [{ id, x, y, text: words(piece.text).slice(0, MAX_TEXT) }] : []));
  return { mode: raw.mode === "board" ? "board" : "stack", members: [...members.values()], links, frames, texts };
}