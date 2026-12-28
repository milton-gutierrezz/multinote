import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { LAYER_WIDTH, MAX_LAYERS, STICKER_SIZE, artRatio, fitSticker, layerName, type StickerLayer, type StickerShape } from "../../core/layers";
import type { Note } from "../../core/note";
import { collectTags } from "../../core/query";
import { createExtensions } from "../../editor/extensions";
import { countTasks } from "../../editor/TaskStrike";
import { announce } from "../../state/announcer";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { useTheme } from "../../state/theme";
import { showToast } from "../../state/toasts";
import { paperProps } from "../common/paper";
import { DrawingModal } from "../drawing/DrawingModal";
import { DEFAULT_INK, DrawBar } from "../layers/DrawBar";
import { textDepth } from "../layers/LayerArt";
import { LayerCanvas, type InkSettings } from "../layers/LayerCanvas";
import { LayerBar } from "../layers/LayerBar";
import { LayersPanel } from "../layers/LayersPanel";
import { useLayers } from "../layers/useLayers";
import { FindBar } from "./FindBar";
import { SlashMenu } from "./SlashMenu";
import { TagField } from "./TagField";
import { reportTasks } from "./TaskProgress";
import { Toolbar } from "./Toolbar";
import { reportText } from "./WordCount";

interface NoteSheetProps { note: Note; editable: boolean; onBack: () => void }

// Altura a la que se dejó cada nota, para retomarla al cambiar de pestaña
const positions = new Map<string, number>();

const isTyping = () => document.activeElement?.closest(".note-content, input, textarea") != null;

// Hoja editable. TipTap es dueño del contenido mientras está abierta; el almacén lo recibe al guardar.
export function NoteSheet({ note, editable, onBack }: NoteSheetProps) {
  const theme = useTheme();
  const notes = useObservable(store.notes);
  const tags = useMemo(() => collectTags(notes), [notes]);
  const [drawing, setDrawing] = useState<{ position: number | null; data: string } | null>(null);
  const title = useRef<HTMLTextAreaElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const [isBlank] = useState(() => !note.title && note.createdAt === note.updatedAt);
  // El permiso se lee al usarlo: bloquear la nota no debe rehacer el editor ni perder su historial
  const canEdit = useRef(editable);
  canEdit.current = editable;
  const extensions = useMemo(() => createExtensions({ onEdit: (position, data) => canEdit.current && setDrawing({ position, data }) }), []);

  // Capas: trazos y pegatinas sobre la hoja
  const history = useLayers(note.id);
  const [selected, setSelected] = useState("");
  const [inking, setInking] = useState(false);
  const [ink, setInk] = useState<InkSettings>(DEFAULT_INK);
  const [showLayers, setShowLayers] = useState(false);

  const editor = useEditor({
    extensions,
    content: note.content,
    editable,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { class: "note-content", "aria-label": "Contenido de la nota" } },
    onCreate: ({ editor: current }) => {
      reportText(current.getText({ blockSeparator: "\n" }));
      reportTasks(countTasks(current.state));
    },
    onUpdate: ({ editor: current }) => {
      store.draft(note.id, () => current.getHTML());
      reportText(() => current.getText({ blockSeparator: "\n" }));
      reportTasks(countTasks(current.state));
    },
  });

  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable, false);
    if (editable) return;
    setInking(false);
    setSelected("");
  }, [editable, editor]);

  useEffect(() => {
    if (isBlank) title.current?.focus();
    return () => store.commitDraft(note.id);
  }, [isBlank, note.id]);

  // El título crece con el texto. También se mide de nuevo si cambia el ancho o termina de cargar la tipografía.
  const fitTitle = useCallback(() => {
    const element = title.current;
    if (!element) return;
    element.style.height = "auto";
    // Renglones completos: algunas tipografías asoman unos píxeles y separarían esta hoja de la exportada
    const line = Number.parseFloat(getComputedStyle(element).lineHeight);
    element.style.height = `${Math.max(1, Math.floor((element.scrollHeight + 1) / line)) * line}px`;
  }, []);
  useEffect(fitTitle, [fitTitle, note.title, note.style.font]);
  useEffect(() => {
    const column = title.current?.parentElement;
    if (!column) return;
    let width = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry || entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      fitTitle();
    });
    observer.observe(column);
    document.fonts.addEventListener("loadingdone", fitTitle);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", fitTitle);
    };
  }, [fitTitle]);

  useEffect(() => {
    const element = scroll.current;
    if (!element) return;
    // Un fotograma después: el contenido del editor ya tiene su altura
    const frame = requestAnimationFrame(() => { element.scrollTop = positions.get(note.id) ?? 0; });
    const remember = () => positions.set(note.id, element.scrollTop);
    element.addEventListener("scroll", remember, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("scroll", remember);
    };
  }, [note.id]);

  const drawInText = useCallback(() => setDrawing({ position: null, data: "" }), []);

  const focusAt = (position: "start" | "end") => {
    editor?.view.focus();
    editor?.commands.focus(position);
  };

  const startInking = useCallback((target: string) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setSelected(target);
    // El borrador no se recuerda: al volver a dibujar se espera trazar
    setInk((settings) => (settings.tool === "eraser" ? { ...settings, tool: "pencil" } : settings));
    setInking(true);
    announce("Modo dibujo");
  }, []);
  const stopInking = useCallback(() => {
    setInking(false);
    announce("Modo texto");
  }, []);

  // La pegatina cae en el centro de lo que se está viendo
  const addSticker = (shape: StickerShape) => {
    // Queda sitio para una capa de trazos
    if (note.layers.length >= MAX_LAYERS - 1) return showToast(`Una nota admite hasta ${MAX_LAYERS} capas`);
    const view = scroll.current;
    const page = view?.querySelector<SVGSVGElement>(".layer")?.getBoundingClientRect();
    if (!view || !page?.width) return;
    const frame = view.getBoundingClientRect();
    const ratio = LAYER_WIDTH / page.width;
    const shift = (note.layers.length % 5) * 22;
    const sticker: StickerLayer = fitSticker({
      id: crypto.randomUUID(), kind: "sticker", shape, size: STICKER_SIZE.base, angle: 0,
      x: LAYER_WIDTH * 0.74 + shift, y: (frame.top + frame.height * 0.36 - page.top) * ratio + shift,
    });
    history.commit([...note.layers, sticker]);
    setInking(false);
    setSelected(sticker.id);
    announce(`Pegatina ${layerName(sticker)} añadida`);
  };

  // Teclado de la hoja. Dentro del texto, Ctrl+Z sigue siendo del editor.
  const { undo, redo } = history;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // ProseMirror da por atendida la tecla Esc aunque no haga nada con ella
      const handled = event.defaultPrevented && !(event.key === "Escape" && (event.target as Element).closest?.(".note-content"));
      if (handled || document.querySelector("dialog[open], .popover:not(.is-leaving)")) return;
      const key = event.key.toLowerCase();
      if (event.key === "Escape") {
        if (inking) stopInking();
        else if (selected) setSelected("");
        else onBack();
        event.preventDefault();
      } else if ((event.ctrlKey || event.metaKey) && (key === "z" || key === "y") && (inking || !isTyping())) {
        event.preventDefault();
        if (!editable) return;
        if (key === "y" || event.shiftKey) redo(); else undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editable, inking, onBack, redo, selected, stopInking, undo]);

  const saveDrawing = (data: string) => {
    if (!editor || !drawing) return;
    const { position } = drawing;
    if (position === null) {
      editor.chain().focus().setTextSelection(editor.state.selection.to).insertContent([{ type: "drawing", attrs: { data } }, { type: "paragraph" }]).run();
    } else {
      editor.chain().focus().command(({ tr }) => {
        tr.setNodeAttribute(position, "data", data);
        return true;
      }).run();
    }
    setDrawing(null);
  };

  const paper = paperProps(note.style, theme);
  const art = useMemo(() => ({ "--art": artRatio(note.layers) }) as CSSProperties, [note.layers]);
  const selectedInk = note.layers.some((layer) => layer.id === selected && layer.kind === "ink");

  return (
    <section className="stage" data-inking={inking || undefined}>
      <div className={`sheet ${paper.className}`} style={paper.style}>
        <div
          className="sheet-scroll"
          ref={scroll}
          onPointerDown={(event) => {
            // Pulsar fuera de una pegatina la suelta
            if (selected && !inking && !(event.target as Element).closest(".layer-frame, .layer-sticker")) setSelected("");
          }}
          onMouseDown={(event) => {
            // Pulsar el margen vacío lleva el cursor al final
            const target = event.target as Element;
            if (editable && (target === event.currentTarget || target.classList.contains("sheet-page"))) { event.preventDefault(); focusAt("end"); }
          }}
        >
          <div className="sheet-page" style={art}>
            <div className="sheet-column" style={{ zIndex: textDepth(note.layers) }}>
              <textarea
                ref={title}
                className="sheet-title"
                rows={1}
                value={note.title}
                readOnly={!editable}
                placeholder="Título"
                aria-label="Título de la nota"
                onChange={(event) => store.update(note.id, { title: event.target.value.replace(/\n/g, " ") })}
                onKeyDown={(event) => {
                  if (event.key === "Enter") { event.preventDefault(); focusAt("start"); }
                }}
              />
              {editable
                ? <TagField tags={note.tags} suggestions={tags} onChange={(next) => store.update(note.id, { tags: next })} />
                : <div className="tag-field is-fixed">{note.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>}
              <EditorContent editor={editor} />
            </div>
            <LayerCanvas layers={note.layers} selected={selected} drawing={inking ? ink : null} editable={editable} onSelect={setSelected} onCommit={history.commit} />
          </div>
        </div>
      </div>
      {editor && editable && !inking && (
        <Toolbar
          editor={editor}
          layersOpen={showLayers}
          onDraw={drawInText}
          onInk={() => startInking(selectedInk ? selected : "")}
          onSticker={addSticker}
          onLayers={() => setShowLayers(!showLayers)}
        />
      )}
      {editor && editable && !inking && <SlashMenu editor={editor} onDraw={drawInText} />}
      <FindBar noteId={note.id} />
      {editable && !inking && !showLayers && <LayerBar layers={note.layers} selected={selected} onSelect={setSelected} onCommit={history.commit} />}
      {editable && inking && <DrawBar settings={ink} history={history} onChange={setInk} onClose={stopInking} />}
      {editable && showLayers && (
        <LayersPanel
          layers={note.layers}
          selected={selected}
          paper={paper}
          onSelect={setSelected}
          onCommit={history.commit}
          // Un identificador sin estrenar hace que el primer trazo cree su propia capa
          onDraw={() => startInking(selectedInk ? selected : crypto.randomUUID())}
          onClose={() => setShowLayers(false)}
        />
      )}
      {drawing && <DrawingModal initial={drawing.data} paper={paper} onClose={() => setDrawing(null)} onSave={saveDrawing} />}
    </section>
  );
}
