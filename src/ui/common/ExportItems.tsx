import { ClipboardCopy, Download, FileImage, FileText, FileType2, Images } from "lucide-react";
import { copyMarkdown, copyCaptura, exportNote, exportCaptura, exportPliego } from "../../app/transfer";
import type { NoteGroup } from "../../core/groups";
import type { Note } from "../../core/note";
import { MenuItem } from "./Menu";

interface ExportItemsProps {
  note: () => Note;
  group: NoteGroup | null;
  // Página a la vista en un cuaderno abierto: es lo que se captura
  page?: () => Note | undefined;
  close: () => void;
}

// Un grupo se comparte entero en un pliego; su captura es la de lo que se ve: la pizarra, la página o la portada
export function ExportItems({ note, group, page, close }: ExportItemsProps) {
  const run = (action: (note: Note) => Promise<void>) => () => { close(); void action(note()); };
  const visible = page?.();
  const capture = (action: (note: Note) => Promise<void>) => () => { close(); void action(visible ?? note()); };
  const subject = visible ? "de la página" : group ? (group.mode === "board" ? "de la pizarra" : "de la portada") : "de la nota";
  return (
    <>
      <MenuItem icon={<Images size={16} />} onSelect={capture(copyCaptura)}>Copiar captura {subject}</MenuItem>
      <MenuItem icon={<FileImage size={16} />} onSelect={capture(exportCaptura)}>Exportar captura (.png)</MenuItem>
      <MenuItem icon={<FileType2 size={16} />} onSelect={run(exportPliego)}>{group ? "Exportar pliego del grupo (.pdf)" : "Exportar pliego (.pdf)"}</MenuItem>
      <MenuItem icon={<ClipboardCopy size={16} />} onSelect={run(copyMarkdown)}>Copiar como Markdown</MenuItem>
      <MenuItem icon={<FileText size={16} />} onSelect={run((item) => exportNote(item, "md"))}>Exportar en Markdown</MenuItem>
      <MenuItem icon={<Download size={16} />} onSelect={run((item) => exportNote(item, "json"))}>Exportar copia (.json)</MenuItem>
    </>
  );
}
