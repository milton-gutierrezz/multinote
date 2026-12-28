import { Pencil, Save, X } from "lucide-react";
import type { Theme } from "../../core/color";
import { CUSTOM_TEMPLATE_ID, type NoteStyle } from "../../core/note";
import { NOTE_TEMPLATES } from "../../core/templates";
import { styleStudio } from "../../state/dialogs";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { paperProps } from "../common/paper";
import { StyleControls } from "./StyleControls";

interface StylePanelProps {
  templateId: string;
  style: NoteStyle;
  theme: Theme;
  onChange: (style: NoteStyle, templateId: string) => void;
  onClose: () => void;
}

export function StylePanel({ templateId, style, theme, onChange, onClose }: StylePanelProps) {
  const saved = useObservable(store.styles);
  const sheet = (value: NoteStyle) => {
    const paper = paperProps({ ...value, trim: "plain" }, theme);
    return <span className={`sample-sheet ${paper.className}`} style={paper.style} />;
  };

  return (
    <aside className="style-panel" aria-label="Estilo de la nota">
      <header>
        <h2>Estilo de la nota</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar estilos"><X size={17} /></button>
      </header>

      <fieldset>
        <legend>Plantilla</legend>
        <div className="sample-row sample-row-wide">
          {NOTE_TEMPLATES.map((template) => (
            <button key={template.id} type="button" className="sample" aria-pressed={templateId === template.id} onClick={() => onChange({ ...template.style }, template.id)}>
              {sheet(template.style)}{template.name}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Mis estilos</legend>
        {saved.map((item) => (
          <div className="saved-style" key={item.id}>
            <button type="button" onClick={() => onChange({ ...item.style }, CUSTOM_TEMPLATE_ID)}>{sheet(item.style)}{item.name}</button>
            <button type="button" className="icon-button" aria-label={`Editar estilo ${item.name}`} data-tip="Editar estilo" onClick={() => styleStudio.set({ draft: item, isNew: false })}><Pencil size={15} /></button>
          </div>
        ))}
        <button type="button" className="button button-wide" onClick={() => styleStudio.set({ draft: { id: crypto.randomUUID(), name: "", style: { ...style } }, isNew: true })}>
          <Save size={16} />Guardar este estilo
        </button>
      </fieldset>

      <StyleControls style={style} theme={theme} onChange={(next) => onChange(next, CUSTOM_TEMPLATE_ID)} />
    </aside>
  );
}
