import { generateHTML, generateJSON } from "@tiptap/core";
import { renderDrawing } from "./Drawing";
import { createExtensions } from "./extensions";

// Contenido de una nota para leer, sin montar un editor. Pasa por el mismo esquema que el editor,
// así que solo sobreviven los elementos conocidos aunque el HTML venga de un respaldo importado.
const extensions = createExtensions({ onEdit: () => undefined });
const LIMIT = 40;
const cache = new Map<string, string>();

function build(html: string): string {
  const root = new DOMParser().parseFromString(generateHTML(generateJSON(html, extensions), extensions), "text/html").body;
  root.querySelectorAll<HTMLElement>("figure[data-drawing]").forEach((figure) => {
    figure.className = "drawing-node";
    figure.replaceChildren(renderDrawing(figure.dataset.drawing ?? ""));
  });
  root.querySelectorAll("input").forEach((input) => {
    input.setAttribute("disabled", "");
    input.setAttribute("tabindex", "-1");
  });
  // Un párrafo vacío conserva su renglón
  root.querySelectorAll("p:empty").forEach((paragraph) => paragraph.append(document.createElement("br")));
  return root.innerHTML;
}

export function staticContent(html: string): string {
  const hit = cache.get(html);
  if (hit !== undefined) return hit;
  const result = build(html);
  cache.set(html, result);
  const oldest = cache.keys().next().value;
  if (cache.size > LIMIT && oldest !== undefined) cache.delete(oldest);
  return result;
}
