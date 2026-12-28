import { memo, useRef } from "react";
import { Archive, BookCopy, Download, FileText, Keyboard, LayoutGrid, LayoutTemplate, MoreHorizontal, Pin, Rows3, StickyNote, Trash2, Upload } from "lucide-react";
import { VIEW_LABELS, VIEW_ORDER, type BoardView } from "../../core/views";
import { exportAll, importFile } from "../../app/transfer";
import { palette, shortcutsOpen } from "../../state/dialogs";
import { TEXT_SCALES, setTextScale, toggleDensity, useDensity, useTextScale } from "../../state/settings";
import { Logo } from "../common/Logo";
import { MenuItem, Popover } from "../common/Menu";
import { transition } from "../common/motion";
import { ThemeButton } from "../common/ThemeButton";

interface SideNavProps { view: BoardView; counts: Record<BoardView, number>; onView: (view: BoardView) => void }

const ICONS = { board: StickyNote, groups: BookCopy, pinned: Pin, archive: Archive, trash: Trash2 };

// Lateral del tablero: vistas y herramientas generales
export const SideNav = memo(function SideNav({ view, counts, onView }: SideNavProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const density = useDensity();
  const textScale = useTextScale();
  const densityLabel = density === "studio" ? "Miniaturas limpias" : "Miniaturas de estudio";

  return (
    <div className="side">
      <div className="side-brand"><Logo variant="compact" className="side-logo" /><Logo variant="mark" className="side-mark" /></div>
      <nav className="side-tabs" aria-label="Vistas">
        {VIEW_ORDER.map((id) => {
          const Icon = ICONS[id];
          return (
            <button key={id} type="button" className="side-tab" data-view={id} aria-current={view === id ? "page" : undefined} aria-label={counts[id] > 0 ? `${VIEW_LABELS[id]}: ${counts[id]}` : VIEW_LABELS[id]} onClick={() => onView(id)}>
              <Icon size={18} /><span className="side-label">{VIEW_LABELS[id]}</span>{counts[id] > 0 && <span className="side-count">{counts[id]}</span>}
            </button>
          );
        })}
      </nav>
      <div className="side-tools" role="group" aria-label="Herramientas">
        <button type="button" className="icon-button" onClick={() => palette.set("templates")} aria-label="Plantillas y estilos" data-tip="Plantillas y estilos"><LayoutTemplate size={18} /></button>
        <button type="button" className="icon-button" onClick={() => void transition("theme", toggleDensity)} aria-label={densityLabel} data-tip={densityLabel}>
          {density === "studio" ? <Rows3 size={18} /> : <LayoutGrid size={18} />}
        </button>
        <ThemeButton />
        <Popover label="Más opciones" title="Más opciones" className="icon-button" trigger={<MoreHorizontal size={18} />}>
          {(close) => (
            <>
              <MenuItem icon={<Download size={16} />} onSelect={() => { close(); void exportAll("json"); }}>Exportar respaldo completo</MenuItem>
              <MenuItem icon={<FileText size={16} />} onSelect={() => { close(); void exportAll("md"); }}>Exportar notas en Markdown</MenuItem>
              <MenuItem icon={<Upload size={16} />} onSelect={() => { close(); fileInput.current?.click(); }}>Importar respaldo</MenuItem>
              <MenuItem icon={<Keyboard size={16} />} onSelect={() => { close(); shortcutsOpen.set(true); }}>Atajos de teclado</MenuItem>
              <div className="menu-heading">Tamaño del texto</div>
              {TEXT_SCALES.map(({ value, label }) => (
                <MenuItem key={value} checked={textScale === value} onSelect={() => { close(); setTextScale(value); }}>{label}</MenuItem>
              ))}
            </>
          )}
        </Popover>
      </div>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void importFile(file);
      }} />
    </div>
  );
});
