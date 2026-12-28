import { TEXT_LAYER } from "./layers";
import { CUSTOM_TEMPLATE_ID, DEFAULT_NOTE_STYLE, EMPTY_CONTENT, type Note, type NoteStyle } from "./note";
import { paperColors } from "./palette";

export interface NoteTemplate {
  id: string;
  name: string;
  description: string;
  // Se evalúa al crear la nota: algunas plantillas llevan la fecha del día
  content: () => string;
  style: NoteStyle;
}

const style = (changes: Partial<NoteStyle>): NoteStyle => ({ ...DEFAULT_NOTE_STYLE, ...changes });
const longDate = () => new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
const capitalize = (value: string) => value.charAt(0).toLocaleUpperCase("es") + value.slice(1);
const task = "<li data-type=\"taskItem\" data-checked=\"false\"><p></p></li>";
const taskList = `<ul data-type="taskList">${task}</ul>`;
const list = "<ul><li><p></p></li></ul>";
const steps = "<ol><li><p></p></li></ol>";
const section = (title: string, body = "<p></p>") => `<h3>${title}</h3>${body}`;
const column = (title: string, body = taskList) => `<div data-column>${section(title, body)}</div>`;
const columns = (...parts: string[]) => `<div data-columns>${parts.join("")}</div>`;
const callout = (tone: "idea" | "aviso" | "clave") => `<aside data-callout="${tone}"><p></p></aside>`;
const bigQuote = "<blockquote data-variant=\"destacada\"><p></p></blockquote>";

// Lunes de la semana en curso
function monday(): string {
  const date = new Date();
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "long" }).format(date);
}

const CLASSIC: NoteTemplate = {
  id: "classic",
  name: "Clásica",
  description: "Una página limpia para cualquier idea",
  content: () => EMPTY_CONTENT,
  style: DEFAULT_NOTE_STYLE,
};

export const NOTE_TEMPLATES: readonly NoteTemplate[] = [
  CLASSIC,
  {
    id: "warm",
    name: "Post-it cálido",
    description: "Una idea rápida, escrita a mano",
    content: () => EMPTY_CONTENT,
    style: style({ ...paperColors("arena"), font: "hand", heading: "none", trim: "fold" }),
  },
  {
    id: "study",
    name: "Apuntes",
    description: "Temas, conceptos y referencias",
    content: () => `<h2>Tema</h2><p></p>${section("Ideas clave", list)}${callout("clave")}${section("Para repasar", taskList)}`,
    style: style({ ...paperColors("marea"), texture: "grid", heading: "margin", trim: "holes" }),
  },
  {
    id: "checklist",
    name: "Checklist",
    description: "Convierte pendientes en tareas",
    content: () => taskList,
    style: style({ ...paperColors("salvia"), texture: "lines" }),
  },
  {
    id: "kanban",
    name: "Kanban",
    description: "Tres columnas para mover tareas",
    content: () => `${columns(column("Por hacer"), column("En curso"), column("Hecho"))}<p></p>`,
    style: style({ ...paperColors("lavanda"), heading: "label", trim: "clip" }),
  },
  {
    id: "meeting",
    name: "Reunión",
    description: "Temas, acuerdos y quién hace qué",
    content: () => `<h2>${capitalize(longDate())}</h2>${section("Asistentes")}${section("Temas", steps)}${section("Acuerdos", callout("clave"))}${section("Tareas", taskList)}`,
    style: style({ ...paperColors("cielo"), texture: "lines", heading: "label" }),
  },
  {
    id: "project",
    name: "Proyecto",
    description: "Objetivo, hitos, recursos y riesgos",
    content: () => `${bigQuote}${section("Hitos", taskList)}${columns(column("Recursos", list), column("Riesgos", list))}${section("Siguiente paso")}`,
    style: style({ ...paperColors("salvia"), heading: "band", trim: "clip" }),
  },
  {
    id: "log",
    name: "Bitácora",
    description: "Registro del día por momentos",
    content: () => `<h2>${capitalize(longDate())}</h2><h3>Mañana</h3><p></p><h3>Tarde</h3><p></p><hr data-variant="puntos"><h3>Para mañana</h3>${taskList}`,
    style: style({ ...paperColors("mostaza"), font: "serif", texture: "aged", heading: "margin" }),
  },
  {
    id: "week",
    name: "Semana",
    description: "Siete días a la vista con sus tareas",
    content: () => `<h2>Semana del ${monday()}</h2>${callout("idea")}${columns(column("Lunes"), column("Martes"), column("Miércoles"))}${columns(column("Jueves"), column("Viernes"), column("Fin de semana"))}<p></p>`,
    style: style({ ...paperColors("marea"), texture: "dots" }),
  },
  {
    id: "summary",
    name: "Resumen",
    description: "La idea central, los puntos y qué sigue",
    content: () => "<blockquote data-variant=\"destacada\"><p></p></blockquote><h3>Puntos clave</h3><ul><li><p></p></li></ul><aside data-callout=\"clave\"><p></p></aside><h3>Qué sigue</h3><p></p>",
    style: style({ ...paperColors("terracota"), heading: "label" }),
  },
  {
    id: "cornell",
    name: "Cornell",
    description: "Preguntas, apuntes y resumen para estudiar",
    content: () => `<h2>Tema</h2>${columns(column("Preguntas", list), column("Apuntes", list))}${section("Resumen", callout("clave"))}`,
    style: style({ ...paperColors("hueso"), texture: "grid", heading: "margin", trim: "holes" }),
  },
  {
    id: "reading",
    name: "Lectura",
    description: "Una cita, tus ideas y con qué te quedas",
    content: () => `${section("Autoría")}${bigQuote}${section("Ideas", list)}<hr data-variant="puntos">${section("Me quedo con", callout("idea"))}`,
    style: style({ ...paperColors("lavanda"), font: "serif", heading: "none", trim: "tape" }),
  },
  {
    id: "diary",
    name: "Diario",
    description: "Un espacio sereno para escribir",
    content: () => `<h2>${capitalize(longDate())}</h2><p></p><hr data-variant="editorial">${section("Algo bueno de hoy")}${section("Mañana quiero")}`,
    style: style({ ...paperColors("rosa"), font: "serif", texture: "aged", heading: "none", trim: "tape" }),
  },
  {
    id: "recipe",
    name: "Receta",
    description: "Ingredientes para marcar y pasos en orden",
    content: () => `${section("Raciones y tiempo")}${columns(column("Ingredientes"), column("Preparación", steps))}${callout("idea")}`,
    style: style({ ...paperColors("arena"), heading: "label", trim: "fold" }),
  },
  {
    id: "code",
    name: "Técnica",
    description: "Fragmentos y notas en monoespaciada",
    content: () => `<h2>Notas técnicas</h2>${section("Contexto")}${section("Comando", "<pre><code></code></pre>")}${section("Resultado")}${callout("aviso")}`,
    style: style({ ...paperColors("cielo"), font: "mono", texture: "dots" }),
  },
];

export function findTemplate(id: string): NoteTemplate | undefined {
  return NOTE_TEMPLATES.find((template) => template.id === id);
}

export function templateName(id: string): string {
  return findTemplate(id)?.name ?? "Estilo propio";
}

// Crea una nota desde una plantilla o, si recibe un estilo, desde un estilo propio
export function createNote(templateId: string, customStyle?: NoteStyle): Note {
  const template = findTemplate(templateId) ?? CLASSIC;
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: "",
    content: customStyle ? EMPTY_CONTENT : template.content(),
    tags: [],
    pinned: false,
    locked: false,
    templateId: customStyle ? CUSTOM_TEMPLATE_ID : template.id,
    style: { ...(customStyle ?? template.style) },
    layers: [TEXT_LAYER],
    group: null,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    deletedAt: null,
  };
}
