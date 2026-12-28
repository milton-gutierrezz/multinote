import { useMemo, useState } from "react";
import { Archive, ArchiveRestore, ArrowLeft, BookCopy, Copy, FilePlus2, Lock, LockOpen, MoreHorizontal, PaintRoller, Palette, Pin, Pipette, Share2, Trash2 } from "lucide-react";
import { indexNotes, pagesOf } from "../../core/groups";
import { sectionOf, type NoteStyle } from "../../core/note";
import { store } from "../../state/session";
import { useObservable } from "../../state/observable";
import { copiedStyle, copyStyle, pasteStyle } from "../../state/styleClipboard";
import { useTheme } from "../../state/theme";
import type { NoteActions } from "../board/Miniatura";
import { ExportItems } from "../common/ExportItems";
import { MenuItem, Popover } from "../common/Menu";
import { ThemeButton } from "../common/ThemeButton";
import { Indice } from "../group/Indice";
import { NoteSheet } from "./NoteSheet";
import { SaveStatus } from "./SaveStatus";
import { StylePanel } from "../style/StylePanel";
import { TaskProgress } from "./TaskProgress";
import { WordCount } from "./WordCount";

export interface EditorViewProps {
  noteId: string;
  // Grupo desde el que se abrió; vacío si es una nota suelta
  from: string;
  actions: NoteActions;
  // Nombre del sitio al que se vuelve: el tablero o el grupo de donde se vino
  backLabel: string;
  onBack: () => void;
  // Pasar a otra página del mismo cuaderno, o crear una
  onPage: (id: string) => void;
  onNewPage: () => void;
}

export function EditorView({ noteId, from, actions, backLabel, onBack, onPage, onNewPage }: EditorViewProps) {
  const notes = useObservable(store.notes);
  const lookup = useMemo(() => indexNotes(notes), [notes]);
  const note = lookup.get(noteId);
  const parent = lookup.get(from);
  const group = parent?.group;
  // Solo un cuaderno tiene Índice; una nota suelta usa todo el ancho
  const pages = useMemo(() => (group?.mode === "stack" ? pagesOf(group, lookup) : []), [group, lookup]);
  const theme = useTheme();
  const [showStyles, setShowStyles] = useState(false);
  const canPaste = useObservable(copiedStyle) !== null;

  if (!note) return null;
  const section = sectionOf(note);
  const editable = section !== "trash" && !note.locked;
  const lockLabel = note.locked ? "Permitir cambios" : "Solo lectura";
  // Lo último escrito puede seguir en el editor: se recoge antes de exportar
  const latest = () => {
    store.commitDraft(note.id);
    return store.find(note.id) ?? note;
  };

  return (
    <div className="workspace">
      <header className="workspace-bar">
        <button type="button" className="button button-quiet" onClick={onBack} data-tip={`Volver a ${backLabel} (Esc)`}><ArrowLeft size={17} /><span className="button-label back-label">{backLabel}</span></button>
        {group && !parent?.locked && <button type="button" className="icon-button" onClick={onNewPage} aria-label="Nota nueva en el grupo" data-tip="Nota nueva en el grupo"><FilePlus2 size={18} /></button>}
        <div className="workspace-actions">
          <TaskProgress />
          <WordCount noteId={note.id} />
          <SaveStatus noteId={note.id} />
          <button type="button" className="icon-button" aria-pressed={note.pinned} disabled={section !== "board"} onClick={() => actions.pin(note.id)} aria-label={note.pinned ? "Desfijar nota" : "Fijar nota"} data-tip={note.pinned ? "Desfijar nota" : "Fijar nota"}><Pin size={18} /></button>
          <button type="button" className="icon-button lock-button" aria-pressed={note.locked} disabled={section === "trash"} onClick={() => actions.lock(note.id)} aria-label="Solo lectura" data-tip={`${lockLabel} (Ctrl+Mayús+K)`}>{note.locked ? <Lock size={17} /> : <LockOpen size={17} />}</button>
          <button type="button" className="icon-button" aria-pressed={showStyles && editable} disabled={!editable} onClick={() => setShowStyles(!showStyles)} aria-label="Estilo de la nota" data-tip="Estilo de la nota"><Palette size={18} /></button>
          <ThemeButton />
          <Popover label="Compartir" title="Compartir" className="icon-button" align="end" trigger={<Share2 size={18} />}>
            {(close) => <ExportItems note={latest} group={note.group} close={close} />}
          </Popover>
          <Popover label="Más acciones" title="Más acciones" className="icon-button" align="end" trigger={<MoreHorizontal size={18} />}>
            {(close) => (
              <>
                <MenuItem icon={<Copy size={16} />} onSelect={() => { close(); actions.duplicate(note.id); }}>Duplicar</MenuItem>
                {section !== "trash" && <MenuItem icon={note.locked ? <LockOpen size={16} /> : <Lock size={16} />} onSelect={() => { close(); actions.lock(note.id); }}>{lockLabel}</MenuItem>}
                <MenuItem icon={<Pipette size={16} />} onSelect={() => { close(); copyStyle(note.id); }}>Copiar estilo</MenuItem>
                {canPaste && editable && <MenuItem icon={<PaintRoller size={16} />} onSelect={() => { close(); pasteStyle(note.id); }}>Pegar estilo</MenuItem>}
                {section === "board" && !note.group && editable && <MenuItem icon={<BookCopy size={16} />} onSelect={() => { close(); actions.toGroup(note.id); }}>Convertir en grupo</MenuItem>}
                {section === "board" && <MenuItem icon={<Archive size={16} />} onSelect={() => { close(); actions.archive(note.id); }}>Archivar</MenuItem>}
                {section === "archive" && <MenuItem icon={<ArchiveRestore size={16} />} onSelect={() => { close(); actions.restore(note.id); }}>Sacar del archivo</MenuItem>}
                {section !== "trash" && <MenuItem icon={<Trash2 size={16} />} danger onSelect={() => { close(); actions.trash(note.id); }}>Mover a la papelera</MenuItem>}
              </>
            )}
          </Popover>
        </div>
      </header>

      {section !== "board" && (
        <div className="place-banner">
          <span>{section === "archive" ? "Esta nota está en el archivo." : "Esta nota está en la papelera. Restáurala para editarla."}</span>
          <button type="button" onClick={() => actions.restore(note.id)}>{section === "archive" ? "Sacar del archivo" : "Restaurar"}</button>
        </div>
      )}

      {section !== "trash" && note.locked && (
        <div className="place-banner">
          <span>Solo lectura: el texto, las etiquetas, los dibujos y el estilo están protegidos.</span>
          <button type="button" onClick={() => actions.lock(note.id)}>Permitir cambios</button>
        </div>
      )}

      <div className="workspace-body">
        {pages.length > 0 && <Indice groupId={from} locked={parent?.locked === true} pages={pages} currentId={note.id} theme={theme} onSelect={onPage} />}
        <NoteSheet key={note.id} note={note} editable={editable} onBack={onBack} />
        {showStyles && editable && (
          <StylePanel
            templateId={note.templateId}
            style={note.style}
            theme={theme}
            onChange={(style: NoteStyle, templateId) => store.update(note.id, { style, templateId })}
            onClose={() => setShowStyles(false)}
          />
        )}
      </div>
    </div>
  );
}
