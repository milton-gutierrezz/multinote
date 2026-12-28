import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { addMembers, emptyGroup, indexNotes, pagesOf } from "../core/groups";
import { duplicateOf, sectionOf, type Note, type NoteSection, type SavedNoteStyle } from "../core/note";
import { previewOf } from "../core/preview";
import { NO_FILTER, queryNotes, type BoardFilter } from "../core/query";
import { createNote } from "../core/templates";
import type { BoardView } from "../core/views";
import { announce } from "../state/announcer";
import { askConfirmation, explorerOpen, manual, noteFind, palette, shortcutsOpen } from "../state/dialogs";
import { useObservable } from "../state/observable";
import { endSelection, selection, startSelection } from "../state/selection";
import { store } from "../state/session";
import { copyStyle, painting, pasteStyle, stopPainting } from "../state/styleClipboard";
import { setBookmark } from "../state/bookmarks";
import { dropTab, openTab, tabs, togglePinnedTab, type OpenTab } from "../state/tabs";
import { showToast } from "../state/toasts";
import { Board } from "../ui/board/Board";
import type { NoteActions } from "../ui/board/Miniatura";
import { GlobalDialogs } from "../ui/common/GlobalDialogs";
import { Announcer } from "../ui/common/Announcer";
import { pulseCard, sendCardTo, transition } from "../ui/common/motion";
import { Notices } from "../ui/common/Notices";
import { Tooltips } from "../ui/common/Tooltips";
import { CommandPalette } from "../ui/palette/CommandPalette";
import { Explorer } from "../ui/shell/Explorer";
import { TabStrip } from "../ui/shell/TabStrip";
import { findNoteCommands, useCommands } from "./commands";
import type { EditorViewProps } from "../ui/editor/EditorView";
import type { GroupViewProps } from "../ui/group/GroupView";
import type { ManualTab } from "../ui/manual/ManualPanel";

const ManualPanel = lazy(() => import("../ui/manual/ManualPanel").then((module) => ({ default: module.ManualPanel })));

// El editor y los grupos pesan más que el resto de la app: se cargan aparte, en cuanto el tablero está listo
const loadEditor = () => import("../ui/editor/EditorView").then((module) => module.EditorView);

const loadGroup = () => import("../ui/group/GroupView").then((module) => module.GroupView);

type View =
  | { name: "board" }
  // "from" es el grupo desde el que se abrió la nota
  | { name: "editor"; noteId: string; from: string; Component: ComponentType<EditorViewProps> }
  | { name: "group"; noteId: string; Component: ComponentType<GroupViewProps> };

interface OpenOptions {
  // Miniatura o bloc que se transforma en hoja
  origin?: string;
  // Editar la portada de un grupo en lugar de abrirlo
  cover?: boolean;
  // Grupo al que se vuelve; si no se indica, el que está a la vista
  from?: string;
  // Sin transición, como al cambiar de pestaña
  instant?: boolean;
  // Nota cuya pestaña se reutiliza
  replace?: string;
}

const openFind = () => noteFind.set(noteFind.get() + 1);

// Nota sobre la que actúan los atajos: la abierta o la miniatura con el foco
const focusedCard = () => document.activeElement?.closest<HTMLElement>("[data-note]")?.dataset.note ?? "";

export function App() {
  const [view, setView] = useState<View>({ name: "board" });
  const [boardView, setBoardView] = useState<BoardView>("board");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<BoardFilter>(NO_FILTER);
  // Miniatura o bloc que se transforma en hoja durante la transición
  const [morphKey, setMorphKey] = useState("");
  const [staggered, setStaggered] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollMemory = useRef(0);
  const cursor = useRef("");
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const id = window.setTimeout(() => { void loadEditor().then(loadGroup).catch(() => undefined); }, 300);
    return () => window.clearTimeout(id);
  }, []);

  // Navegación
  const openNote = useCallback(async (noteId: string, { origin = noteId, cover = false, from, instant = false, replace }: OpenOptions = {}) => {
    const parent = from ?? (viewRef.current.name === "group" ? viewRef.current.noteId : "");
    // Un grupo se abre como grupo, salvo que se pida editar su portada
    const next: View = store.find(noteId)?.group && !cover
      ? { name: "group", noteId, Component: await loadGroup() }
      : { name: "editor", noteId, from: parent, Component: await loadEditor() };
    void store.flush();
    if (!store.find(noteId)) return;
    const page = next.name === "editor" && parent !== noteId ? parent : "";
    if (page) setBookmark(page, noteId);
    openTab(noteId, page, replace);
    endSelection();
    stopPainting();
    const current = viewRef.current;
    if (current.name !== "group") cursor.current = noteId;
    if (instant || (current.name === "editor" && next.name === "editor")) {
      setView(next);
      setStaggered(false);
      return;
    }
    flushSync(() => setMorphKey(origin));
    await transition("open", () => setView(next));
    setMorphKey("");
    setStaggered(false);
  }, []);

  const showBoard = useCallback(async () => {
    const current = viewRef.current;
    if (current.name === "board") return;
    void store.flush();
    await transition("close", () => {
      setMorphKey(current.noteId);
      setView({ name: "board" });
    });
    setMorphKey("");
  }, []);

  // Volver: al grupo de donde se vino o, si no, al tablero
  const goBack = useCallback(async () => {
    const current = viewRef.current;
    if (current.name !== "editor" || !store.find(current.from)?.group) return showBoard();
    const Component = await loadGroup();
    void store.flush();
    await transition("close", () => {
      setMorphKey(current.noteId);
      setView({ name: "group", noteId: current.from, Component });
    });
    setMorphKey("");
  }, [showBoard]);

  // Pestañas: al cerrar la que está a la vista pasa a la vecina o, si no queda ninguna, al tablero
  const closeTab = useCallback((id: string, force = false) => {
    // Una pestaña fijada no se cierra por descuido
    if (!force && tabs.get().some((tab) => tab.id === id && tab.pinned)) {
      showToast("La pestaña está fijada", { label: "Cerrarla", run: () => closePinned.current(id) });
      return;
    }
    const next = dropTab(id);
    const current = viewRef.current;
    if (current.name === "board" || current.noteId !== id) return;
    if (next) void openNote(next.id, { from: next.from, instant: true });
    else void showBoard();
  }, [openNote, showBoard]);
  const closePinned = useRef((_id: string) => {});
  closePinned.current = (id) => closeTab(id, true);
  const cycleTab = useCallback((step: number) => {
    const open = tabs.get();
    const current = viewRef.current;
    const place = current.name === "board" ? 0 : open.findIndex((tab) => tab.id === current.noteId) + 1;
    const next = open[(place + step + open.length + 1) % (open.length + 1) - 1];
    if (next) void openNote(next.id, { from: next.from, instant: true });
    else void showBoard();
  }, [openNote, showBoard]);

  const showView = useCallback((next: BoardView) => {
    endSelection();
    scrollMemory.current = 0;
    cursor.current = "";
    setStaggered(true);
    setFilter(NO_FILTER);
    setSearch("");
    setBoardView(next);
  }, []);

  // Creación
  const createAndOpen = useCallback(async (note: Note, origin: string) => {
    if (!(await store.add(note))) return;
    await openNote(note.id, { origin, from: "" });
    setBoardView("board");
  }, [openNote]);
  const create = useCallback((templateId: string) => void createAndOpen(createNote(templateId), templateId), [createAndOpen]);
  const createStyled = useCallback((saved: SavedNoteStyle) => void createAndOpen(createNote("custom", saved.style), saved.id), [createAndOpen]);

  // Grupos: con notas ya elegidas, vacío o como página nueva de uno abierto
  const createGroup = useCallback(async (ids: readonly string[] = []) => {
    const members = ids.filter((id) => !store.find(id)?.group);
    const note: Note = { ...createNote("classic"), title: "Nuevo grupo", group: emptyGroup() };
    if (!(await store.add(note))) return;
    const added = store.addToGroup(note.id, members);
    await openNote(note.id, { from: "" });
    setBoardView("board");
    if (added < members.length) showToast("Las notas de un grupo de solo lectura se quedaron en él");
  }, [openNote]);
  const createPage = useCallback(async (groupId: string) => {
    const note = createNote("classic");
    if (!(await store.add(note))) return;
    store.addToGroup(groupId, [note.id]);
    await openNote(note.id, { from: groupId });
  }, [openNote]);

  // Archivar o tirar varias a la vez, con un solo "Deshacer"
  const moveMany = useCallback((ids: readonly string[], target: "archive" | "trash") => {
    const before = ids.flatMap((id) => store.find(id) ?? []);
    for (const { id } of before) {
      if (target === "archive") store.archive(id);
      else {
        store.trash(id);
        dropTab(id);
      }
    }
    const label = target === "archive" ? (before.length === 1 ? "Nota archivada" : `${before.length} notas archivadas`) : before.length === 1 ? "Nota en la papelera" : `${before.length} notas en la papelera`;
    showToast(label, { label: "Deshacer", run: () => before.forEach((note) => store.restore(note.id, note)) });
  }, []);

  // Acciones: iguales desde la miniatura, el editor y el teclado
  const actions = useMemo<NoteActions>(() => {
    const move = async (id: string, target: NoteSection, message: string) => {
      await showBoard();
      store.commitDraft(id);
      const before = store.find(id);
      if (!before) return;
      await sendCardTo(id, target);
      if (target === "archive") store.archive(id);
      else if (target === "trash") {
        store.trash(id);
        dropTab(id);
      }
      else store.restore(id);
      showToast(message, { label: "Deshacer", run: () => store.restore(id, before) });
    };
    return {
      open: (id) => {
        // Con el cuentagotas activo, pulsar una nota le aplica el estilo
        if (!painting.get()) return void openNote(id);
        pasteStyle(id);
        pulseCard(id);
      },
      cover: (id) => void openNote(id, { cover: true }),
      toGroup: (id) => {
        store.commitDraft(id);
        if (store.makeGroup(id)) void openNote(id);
        else showToast("Está en solo lectura: permite cambios para convertirla en grupo");
      },
      ungroup: (id) => {
        const note = store.find(id);
        const group = note?.group;
        if (!group) return;
        if (note.locked) return showToast("El grupo es de solo lectura");
        void showBoard().then(() => {
          store.update(id, { group: null });
          showToast("Grupo deshecho. Sus notas están en el tablero.", { label: "Deshacer", run: () => store.update(id, { group }) });
        });
      },
      pin: (id) => {
        const note = store.find(id);
        if (note && sectionOf(note) === "board") {
          store.update(id, { pinned: !note.pinned });
          pulseCard(id);
          announce(note.pinned ? "Nota desfijada" : "Nota fijada");
        }
      },
      lock: (id) => {
        store.commitDraft(id);
        const note = store.find(id);
        if (!note || note.deletedAt) return;
        store.update(id, { locked: !note.locked });
        announce(note.locked ? "Se puede editar" : "Solo lectura");
      },
      duplicate: (id) => {
        store.commitDraft(id);
        const note = store.find(id);
        if (!note) return;
        const copy = duplicateOf(note);
        // Duplicar un grupo duplica también sus notas: así los dos quedan independientes
        const members: Note[] = [];
        if (note.group) {
          const twins = new Map(pagesOf(note.group, indexNotes(store.notes.get())).map((page) => [page.note.id, { ...duplicateOf(page.note), title: page.note.title }]));
          members.push(...twins.values());
          const twinOf = (from: string) => twins.get(from)?.id ?? "";
          copy.group = {
            ...note.group,
            members: note.group.members.flatMap((member) => (twins.has(member.id) ? [{ ...member, id: twinOf(member.id) }] : [])),
            links: note.group.links.filter((link) => twins.has(link.from) && twins.has(link.to)).map((link) => ({ from: twinOf(link.from), to: twinOf(link.to) })),
          };
        }
        void store.addAll([copy, ...members]).then(async (added) => {
          if (!added) return;
          const current = viewRef.current;
          if (current.name === "editor") {
            // Dentro de un grupo, la copia se queda en él
            const joined = current.from !== "" && store.updateGroup(current.from, (group) => addMembers(group, [copy.id]));
            await openNote(copy.id, { from: joined ? current.from : "" });
          } else window.setTimeout(() => pulseCard(copy.id), 60);
          showToast(copy.group ? "Grupo duplicado" : "Nota duplicada");
        });
      },
      archive: (id) => void move(id, "archive", store.find(id)?.group ? "Grupo archivado. Sus notas vuelven al tablero." : "Nota archivada"),
      trash: (id) => void move(id, "trash", store.find(id)?.group ? "Grupo en la papelera. Sus notas vuelven al tablero." : "Nota en la papelera"),
      restore: (id) => {
        const from = store.find(id);
        if (!from) return;
        // Desde la papelera vuelve a donde estaba: al tablero o al archivo
        if (from.deletedAt && from.archivedAt) {
          store.restore(id, { ...from, deletedAt: null });
          showToast("Nota devuelta al archivo");
        } else void move(id, "board", "Nota de vuelta en el tablero");
      },
      purge: (id) => {
        const note = store.find(id);
        if (!note) return;
        void askConfirmation({ title: "¿Eliminar para siempre?", message: `“${previewOf(note).title}” no se podrá recuperar.`, actionLabel: "Eliminar" }).then(async (accepted) => {
          if (!accepted) return;
          await showBoard();
          if (await store.purge(id)) showToast("Nota eliminada");
        });
      },
    };
  }, [openNote, showBoard]);

  const emptyTrash = useCallback(async () => {
    const trashed = queryNotes(store.notes.get(), { section: "trash" });
    const message = trashed.length === 1 ? "La nota de la papelera no se podrá recuperar." : `Las ${trashed.length} notas de la papelera no se podrán recuperar.`;
    if (!(await askConfirmation({ title: "¿Vaciar la papelera?", message, actionLabel: "Vaciar" }))) return;
    const results = await Promise.all(trashed.map((note) => store.purge(note.id)));
    if (results.every(Boolean)) showToast("Papelera vacía");
  }, []);

  // Atajos globales
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "F1") {
        event.preventDefault();
        // Primero se abre sin mover el cursor; repetirlo entra en el panel y, desde él, lo cierra
        const inside = document.activeElement?.closest(".manual") != null;
        manual.set(inside ? null : { focus: manual.get() !== null });
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) return;
      const current = viewRef.current.name === "board" ? focusedCard() : viewRef.current.noteId;
      if (event.altKey) {
        if (!current || (event.code !== "KeyC" && event.code !== "KeyV")) return;
        event.preventDefault();
        if (event.code === "KeyC") copyStyle(current); else pasteStyle(current);
        return;
      }
      const note = current ? store.find(current) : undefined;
      const key = `${event.shiftKey ? "shift+" : ""}${event.key.toLowerCase()}`;
      const onNote = (run: (target: Note) => void) => () => { if (note && !note.deletedAt) run(note); };
      const shortcuts: Record<string, () => void> = {
        s: () => void store.flush(),
        n: () => create("classic"),
        k: () => palette.set("all"),
        d: onNote(({ id }) => actions.duplicate(id)),
        e: onNote(({ id, archivedAt }) => (archivedAt ? actions.restore(id) : actions.archive(id))),
        g: () => {
          const chosen = selection.get();
          if (viewRef.current.name !== "board") return;
          if (chosen?.size) {
            endSelection();
            void createGroup([...chosen]);
          } else if (chosen) endSelection();
          else startSelection(focusedCard() ? [focusedCard()] : []);
        },
        "shift+p": onNote(({ id }) => actions.pin(id)),
        "shift+k": onNote(({ id }) => actions.lock(id)),
        "shift+delete": onNote(({ id }) => actions.trash(id)),
        o: () => explorerOpen.set(true),
        w: () => { if (viewRef.current.name !== "board") closeTab(viewRef.current.noteId); },
        tab: () => cycleTab(1),
        "shift+tab": () => cycleTab(-1),
        "/": () => shortcutsOpen.set(true),
        "shift+/": () => shortcutsOpen.set(true),
      };
      // Ctrl+F busca en lo que se está viendo: el tablero o el texto de la nota abierta
      if (viewRef.current.name === "board") shortcuts.f = () => searchRef.current?.select();
      else if (document.querySelector(".sheet .note-content")) shortcuts.f = openFind;
      else shortcuts.f = () => showToast("En la pizarra no hay texto que recorrer. Ctrl+K busca en todas las notas.");
      const run = shortcuts[key];
      if (!run) return;
      event.preventDefault();
      event.stopPropagation();
      run();
    };
    // En captura: el editor usa Ctrl+E y no debe recibirlo antes
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [actions, closeTab, create, createGroup, cycleTab]);

  // Paleta de comandos
  const paletteMode = useObservable(palette);
  const activeId = view.name === "board" ? "" : view.noteId;
  const editingId = view.name === "editor" ? view.noteId : "";
  const groupId = view.name === "group" ? view.noteId : "";
  const handlers = useMemo(() => ({
    noteId: editingId,
    groupId,
    lock: actions.lock,
    find: openFind,
    open: (id: string) => void openNote(id, { from: "" }),
    closeTab: activeId ? () => closeTab(activeId) : null,
    pinTab: activeId ? () => togglePinnedTab(activeId) : null,
    create,
    createStyled,
    createGroup: () => void createGroup(),
    showView: (next: BoardView) => void showBoard().then(() => showView(next)),
  }), [actions, activeId, editingId, groupId, closeTab, create, createGroup, createStyled, openNote, showBoard, showView]);
  const commands = useCommands(handlers, paletteMode ?? "all");
  const findNotes = useCallback((query: string) => (paletteMode === "templates" ? [] : findNoteCommands(query, handlers.open)), [handlers, paletteMode]);

  // La búsqueda en la nota no pasa a la siguiente
  useEffect(() => () => noteFind.set(0), [activeId]);

  // Sección del manual que corresponde a lo que se está viendo
  const manualOpen = useObservable(manual) !== null;
  const manualTab = useObservable(store.notes, (notes): ManualTab => {
    if (view.name !== "group") return view.name === "editor" ? "cuaderno" : "tablero";
    return notes.find((note) => note.id === view.noteId)?.group?.mode === "board" ? "pizarra" : "cuaderno";
  });

  // Nombre del sitio al que vuelve el editor
  const backLabel = useObservable(store.notes, (notes) => {
    const from = view.name === "editor" && view.from ? notes.find((note) => note.id === view.from) : undefined;
    return from?.group ? from.title.trim() || "Grupo" : "Mis notas";
  });
  const back = useCallback(() => void goBack(), [goBack]);
  const openFromView = useCallback((id: string) => void openNote(id), [openNote]);
  const selectTab = useCallback((tab: OpenTab) => void openNote(tab.id, { from: tab.from, instant: true }), [openNote]);
  const createBlank = useCallback(() => create("classic"), [create]);
  const exploring = useObservable(explorerOpen);

  return (
    <>
      <div className="shell">
        <TabStrip activeId={activeId} onHome={showBoard} onSelect={selectTab} onClose={closeTab} onNew={createBlank} />
        {view.name === "board" ? (
          <Board
            view={boardView}
            search={search}
            filter={filter}
            morphKey={morphKey}
            staggered={staggered}
            searchRef={searchRef}
            scrollMemory={scrollMemory}
            cursor={cursor}
            actions={actions}
            onView={showView}
            onSearch={setSearch}
            onFilter={setFilter}
            onCreate={create}
            onCreateStyled={createStyled}
            onEmptyTrash={emptyTrash}
            onGroup={createGroup}
            onMoveMany={moveMany}
          />
        ) : view.name === "group" ? (
          <view.Component key={view.noteId} noteId={view.noteId} morphKey={morphKey} actions={actions} onBack={back} onOpen={openFromView} onNewPage={() => void createPage(view.noteId)} />
        ) : (
          <view.Component
            noteId={view.noteId}
            from={view.from}
            actions={actions}
            backLabel={backLabel}
            onBack={back}
            onPage={(id) => void openNote(id, { from: view.from, instant: true, replace: view.noteId === view.from ? "" : view.noteId })}
            onNewPage={() => void createPage(view.from)}
          />
        )}
      </div>
      {exploring && <Explorer activeId={activeId} onClose={() => explorerOpen.set(false)} onOpen={(id) => { explorerOpen.set(false); if (id !== activeId) void openNote(id, { from: "", instant: true }); }} />}
      {manualOpen && <Suspense><ManualPanel context={manualTab} /></Suspense>}
      <Notices />
      <GlobalDialogs />
      {paletteMode && (
        <CommandPalette
          key={paletteMode}
          placeholder={paletteMode === "templates" ? "Elige una plantilla o un estilo" : "Busca una nota o una acción"}
          commands={commands}
          findNotes={findNotes}
          onClose={() => palette.set(null)}
        />
      )}
      <Tooltips />
      <Announcer noteId={view.name === "editor" ? view.noteId : ""} />
    </>
  );
}
