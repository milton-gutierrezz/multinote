import type { NoteGroup } from "./groups";
import type { NoteLayer } from "./layers";

// Modelo de dominio. Esta carpeta no depende de React, del DOM de la app ni del almacenamiento.
export type NoteFont = "sans" | "serif" | "hand" | "mono";
export type NoteTexture = "solid" | "lines" | "grid" | "dots" | "aged";
export type NoteHeading = "band" | "label" | "margin" | "none";
export type NoteTrim = "plain" | "fold" | "tape" | "clip" | "holes";
// Dónde vive la nota: tablero, archivo o papelera
export type NoteSection = "board" | "archive" | "trash";

export interface NoteStyle {
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  font: NoteFont;
  texture: NoteTexture;
  heading: NoteHeading;
  trim: NoteTrim;
  // Si es true, el papel se reinterpreta para el tema activo conservando su tono
  adaptive: boolean;
}

export interface SavedNoteStyle {
  id: string;
  name: string;
  style: NoteStyle;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  // Solo lectura: protege el texto, las etiquetas y las capas
  locked: boolean;
  templateId: string;
  style: NoteStyle;
  // Trazos y pegatinas sobre la hoja, de atrás hacia delante
  layers: NoteLayer[];
  // Si no es null, la nota es un grupo y su texto hace de portada
  group: NoteGroup | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  deletedAt: string | null;
}

export type NoteUpdate = Partial<
  Pick<Note, "title" | "content" | "tags" | "pinned" | "locked" | "templateId" | "style" | "layers" | "group" | "archivedAt" | "deletedAt">
>;

export const CUSTOM_TEMPLATE_ID = "custom";
export const EMPTY_CONTENT = "<p></p>";

export const DEFAULT_NOTE_STYLE: NoteStyle = {
  backgroundColor: "#f4eddf",
  accentColor: "#a07437",
  textColor: "#2c2a26",
  font: "sans",
  texture: "solid",
  heading: "band",
  trim: "plain",
  adaptive: true,
};

export const TRASH_DAYS = 30;

export function sectionOf(note: Note): NoteSection {
  if (note.deletedAt) return "trash";
  return note.archivedAt ? "archive" : "board";
}

export function trashExpired(note: Note, now = Date.now()): boolean {
  return note.deletedAt !== null && now - Date.parse(note.deletedAt) > TRASH_DAYS * 86_400_000;
}

// Normaliza una etiqueta escrita a mano: sin almohadilla, comas ni espacios sobrantes
export function cleanTag(value: string): string {
  return value.replace(/[,#]/g, " ").replace(/\s+/g, " ").trim().slice(0, 32);
}

export function duplicateOf(source: Note): Note {
  const now = new Date().toISOString();
  return {
    ...source,
    id: crypto.randomUUID(),
    title: source.title ? `${source.title} (copia)` : "",
    tags: [...source.tags],
    style: { ...source.style },
    pinned: false,
    locked: false,
    archivedAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}
