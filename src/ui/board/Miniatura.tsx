import { memo, type CSSProperties } from "react";
import { Archive, ArchiveRestore, BookCopy, Copy, Lock, MoreHorizontal, Pin, PinOff, Pipette, Square, SquareCheck, Trash2, Undo2, Ungroup } from "lucide-react";
import type { Theme } from "../../core/color";
import { groupLabel, type GroupPage } from "../../core/groups";
import { titleRowsFor, type CardBox } from "../../core/layout";
import { sectionOf, type Note } from "../../core/note";
import { previewOf, type NotePreview, type PreviewLine } from "../../core/preview";
import { templateName } from "../../core/templates";
import { shortDate } from "../common/dates";
import { ExportItems } from "../common/ExportItems";
import { MenuItem, Popover } from "../common/Menu";
import { paperProps, templateIcon } from "../common/paper";
import { toggleSelected } from "../../state/selection";
import { copyStyle } from "../../state/styleClipboard";
import { DrawingView } from "../drawing/DrawingView";
import { ArtThumb } from "../layers/LayerArt";
import { GroupThumbs } from "./GroupThumbs";

export interface NoteActions {
  // Abre la nota o el grupo; "cover" edita la portada de un grupo
  open: (id: string) => void;
  cover: (id: string) => void;
  toGroup: (id: string) => void;
  ungroup: (id: string) => void;
  pin: (id: string) => void;
  // Alterna entre solo lectura y edición
  lock: (id: string) => void;
  duplicate: (id: string) => void;
  archive: (id: string) => void;
  trash: (id: string) => void;
  restore: (id: string) => void;
  purge: (id: string) => void;
}

interface MiniaturaProps extends CardBox {
  note: Note;
  theme: Theme;
  morph: boolean;
  // Posición en la entrada escalonada; -1 si la miniatura aparece sin animación
  order: number;
  position: number;
  total: number;
  // Solo una miniatura del muro es parada de Tab; el resto se alcanza con las flechas
  reachable: boolean;
  compact: boolean;
  // Notas que reúne, si es un grupo
  pages: GroupPage[] | undefined;
  // null si no se está seleccionando
  selected: boolean | null;
  actions: NoteActions;
}

export function PreviewRow({ line }: { line: PreviewLine }) {
  return (
    <span className={`preview-line preview-${line.kind} ${line.done ? "is-done" : ""}`}>
      {line.kind === "task" && (line.done ? <SquareCheck size={14} /> : <Square size={14} />)}
      <span>{line.text}</span>
    </span>
  );
}

// Dibujo, imagen o capas de la nota: solo cabe una muestra
export function NoteMedia({ note, preview }: { note: Note; preview: NotePreview }) {
  if (preview.drawing) return <span className="miniatura-media"><DrawingView data={preview.drawing} /></span>;
  if (preview.image) return <span className="miniatura-media"><img src={preview.image} alt="" loading="lazy" decoding="async" /></span>;
  return preview.art ? <span className="miniatura-media"><ArtThumb layers={note.layers} /></span> : null;
}

function CardActions({ note, actions, tabIndex }: { note: Note; actions: NoteActions; tabIndex: number }) {
  const section = sectionOf(note);
  if (section === "trash") {
    return (
      <div className="miniatura-actions">
        <button type="button" tabIndex={tabIndex} onClick={() => actions.restore(note.id)} aria-label="Restaurar nota" data-tip="Restaurar"><Undo2 size={15} /></button>
        <button type="button" tabIndex={tabIndex} onClick={() => actions.purge(note.id)} aria-label="Eliminar para siempre" data-tip="Eliminar para siempre"><Trash2 size={15} /></button>
      </div>
    );
  }
  return (
    <div className="miniatura-actions">
      <Popover label="Más acciones" title="Más acciones" align="end" tabIndex={tabIndex} trigger={<MoreHorizontal size={16} />}>
        {(close) => (
          <>
            <MenuItem icon={<Copy size={16} />} onSelect={() => { close(); actions.duplicate(note.id); }}>Duplicar</MenuItem>
            {section === "board" && <MenuItem icon={<Pipette size={16} />} onSelect={() => { close(); copyStyle(note.id, true); }}>Copiar estilo a otras</MenuItem>}
            {section === "board" && !note.locked && (note.group
              ? <MenuItem icon={<Ungroup size={16} />} onSelect={() => { close(); actions.ungroup(note.id); }}>Deshacer grupo</MenuItem>
              : <MenuItem icon={<BookCopy size={16} />} onSelect={() => { close(); actions.toGroup(note.id); }}>Convertir en grupo</MenuItem>)}
            <ExportItems note={() => note} group={note.group} close={close} />
            <MenuItem icon={<Trash2 size={16} />} danger onSelect={() => { close(); actions.trash(note.id); }}>Mover a la papelera</MenuItem>
          </>
        )}
      </Popover>
      {section === "archive" ? (
        <button type="button" tabIndex={tabIndex} onClick={() => actions.restore(note.id)} aria-label="Sacar del archivo" data-tip="Sacar del archivo"><ArchiveRestore size={15} /></button>
      ) : (
        <>
          <button type="button" tabIndex={tabIndex} onClick={() => actions.archive(note.id)} aria-label="Archivar nota" data-tip="Archivar"><Archive size={15} /></button>
          <button
            type="button"
            tabIndex={tabIndex}
            className={note.pinned ? "is-pinned" : ""}
            onClick={() => actions.pin(note.id)}
            aria-label={note.pinned ? "Desfijar nota" : "Fijar nota"}
            data-tip={note.pinned ? "Desfijar" : "Fijar"}
          >
            {note.pinned ? <><Pin size={15} className="pin-on" /><PinOff size={15} className="pin-off" /></> : <Pin size={15} />}
          </button>
        </>
      )}
    </div>
  );
}

// Miniatura: la nota tal como se ve en el tablero
export const Miniatura = memo(function Miniatura({ note, theme, morph, order, position, total, reachable, compact, pages, selected, actions, x, y, width, height, lines }: MiniaturaProps) {
  const preview = previewOf(note);
  const paper = paperProps(note.style, theme);
  const { group } = note;
  const Icon = group ? BookCopy : templateIcon(note.templateId);
  const selecting = selected !== null;
  const tabIndex = reachable ? 0 : -1;
  // Tres etiquetas si son cortas; si no, dos. El resto se cuenta.
  const shown = note.tags.slice(0, 3).join("").length <= Math.floor(width / 13) && !preview.tasksTotal ? 3 : 2;
  const extraTags = note.tags.length - shown;

  return (
    <article className="miniatura" role="listitem" aria-setsize={total} aria-posinset={position} data-note={note.id} data-selected={selected || undefined} data-group={group ? true : undefined} style={{ width, height, transform: `translate(${x}px, ${y}px)` }}>
      <div
        className={`miniatura-sheet ${paper.className} ${order >= 0 ? "is-entering" : ""}`}
        style={{ ...paper.style, "--order": order, viewTransitionName: morph ? "note-sheet" : undefined } as CSSProperties}
      >
        <div className="miniatura-band">
          <span className="miniatura-kind"><Icon size={14} /><span>{group ? groupLabel(group.mode) : templateName(note.templateId)}</span></span>
          {selecting
            ? !group && <input type="checkbox" className="check" tabIndex={-1} aria-hidden="true" checked={selected} readOnly />
            : <CardActions note={note} actions={actions} tabIndex={tabIndex} />}
        </div>
        <div className="miniatura-body">
          {/* El botón nombra la nota y su área se extiende a todo el cuerpo */}
          <button type="button" className="miniatura-open" tabIndex={tabIndex} disabled={selecting && group !== null} aria-pressed={selecting ? selected : undefined} onClick={() => (selecting ? toggleSelected(note.id) : actions.open(note.id))}>
            <strong className="miniatura-title" style={{ WebkitLineClamp: titleRowsFor(preview, compact) }}>{preview.title}</strong>
          </button>
          {group && pages && !compact && <GroupThumbs group={group} pages={pages} theme={theme} />}
          {!group && <NoteMedia note={note} preview={preview} />}
          {!group && <span className="miniatura-lines">{preview.lines.slice(0, lines).map((line, index) => <PreviewRow key={index} line={line} />)}</span>}
          {!group && preview.tasksTotal > 0 && (
            <svg className="miniatura-progress" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
              <rect width="100" height="4" /><rect width={(preview.tasksDone / preview.tasksTotal) * 100} height="4" />
            </svg>
          )}
          <span className="miniatura-meta">
            <time dateTime={note.updatedAt}>{shortDate(note.updatedAt)}</time>
            {note.locked && <Lock size={12} aria-label="Solo lectura" />}
            {pages && <span>{pages.length === 1 ? "1 nota" : `${pages.length} notas`}</span>}
            {!group && preview.tasksTotal > 0 && <span className={preview.tasksDone === preview.tasksTotal ? "is-complete" : ""}>{preview.tasksDone} de {preview.tasksTotal}</span>}
            <span className="miniatura-tags">
              {note.tags.slice(0, shown).map((tag) => <span className="tag" key={tag}>{tag}</span>)}
              {extraTags > 0 && <span className="tag">+{extraTags}</span>}
            </span>
          </span>
        </div>
      </div>
    </article>
  );
});
