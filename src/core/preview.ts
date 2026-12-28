import { hasArt, type NoteLayer } from "./layers";
import type { Note } from "./note";

export type PreviewKind = "heading" | "text" | "bullet" | "task" | "quote" | "code";
export interface PreviewLine { kind: PreviewKind; text: string; done: boolean }

export interface NotePreview {
  title: string;
  lines: PreviewLine[];
  text: string;
  tasksDone: number;
  tasksTotal: number;
  drawing: string | null;
  image: string | null;
  // Hay trazos o pegatinas sobre la hoja
  art: boolean;
}

const MAX_LINES = 8;
const collapse = (value: string | null | undefined) => value?.replace(/\s+/g, " ").trim() ?? "";

function kindOf(element: Element): PreviewKind {
  if (element.closest("li[data-type='taskItem']")) return "task";
  if (/^H[1-6]$/.test(element.tagName)) return "heading";
  if (element.tagName === "PRE") return "code";
  if (element.closest("li")) return "bullet";
  if (element.closest("blockquote, aside")) return "quote";
  return "text";
}

function build(note: Note): NotePreview {
  const drawing = /data-drawing="([^"]+)"/.exec(note.content)?.[1] ?? null;
  const image = drawing ? null : /<img[^>]+src="(data:image\/[^"]+)"/.exec(note.content)?.[1] ?? null;
  // Las imágenes en base64 se retiran antes de parsear: solo interesa el texto
  const html = note.content.replace(/src="data:[^"]*"/g, "");
  const root = new DOMParser().parseFromString(html, "text/html").body;

  const lines: PreviewLine[] = [];
  const words: string[] = [];
  for (const element of root.querySelectorAll("h1,h2,h3,h4,h5,h6,p,pre")) {
    const text = collapse(element.textContent);
    if (!text) continue;
    words.push(text);
    if (lines.length <= MAX_LINES) {
      const kind = kindOf(element);
      const done = kind === "task" && element.closest("li")?.getAttribute("data-checked") === "true";
      lines.push({ kind, text: text.slice(0, 160), done });
    }
  }

  const tasks = root.querySelectorAll("li[data-type='taskItem']");
  const tasksDone = root.querySelectorAll("li[data-type='taskItem'][data-checked='true']").length;
  const ownTitle = note.title.trim();
  // Sin título propio, la primera línea hace de título y no se repite en el cuerpo
  const borrowed = ownTitle ? undefined : lines.shift()?.text;

  return {
    title: ownTitle || borrowed || "Sin título",
    lines: lines.slice(0, MAX_LINES),
    text: words.join(" "),
    tasksDone,
    tasksTotal: tasks.length,
    drawing,
    image,
    art: hasArt(note.layers),
  };
}

// Una entrada por nota: solo se recalcula si cambian el título, el contenido o las capas
const cache = new Map<string, { title: string; content: string; layers: readonly NoteLayer[]; preview: NotePreview }>();

export function previewOf(note: Note): NotePreview {
  const hit = cache.get(note.id);
  if (hit && hit.title === note.title && hit.content === note.content && hit.layers === note.layers) return hit.preview;
  const preview = build(note);
  cache.set(note.id, { title: note.title, content: note.content, layers: note.layers, preview });
  return preview;
}

export const forgetPreview = (id: string) => void cache.delete(id);
