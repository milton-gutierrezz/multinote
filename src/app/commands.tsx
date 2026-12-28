import { useMemo } from "react";
import { Archive, BookCopy, BookOpenText, Download, FileText, Keyboard, LayoutGrid, ListChecks, Lock, LockOpen, Moon, PaintRoller, Palette, PanelLeft, Pin, Pipette, Plus, Redo2, StickyNote, Sun, TextSearch, Trash2, Type, Undo2, X } from "lucide-react";
import { DEFAULT_NOTE_STYLE, sectionOf, type Note, type SavedNoteStyle } from "../core/note";
import { previewOf } from "../core/preview";
import { fold, queryNotes } from "../core/query";
import { NOTE_TEMPLATES } from "../core/templates";
import { VIEW_LABELS, VIEW_ORDER, type BoardView } from "../core/views";
import { explorerOpen, manual, shortcutsOpen, styleStudio } from "../state/dialogs";
import { redoBoard, undoBoard } from "../state/boardHistory";
import { startSelection } from "../state/selection";
import { useObservable } from "../state/observable";
import { store } from "../state/session";
import { copiedStyle, copyStyle, pasteStyle } from "../state/styleClipboard";
import { TEXT_SCALES, setTextScale, toggleDensity, useDensity } from "../state/settings";
import { toggleTheme, useTheme } from "../state/theme";
import { shortDate } from "../ui/common/dates";
import { transition } from "../ui/common/motion";
import { templateIcon } from "../ui/common/paper";
import type { Command } from "../ui/palette/CommandPalette";
import { exportAll } from "./transfer";

interface CommandHandlers {
  open: (id: string) => void;
  create: (templateId: string) => void;
  createStyled: (style: SavedNoteStyle) => void;
  createGroup: () => void;
  showView: (view: BoardView) => void;
  // Nota abierta en el editor; vacío si no hay ninguna
  noteId: string;
  // Grupo abierto; vacío si no hay ninguno
  groupId: string;
  lock: (id: string) => void;
  find: () => void;
  // null en el tablero, que no se cierra ni se fija
  closeTab: (() => void) | null;
  pinTab: (() => void) | null;
}

const VIEW_ICONS = { board: StickyNote, groups: BookCopy, pinned: Pin, archive: Archive, trash: Trash2 };
const RECENT = 5;
const MATCHES = 8;

// Órdenes de la paleta. Con "templates" solo ofrece plantillas y estilos.
export function useCommands(handlers: CommandHandlers, mode: "all" | "templates"): Command[] {
  const styles = useObservable(store.styles);
  const theme = useTheme();
  const density = useDensity();
  const { groupId, noteId } = handlers;
  const locked = useObservable(store.notes, (notes) => notes.find((note) => note.id === (noteId || groupId))?.locked ?? false);
  const onBoard = useObservable(store.notes, (notes) => notes.find((note) => note.id === groupId)?.group?.mode === "board");
  const canPaste = useObservable(copiedStyle) !== null;

  return useMemo(() => {
    const templates: Command[] = [
      ...NOTE_TEMPLATES.map((template) => {
        const Icon = templateIcon(template.id);
        return { id: `template-${template.id}`, group: "Crear nota", label: template.name, hint: template.description, keywords: "nueva plantilla", icon: <Icon size={17} />, run: () => handlers.create(template.id) };
      }),
      ...styles.map((saved) => ({ id: `style-${saved.id}`, group: "Crear nota", label: saved.name, hint: "Tu estilo propio", keywords: "nueva estilo", icon: <Palette size={17} />, run: () => handlers.createStyled(saved) })),
      { id: "new-style", group: "Crear nota", label: "Nuevo estilo", hint: "Diseña tu propio papel", keywords: "crear plantilla", icon: <Plus size={17} />, run: () => styleStudio.set({ draft: { id: crypto.randomUUID(), name: "", style: { ...DEFAULT_NOTE_STYLE } }, isNew: true }) },
    ];
    if (mode === "templates") return templates;

    return [
      ...VIEW_ORDER.map((view) => {
        const Icon = VIEW_ICONS[view];
        return { id: `view-${view}`, group: "Ir a", label: VIEW_LABELS[view], keywords: "vista", icon: <Icon size={17} />, run: () => handlers.showView(view) };
      }),
      { id: "explorer", group: "Ir a", label: "Todas las notas e historial", keys: "Ctrl O", keywords: "explorador lista recientes cajón", icon: <PanelLeft size={17} />, run: () => explorerOpen.set(true) },
      ...(noteId ? [
        { id: "find", group: "Esta nota", label: "Buscar en esta nota", keys: "Ctrl F", keywords: "encontrar texto", icon: <TextSearch size={17} />, run: handlers.find },
        { id: "lock", group: "Esta nota", label: locked ? "Permitir cambios" : "Solo lectura", keys: "Ctrl Mayús K", keywords: "bloquear candado proteger", icon: locked ? <LockOpen size={17} /> : <Lock size={17} />, run: () => handlers.lock(noteId) },
        { id: "copy-style", group: "Esta nota", label: "Copiar estilo", keys: "Ctrl Alt C", keywords: "cuentagotas papel", icon: <Pipette size={17} />, run: () => copyStyle(noteId) },
        ...(canPaste ? [{ id: "paste-style", group: "Esta nota", label: "Pegar estilo", keys: "Ctrl Alt V", keywords: "cuentagotas papel", icon: <PaintRoller size={17} />, run: () => pasteStyle(noteId) }] : []),
      ] : []),
      ...(groupId ? [
        { id: "lock-group", group: "Este grupo", label: locked ? "Permitir cambios" : "Solo lectura", keys: "Ctrl Mayús K", keywords: "bloquear candado proteger", icon: locked ? <LockOpen size={17} /> : <Lock size={17} />, run: () => handlers.lock(groupId) },
        ...(onBoard && !locked ? [
          { id: "undo-board", group: "Este grupo", label: "Deshacer en la pizarra", keys: "Ctrl Z", icon: <Undo2 size={17} />, run: () => void undoBoard(groupId) },
          { id: "redo-board", group: "Este grupo", label: "Rehacer en la pizarra", keys: "Ctrl Mayús Z", icon: <Redo2 size={17} />, run: () => void redoBoard(groupId) },
        ] : []),
      ] : []),
      ...(handlers.closeTab ? [{ id: "close-tab", group: "Pestañas", label: "Cerrar pestaña", keys: "Ctrl W", icon: <X size={17} />, run: handlers.closeTab }] : []),
      ...(handlers.pinTab ? [{ id: "pin-tab", group: "Pestañas", label: "Fijar o soltar pestaña", icon: <Pin size={17} />, run: handlers.pinTab }] : []),
      ...templates,
      { id: "new-group", group: "Grupos", label: "Nuevo grupo", hint: "Cuaderno o pizarra", keywords: "crear cuaderno pizarra esquema mapa", icon: <BookCopy size={17} />, run: handlers.createGroup },
      { id: "select", group: "Grupos", label: "Seleccionar notas", hint: "Para agruparlas o archivarlas", keywords: "agrupar varias múltiple", keys: "Ctrl G", icon: <ListChecks size={17} />, run: () => { handlers.showView("board"); startSelection(); } },
      { id: "theme", group: "Apariencia", label: theme === "dark" ? "Usar modo claro" : "Usar modo oscuro", keywords: "tema", icon: theme === "dark" ? <Sun size={17} /> : <Moon size={17} />, run: () => void transition("theme", toggleTheme) },
      { id: "density", group: "Apariencia", label: density === "studio" ? "Miniaturas limpias" : "Miniaturas de estudio", hint: density === "studio" ? "Compacto, sin adornos" : "Con cintas, clips y dobleces", keywords: "densidad mosaico tarjetas", icon: <LayoutGrid size={17} />, run: () => void transition("theme", toggleDensity) },
      ...TEXT_SCALES.map(({ value, label }) => ({ id: `text-${value}`, group: "Apariencia", label: `Texto ${label.toLocaleLowerCase("es")}`, keywords: "tamaño letra accesibilidad", icon: <Type size={17} />, run: () => setTextScale(value) })),
      { id: "export-json", group: "Datos", label: "Exportar respaldo completo", keywords: "json copia guardar", icon: <Download size={17} />, run: () => void exportAll("json") },
      { id: "export-md", group: "Datos", label: "Exportar notas en Markdown", keywords: "md", icon: <FileText size={17} />, run: () => void exportAll("md") },
      { id: "manual", group: "Ayuda", label: "Manual", keys: "F1", keywords: "ayuda guía cómo funciona", icon: <BookOpenText size={17} />, run: () => manual.set({ focus: true }) },
      { id: "shortcuts", group: "Ayuda", label: "Atajos de teclado", keys: "Ctrl /", keywords: "ayuda", icon: <Keyboard size={17} />, run: () => shortcutsOpen.set(true) },
    ];
  }, [canPaste, density, groupId, handlers, locked, onBoard, mode, noteId, styles, theme]);
}

// Notas para la paleta: busca en el tablero y en el archivo
export function findNoteCommands(query: string, open: (id: string) => void): Command[] {
  const notes = store.notes.get();
  const terms = fold(query).split(/\s+/).filter(Boolean);
  const inTitle = (note: Note) => terms.every((term) => fold(previewOf(note).title).includes(term));
  // Las coincidencias en el título van antes que las del contenido
  const found = [...queryNotes(notes, { search: query }), ...(query ? queryNotes(notes, { section: "archive", search: query }) : [])]
    .sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)));
  return found.slice(0, query ? MATCHES : RECENT).map((note) => {
    const Icon = templateIcon(note.templateId);
    return {
      id: `note-${note.id}`,
      group: query ? "Notas" : "Recientes",
      label: previewOf(note).title,
      hint: sectionOf(note) === "archive" ? "Archivada" : shortDate(note.updatedAt),
      icon: <Icon size={17} />,
      run: () => open(note.id),
    };
  });
}
