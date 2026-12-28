import type { Theme } from "../../core/color";
import { isBlank, type GroupPage, type NoteGroup } from "../../core/groups";
import { previewOf } from "../../core/preview";
import { PaperChip } from "../common/PaperChip";
import { Mapa } from "../group/Mapa";

const SHOWN = 3;

// Lo que reúne un grupo, dentro de su miniatura: el Índice de un cuaderno o el Mapa de una pizarra
export function GroupThumbs({ group, pages, theme }: { group: NoteGroup; pages: readonly GroupPage[]; theme: Theme }) {
  if (group.mode === "board" && !isBlank(group, pages)) return <Mapa className="group-thumbs group-map" group={group} pages={pages} theme={theme} />;
  if (pages.length === 0) return <span className="group-thumbs group-thumbs-empty">Sin notas todavía</span>;
  // Con más páginas de las que caben, el último renglón dice cuántas faltan
  const listed = pages.slice(0, pages.length > SHOWN ? SHOWN - 1 : SHOWN);
  return (
    <span className="group-thumbs group-index-list">
      {listed.map(({ note }, index) => (
        <span key={note.id}><i>{index + 1}</i><PaperChip style={note.style} theme={theme} /><b>{previewOf(note).title}</b></span>
      ))}
      {pages.length > listed.length && <span className="group-rest">y {pages.length - listed.length} más</span>}
    </span>
  );
}
