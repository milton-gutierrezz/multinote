import { memo, useMemo, type PointerEvent } from "react";
import { strokeColor, strokePath, type Stroke } from "../../core/drawing";
import { LAYER_WIDTH, artBox, parseInk, type InkLayer, type NoteLayer, type StickerLayer } from "../../core/layers";
import { StickerArt } from "./StickerArt";

export const stickerTransform = ({ x, y, size, angle }: StickerLayer) => `translate(${x} ${y}) rotate(${angle}) scale(${size / 100}) translate(-50 -50)`;

// Cerdas del pincel: desvío respecto al centro, grosor y cortes, en proporción al grosor del trazo
const BRISTLES = [[-0.34, 0.07, "3.1 0.5 1.7 0.9"], [-0.08, 0.05, "2.3 1.2 4.1 0.4"], [0.24, 0.08, "3.7 0.7 1.2 0.3"]] as const;

// Lápiz: una línea limpia. Pincel: marcador translúcido con un lado más cargado y la veta de las cerdas.
export const StrokeArt = memo(function StrokeArt({ stroke }: { stroke: Stroke }) {
  const path = strokePath(stroke.points);
  const color = strokeColor(stroke.ink);
  if (!stroke.marker) return <path d={path} strokeWidth={stroke.width} style={{ stroke: color }} />;
  const shift = stroke.width * 0.2;
  return (
    <g style={{ stroke: color }}>
      <path d={path} strokeWidth={stroke.width} opacity={0.3} />
      <path d={path} strokeWidth={stroke.width * 0.46} opacity={0.2} transform={`translate(${-shift} ${shift})`} />
      {BRISTLES.map(([offset, width, cuts]) => (
        <path key={offset} d={path} strokeWidth={stroke.width * width} strokeDasharray={cuts.split(" ").map((cut) => Number(cut) * stroke.width).join(" ")} style={{ strokeLinecap: "butt" }} opacity={0.34} transform={`translate(${offset * stroke.width} ${-offset * stroke.width})`} />
      ))}
    </g>
  );
});

export const InkArt = memo(function InkArt({ layer, faded }: { layer: InkLayer; faded?: ReadonlySet<string> }) {
  const strokes = useMemo(() => parseInk(layer.data), [layer.data]);
  return (
    <g className="ink">
      {strokes.map((stroke, index) => (
        <g key={index} opacity={faded?.has(`${layer.id}:${index}`) ? 0.15 : undefined}><StrokeArt stroke={stroke} /></g>
      ))}
    </g>
  );
});

interface LayerStackProps {
  layers: readonly NoteLayer[];
  faded?: ReadonlySet<string>;
  onStickerDown?: (event: PointerEvent, layer: StickerLayer) => void;
}

// Cada capa es un SVG a la altura (z-index) que marca su puesto en la lista. Al ser vectorial,
// se ve nítida en cualquier pantalla y se escala con la hoja sin medir nada.
export function LayerStack({ layers, faded, onStickerDown }: LayerStackProps) {
  return layers.map((layer, index) => {
    if (layer.kind === "text") return null;
    return (
      <svg key={layer.id} className="layer" viewBox={`0 0 ${LAYER_WIDTH} 100`} style={{ zIndex: index + 1 }} aria-hidden="true">
        {layer.kind === "ink" ? <InkArt layer={layer} faded={faded} /> : (
          <g className={onStickerDown ? "layer-sticker" : undefined} transform={stickerTransform(layer)} onPointerDown={onStickerDown && ((event) => onStickerDown(event, layer))}>
            <StickerArt shape={layer.shape} />
          </g>
        )}
      </svg>
    );
  });
}

export const textDepth = (layers: readonly NoteLayer[]) => layers.findIndex((layer) => layer.kind === "text") + 1;

// Muestra para la miniatura: encuadra solo lo que hay dibujado
export const ArtThumb = memo(function ArtThumb({ layers }: { layers: readonly NoteLayer[] }) {
  const box = artBox(layers);
  if (!box) return null;
  return (
    <svg className="drawing-thumb" viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} aria-hidden="true">
      {layers.map((layer) => {
        if (layer.kind === "text") return null;
        return layer.kind === "ink"
          ? <InkArt key={layer.id} layer={layer} />
          : <g key={layer.id} transform={stickerTransform(layer)}><StickerArt shape={layer.shape} /></g>;
      })}
    </svg>
  );
});
