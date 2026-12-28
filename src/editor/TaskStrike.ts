import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export interface TaskCount { done: number; total: number }
interface TaskState extends TaskCount { marks: DecorationSet }

const key = new PluginKey<TaskState>("taskStrike");

// Envuelve el texto de cada tarea en un elemento en línea, para poder trazar el tachado con CSS.
// Es solo decoración: no llega al HTML guardado.
function scan(doc: Node): TaskState {
  const marks: Decoration[] = [];
  let done = 0;
  let total = 0;
  doc.descendants((node, position) => {
    if (node.type.name !== "taskItem") return;
    total += 1;
    if (node.attrs.checked) done += 1;
    const text = node.firstChild;
    if (text?.isTextblock && text.content.size > 0) marks.push(Decoration.inline(position + 2, position + 2 + text.content.size, { class: "task-text" }));
  });
  return { done, total, marks: DecorationSet.create(doc, marks) };
}

export const TaskStrike = Extension.create({
  name: "taskStrike",
  addProseMirrorPlugins: () => [
    new Plugin<TaskState>({
      key,
      state: { init: (_, state) => scan(state.doc), apply: (change, value) => (change.docChanged ? scan(change.doc) : value) },
      props: { decorations: (state) => key.getState(state)?.marks },
    }),
  ],
});

export const countTasks = (state: EditorState): TaskCount => key.getState(state) ?? { done: 0, total: 0 };
