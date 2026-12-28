import { memo, useMemo, type CSSProperties, type ReactNode } from "react";
import type { Theme } from "../../core/color";
import { artRatio } from "../../core/layers";
import type { Note } from "../../core/note";
import { previewOf } from "../../core/preview";
import { staticContent } from "../../editor/staticContent";
import { paperProps } from "../common/paper";
import { LayerStack, textDepth } from "../layers/LayerArt";

interface StaticSheetProps {
  note: Note;
  theme: Theme;
  // Añadido al final del texto, como el índice de un cuaderno
  children?: ReactNode;
}

// La hoja de una nota, solo para leer: la usan el cuaderno y la exportación
export const StaticSheet = memo(function StaticSheet({ note, theme, children }: StaticSheetProps) {
  const paper = paperProps(note.style, theme);
  const html = useMemo(() => staticContent(note.content), [note.content]);
  const art = useMemo(() => ({ "--art": artRatio(note.layers) }) as CSSProperties, [note.layers]);
  const ownTitle = note.title.trim();
  // Con capas, el título vacío conserva su hueco: los trazos deben caer sobre el mismo renglón que en el editor
  const keepsTitle = ownTitle !== "" || note.layers.length > 1;
  return (
    <div className={`sheet is-static ${paper.className}`} style={paper.style} role="article" aria-label={previewOf(note).title}>
      <div className="sheet-scroll">
        <div className="sheet-page" style={art}>
          <div className="sheet-column" style={{ zIndex: textDepth(note.layers) }}>
            {keepsTitle && <h2 className="sheet-title" aria-hidden={!ownTitle || undefined}>{ownTitle || "\u00a0"}</h2>}
            <div className="tag-field">{note.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>
            <div className="note-content" dangerouslySetInnerHTML={{ __html: html }} />
            {children}
          </div>
          <LayerStack layers={note.layers} />
        </div>
      </div>
    </div>
  );
});
