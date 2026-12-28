import { Node } from "@tiptap/core";
import { Fragment, type Node as DocNode, type ResolvedPos } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: {
      insertColumns: (count: 2 | 3) => ReturnType;
      // Lleva la tarea o el punto actual a la columna vecina
      moveToColumn: (step: -1 | 1) => ReturnType;
      // Deshace las columnas y deja su contenido seguido
      removeColumns: () => ReturnType;
    };
  }
}

function depthOf($pos: ResolvedPos, names: readonly string[]): number {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    if (names.includes($pos.node(depth).type.name)) return depth;
  }
  return 0;
}

export const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-column]" }],
  renderHTML: () => ["div", { "data-column": "" }, 0],
});

export const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "column{2,3}",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-columns]" }],
  renderHTML: () => ["div", { "data-columns": "" }, 0],

  addCommands() {
    return {
      insertColumns: (count) => ({ commands }) =>
        commands.insertContent([
          { type: "columns", content: Array.from({ length: count }, () => ({ type: "column", content: [{ type: "paragraph" }] })) },
          { type: "paragraph" },
        ]),

      moveToColumn: (step) => ({ state, tr, dispatch }) => {
        const { $from } = state.selection;
        const columnDepth = depthOf($from, ["column"]);
        // El elemento más externo dentro de la columna, para mover también sus subtareas
        const itemDepth = columnDepth ? columnDepth + 2 : 0;
        if (!columnDepth || itemDepth > $from.depth) return false;
        const item = $from.node(itemDepth);
        const list = $from.node(itemDepth - 1);
        if (!["taskItem", "listItem"].includes(item.type.name)) return false;

        const columns = $from.node(columnDepth - 1);
        const targetIndex = $from.index(columnDepth - 1) + step;
        if (targetIndex < 0 || targetIndex >= columns.childCount) return false;
        if (!dispatch) return true;

        // Reconstruye el bloque completo: así el cambio es un solo paso al deshacer
        const offset = $from.pos - $from.start(itemDepth);
        const listIndex = $from.index(columnDepth);
        const itemIndex = $from.index(itemDepth - 1);
        const empty = state.schema.nodes.paragraph?.create();
        if (!empty) return false;
        let cursor = 0;
        const start = $from.before(columnDepth - 1);
        const children: DocNode[] = [];
        columns.forEach((child, _position, index) => {
          let next = child;
          if (index === targetIndex - step) {
            const kept: DocNode[] = [];
            list.forEach((entry, _p, i) => { if (i !== itemIndex) kept.push(entry); });
            const parts: DocNode[] = [];
            child.forEach((entry, _p, i) => {
              if (i !== listIndex) parts.push(entry);
              else if (kept.length) parts.push(list.copy(Fragment.from(kept)));
            });
            next = child.copy(Fragment.from(parts.length ? parts : [empty]));
          } else if (index === targetIndex) {
            const parts: DocNode[] = [];
            child.forEach((entry) => parts.push(entry));
            const at = parts.map((entry) => entry.type.name).lastIndexOf(list.type.name);
            const target = parts[at];
            // Una lista con una sola tarea vacía se sustituye en vez de dejar el hueco
            const blank = target?.childCount === 1 && target.textContent === "";
            if (target) parts[at] = target.copy(blank ? Fragment.from(item) : target.content.addToEnd(item));
            else parts.push(list.copy(Fragment.from(item)));
            next = child.copy(Fragment.from(parts));

            const position = target ? at : parts.length - 1;
            const before = parts.slice(0, position).reduce((size, entry) => size + entry.nodeSize, 0);
            const inside = (parts[position]?.nodeSize ?? 2) - 1 - item.nodeSize;
            const previous = children.reduce((size, entry) => size + entry.nodeSize, 0);
            cursor = start + 1 + previous + 1 + before + inside + 1 + offset;
          }
          children.push(next);
        });
        tr.replaceWith(start, start + columns.nodeSize, columns.copy(Fragment.from(children)));
        tr.setSelection(TextSelection.near(tr.doc.resolve(cursor)));
        dispatch(tr.scrollIntoView());
        return true;
      },

      removeColumns: () => ({ state, tr, dispatch }) => {
        const { $from } = state.selection;
        const depth = depthOf($from, ["columns"]);
        if (!depth) return false;
        const node = $from.node(depth);
        const content: DocNode[] = [];
        node.forEach((column) => column.forEach((child) => content.push(child)));
        const start = $from.before(depth);
        dispatch?.(tr.replaceWith(start, start + node.nodeSize, content));
        return true;
      },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Alt-ArrowLeft": () => this.editor.commands.moveToColumn(-1),
      "Alt-ArrowRight": () => this.editor.commands.moveToColumn(1),
    };
  },
});
