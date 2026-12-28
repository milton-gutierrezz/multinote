import { Extension, Node, mergeAttributes } from "@tiptap/core";

// Elementos decorativos: aviso, cita destacada, separadores, sellos de goma y pegatinas
const known = (options: ReadonlyArray<{ id: string }>, value: string | null, fallback: string) =>
  options.some((option) => option.id === value) ? value : fallback;

export const CALLOUTS = [
  { id: "idea", label: "Idea" },
  { id: "aviso", label: "Aviso" },
  { id: "clave", label: "Dato clave" },
] as const;

export const DIVIDERS = [
  { id: "linea", label: "Línea" },
  { id: "puntos", label: "Puntos" },
  { id: "cinta", label: "Cinta" },
  { id: "costura", label: "Costura" },
  { id: "editorial", label: "Editorial" },
] as const;

export const STICKERS = [
  { id: "estrella", label: "Estrella" },
  { id: "corazon", label: "Corazón" },
  { id: "flecha", label: "Flecha" },
  { id: "visto", label: "Visto" },
  { id: "rayo", label: "Rayo" },
  { id: "bandera", label: "Bandera" },
  { id: "pregunta", label: "Pregunta" },
  { id: "destello", label: "Destello" },
  { id: "sol", label: "Sol" },
  { id: "luna", label: "Luna" },
  { id: "hoja", label: "Hoja" },
  { id: "taza", label: "Taza" },
  { id: "lapiz", label: "Lápiz" },
  { id: "foco", label: "Bombilla" },
  { id: "chincheta", label: "Chincheta" },
  { id: "ojo", label: "Ojo" },
] as const;

export const BADGES = [
  { id: "importante", label: "Importante" },
  { id: "urgente", label: "Urgente" },
  { id: "pendiente", label: "Pendiente" },
  { id: "aprobado", label: "Aprobado" },
  { id: "idea", label: "Idea" },
  { id: "revisar", label: "Revisar" },
] as const;

const variantOf = (type: string, fallback: string, allowed: ReadonlyArray<{ id: string }>) => ({
  types: [type],
  attributes: {
    variant: {
      default: fallback,
      parseHTML: (element: HTMLElement) => known(allowed, element.getAttribute("data-variant"), fallback),
      renderHTML: ({ variant }: Record<string, unknown>) => (variant === fallback ? {} : { "data-variant": String(variant) }),
    },
  },
});

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      tone: {
        default: "idea",
        parseHTML: (element) => known(CALLOUTS, element.getAttribute("data-callout"), "idea"),
        renderHTML: ({ tone }) => ({ "data-callout": String(tone) }),
      },
    };
  },
  parseHTML: () => [{ tag: "aside[data-callout]" }],
  renderHTML: ({ HTMLAttributes }) => ["aside", HTMLAttributes, 0],
});

export const BlockVariants = Extension.create({
  name: "blockVariants",
  addGlobalAttributes: () => [
    variantOf("horizontalRule", "linea", DIVIDERS),
    variantOf("blockquote", "simple", [{ id: "simple" }, { id: "destacada" }]),
  ],
});

export const Badge = Node.create({
  name: "badge",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return {
      kind: {
        default: "importante",
        parseHTML: (element) => known(BADGES, element.getAttribute("data-badge"), "importante"),
        renderHTML: ({ kind }) => ({ "data-badge": String(kind) }),
      },
    };
  },
  parseHTML: () => [{ tag: "span[data-badge]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["span", HTMLAttributes, BADGES.find((badge) => badge.id === node.attrs.kind)?.label ?? "Importante"],
});

export const Sticker = Node.create({
  name: "sticker",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return {
      shape: {
        default: "estrella",
        parseHTML: (element) => known(STICKERS, element.getAttribute("data-sticker"), "estrella"),
        renderHTML: ({ shape }) => ({ "data-sticker": String(shape) }),
      },
    };
  },
  parseHTML: () => [{ tag: "span[data-sticker]" }],
  renderHTML: ({ node, HTMLAttributes }) => {
    const label = STICKERS.find((sticker) => sticker.id === node.attrs.shape)?.label ?? "Sello";
    return ["span", mergeAttributes(HTMLAttributes, { role: "img", "aria-label": label })];
  },
});
