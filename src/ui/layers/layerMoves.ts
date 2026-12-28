import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, BringToFront, SendToBack, type LucideIcon } from "lucide-react";
import { TEXT_LAYER_ID, layerName, moveLayer, type LayerMove, type NoteLayer } from "../../core/layers";
import { announce } from "../../state/announcer";

// Las seis órdenes de capa: las comparten el panel y la barra de la capa elegida
export const LAYER_MOVES: ReadonlyArray<{ move: LayerMove; label: string; Icon: LucideIcon }> = [
  { move: "front", label: "Traer al frente", Icon: ArrowUpToLine },
  { move: "back", label: "Enviar al fondo", Icon: ArrowDownToLine },
  { move: "up", label: "Subir capa", Icon: ArrowUp },
  { move: "down", label: "Bajar capa", Icon: ArrowDown },
  { move: "above", label: "Encima del texto", Icon: BringToFront },
  { move: "below", label: "Debajo del texto", Icon: SendToBack },
];

export function canMove(layers: readonly NoteLayer[], id: string, move: LayerMove): boolean {
  const position = layers.findIndex((layer) => layer.id === id);
  const text = layers.findIndex((layer) => layer.id === TEXT_LAYER_ID);
  if (position < 0) return false;
  if (move === "above") return position < text;
  if (move === "below") return position > text;
  return move === "front" || move === "up" ? position < layers.length - 1 : position > 0;
}

export function shiftLayer(layers: readonly NoteLayer[], id: string, move: LayerMove): NoteLayer[] {
  const next = moveLayer(layers, id, move);
  const place = next.findIndex((layer) => layer.id === id);
  const layer = next[place];
  if (layer) announce(`${layerName(layer)}: capa ${next.length - place} de ${next.length}`);
  return next;
}
