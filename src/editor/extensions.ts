import type { Extensions } from "@tiptap/core";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import Underline from "@tiptap/extension-underline";
import StarterKit from "@tiptap/starter-kit";
import { Column, Columns } from "./columns";
import { Badge, BlockVariants, Callout, Sticker } from "./decorations";
import { Drawing, type DrawingOptions } from "./Drawing";
import { FontStyle } from "./FontStyle";
import { TaskStrike } from "./TaskStrike";

export function createExtensions(options: DrawingOptions): Extensions {
  return [
    StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
    Underline,
    Highlight.configure({ multicolor: true }),
    TextStyle,
    Color,
    FontStyle,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TaskStrike,
    Image.configure({ allowBase64: true }),
    Placeholder.configure({ placeholder: "Escribe aquí, o / para insertar" }),
    Callout,
    BlockVariants,
    Sticker,
    Badge,
    Columns,
    Column,
    Drawing.configure(options),
  ];
}
