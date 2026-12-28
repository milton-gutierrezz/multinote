import type { NoteSection } from "./note";

// Vistas del índice. "Fijadas" y "Grupos" no son lugares: son el tablero filtrado.
export type BoardView = NoteSection | "pinned" | "groups";

export const VIEW_LABELS: Record<BoardView, string> = { board: "Notas", groups: "Grupos", pinned: "Fijadas", archive: "Archivadas", trash: "Papelera" };
export const VIEW_ORDER: readonly BoardView[] = ["board", "groups", "pinned", "archive", "trash"];
export const sectionOfView = (view: BoardView): NoteSection => (view === "pinned" || view === "groups" ? "board" : view);
