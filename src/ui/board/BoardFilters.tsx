import { ArrowDownUp, ListChecks, ListFilter, PencilLine, Pin, Square, Tag, X } from "lucide-react";
import { NO_FILTER, countFilters, toggleItem, type BoardFilter, type SortMode } from "../../core/query";
import { NOTE_TEMPLATES, templateName } from "../../core/templates";
import { endSelection, startSelection, useSelection } from "../../state/selection";
import { MenuItem, Popover } from "../common/Menu";
import { templateIcon } from "../common/paper";

interface BoardFiltersProps {
  filter: BoardFilter;
  sort: SortMode;
  tags: readonly string[];
  usedTemplates: ReadonlySet<string>;
  selectable: boolean;
  onFilter: (filter: BoardFilter) => void;
  onSort: (sort: SortMode) => void;
}

const SORT_LABELS: Record<SortMode, string> = { updated: "Más recientes", created: "Fecha de creación", title: "Título" };
const FLAGS = [
  { key: "pinned", label: "Fijadas", Icon: Pin },
  { key: "drawing", label: "Con dibujo o imagen", Icon: PencilLine },
  { key: "openTasks", label: "Con tareas pendientes", Icon: Square },
] as const;

export function BoardFilters({ filter, sort, tags, usedTemplates, selectable, onFilter, onSort }: BoardFiltersProps) {
  const active = countFilters(filter);
  const selecting = useSelection() !== null;
  const templates = [...NOTE_TEMPLATES.map(({ id }) => id), "custom"].filter((id) => usedTemplates.has(id));
  return (
    <div className="board-controls">
      {selectable && <button type="button" className={`button button-quiet ${selecting ? "is-active" : ""}`} aria-pressed={selecting} onClick={() => (selecting ? endSelection() : startSelection())} data-tip="Elegir varias para agruparlas (Ctrl+G)"><ListChecks size={16} /><span>Seleccionar</span></button>}
      <Popover label={active ? `Filtros: ${active}` : "Filtrar notas"} className={`button button-quiet ${active ? "is-active" : ""}`} align="end" chevron
        trigger={<><ListFilter size={16} /><span>{active ? `Filtros: ${active}` : "Filtrar"}</span></>}>
        {() => (
          <>
            {FLAGS.map(({ key, label, Icon }) => (
              <MenuItem key={key} multiple icon={<Icon size={15} />} checked={filter[key]} onSelect={() => onFilter({ ...filter, [key]: !filter[key] })}>{label}</MenuItem>
            ))}
            {tags.length > 0 && <div className="menu-heading">Etiquetas</div>}
            {tags.map((tag) => (
              <MenuItem key={tag} multiple icon={<Tag size={15} />} checked={filter.tags.includes(tag)} onSelect={() => onFilter({ ...filter, tags: toggleItem(filter.tags, tag) })}>{tag}</MenuItem>
            ))}
            {templates.length > 0 && <div className="menu-heading">Plantillas</div>}
            {templates.map((id) => {
              const Icon = templateIcon(id);
              return <MenuItem key={id} multiple icon={<Icon size={15} />} checked={filter.templates.includes(id)} onSelect={() => onFilter({ ...filter, templates: toggleItem(filter.templates, id) })}>{templateName(id)}</MenuItem>;
            })}
          </>
        )}
      </Popover>
      <Popover label={`Ordenar notas: ${SORT_LABELS[sort]}`} className="button button-quiet" align="end" chevron trigger={<><ArrowDownUp size={16} /><span>{SORT_LABELS[sort]}</span></>}>
        {(close) => (Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
          <MenuItem key={mode} checked={sort === mode} onSelect={() => { onSort(mode); close(); }}>{SORT_LABELS[mode]}</MenuItem>
        ))}
      </Popover>
    </div>
  );
}

// Filtros activos a la vista: se quitan de uno en uno o todos a la vez
export function ActiveFilters({ filter, onFilter }: Pick<BoardFiltersProps, "filter" | "onFilter">) {
  if (countFilters(filter) === 0) return null;
  const chip = (key: string, label: string, next: BoardFilter) => (
    <button type="button" className="chip" key={key} onClick={() => onFilter(next)} aria-label={`Quitar filtro ${label}`}>{label}<X size={13} /></button>
  );
  return (
    <div className="chips">
      {FLAGS.filter(({ key }) => filter[key]).map(({ key, label }) => chip(key, label, { ...filter, [key]: false }))}
      {filter.tags.map((tag) => chip(`tag-${tag}`, tag, { ...filter, tags: toggleItem(filter.tags, tag) }))}
      {filter.templates.map((id) => chip(`template-${id}`, templateName(id), { ...filter, templates: toggleItem(filter.templates, id) }))}
      <button type="button" className="chips-clear" onClick={() => onFilter(NO_FILTER)}>Quitar todos</button>
    </div>
  );
}
