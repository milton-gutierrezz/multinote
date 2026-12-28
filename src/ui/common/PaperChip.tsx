import { resolveStyle, type Theme } from "../../core/color";
import type { NoteStyle } from "../../core/note";

// Muestra mínima del papel de una nota, para listas y pestañas
export function PaperChip({ style, theme }: { style: NoteStyle; theme: Theme }) {
  const { backgroundColor, accentColor } = resolveStyle(style, theme);
  return <span className="note-row-chip" style={{ background: `linear-gradient(${accentColor} 0 32%, ${backgroundColor} 32%)` }} />;
}
