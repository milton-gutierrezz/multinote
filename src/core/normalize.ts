import { DEFAULT_NOTE_STYLE, EMPTY_CONTENT, cleanTag, type Note, type NoteStyle, type SavedNoteStyle } from "./note";
import { normalizeGroup } from "./groups";
import { normalizeLayers } from "./layers";
import { upgradeLegacyColors, upgradeLegacyPaper } from "./palette";
import { findTemplate } from "./templates";

// Convierte datos desconocidos (base local antigua o respaldo importado) en entidades válidas
type Raw = Record<string, unknown>;

export const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback);
const color = (value: unknown, fallback: string) =>
  typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
const date = (value: unknown, fallback: string) =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : fallback;

const optionalDate = (value: unknown) =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null;

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

export function normalizeStyle(value: unknown, fallback: NoteStyle = DEFAULT_NOTE_STYLE): NoteStyle {
  const raw = isRecord(value) ? value : {};
  return upgradeLegacyPaper({
    backgroundColor: color(raw.backgroundColor, fallback.backgroundColor),
    accentColor: color(raw.accentColor, fallback.accentColor),
    textColor: color(raw.textColor, fallback.textColor),
    font: oneOf(raw.font, ["sans", "serif", "hand", "mono"], fallback.font),
    texture: oneOf(raw.texture, ["solid", "lines", "grid", "dots", "aged"], fallback.texture),
    heading: oneOf(raw.heading, ["band", "label", "margin", "none"], "band"),
    trim: oneOf(raw.trim, ["plain", "fold", "tape", "clip", "holes"], "plain"),
    adaptive: raw.adaptive !== false,
  });
}

export function normalizeNote(value: unknown): Note | null {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id) return null;
  const templateId = text(value.templateId, "classic");
  const now = new Date().toISOString();
  const updatedAt = date(value.updatedAt, now);
  const tags = Array.isArray(value.tags) ? value.tags.filter((tag): tag is string => typeof tag === "string") : [];
  return {
    id: value.id,
    title: text(value.title, ""),
    content: upgradeLegacyColors(text(value.content, EMPTY_CONTENT)),
    tags: [...new Set(tags.map(cleanTag).filter(Boolean))],
    pinned: value.pinned === true,
    locked: value.locked === true,
    templateId,
    style: normalizeStyle(value.style, findTemplate(templateId)?.style),
    layers: normalizeLayers(value.layers),
    group: normalizeGroup(value.group),
    createdAt: date(value.createdAt, updatedAt),
    updatedAt,
    archivedAt: optionalDate(value.archivedAt),
    deletedAt: optionalDate(value.deletedAt),
  };
}

export function normalizeSavedStyle(value: unknown): SavedNoteStyle | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  return { id: value.id, name: value.name, style: normalizeStyle(value.style) };
}
