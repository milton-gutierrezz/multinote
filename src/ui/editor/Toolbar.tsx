import { type CSSProperties, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Brush, Code2, Eraser, Highlighter, Italic, Layers, List, ListChecks, ListOrdered,
  PencilLine, Plus, Quote, Redo2, SquareArrowLeft, SquareArrowRight, Sticker, StickyNote, Strikethrough, TextQuote, Underline, Undo2, Ungroup,
  Columns2,
} from "lucide-react";
import { LAYER_STICKERS, STICKER_GROUPS, type StickerShape } from "../../core/layers";
import { INKS, MARKS, inkVar, markVar } from "../../core/palette";
import { BADGES, CALLOUTS, DIVIDERS, STICKERS } from "../../editor/decorations";
import { MenuItem, Popover } from "../common/Menu";
import { StickerArt } from "../layers/StickerArt";

interface ToolbarProps {
  editor: Editor;
  layersOpen: boolean;
  // Dibujo como bloque dentro del texto
  onDraw: () => void;
  // Trazos libres sobre la hoja
  onInk: () => void;
  onSticker: (shape: StickerShape) => void;
  onLayers: () => void;
}

const FONTS = [
  { value: "Literata, Georgia, serif", label: "Serif" },
  { value: "Shantell Sans, cursive", label: "A mano" },
  { value: "Consolas, monospace", label: "Monoespaciada" },
  { value: "Poppins, sans-serif", label: "Sans" },
];
const SIZES = ["13px", "15px", "18px", "22px", "28px"];
const BLOCKS = [{ level: 0, label: "Texto" }, { level: 1, label: "Título" }, { level: 2, label: "Subtítulo" }, { level: 3, label: "Apartado" }] as const;
const ALIGNMENTS = [
  { value: "left", label: "Izquierda", Icon: AlignLeft },
  { value: "center", label: "Centro", Icon: AlignCenter },
  { value: "right", label: "Derecha", Icon: AlignRight },
];
// Las tipografías guardadas en la versión 0.1 se reconocen por su primera familia
const family = (value: unknown) => {
  const name = String(value ?? "").split(",")[0]?.replace(/["']/g, "").trim().toLowerCase() ?? "";
  return name === "georgia" ? "literata" : name;
};

export function Toolbar({ editor, layersOpen, onDraw, onInk, onSticker, onLayers }: ToolbarProps) {
  // Solo se vuelve a pintar si cambia alguno de estos valores, no en cada tecla
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const text = current.getAttributes("textStyle");
      return {
        bold: current.isActive("bold"),
        italic: current.isActive("italic"),
        underline: current.isActive("underline"),
        strike: current.isActive("strike"),
        level: ([1, 2, 3] as const).find((level) => current.isActive("heading", { level })) ?? 0,
        align: ALIGNMENTS.find(({ value }) => current.isActive({ textAlign: value }))?.value ?? "left",
        bullet: current.isActive("bulletList"),
        ordered: current.isActive("orderedList"),
        task: current.isActive("taskList"),
        font: family(text.fontFamily),
        size: String(text.fontSize ?? ""),
        color: String(text.color ?? ""),
        mark: String(current.getAttributes("highlight").color ?? ""),
        inColumns: current.isActive("columns"),
        canMoveLeft: current.can().moveToColumn(-1),
        canMoveRight: current.can().moveToColumn(1),
        canUndo: current.can().undo(),
        canRedo: current.can().redo(),
      };
    },
  });

  // El foco de TipTap llega un fotograma tarde; se adelanta para no perder la primera tecla
  const chain = () => {
    editor.view.focus();
    return editor.chain().focus();
  };
  // Insertar nunca sustituye el texto seleccionado: lo añade después
  const insertChain = () => chain().setTextSelection(editor.state.selection.to);
  const button = (label: string, icon: ReactNode, action: () => void, active?: boolean, disabled = false) => (
    <button type="button" className="tool" aria-label={label} data-tip={label} aria-pressed={active} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={action}>
      {icon}
    </button>
  );
  const AlignIcon = ALIGNMENTS.find(({ value }) => value === state.align)?.Icon ?? AlignLeft;
  const fontLabel = FONTS.find(({ value }) => family(value) === state.font)?.label ?? "De la nota";

  return (
    <div className="toolbar" role="toolbar" aria-label="Formato de texto">
      <div className="tool-set">
        {button("Deshacer", <Undo2 size={17} />, () => chain().undo().run(), undefined, !state.canUndo)}
        {button("Rehacer", <Redo2 size={17} />, () => chain().redo().run(), undefined, !state.canRedo)}
      </div>

      <div className="tool-set">
        <Popover label={`Tipo de párrafo: ${BLOCKS[state.level]?.label ?? ""}`} className="tool tool-wide" chevron trigger={BLOCKS[state.level]?.label}>
          {(close) => BLOCKS.map(({ level, label }) => (
            <MenuItem key={level} checked={state.level === level} onSelect={() => {
              if (level === 0) chain().setParagraph().run(); else chain().setHeading({ level }).run();
              close();
            }}><span className={`block-sample block-${level}`}>{label}</span></MenuItem>
          ))}
        </Popover>
        <Popover role="dialog" label="Tipografía y tamaño" title="Tipografía y tamaño" className="tool tool-aa" trigger="Aa">
          {() => (
            <>
              <MenuItem checked={!state.font} onSelect={() => chain().setMark("textStyle", { fontFamily: null }).removeEmptyTextStyle().run()}>De la nota</MenuItem>
              {FONTS.map(({ value, label }) => (
                <MenuItem key={value} checked={fontLabel === label} onSelect={() => chain().setMark("textStyle", { fontFamily: value }).run()}>
                  <span style={{ fontFamily: value }}>{label}</span>
                </MenuItem>
              ))}
              <div className="menu-heading">Tamaño</div>
              <div className="size-row">
                {SIZES.map((size) => (
                  <button key={size} type="button" className="tool" aria-pressed={size === (state.size || "15px")} onClick={() => chain().setMark("textStyle", { fontSize: size === "15px" ? null : size }).removeEmptyTextStyle().run()}>
                    {size.replace("px", "")}
                  </button>
                ))}
              </div>
            </>
          )}
        </Popover>
      </div>

      <div className="tool-set">
        {button("Negrita (Ctrl+B)", <Bold size={17} />, () => chain().toggleBold().run(), state.bold)}
        {button("Cursiva (Ctrl+I)", <Italic size={17} />, () => chain().toggleItalic().run(), state.italic)}
        {button("Subrayado (Ctrl+U)", <Underline size={17} />, () => chain().toggleUnderline().run(), state.underline)}
        {button("Tachado", <Strikethrough size={17} />, () => chain().toggleStrike().run(), state.strike)}
        <Popover role="dialog" label="Color y resaltado" title="Color y resaltado" className="tool" panelClassName="popover-inks"
          trigger={<span className="ink-letter" style={{ "--swatch": state.color || "currentColor" } as CSSProperties}>A</span>}>
          {() => (
            <>
              <div className="menu-heading">Texto</div>
              <div className="ink-row">
                <button type="button" className="swatch swatch-none" aria-label="Color de la nota" data-tip="Color de la nota" aria-pressed={!state.color} onClick={() => chain().unsetColor().run()}><Eraser size={13} /></button>
                {INKS.map(({ id, label }) => (
                  <button key={id} type="button" className="swatch" style={{ "--swatch": inkVar(id) } as CSSProperties} aria-label={label} data-tip={label} aria-pressed={state.color === inkVar(id)} onClick={() => chain().setColor(inkVar(id)).run()} />
                ))}
              </div>
              <div className="menu-heading"><Highlighter size={13} />Resaltado</div>
              <div className="ink-row">
                <button type="button" className="swatch swatch-none" aria-label="Sin resaltado" data-tip="Sin resaltado" aria-pressed={!state.mark} onClick={() => chain().unsetHighlight().run()}><Eraser size={13} /></button>
                {MARKS.map(({ id, label }) => (
                  <button key={id} type="button" className="swatch swatch-mark" style={{ "--swatch": markVar(id) } as CSSProperties} aria-label={label} data-tip={label} aria-pressed={state.mark === markVar(id)} onClick={() => chain().setHighlight({ color: markVar(id) }).run()} />
                ))}
              </div>
            </>
          )}
        </Popover>
      </div>

      <div className="tool-set">
        {button("Lista", <List size={17} />, () => chain().toggleBulletList().run(), state.bullet)}
        {button("Lista numerada", <ListOrdered size={17} />, () => chain().toggleOrderedList().run(), state.ordered)}
        {button("Tareas", <ListChecks size={17} />, () => chain().toggleTaskList().run(), state.task)}
        <Popover label="Alineación" title="Alineación" className="tool" trigger={<AlignIcon size={17} />}>
          {(close) => ALIGNMENTS.map(({ value, label, Icon }) => (
            <MenuItem key={value} icon={<Icon size={16} />} checked={state.align === value} onSelect={() => { chain().setTextAlign(value).run(); close(); }}>{label}</MenuItem>
          ))}
        </Popover>
      </div>

      {state.inColumns && (
        <div className="tool-set">
          {button("Mover a la columna izquierda (Alt+←)", <SquareArrowLeft size={17} />, () => chain().moveToColumn(-1).run(), undefined, !state.canMoveLeft)}
          {button("Mover a la columna derecha (Alt+→)", <SquareArrowRight size={17} />, () => chain().moveToColumn(1).run(), undefined, !state.canMoveRight)}
          {button("Quitar columnas", <Ungroup size={17} />, () => chain().removeColumns().run())}
        </div>
      )}

      <div className="tool-set">
        <Popover role="dialog" label="Insertar" className="tool tool-wide" chevron panelClassName="popover-insert" trigger={<><Plus size={16} />Insertar</>}>
          {(close) => {
            const run = (action: () => void) => () => { action(); close(); };
            return (
              <>
                <MenuItem icon={<PencilLine size={16} />} onSelect={run(onDraw)}>Dibujo en el texto</MenuItem>
                <MenuItem icon={<Quote size={16} />} onSelect={run(() => chain().toggleBlockquote().run())}>Cita</MenuItem>
                <MenuItem icon={<Code2 size={16} />} onSelect={run(() => chain().toggleCodeBlock().run())}>Código</MenuItem>
                <MenuItem icon={<TextQuote size={16} />} onSelect={run(() => insertChain().insertContent([{ type: "blockquote", attrs: { variant: "destacada" }, content: [{ type: "paragraph" }] }]).run())}>Cita destacada</MenuItem>
                {!state.inColumns && <MenuItem icon={<Columns2 size={16} />} onSelect={run(() => insertChain().insertColumns(2).run())}>Dos columnas</MenuItem>}
                <div className="menu-heading">Sellos</div>
                <div className="badge-row">
                  {BADGES.map(({ id, label }) => (
                    <button key={id} type="button" onClick={run(() => insertChain().insertContent([{ type: "badge", attrs: { kind: id } }, { type: "text", text: " " }]).run())}>
                      <span data-badge={id}>{label}</span>
                    </button>
                  ))}
                </div>
                <div className="menu-heading">Aviso</div>
                <div className="choice-row">
                  {CALLOUTS.map(({ id, label }) => (
                    <button key={id} type="button" className="choice" onClick={run(() => insertChain().insertContent({ type: "callout", attrs: { tone: id }, content: [{ type: "paragraph" }] }).run())}>
                      <StickyNote size={15} className={`tone-${id}`} />{label}
                    </button>
                  ))}
                </div>
                <div className="menu-heading">Separador</div>
                <div className="choice-row">
                  {DIVIDERS.map(({ id, label }) => (
                    <button key={id} type="button" className="choice choice-divider" aria-label={`Separador: ${label}`} data-tip={label} onClick={run(() => insertChain().insertContent([{ type: "horizontalRule", attrs: { variant: id } }, { type: "paragraph" }]).run())}>
                      <span className="divider-sample" data-variant={id} />
                    </button>
                  ))}
                </div>
                <div className="menu-heading">Símbolos en el texto</div>
                <div className="sticker-row">
                  {STICKERS.map(({ id, label }) => (
                    <button key={id} type="button" className="tool" aria-label={label} data-tip={label} onClick={run(() => insertChain().insertContent([{ type: "sticker", attrs: { shape: id } }, { type: "text", text: " " }]).run())}>
                      <span data-sticker={id} />
                    </button>
                  ))}
                </div>
              </>
            );
          }}
        </Popover>
      </div>

      <div className="tool-set">
        <button type="button" className="tool tool-wide" data-tip="Dibujar sobre la nota" onClick={onInk}><Brush size={17} />Dibujar</button>
        <Popover role="dialog" label="Pegatinas" title="Pegatinas" className="tool" align="end" panelClassName="popover-art" trigger={<Sticker size={17} />}>
          {(close) => STICKER_GROUPS.map((category) => (
            <section key={category.id} aria-label={category.label}>
              <div className="menu-heading">{category.label}</div>
              <div className="art-grid" data-group={category.id}>
                {LAYER_STICKERS.filter(({ group }) => group === category.id).map(({ id, label }) => (
                  <button key={id} type="button" aria-label={label} data-tip={label} onClick={() => { close(); onSticker(id); }}><svg viewBox="-7 -7 114 114" aria-hidden="true"><StickerArt shape={id} /></svg></button>
                ))}
              </div>
            </section>
          ))}
        </Popover>
        {button("Orden de capas", <Layers size={17} />, onLayers, layersOpen)}
      </div>
    </div>
  );
}
