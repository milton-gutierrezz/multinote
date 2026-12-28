import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { resolveStyle, type Theme } from "../core/color";
import { boardBounds, groupLabel, indexNotes, isBlank, pagesOf } from "../core/groups";
import { LAYER_WIDTH } from "../core/layers";
import { EMPTY_CONTENT, type Note } from "../core/note";
import { A4, buildPliego, pageSpans, type PliegoMark, type PliegoPage, type Span } from "../core/pliego";
import { previewOf } from "../core/preview";
import { store } from "../state/session";
import { PizarraScene } from "../ui/group/PizarraScene";
import { StaticSheet } from "../ui/sheet/StaticSheet";

// Captura (PNG) y Pliego (PDF). La hoja se dibuja fuera de la vista y se pasa a un SVG con sus
// estilos y tipografías dentro; el propio motor web lo pinta en un lienzo.
const XHTML = "http://www.w3.org/1999/xhtml";
const IMAGE_SCALE = 2;
const PLIEGO_SCALE = 1.75;
// Límites de tamaño de un lienzo en Chromium
const MAX_SIDE = 16_000;
const MAX_AREA = 64_000_000;
// WhatsApp no admite imágenes de más de 16 MB
const MAX_PNG = 15_000_000;
const BOARD_MARGIN = 48;

interface Mounted { element: HTMLElement; width: number; height: number; release: () => void }

async function mount(node: ReactNode, width: string): Promise<Mounted> {
  const host = document.createElement("div");
  host.className = "export-host";
  host.style.width = width;
  host.inert = true;
  document.body.append(host);
  const root = createRoot(host);
  const release = () => {
    root.unmount();
    host.remove();
  };
  try {
    flushSync(() => root.render(node));
    // Leer la altura obliga a pedir las tipografías antes de esperarlas
    void host.offsetHeight;
    await document.fonts.ready;
    await Promise.all([...host.querySelectorAll("img")].map((image) => image.decode().catch(() => undefined)));
    return { element: host, width: host.offsetWidth, height: host.scrollHeight, release };
  } catch (reason) {
    release();
    throw reason;
  }
}

// Recursos incrustados: dentro de un SVG no se puede pedir ningún archivo
const resources = new Map<string, Promise<string>>();

function embed(url: string): Promise<string> {
  const known = resources.get(url);
  if (known) return known;
  const task = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`No se pudo leer ${url}`);
    return response.blob();
  }).then((blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error(`No se pudo leer ${url}`));
    reader.readAsDataURL(blob);
  }));
  resources.set(url, task);
  task.catch(() => resources.delete(url));
  return task;
}

const familyName = (value: string) => value.split(",")[0]?.replace(/["']/g, "").trim().toLowerCase() ?? "";

async function embedUrls(css: string, base: string): Promise<string> {
  const found = [...css.matchAll(/url\((["']?)(?!data:|["'#])([^"')]+)\1\)/g)];
  const pairs = await Promise.all([...new Map(found.map((match) => [match[0], match[2] ?? ""]))].map(async ([source, url]) => [source, await embed(new URL(url, base).href)] as const));
  return pairs.reduce((text, [source, data]) => text.replaceAll(source, `url("${data}")`), css);
}

// El texto original de cada hoja. Al leer cssText se pierden los bordes que mezclan una abreviatura con variables.
async function sourceOf(sheet: CSSStyleSheet): Promise<string> {
  if (!sheet.href) return sheet.ownerNode?.textContent ?? "";
  const response = await fetch(sheet.href);
  if (!response.ok) throw new Error(`No se pudo leer ${sheet.href}`);
  return response.text();
}

// Hojas de estilo de la app, con solo las tipografías que usa este contenido
async function stylesFor(element: HTMLElement): Promise<string> {
  const families = new Set([element, ...element.querySelectorAll("*")].map((item) => familyName(getComputedStyle(item).fontFamily)));
  const parts = [...document.styleSheets].map(async (sheet) => {
    const source = await sourceOf(sheet);
    const used = source.replace(/@font-face\s*\{[^}]*\}/g, (rule) => (families.has(familyName(/font-family:([^;}]+)/.exec(rule)?.[1] ?? "")) ? rule : ""));
    return embedUrls(used, sheet.href ?? document.baseURI);
  });
  return (await Promise.all(parts)).join("\n");
}

const escapeXml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Prepara el contenido una vez y permite pintarlo entero o por franjas, sin depender ya del DOM
type Painter = (scale: number, area?: Span) => Promise<HTMLCanvasElement>;

async function painterFor({ element, width, height }: Mounted, theme: Theme): Promise<Painter> {
  const css = await stylesFor(element);
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute("inert");
  // En línea: el nombre foreignObject se pierde en minúsculas al leer las reglas de la hoja de estilos
  copy.style.position = "static";
  copy.setAttribute("xmlns", XHTML);
  const body = new XMLSerializer().serializeToString(copy);
  const rootSize = getComputedStyle(document.documentElement).fontSize;
  const content = encodeURIComponent(`<style>${escapeXml(css)}</style><foreignObject width="${width}" height="${height}">${body}</foreignObject></svg>`);

  return async (scale, { top, bottom } = { top: 0, bottom: height }) => {
    const tall = bottom - top;
    const ratio = Math.min(scale, MAX_SIDE / Math.max(width, tall), Math.sqrt(MAX_AREA / (width * tall)));
    const outputWidth = Math.round(width * ratio);
    const outputHeight = Math.round(tall * ratio);
    const head = `<svg xmlns="http://www.w3.org/2000/svg" data-theme="${theme}" width="${outputWidth}" height="${outputHeight}" viewBox="0 ${top} ${width} ${tall}" style="font-size:${rootSize}">`;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(head)}${content}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No hay lienzo disponible.");
    context.drawImage(image, 0, 0, outputWidth, outputHeight);
    return canvas;
  };
}

function toBlob(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg", quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo crear la imagen."))), type, quality));
}

async function prepare(node: ReactNode, width: string, theme: Theme): Promise<Painter> {
  const mounted = await mount(node, width);
  try {
    return await painterFor(mounted, theme);
  } finally {
    mounted.release();
  }
}

// PNG listo para enviar: si pesa demasiado, se repite más pequeño
async function pngOf(paint: Painter, scale: number): Promise<Blob> {
  for (let size = scale; ; size *= 0.75) {
    const blob = await toBlob(await paint(size), "image/png");
    if (blob.size <= MAX_PNG || size <= 0.5) return blob;
  }
}

const SHEET_WIDTH = `${LAYER_WIDTH / 16}rem`;

export const capturaNote = async (note: Note, theme: Theme) =>
  pngOf(await prepare(<StaticSheet note={note} theme={theme} />, SHEET_WIDTH, theme), IMAGE_SCALE);

// Pizarra completa, sin controles
function sceneOf(note: Note, theme: Theme): { node: ReactNode; width: number; height: number } | null {
  if (!note.group) return null;
  const pages = pagesOf(note.group, indexNotes(store.notes.get()));
  if (isBlank(note.group, pages)) return null;
  const bounds = boardBounds(pages, note.group);
  const width = bounds.width + BOARD_MARGIN * 2;
  const height = bounds.height + BOARD_MARGIN * 2;
  const node = (
    <div className="pizarra-export" style={{ width, height }}>
      <div className="pizarra-world" style={{ transform: `translate(${BOARD_MARGIN - bounds.x}px, ${BOARD_MARGIN - bounds.y}px)` }}>
        <PizarraScene group={note.group} pages={pages} theme={theme} />
      </div>
    </div>
  );
  return { node, width, height };
}

// Una pizarra pequeña se amplía un poco más para que se lea en el móvil
const boardScale = (width: number) => Math.min(3, Math.max(IMAGE_SCALE, 1280 / width));

export async function capturaPizarra(note: Note, theme: Theme): Promise<Blob> {
  const scene = sceneOf(note, theme);
  if (!scene) return capturaNote(note, theme);
  return pngOf(await prepare(scene.node, `${scene.width}px`, theme), boardScale(scene.width));
}

async function pageFrom(canvas: HTMLCanvasElement, width: number, height: number, ink?: string): Promise<PliegoPage> {
  const jpeg = new Uint8Array(await (await toBlob(canvas, "image/jpeg", 0.92)).arrayBuffer());
  return { jpeg, pixelWidth: canvas.width, pixelHeight: canvas.height, width, height, ...(ink ? { ink } : {}) };
}

// Bloques que no conviene partir entre dos páginas
const BLOCKS = ".sheet-title, .tag-field, .note-content :is(p, h1, h2, h3, li > label, pre, figure, img, hr, blockquote[data-variant='destacada']), .group-index li, .layer-sticker";
const PAGE_MARGIN = 60;
// Altura en la que se repite cada trama: al continuar en otra página, el dibujo del papel encaja
const TEXTURE_PERIOD: Record<Note["style"]["texture"], number> = { solid: 1, lines: 28, grid: 22, dots: 18, aged: 192 };
const HOLES_PERIOD = 32;
const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b));
// Con agujeros en el margen, la repetición debe servir a la vez para ellos y para la trama
function periodOf({ texture, trim }: Note["style"]): number {
  const period = TEXTURE_PERIOD[texture];
  return trim === "holes" ? (period * HOLES_PERIOD) / divisor(period, HOLES_PERIOD) : period;
}

async function sheetPages(note: Note, theme: Theme, children?: ReactNode): Promise<PliegoPage[]> {
  const pageRatio = A4.height / A4.width;
  const mounted = await mount(<StaticSheet note={note} theme={theme}>{children}</StaticSheet>, SHEET_WIDTH);
  const ink = resolveStyle(note.style, theme).textColor;
  let paint: Painter;
  let blocks: Span[];
  let pageHeight: number;
  let total: number;
  try {
    const sheet = mounted.element.querySelector<HTMLElement>(".sheet");
    pageHeight = Math.floor(mounted.width * pageRatio);
    // Las notas cortas llenan la página con su propio papel
    if (sheet && mounted.height <= pageHeight) {
      sheet.style.minHeight = `${pageHeight}px`;
      mounted.height = pageHeight;
    }
    total = mounted.height;
    const top = mounted.element.getBoundingClientRect().top;
    blocks = [...mounted.element.querySelectorAll(BLOCKS)].map((block) => {
      const box = block.getBoundingClientRect();
      return { top: box.top - top, bottom: box.bottom - top };
    });
    paint = await painterFor(mounted, theme);
  } finally {
    mounted.release();
  }

  const spans = pageSpans(blocks, total, pageHeight, PAGE_MARGIN);
  if (spans.length === 1) return [await pageFrom(await paint(PLIEGO_SCALE), A4.width, A4.height, ink)];

  // Papel en blanco para rellenar el final de cada página cortada
  const period = periodOf(note.style);
  const blank: Note = {
    ...note, title: "", tags: [], content: "", layers: [], group: null,
    style: { ...note.style, heading: note.style.heading === "margin" ? "margin" : "none", trim: note.style.trim === "holes" ? "holes" : "plain" },
  };
  const paintPaper = await prepare(<div className="export-blank" style={{ height: pageHeight + period }}><StaticSheet note={blank} theme={theme} /></div>, SHEET_WIDTH, theme);
  const paper = await paintPaper(PLIEGO_SCALE);
  const ratio = paper.width / mounted.width;

  const pages: PliegoPage[] = [];
  // Cada página se pinta aparte: así una nota muy larga conserva la nitidez
  for (const { top, bottom } of spans) {
    const strip = await paint(PLIEGO_SCALE, { top, bottom });
    const page = document.createElement("canvas");
    page.width = paper.width;
    page.height = Math.round(pageHeight * ratio);
    const context = page.getContext("2d");
    if (!context) throw new Error("No hay lienzo disponible.");
    const start = top > 0 ? PAGE_MARGIN : 0;
    context.drawImage(paper, 0, -((((top - start) % period) + period) % period) * ratio);
    const offset = Math.round(start * ratio);
    context.drawImage(strip, 0, offset);
    pages.push(await pageFrom(page, A4.width, A4.height, ink));
  }
  return pages;
}

const isPlainCover = (note: Note) => note.layers.length <= 1 && note.tags.length === 0 && (!note.content || note.content === EMPTY_CONTENT);

// Un cuaderno empieza por su portada con el índice. Una pizarra, por el lienzo completo: la portada solo sale si tiene algo.
export async function pliegoNote(note: Note, theme: Theme, onProgress: (done: number, total: number) => void = () => undefined): Promise<Uint8Array<ArrayBuffer>> {
  const title = previewOf(note).title;
  if (!note.group) return buildPliego(await sheetPages(note, theme), title);

  const { mode } = note.group;
  const members = pagesOf(note.group, indexNotes(store.notes.get()));
  const scene = mode === "board" ? sceneOf(note, theme) : null;
  const board: PliegoPage[] = [];
  if (scene) {
    const paint = await prepare(scene.node, `${scene.width}px`, theme);
    // La página toma la forma de la pizarra, con el lado mayor de un A4
    const fit = A4.height / Math.max(scene.width, scene.height);
    board.push(await pageFrom(await paint(boardScale(scene.width)), Math.round(scene.width * fit), Math.round(scene.height * fit)));
  }
  // De una en una: cada página ocupa decenas de MB mientras se genera
  const sheets: PliegoPage[][] = [];
  for (const page of members) {
    onProgress(sheets.length + 1, members.length);
    sheets.push(await sheetPages(page.note, theme));
  }
  const starts = (first: number) => sheets.map((_, index) => sheets.slice(0, index).reduce((total, sheet) => total + sheet.length, first));

  // El índice lleva el número de página de cada nota, que depende de cuántas ocupe la propia portada
  const coverWith = (length: number) => {
    const first = starts(length + board.length);
    return sheetPages(note, theme, (
      <section className="group-index">
        <h3>{groupLabel(mode)}: {members.length === 1 ? "1 nota" : `${members.length} notas`}</h3>
        <ol>{members.map((page, index) => <li key={page.note.id}><span className="group-index-page">{(first[index] ?? 0) + 1}</span>{previewOf(page.note).title}</li>)}</ol>
      </section>
    ));
  };
  let cover: PliegoPage[] = [];
  if (board.length === 0 || !isPlainCover(note)) {
    cover = await coverWith(1);
    if (cover.length > 1) cover = await coverWith(cover.length);
  }

  const marks: PliegoMark[] = [
    ...(cover.length ? [{ title, page: 0 }] : []),
    ...(board.length ? [{ title: groupLabel(mode), page: cover.length }] : []),
    ...starts(cover.length + board.length).map((page, index) => ({ title: previewOf(members[index]?.note ?? note).title, page })),
  ];
  return buildPliego([...cover, ...board, ...sheets.flat()], title, marks);
}
