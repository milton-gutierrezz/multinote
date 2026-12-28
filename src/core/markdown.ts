import type { Note } from "./note";
import { previewOf } from "./preview";

// HTML del editor a Markdown. Lo que no existe en Markdown se conserva como texto legible.
const TONES: Record<string, string> = { idea: "Idea", aviso: "Aviso", clave: "Dato clave" };
const escapeText = (value: string) => value.replace(/\s+/g, " ").replace(/([\\`*_[\]<>])/g, "\\$1");

function wrap(value: string, mark: string): string {
  const [, before = "", core = "", after = ""] = /^(\s*)([\s\S]*?)(\s*)$/.exec(value) ?? [];
  return core ? `${before}${mark}${core}${mark}${after}` : value;
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return escapeText(node.textContent ?? "");
  if (!(node instanceof Element)) return "";
  const text = () => [...node.childNodes].map(inline).join("");
  if (node.hasAttribute("data-badge")) return `**[${node.textContent ?? ""}]**`;
  if (node.hasAttribute("data-sticker")) return "";
  switch (node.tagName) {
    case "STRONG": case "B": return wrap(text(), "**");
    case "EM": case "I": return wrap(text(), "*");
    case "S": case "DEL": return wrap(text(), "~~");
    case "MARK": return wrap(text(), "==");
    case "CODE": return `\`${node.textContent ?? ""}\``;
    case "BR": return "  \n";
    default: return text();
  }
}

const indent = (value: string, prefix: string) => value.split("\n").map((line) => (line ? prefix + line : line)).join("\n");
const quote = (value: string) => value.split("\n").map((line) => (line ? `> ${line}` : ">")).join("\n");

function list(element: Element): string {
  return [...element.children].map((item, index) => {
    const checked = item.getAttribute("data-checked");
    const marker = checked !== null ? `- [${checked === "true" ? "x" : " "}] ` : element.tagName === "OL" ? `${index + 1}. ` : "- ";
    // Las tareas envuelven su contenido en un div
    const body = blocks(item.querySelector(":scope > div") ?? item, "\n");
    return marker + indent(body, "  ").trimStart();
  }).join("\n");
}

function block(element: Element): string {
  const heading = /^H([1-6])$/.exec(element.tagName);
  if (heading) return `${"#".repeat(Number(heading[1]) + 1)} ${inline(element).trim()}`;
  switch (element.tagName) {
    case "UL": case "OL": return list(element);
    case "PRE": return `\`\`\`\n${element.textContent ?? ""}\n\`\`\``;
    case "BLOCKQUOTE": return quote(blocks(element));
    case "ASIDE": return quote(`**${TONES[element.getAttribute("data-callout") ?? ""] ?? "Nota"}:** ${blocks(element)}`);
    case "HR": return "---";
    case "FIGURE": return "*[Dibujo]*";
    case "IMG": return "*[Imagen]*";
    case "DIV": return blocks(element);
    default: return inline(element).trim();
  }
}

const blocks = (parent: Element, separator = "\n\n") => [...parent.children].filter((child) => child.tagName !== "LABEL").map(block).filter(Boolean).join(separator);

export function noteToMarkdown(note: Note): string {
  const root = new DOMParser().parseFromString(note.content, "text/html").body;
  const title = note.title.trim() || previewOf(note).title;
  const tags = note.tags.map((tag) => `#${tag.replace(/\s+/g, "-")}`).join(" ");
  return `${[`# ${escapeText(title)}`, tags, blocks(root)].filter(Boolean).join("\n\n")}\n`;
}

export const notesToMarkdown = (notes: readonly Note[]) => notes.map(noteToMarkdown).join("\n---\n\n");
