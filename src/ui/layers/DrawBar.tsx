import type { CSSProperties } from "react";
import { Brush, Check, Eraser, Pencil, Redo2, Undo2 } from "lucide-react";
import { BASE_INK, strokeColor } from "../../core/drawing";
import { INKS } from "../../core/palette";
import type { InkSettings, InkTool } from "./LayerCanvas";
import type { LayerHistory } from "./useLayers";

interface DrawBarProps { settings: InkSettings; history: LayerHistory; onChange: (settings: InkSettings) => void; onClose: () => void }

export const DEFAULT_INK: InkSettings = { tool: "pencil", ink: BASE_INK, pencil: 3, brush: 18 };
const TOOLS = [
  { id: "pencil", label: "Lápiz", Icon: Pencil },
  { id: "brush", label: "Pincel", Icon: Brush },
  { id: "eraser", label: "Borrador", Icon: Eraser },
] as const satisfies ReadonlyArray<{ id: InkTool; label: string; Icon: typeof Pencil }>;
const PALETTE = [{ id: BASE_INK, label: "Color del texto" }, ...INKS];
const WIDTHS = { pencil: [2, 3, 5, 8], brush: [10, 18, 28, 40] };
const WIDTH_LABELS = ["Fino", "Medio", "Grueso", "Muy grueso"];

// Barra de dibujo sobre la hoja: ocupa el sitio de la barra de formato mientras se dibuja
export function DrawBar({ settings, history, onChange, onClose }: DrawBarProps) {
  const { tool, ink } = settings;
  const size = tool === "brush" ? "brush" : "pencil";
  return (
    <div className="toolbar" role="toolbar" aria-label="Dibujo sobre la nota">
      <div className="tool-set" role="group" aria-label="Herramienta">
        {TOOLS.map(({ id, label, Icon }) => (
          <button key={id} type="button" className="tool tool-wide" aria-pressed={tool === id} onClick={() => onChange({ ...settings, tool: id })}><Icon size={17} />{label}</button>
        ))}
      </div>
      <div className="tool-set tool-inks" role="group" aria-label="Color">
        {PALETTE.map(({ id, label }) => (
          <button key={id} type="button" className="swatch" disabled={tool === "eraser"} style={{ "--swatch": id === BASE_INK ? "var(--text)" : strokeColor(id) } as CSSProperties} aria-label={label} data-tip={label} aria-pressed={ink === id} onClick={() => onChange({ ...settings, ink: id })} />
        ))}
      </div>
      <div className="tool-set" role="group" aria-label="Grosor">
        {WIDTHS[size].map((width, index) => (
          <button key={width} type="button" className="tool" disabled={tool === "eraser"} aria-label={WIDTH_LABELS[index]} data-tip={WIDTH_LABELS[index]} aria-pressed={settings[size] === width} onClick={() => onChange({ ...settings, [size]: width })}>
            <span className="stroke-dot" style={{ width: 4 + index * 4, height: 4 + index * 4 }} />
          </button>
        ))}
      </div>
      <div className="tool-set">
        <button type="button" className="tool" aria-label="Deshacer" data-tip="Deshacer (Ctrl+Z)" disabled={!history.canUndo} onClick={history.undo}><Undo2 size={17} /></button>
        <button type="button" className="tool" aria-label="Rehacer" data-tip="Rehacer (Ctrl+Mayús+Z)" disabled={!history.canRedo} onClick={history.redo}><Redo2 size={17} /></button>
        <button type="button" className="tool tool-wide tool-done" data-tip="Volver al texto (Esc)" onClick={onClose}><Check size={17} />Listo</button>
      </div>
    </div>
  );
}
