import { Plus, Trash2, Type, X } from "lucide-react";
import { drawingBox } from "../../core/drawing";
import { TEXT_LAYER_ID, layerName, parseInk, removeLayer, type NoteLayer } from "../../core/layers";
import { InkArt } from "./LayerArt";
import { LAYER_MOVES, canMove, shiftLayer } from "./layerMoves";
import { StickerArt } from "./StickerArt";

interface LayersPanelProps {
  layers: readonly NoteLayer[];
  selected: string;
  paper: { className: string; style: React.CSSProperties };
  onSelect: (id: string) => void;
  onCommit: (layers: NoteLayer[]) => void;
  onDraw: () => void;
  onClose: () => void;
}

function Thumb({ layer }: { layer: NoteLayer }) {
  if (layer.kind === "text") return <Type size={17} />;
  if (layer.kind === "sticker") return <svg viewBox="-6 -6 112 112"><StickerArt shape={layer.shape} /></svg>;
  const box = drawingBox(parseInk(layer.data));
  return <svg viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}><InkArt layer={layer} /></svg>;
}

// Orden de capas: la primera de la lista es la que está más cerca del ojo
export function LayersPanel({ layers, selected, paper, onSelect, onCommit, onDraw, onClose }: LayersPanelProps) {
  const text = layers.findIndex((layer) => layer.id === TEXT_LAYER_ID);
  const active = layers.find((layer) => layer.id === selected);

  return (
    <aside className="layers-panel" aria-label="Orden de capas">
      <header>
        <h2>Orden de capas</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar capas"><X size={16} /></button>
      </header>
      <div className="layer-moves" role="group" aria-label="Mover la capa elegida">
        {LAYER_MOVES.map(({ move, label, Icon }) => (
          <button key={move} type="button" disabled={!canMove(layers, selected, move)} onClick={() => onCommit(shiftLayer(layers, selected, move))}><Icon size={14} />{label}</button>
        ))}
      </div>
      <ol className="layer-list">
        {[...layers].reverse().map((layer, index) => {
          const depth = layers.length - 1 - index;
          return (
            <li key={layer.id} data-active={layer.id === selected || undefined}>
              <button type="button" className="layer-row" aria-pressed={layer.id === selected} onClick={() => onSelect(layer.id === selected ? "" : layer.id)}>
                <span className={`layer-thumb ${paper.className}`} style={paper.style}><Thumb layer={layer} /></span>
                <span>{index + 1}. {layerName(layer)}<small>{layer.kind === "text" ? "Contenido de la nota" : depth > text ? "Por encima del texto" : "Por debajo del texto"}</small></span>
              </button>
              {layer.kind !== "text" && (
                <button type="button" className="icon-button" aria-label={`Quitar ${layerName(layer)}`} data-tip="Quitar capa" onClick={() => { onCommit(removeLayer(layers, layer.id)); if (layer.id === selected) onSelect(""); }}><Trash2 size={15} /></button>
              )}
            </li>
          );
        })}
      </ol>
      <p className="hint">{layers.length === 1 ? "Dibuja o añade pegatinas y aparecerán aquí." : "El papel queda siempre al fondo."}</p>
      <button type="button" className="button button-wide" onClick={onDraw}><Plus size={15} />{active?.kind === "ink" ? "Seguir en esta capa" : "Dibujar en una capa nueva"}</button>
    </aside>
  );
}
