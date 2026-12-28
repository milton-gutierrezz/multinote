import { memo, useDeferredValue, useEffect, useMemo, useState, type MutableRefObject, type RefObject } from "react";
import { BookOpenText, Command, Plus, Search, X } from "lucide-react";
import { groupedIds, indexNotes } from "../../core/groups";
import { TRASH_DAYS, sectionOf, type SavedNoteStyle } from "../../core/note";
import { previewOf } from "../../core/preview";
import { NO_FILTER, collectTags, countFilters, queryNotes, type BoardFilter, type SortMode } from "../../core/query";
import { VIEW_LABELS, sectionOfView, type BoardView } from "../../core/views";
import { announce } from "../../state/announcer";
import { manual, palette, toggleManual } from "../../state/dialogs";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { useDensity } from "../../state/settings";
import { useTheme } from "../../state/theme";
import { ActiveFilters, BoardFilters } from "./BoardFilters";
import { EmptyBoard } from "./EmptyBoard";
import { SideNav } from "./SideNav";
import type { NoteActions } from "./Miniatura";
import { NoteWall } from "./NoteWall";
import { PaintBar } from "./PaintBar";
import { SelectionBar } from "./SelectionBar";
import { TemplatePads } from "./TemplatePads";

interface BoardProps {
  view: BoardView;
  search: string;
  filter: BoardFilter;
  morphKey: string;
  staggered: boolean;
  searchRef: RefObject<HTMLInputElement>;
  scrollMemory: MutableRefObject<number>;
  cursor: MutableRefObject<string>;
  actions: NoteActions;
  onView: (view: BoardView) => void;
  onSearch: (value: string) => void;
  onFilter: (filter: BoardFilter) => void;
  onCreate: (templateId: string) => void;
  onCreateStyled: (style: SavedNoteStyle) => void;
  onEmptyTrash: () => void;
  onGroup: (ids: readonly string[]) => void;
  onMoveMany: (ids: readonly string[], target: "archive" | "trash") => void;
}

const TITLES: Record<BoardView, string> = { ...VIEW_LABELS, board: "Mis notas" };
const SEARCH: Record<BoardView, string> = { board: "Buscar en tus notas", groups: "Buscar en tus grupos", pinned: "Buscar en las fijadas", archive: "Buscar en las archivadas", trash: "Buscar en la papelera" };
const today = () => new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const Board = memo(function Board(props: BoardProps) {
  const { view, search, filter, morphKey, staggered, searchRef, scrollMemory, cursor, actions, onView, onSearch, onFilter, onCreate, onCreateStyled, onEmptyTrash, onGroup, onMoveMany } = props;
  const notes = useObservable(store.notes);
  const styles = useObservable(store.styles);
  const phase = useObservable(store.phase);
  const theme = useTheme();
  const [sort, setSort] = useState<SortMode>("updated");
  const density = useDensity();
  const manualOpen = useObservable(manual) !== null;
  const section = sectionOfView(view);
  const deferredSearch = useDeferredValue(search);

  const narrowed = Boolean(deferredSearch.trim()) || countFilters(filter) > 0;
  const lookup = useMemo(() => indexNotes(notes), [notes]);
  const grouped = useMemo(() => groupedIds(notes), [notes]);

  // El tablero no repite lo que ya está en un grupo, pero al buscar o filtrar aparece todo
  const visible = useMemo(() => {
    const own = view === "pinned" ? { ...filter, pinned: true } : view === "groups" ? { ...filter, groups: true } : filter;
    return queryNotes(notes, { section: sectionOfView(view), search: deferredSearch, filter: own, sort, ...(view === "board" && !narrowed ? { hidden: grouped } : {}) });
  }, [notes, view, deferredSearch, filter, sort, narrowed, grouped]);
  const tags = useMemo(() => collectTags(notes), [notes]);
  const summary = useMemo(() => {
    const counts: Record<BoardView, number> = { board: 0, groups: 0, pinned: 0, archive: 0, trash: 0 };
    let openTasks = 0;
    for (const note of notes) {
      const place = sectionOf(note);
      counts[place] += 1;
      if (place === "board" && note.pinned) counts.pinned += 1;
      if (place === "board" && note.group) counts.groups += 1;
      if (place === "board") openTasks += previewOf(note).tasksTotal - previewOf(note).tasksDone;
    }
    return { counts, openTasks, templates: new Set(notes.map((note) => note.templateId)) };
  }, [notes]);

  const total = summary.counts[view];
  const detail = total === 0
    ? ""
    : narrowed
    ? `${visible.length} de ${total}`
    : view === "board"
      ? [plural(total, "nota", "notas"), summary.openTasks > 0 && plural(summary.openTasks, "tarea pendiente", "tareas pendientes")].filter(Boolean).join(" y ")
      : view === "groups" ? plural(total, "grupo", "grupos") : plural(total, "nota", "notas");

  // Al filtrar o buscar se anuncia el resultado sin mover el foco
  useEffect(() => {
    if (narrowed) announce(plural(visible.length, "nota encontrada", "notas encontradas"));
  }, [narrowed, visible.length]);

  return (
    <div className="notebook">
      <a className="skip-link" href="#notas" onClick={(event) => { event.preventDefault(); document.querySelector<HTMLElement>(".wall [tabindex='0']")?.focus(); }}>Ir a las notas</a>
      <SideNav view={view} counts={summary.counts} onView={onView} />
      <main className="page" data-density={density} onScroll={(event) => { scrollMemory.current = event.currentTarget.scrollTop; }}>
        <div className="page-bar">
          <label className="search">
            <Search size={17} />
            <input ref={searchRef} value={search} onChange={(event) => onSearch(event.target.value)} placeholder={SEARCH[view]} aria-label="Buscar notas" onKeyDown={(event) => { if (event.key === "Escape" && search) { event.preventDefault(); event.stopPropagation(); onSearch(""); } }} />
            {search ? (
              <button type="button" onClick={() => { onSearch(""); searchRef.current?.focus(); }} aria-label="Borrar búsqueda"><X size={15} /></button>
            ) : <kbd>Ctrl F</kbd>}
          </label>
          <button type="button" className="button palette-open" onClick={() => palette.set("all")} data-tip="Buscar o ejecutar (Ctrl+K)"><Command size={16} /><span className="button-label">Comandos</span></button>
          <button type="button" className="button manual-open" aria-expanded={manualOpen} onClick={(event) => toggleManual(event.detail === 0)} data-tip="Cómo funciona (F1)"><BookOpenText size={16} /><span className="button-label">Manual</span></button>
          <button type="button" className="button button-primary" onClick={() => onCreate("classic")} data-tip="Nueva nota (Ctrl+N)"><Plus size={17} />Nueva nota</button>
        </div>

        <div className="page-content" key={view}>
          <header className="page-title">
            <h1>{TITLES[view]}</h1>
            {phase === "ready" && <p>{view === "board" && !narrowed && <span className="page-date">{today()}</span>}<span>{detail}</span></p>}
          </header>

          {view === "board" && density === "studio" && <TemplatePads theme={theme} styles={styles} morphKey={morphKey} onTemplate={onCreate} onStyle={onCreateStyled} />}

          {total > 0 && (
            <div className="page-tools">
              <ActiveFilters filter={filter} onFilter={onFilter} />
              {section === "trash" && <p className="hint">Cada nota se elimina sola {TRASH_DAYS} días después de tirarla.</p>}
              {section === "trash" && <button type="button" className="button button-quiet" onClick={onEmptyTrash}>Vaciar papelera</button>}
              <BoardFilters filter={filter} sort={sort} tags={tags} usedTemplates={summary.templates} onFilter={onFilter} onSort={setSort} selectable={section === "board"} />
            </div>
          )}

          {phase === "ready" && visible.length > 0 && (
            <NoteWall notes={visible} lookup={lookup} theme={theme} morphKey={morphKey} label={TITLES[view]} cursor={cursor} scrollMemory={scrollMemory} staggered={staggered} actions={actions} />
          )}
          {phase === "ready" && visible.length === 0 && (
            <EmptyBoard view={view} narrowed={narrowed} onClear={() => { onSearch(""); onFilter(NO_FILTER); }} onCreate={() => onCreate("classic")} />
          )}
          {phase === "failed" && (
            <div className="empty">
              <h2>No se pudo abrir la base de notas</h2>
              <p>Cierra otras ventanas de Multinote y vuelve a intentarlo. No se ha borrado nada: en Windows también hay un respaldo por día en la carpeta de datos de la app.</p>
              <button type="button" className="button" onClick={() => void store.load()}>Reintentar</button>
            </div>
          )}
        </div>
      </main>
      <PaintBar />
      <SelectionBar onGroup={onGroup} onArchive={(ids) => onMoveMany(ids, "archive")} onTrash={(ids) => onMoveMany(ids, "trash")} />
    </div>
  );
});
