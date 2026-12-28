import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ChainedCommands, Editor } from "@tiptap/react";
import { CalendarDays, Code2, Columns2, Heading1, Heading2, Heading3, Lightbulb, List, ListChecks, ListOrdered, Minus, PencilLine, Quote, StickyNote, TextQuote, TriangleAlert, type LucideIcon } from "lucide-react";
import { fold } from "../../core/query";
import { announce } from "../../state/announcer";

interface SlashItem { id: string; label: string; hint: string; words?: string; Icon: LucideIcon; insert: (chain: ChainedCommands) => ChainedCommands }

const longDate = () => new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
const callout = (tone: string) => (chain: ChainedCommands) => chain.insertContent({ type: "callout", attrs: { tone }, content: [{ type: "paragraph" }] });

const ITEMS: readonly SlashItem[] = [
  { id: "titulo", label: "Título", hint: "Encabezado grande", words: "h1 encabezado", Icon: Heading1, insert: (chain) => chain.setHeading({ level: 1 }) },
  { id: "subtitulo", label: "Subtítulo", hint: "Encabezado mediano", words: "h2", Icon: Heading2, insert: (chain) => chain.setHeading({ level: 2 }) },
  { id: "apartado", label: "Apartado", hint: "Encabezado pequeño", words: "h3 seccion", Icon: Heading3, insert: (chain) => chain.setHeading({ level: 3 }) },
  { id: "lista", label: "Lista", hint: "Con puntos", words: "puntos viñetas", Icon: List, insert: (chain) => chain.toggleBulletList() },
  { id: "numeros", label: "Lista numerada", hint: "Pasos en orden", words: "pasos ordenada", Icon: ListOrdered, insert: (chain) => chain.toggleOrderedList() },
  { id: "tareas", label: "Tareas", hint: "Casillas para marcar", words: "checklist casilla pendientes todo", Icon: ListChecks, insert: (chain) => chain.toggleTaskList() },
  { id: "cita", label: "Cita", hint: "Texto de otra persona", words: "blockquote", Icon: Quote, insert: (chain) => chain.toggleBlockquote() },
  { id: "destacada", label: "Cita destacada", hint: "Grande, con comillas", words: "cita grande", Icon: TextQuote, insert: (chain) => chain.insertContent({ type: "blockquote", attrs: { variant: "destacada" }, content: [{ type: "paragraph" }] }) },
  { id: "divisor", label: "Divisor", hint: "Línea de separación", words: "separador linea hr", Icon: Minus, insert: (chain) => chain.insertContent([{ type: "horizontalRule" }, { type: "paragraph" }]) },
  { id: "idea", label: "Idea", hint: "Aviso de color ocre", words: "aviso nota", Icon: Lightbulb, insert: callout("idea") },
  { id: "aviso", label: "Aviso", hint: "Aviso de color coral", words: "alerta atencion", Icon: TriangleAlert, insert: callout("aviso") },
  { id: "clave", label: "Dato clave", hint: "Aviso de color cian", words: "aviso importante", Icon: StickyNote, insert: callout("clave") },
  { id: "columnas", label: "Dos columnas", hint: "Texto en paralelo", Icon: Columns2, insert: (chain) => chain.insertColumns(2) },
  { id: "codigo", label: "Código", hint: "Bloque monoespaciado", words: "pre comando", Icon: Code2, insert: (chain) => chain.toggleCodeBlock() },
  { id: "fecha", label: "Fecha de hoy", hint: "En texto", words: "dia hoy", Icon: CalendarDays, insert: (chain) => chain.insertContent(longDate()) },
  { id: "dibujo", label: "Dibujo", hint: "Dentro del texto", words: "trazo lapiz", Icon: PencilLine, insert: (chain) => chain },
];

interface Match { from: number; to: number; query: string }

// La barra vale al empezar un renglón o tras un espacio, nunca dentro de una dirección o de código
function matchAt(editor: Editor): Match | null {
  const { $from, empty } = editor.state.selection;
  if (!empty || !$from.parent.isTextblock || $from.parent.type.spec.code) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
  const found = /(?:^|\s)\/([\p{L}\d]*)$/u.exec(before);
  if (!found) return null;
  const query = found[1] ?? "";
  return { from: $from.pos - query.length - 1, to: $from.pos, query };
}

function search(query: string, inColumns: boolean): SlashItem[] {
  const word = fold(query);
  const items = ITEMS.filter((item) => !(inColumns && item.id === "columnas"));
  // Primero lo que empieza igual que lo escrito
  const starts = items.filter((item) => item.id.startsWith(word) || fold(item.label).startsWith(word));
  return [...starts, ...items.filter((item) => !starts.includes(item) && fold(`${item.label} ${item.words ?? ""}`).split(" ").some((part) => part.startsWith(word)))];
}

// Comandos rápidos: al escribir "/" en el texto se abre esta lista. El foco no sale del editor.
export function SlashMenu({ editor, onDraw }: { editor: Editor; onDraw: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const [active, setActive] = useState(0);
  // Esc cierra la lista para esa barra, que se queda como texto
  const dismissed = useRef(-1);

  useEffect(() => {
    let open = false;
    const show = (next: Match | null) => { open = next !== null; setMatch(next); };
    const read = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!open && !transaction.docChanged) return;
      const next = matchAt(editor);
      if (!next) dismissed.current = -1;
      show(next && next.from !== dismissed.current ? next : null);
      setActive(0);
    };
    const close = () => show(null);
    editor.on("transaction", read);
    editor.on("blur", close);
    return () => {
      editor.off("transaction", read);
      editor.off("blur", close);
    };
  }, [editor]);

  const items = useMemo(() => (match ? search(match.query, editor.isActive("columns")) : []), [editor, match]);
  const visible = items.length > 0;

  const run = useCallback((item: SlashItem | undefined) => {
    if (!item || !match) return;
    editor.view.focus();
    item.insert(editor.chain().focus().deleteRange({ from: match.from, to: match.to })).run();
    setMatch(null);
    announce(`${item.label}: insertado`);
    if (item.id === "dibujo") onDraw();
  }, [editor, match, onDraw]);

  useEffect(() => {
    if (!visible || !match) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step) setActive((active + step + items.length) % items.length);
      else if (event.key === "Enter" || event.key === "Tab") run(items[active]);
      else if (event.key === "Escape") {
        dismissed.current = match.from;
        setMatch(null);
      } else return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active, items, match, run, visible]);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element || !match) return;
    const caret = editor.view.coordsAtPos(match.from);
    const below = window.innerHeight - caret.bottom - 16;
    const above = caret.top - 16;
    const under = below >= 220 || below >= above;
    element.style.maxHeight = `${Math.min(320, under ? below : above)}px`;
    element.style.left = `${Math.max(8, Math.min(caret.left, window.innerWidth - element.offsetWidth - 8))}px`;
    element.style.top = `${under ? caret.bottom + 6 : caret.top - 6 - element.offsetHeight}px`;
  }, [editor, items, match]);

  // El foco sigue en el texto: la opción activa se anuncia aparte
  const label = items[active]?.label ?? "";
  useEffect(() => {
    if (!label) return;
    announce(label);
    panel.current?.querySelector("[aria-selected='true']")?.scrollIntoView({ block: "nearest" });
  }, [label]);

  if (!visible) return null;
  return createPortal(
    <div ref={panel} className="popover slash-menu" role="listbox" aria-label="Insertar" onMouseDown={(event) => event.preventDefault()}>
      {items.map((item, index) => (
        <div key={item.id} className="menu-item" role="option" aria-selected={index === active} onPointerMove={() => { if (index !== active) setActive(index); }} onClick={() => run(item)}>
          <item.Icon size={16} /><span className="menu-item-label">{item.label}<small>{item.hint}</small></span><kbd>/{item.id}</kbd>
        </div>
      ))}
    </div>,
    document.body,
  );
}
