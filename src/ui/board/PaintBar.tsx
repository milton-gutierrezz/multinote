import { useEffect } from "react";
import { Check, Pipette } from "lucide-react";
import { useObservable } from "../../state/observable";
import { copiedStyle, painting, stopPainting } from "../../state/styleClipboard";
import { useTheme } from "../../state/theme";
import { PaperChip } from "../common/PaperChip";

// Barra del cuentagotas: mientras está a la vista, pulsar una nota le pone el estilo copiado
export function PaintBar() {
  const active = useObservable(painting);
  const copied = useObservable(copiedStyle);
  const theme = useTheme();

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open], .popover:not(.is-leaving)")) return;
      event.preventDefault();
      stopPainting();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  if (!active || !copied) return null;
  return (
    <div className="toolbar selection-bar paint-bar" role="toolbar" aria-label="Copiar estilo">
      <Pipette size={17} /><PaperChip style={copied.style} theme={theme} />
      <span className="board-hint" role="status">Pulsa las notas que llevarán este estilo</span>
      <button type="button" className="button button-primary" onClick={stopPainting} data-tip="Terminar (Esc)"><Check size={16} />Listo</button>
    </div>
  );
}
