import { memo, useState } from "react";
import { ChevronDown, Pencil, Plus } from "lucide-react";
import type { Theme } from "../../core/color";
import { DEFAULT_NOTE_STYLE, type NoteStyle, type SavedNoteStyle } from "../../core/note";
import { NOTE_TEMPLATES } from "../../core/templates";
import { styleStudio } from "../../state/dialogs";
import { paperProps, templateIcon } from "../common/paper";

interface TemplatePadsProps {
  theme: Theme;
  styles: readonly SavedNoteStyle[];
  morphKey: string;
  onTemplate: (id: string) => void;
  onStyle: (style: SavedNoteStyle) => void;
}

// Una fila en la ventana habitual; el resto de plantillas, a un clic
const FEATURED = 8;

// Blocs de papel: cada plantilla y cada estilo propio es un taco del que se arranca una hoja
export const TemplatePads = memo(function TemplatePads({ theme, styles, morphKey, onTemplate, onStyle }: TemplatePadsProps) {
  const [expanded, setExpanded] = useState(false);
  const pad = (key: string, name: string, hint: string, style: NoteStyle, icon: string, create: () => void) => {
    const paper = paperProps({ ...style, trim: "plain" }, theme);
    const Icon = templateIcon(icon);
    return (
      <button type="button" className="pad" onClick={create} data-tip={hint} aria-label={`Crear nota: ${name}`}>
        <span className={`pad-stack ${paper.className}`} style={paper.style}>
          <span className="pad-sheet" style={{ viewTransitionName: morphKey === key ? "note-sheet" : undefined }}><Icon size={18} /></span>
        </span>
        <span className="pad-name">{name}</span>
      </button>
    );
  };

  return (
    <section className="pads" aria-label="Crear desde plantilla">
      {NOTE_TEMPLATES.slice(0, expanded ? undefined : FEATURED).map((template) => (
        <div className="pad-slot" key={template.id}>
          {pad(template.id, template.name, template.description, template.style, template.id, () => onTemplate(template.id))}
        </div>
      ))}
      {styles.map((saved) => (
        <div className="pad-slot" key={saved.id}>
          {pad(saved.id, saved.name, "Tu estilo propio", saved.style, "custom", () => onStyle(saved))}
          <button type="button" className="pad-edit" aria-label={`Editar estilo ${saved.name}`} data-tip="Editar estilo" onClick={() => styleStudio.set({ draft: saved, isNew: false })}><Pencil size={13} /></button>
        </div>
      ))}
      <div className="pad-slot">
        <button type="button" className="pad" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <span className="pad-stack pad-blank"><ChevronDown size={20} className="chevron" /></span>
          <span className="pad-name">{expanded ? "Ver menos" : "Más plantillas"}</span>
        </button>
      </div>
      <div className="pad-slot">
        <button type="button" className="pad" onClick={() => styleStudio.set({ draft: { id: crypto.randomUUID(), name: "", style: { ...DEFAULT_NOTE_STYLE } }, isNew: true })}>
          <span className="pad-stack pad-blank"><Plus size={20} /></span>
          <span className="pad-name">Nuevo estilo</span>
        </button>
      </div>
    </section>
  );
});
