import { memo } from "react";
import { drawingBox, parseStrokes, strokeColor, strokeOpacity, strokePath } from "../../core/drawing";

export const DrawingView = memo(function DrawingView({ data }: { data: string }) {
  const strokes = parseStrokes(data);
  if (strokes.length === 0) return null;
  const box = drawingBox(strokes);
  return (
    <svg className="drawing-thumb" viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} aria-hidden="true">
      {strokes.map((stroke, index) => (
        <path key={index} d={strokePath(stroke.points)} strokeWidth={stroke.width} style={{ stroke: strokeColor(stroke.ink), opacity: strokeOpacity(stroke) }} />
      ))}
    </svg>
  );
});
