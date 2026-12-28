import { useState, type FormEvent } from "react";
import { Copy, Palette, Square, SquareCheck, Trash2 } from "lucide-react";
import { MIN_CONTRAST, contrastRatio, readableText, resolveStyle } from "../../core/color";
import type { SavedNoteStyle } from "../../core/note";
import { styleStudio } from "../../state/dialogs";
import { store } from "../../state/session";
import { useTheme } from "../../state/theme";
import { showToast } from "../../state/toasts";
import { Dialog } from "../common/Dialog";
import { paperProps } from "../common/paper";
import { StyleControls } from "./StyleControls";

interface StyleStudioProps { draft: SavedNoteStyle; isNew: boolean; onClose: () => void }

// Taller de estilos: crear, editar, duplicar y eliminar, con la hoja a la vista
export function StyleStudio({ draft, isNew, onClose }: StyleStudioProps) {
  const theme = useTheme();
  const [name, setName] = useState(draft.name);
  const [style, setStyle] = useState(draft.style);
  const paper = paperProps(style, theme);

  // Un estilo se usa de día y de noche: se comprueba con el papel de cada tema
  const samples = (["light", "dark"] as const).map((mode) => {
    const visible = resolveStyle(style, mode);
    return { mode, ratio: contrastRatio(visible.backgroundColor, visible.textColor), paper: paperProps({ ...style, trim: "plain" }, mode) };
  });
  const legible = samples.every(({ ratio }) => ratio >= MIN_CONTRAST);

  const save = async (final: typeof style) => {
    const label = name.trim();
    if (!label || !(await store.saveStyle({ id: draft.id, name: label, style: final }))) return;
    onClose();
    showToast(isNew ? `Estilo “${label}” guardado. Ya tiene su bloc en el tablero.` : `Estilo “${label}” actualizado`);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save(legible ? style : { ...style, textColor: readableText(style.backgroundColor) });
  };

  const duplicate = () => styleStudio.set({ draft: { id: crypto.randomUUID(), name: `${name.trim() || "Estilo"} (copia)`, style: { ...style } }, isNew: true });

  const remove = async () => {
    if (!(await store.removeStyle(draft.id))) return;
    onClose();
    showToast("Estilo eliminado", { label: "Deshacer", run: () => void store.saveStyle(draft) });
  };

  return (
    <Dialog title={isNew ? "Nuevo estilo" : "Editar estilo"} className="studio" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="studio-body">
          <div className="studio-stage">
            <div className={`miniatura-sheet ${paper.className}`} style={paper.style}>
              <div className="miniatura-band"><span className="miniatura-kind"><Palette size={14} />{name.trim() || "Tu estilo"}</span></div>
              <div className="miniatura-body">
                <strong className="miniatura-title">Una idea para mañana</strong>
                <span className="miniatura-lines">
                  <span className="preview-line">Así se ve el texto sobre este papel, con su letra y su trama.</span>
                  <span className="preview-line preview-task"><SquareCheck size={14} /><span>Elegir los colores</span></span>
                  <span className="preview-line preview-task"><Square size={14} /><span>Probar la letra</span></span>
                  <span className="preview-line preview-quote"><span>Una cita para recordar</span></span>
                </span>
                <span className="miniatura-meta"><span>Hoy</span><span className="miniatura-tags"><span className="tag">muestra</span></span></span>
              </div>
            </div>
            <div className="studio-themes">
              {samples.map(({ mode, ratio, paper: sample }) => (
                <span key={mode} data-mode={mode}>
                  <span className={`sample-sheet ${sample.className}`} style={sample.style} aria-hidden="true">Aa</span>
                  {mode === "light" ? "En claro" : "En oscuro"}
                  <b data-low={ratio < MIN_CONTRAST || undefined}>{ratio.toLocaleString("es", { maximumFractionDigits: 1 })} a 1{ratio < MIN_CONTRAST ? ", se lee mal" : ", se lee bien"}</b>
                </span>
              ))}
            </div>
            <p className="hint">Las notas que ya usan este estilo conservan su aspecto.</p>
          </div>
          <div className="studio-controls">
            <label className="field"><span>Nombre</span><input value={name} maxLength={28} data-focus onChange={(event) => setName(event.target.value)} placeholder="Por ejemplo, Taller" /></label>
            <StyleControls style={style} theme={theme} onChange={setStyle} />
          </div>
        </div>
        <footer className="modal-footer">
          {!isNew && (
            <div className="modal-footer-start">
              <button type="button" className="button button-quiet" onClick={duplicate}><Copy size={16} />Duplicar</button>
              <button type="button" className="button button-quiet" onClick={() => void remove()}><Trash2 size={16} />Eliminar</button>
            </div>
          )}
          <button type="button" className="button" onClick={onClose}>Cancelar</button>
          {!legible && <button type="button" className="button" disabled={!name.trim()} onClick={() => void save(style)}>Guardar así</button>}
          <button type="submit" className="button button-primary" disabled={!name.trim()}>{legible ? "Guardar estilo" : "Corregir texto y guardar"}</button>
        </footer>
      </form>
    </Dialog>
  );
}
