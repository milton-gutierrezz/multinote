import { MIN_CONTRAST, contrastRatio, isDarkPaper, readableText, resolveStyle, type Theme } from "../../core/color";
import type { NoteStyle } from "../../core/note";
import { PAPERS } from "../../core/palette";
import { paperProps } from "../common/paper";

interface StyleControlsProps { style: NoteStyle; theme: Theme; onChange: (style: NoteStyle) => void }
type Choice<K extends keyof NoteStyle> = ReadonlyArray<{ value: NoteStyle[K]; label: string }>;

const FONTS: Choice<"font"> = [{ value: "sans", label: "Sans" }, { value: "serif", label: "Serif" }, { value: "hand", label: "A mano" }, { value: "mono", label: "Mono" }];
const TEXTURES: Choice<"texture"> = [{ value: "solid", label: "Liso" }, { value: "lines", label: "Rayas" }, { value: "grid", label: "Cuadros" }, { value: "dots", label: "Puntos" }, { value: "aged", label: "Añejo" }];
const HEADINGS: Choice<"heading"> = [{ value: "band", label: "Banda" }, { value: "label", label: "Rótulo" }, { value: "margin", label: "Margen" }, { value: "none", label: "Sin nada" }];
const TRIMS: Choice<"trim"> = [{ value: "plain", label: "Sencillo" }, { value: "fold", label: "Doblez" }, { value: "tape", label: "Cinta" }, { value: "clip", label: "Clip" }, { value: "holes", label: "Perforado" }];
const COLOR_FIELDS = [{ key: "backgroundColor", label: "Papel" }, { key: "accentColor", label: "Acento" }, { key: "textColor", label: "Texto" }] as const;

// Mandos de un estilo: los comparten el panel de la nota y el editor de estilos propios
export function StyleControls({ style, theme, onChange }: StyleControlsProps) {
  // Se edita lo que se ve: el papel ya traducido al tema activo
  const visible = resolveStyle(style, theme);
  const contrast = contrastRatio(visible.backgroundColor, visible.textColor);
  const lowContrast = contrast < MIN_CONTRAST;
  const patchColors = (changes: Partial<NoteStyle>) => onChange({ ...visible, ...changes });

  const setColor = (key: (typeof COLOR_FIELDS)[number]["key"], value: string) => {
    const changes: Partial<NoteStyle> = { [key]: value };
    // Un papel oscuro en modo claro (o al revés) es una elección expresa: se deja fijo
    if (key === "backgroundColor" && isDarkPaper(value) !== (theme === "dark")) changes.adaptive = false;
    // Al cambiar el papel, el texto se ajusta solo si dejaría de leerse
    if (key === "backgroundColor" && contrastRatio(value, visible.textColor) < MIN_CONTRAST) changes.textColor = readableText(value);
    patchColors(changes);
  };

  // Cada opción se muestra sobre una muestra del propio papel
  const choices = <K extends "font" | "texture" | "heading" | "trim">(key: K, label: string, options: Choice<K>) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="sample-row">
        {options.map((option) => {
          const paper = paperProps({ ...style, texture: "solid", heading: "none", trim: "plain", [key]: option.value }, theme);
          return (
            <button key={option.value} type="button" className="sample" aria-pressed={style[key] === option.value} onClick={() => onChange({ ...style, [key]: option.value })}>
              <span className={`sample-sheet ${paper.className}`} style={paper.style}>{key === "font" && "Aa"}</span>
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <>
      <fieldset>
        <legend>Paleta</legend>
        <div className="paper-row">
          {PAPERS.map(({ id, name, ...colors }) => {
            const sample = resolveStyle({ ...style, ...colors, adaptive: true }, theme);
            return (
              <button
                key={id}
                type="button"
                className="paper-swatch"
                style={{ background: `linear-gradient(${sample.accentColor} 0 30%, ${sample.backgroundColor} 30%)` }}
                aria-label={name}
                data-tip={name}
                aria-pressed={visible.backgroundColor === sample.backgroundColor}
                onClick={() => onChange({ ...style, ...colors, adaptive: true })}
              />
            );
          })}
        </div>
        <div className="color-row">
          {COLOR_FIELDS.map(({ key, label }) => (
            <label key={key}><input type="color" value={visible[key]} onChange={(event) => setColor(key, event.target.value)} />{label}</label>
          ))}
        </div>
        <p className="contrast-value">Contraste en {theme === "light" ? "claro" : "oscuro"}: {contrast.toLocaleString("es", { maximumFractionDigits: 1 })} a 1{lowContrast ? "" : ", se lee bien"}</p>
        {lowContrast && (
          <p className="contrast-warning" role="alert">
            El texto se lee mal sobre este papel.
            <button type="button" onClick={() => patchColors({ textColor: readableText(visible.backgroundColor) })}>Corregir</button>
          </p>
        )}
      </fieldset>
      {choices("font", "Letra", FONTS)}
      {choices("texture", "Papel", TEXTURES)}
      {choices("heading", "Encabezado", HEADINGS)}
      {choices("trim", "Acabado", TRIMS)}
      <label className="switch-row">
        <span>Adaptar al tema</span>
        <input type="checkbox" role="switch" checked={style.adaptive} onChange={(event) => patchColors({ adaptive: event.target.checked })} />
      </label>
    </>
  );
}
