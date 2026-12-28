import { Trash2 } from "lucide-react";
import { layerName, removeLayer, type NoteLayer } from "../../core/layers";
import { LAYER_MOVES, canMove, shiftLayer } from "./layerMoves";

interface LayerBarProps { layers: readonly NoteLayer[]; selected: string; onSelect: (id: string) => void; onCommit: (layers: NoteLayer[]) => void }

// Orden de la capa elegida, a mano sobre la hoja y sin abrir el panel
export function LayerBar({ layers, selected, onSelect, onCommit }: LayerBarProps) {
  const layer = layers.find(({ id }) => id === selected);
  if (!layer || layer.kind === "text") return null;
  return (
    <div className="toolbar layer-bar" role="toolbar" aria-label={`Orden de ${layerName(layer)}`}>
      <div className="tool-set">
        {LAYER_MOVES.map(({ move, label, Icon }) => (
          <button key={move} type="button" className="tool" disabled={!canMove(layers, selected, move)} onClick={() => onCommit(shiftLayer(layers, selected, move))} aria-label={label} data-tip={label}><Icon size={17} /></button>
        ))}
      </div>
      <div className="tool-set">
        <button type="button" className="tool" onClick={() => { onCommit(removeLayer(layers, selected)); onSelect(""); }} aria-label={`Quitar ${layerName(layer)}`} data-tip="Quitar (Supr)"><Trash2 size={16} /></button>
      </div>
    </div>
  );
}
