import { Node } from "@tiptap/core";
import { drawingBox, parseStrokes, serializeStrokes, strokeColor, strokeOpacity, strokePath } from "../core/drawing";

const SVG = "http://www.w3.org/2000/svg";

export interface DrawingOptions { onEdit: (position: number, data: string) => void }

export function renderDrawing(data: string): SVGSVGElement {
  const strokes = parseStrokes(data);
  const box = drawingBox(strokes);
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);
  svg.setAttribute("width", String(box.width));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Dibujo");
  for (const stroke of strokes) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", strokePath(stroke.points));
    path.setAttribute("stroke-width", String(stroke.width));
    path.style.opacity = String(strokeOpacity(stroke));
    path.style.stroke = strokeColor(stroke.ink);
    svg.append(path);
  }
  return svg;
}

export const Drawing = Node.create<DrawingOptions>({
  name: "drawing",
  group: "block",
  atom: true,
  draggable: true,
  addOptions: () => ({ onEdit: () => undefined }),
  addAttributes() {
    return {
      data: {
        default: "",
        parseHTML: (element) => serializeStrokes(parseStrokes(element.getAttribute("data-drawing") ?? "")),
        renderHTML: ({ data }) => ({ "data-drawing": String(data) }),
      },
    };
  },
  parseHTML: () => [{ tag: "figure[data-drawing]" }],
  renderHTML: ({ HTMLAttributes }) => ["figure", HTMLAttributes],
  addNodeView() {
    return ({ node, getPos }) => {
      let data = String(node.attrs.data);
      const dom = document.createElement("figure");
      dom.className = "drawing-node";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "drawing-node-edit";
      edit.textContent = "Editar dibujo";
      const open = () => {
        const position = typeof getPos === "function" ? getPos() : undefined;
        if (position !== undefined) this.options.onEdit(position, data);
      };
      edit.addEventListener("click", open);
      dom.addEventListener("dblclick", open);
      dom.append(renderDrawing(data), edit);
      return {
        dom,
        stopEvent: (event) => event.target === edit,
        ignoreMutation: () => true,
        update(next) {
          if (next.type.name !== "drawing") return false;
          const nextData = String(next.attrs.data);
          if (nextData !== data) {
            data = nextData;
            dom.firstChild?.replaceWith(renderDrawing(data));
          }
          return true;
        },
      };
    };
  },
});
