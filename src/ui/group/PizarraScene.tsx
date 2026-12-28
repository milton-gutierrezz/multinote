import { memo, useId, type ReactNode } from "react";
import type { Theme } from "../../core/color";
import { BOARD_CARD, linkPath, type GroupLink, type GroupPage, type NoteGroup } from "../../core/groups";
import type { Note } from "../../core/note";
import { previewOf } from "../../core/preview";
import { templateName } from "../../core/templates";
import { NoteMedia, PreviewRow } from "../board/Miniatura";
import { paperProps, templateIcon } from "../common/paper";

export const linkKey = ({ from, to }: GroupLink) => `${from}>${to}`;

interface PizarraCardProps { note: Note; theme: Theme; morph?: boolean; children?: ReactNode }

// Nota dentro de la pizarra: tamaño fijo, para que las conexiones se calculen sin medir el DOM
export const PizarraCard = memo(function PizarraCard({ note, theme, morph = false, children }: PizarraCardProps) {
  const preview = previewOf(note);
  const paper = paperProps(note.style, theme);
  const Icon = templateIcon(note.templateId);
  const media = Boolean(preview.drawing || preview.image || preview.art);
  return (
    <div className={`miniatura-sheet pizarra-card ${paper.className}`} style={{ ...paper.style, viewTransitionName: morph ? "note-sheet" : undefined }}>
      <div className="miniatura-band"><span className="miniatura-kind"><Icon size={13} /><span>{templateName(note.templateId)}</span></span>{children}</div>
      <div className="miniatura-body">
        <strong className="miniatura-title">{preview.title}</strong>
        <NoteMedia note={note} preview={preview} />
        <span className="miniatura-lines">{preview.lines.slice(0, media ? 1 : 4).map((line, index) => <PreviewRow key={index} line={line} />)}</span>
      </div>
    </div>
  );
});

interface PizarraLinksProps { pages: readonly GroupPage[]; links: readonly GroupLink[]; selected?: string; onSelect?: (key: string) => void; onRemove?: (link: GroupLink) => void }

export const PizarraLinks = memo(function PizarraLinks({ pages, links, selected, onSelect, onRemove }: PizarraLinksProps) {
  const marker = useId();
  const places = new Map(pages.map((page) => [page.note.id, page]));
  return (
    <svg className="pizarra-links" width="1" height="1" aria-hidden={onSelect ? undefined : true}>
      <defs>
        <marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1.500 1.500L8.500 5l-7 3.500" /></marker>
      </defs>
      {links.map((link) => {
        const from = places.get(link.from);
        const to = places.get(link.to);
        if (!from || !to) return null;
        const path = linkPath(from, to);
        const key = linkKey(link);
        return (
          <g key={key} data-selected={selected === key || undefined}>
            <path className="link-line" d={path} markerEnd={`url(#${marker})`} />
            {onSelect && (
              <path
                className="link-hit"
                d={path}
                tabIndex={0}
                role="button"
                aria-label={`Conexión de ${previewOf(from.note).title} a ${previewOf(to.note).title}. Suprimir para quitarla.`}
                aria-pressed={selected === key}
                onPointerDown={(event) => { event.stopPropagation(); onSelect(key); }}
                onFocus={() => onSelect(key)}
                onKeyDown={(event) => { if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); onRemove?.(link); } }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
});

// Pizarra completa sin interacción, para exportarla
export function PizarraScene({ group, pages, theme }: { group: NoteGroup; pages: readonly GroupPage[]; theme: Theme }) {
  return (
    <>
      {group.frames.map(({ id, title, x, y, width, height }) => (
        <div key={id} className="pizarra-frame" style={{ width, height, transform: `translate(${x}px, ${y}px)` }}>{title && <div className="frame-head"><span className="frame-title">{title}</span></div>}</div>
      ))}
      <PizarraLinks pages={pages} links={group.links} />
      {pages.map(({ note, x, y }) => (
        <div key={note.id} className="pizarra-item" style={{ width: BOARD_CARD.width, height: BOARD_CARD.height, transform: `translate(${x}px, ${y}px)` }}><PizarraCard note={note} theme={theme} /></div>
      ))}
      {group.texts.map(({ id, text, x, y }) => <div key={id} className="pizarra-text" style={{ transform: `translate(${x}px, ${y}px)` }}>{text}</div>)}
    </>
  );
}
