import type { BoardView } from "../../core/views";
import { TRASH_DAYS } from "../../core/note";
import { palette } from "../../state/dialogs";
import { Logo } from "../common/Logo";

interface EmptyBoardProps { view: BoardView; narrowed: boolean; onClear: () => void; onCreate: () => void }

const TEXTS: Record<BoardView, { title: string; text: string }> = {
  board: { title: "Aún no hay notas", text: "Empieza con una hoja limpia o elige una plantilla con la estructura ya puesta." },
  groups: { title: "Aún no hay grupos", text: "Reúne varias notas en un cuaderno de páginas o en una pizarra. En Notas, pulsa Seleccionar y elige cuáles." },
  pinned: { title: "Nada fijado todavía", text: "Fija las notas que consultas a diario y las tendrás aquí juntas." },
  archive: { title: "No hay nada archivado", text: "Archiva lo que ya no necesitas a la vista. Seguirá aquí, con sus etiquetas y su contenido." },
  trash: { title: "La papelera está vacía", text: `Lo que tires aquí se podrá recuperar durante ${TRASH_DAYS} días.` },
};

// Dos hojas sueltas y un lápiz; con búsqueda activa, una lupa sobre la hoja
function Illustration({ searching }: { searching: boolean }) {
  return (
    <svg className="empty-art" viewBox="0 0 200 140" aria-hidden="true">
      <g className="art-back"><path d="M38 34l74-12 14 84-74 12z" /></g>
      <g className="art-front">
        <path d="M66 26h78v66l-18 18H66z" />
        <path className="art-band" d="M66 26h78v14H66z" />
        <path className="art-fold" d="M144 92h-18v18z" />
        <path className="art-lines" d="M78 56h52M78 68h52M78 80h30" />
      </g>
      {searching
        ? <g className="art-tool"><circle cx="146" cy="84" r="19" /><path d="M160 98l18 18" /></g>
        : <g className="art-tool"><path d="M176 52l-40 52-12 6 2-13 40-52z" /><path d="M160 56l10 8" /></g>}
    </svg>
  );
}

export function EmptyBoard({ view, narrowed, onClear, onCreate }: EmptyBoardProps) {
  const { title, text } = narrowed
    ? { title: "Ninguna nota coincide", text: "Prueba con otra palabra, quita algún filtro o empieza una nota nueva." }
    : TEXTS[view];
  return (
    <div className="empty">
      {view === "board" && !narrowed ? <Logo className="empty-logo" /> : <Illustration searching={narrowed} />}
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="empty-actions">
        {narrowed && <button type="button" className="button" onClick={onClear}>Ver todas</button>}
        {(narrowed || view === "board") && <button type="button" className={`button ${narrowed ? "" : "button-primary"}`} onClick={onCreate}>Crear nota</button>}
        {view === "board" && !narrowed && <button type="button" className="button" onClick={() => palette.set("templates")}>Elegir plantilla</button>}
      </div>
    </div>
  );
}
