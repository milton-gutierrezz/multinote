import type { CSSProperties } from "react";
import { BookMarked, BookOpen, CalendarDays, ChefHat, Clock3, Code2, Columns2, Feather, FileText, Kanban, ListChecks, Palette, StickyNote, Target, TextQuote, Users, type LucideIcon } from "lucide-react";
import { isDarkPaper, resolveStyle, type Theme } from "../../core/color";
import type { NoteStyle } from "../../core/note";

const ICONS: Record<string, LucideIcon> = {
  classic: FileText, warm: StickyNote, study: BookOpen, checklist: ListChecks, kanban: Kanban, log: Clock3, summary: TextQuote, code: Code2, diary: Feather,
  meeting: Users, project: Target, week: CalendarDays, cornell: Columns2, reading: BookMarked, recipe: ChefHat,
};

export const templateIcon = (id: string): LucideIcon => ICONS[id] ?? Palette;

// Traduce un estilo de nota a clases y variables CSS. Miniatura, bloc y hoja usan la misma función.
export function paperProps(style: NoteStyle, theme: Theme): { className: string; style: CSSProperties } {
  const paper = resolveStyle(style, theme);
  const ink = isDarkPaper(paper.backgroundColor) ? "paper-dark" : "paper-light";
  return {
    className: `paper ${ink} texture-${paper.texture} heading-${paper.heading} trim-${paper.trim} font-${paper.font}`,
    style: {
      "--paper": paper.backgroundColor,
      "--paper-accent": paper.accentColor,
      "--paper-text": paper.textColor,
    } as CSSProperties,
  };
}
