import { Fragment } from "react";
import { useObservable } from "../../state/observable";
import { confirmation, shortcutsOpen, styleStudio } from "../../state/dialogs";
import { StyleStudio } from "../style/StyleStudio";
import { Dialog } from "./Dialog";

const SHORTCUTS: ReadonlyArray<readonly [keys: string, action: string]> = [
  ["Ctrl N", "Nueva nota"],
  ["Ctrl K", "Paleta de comandos"],
  ["Ctrl O", "Todas las notas e historial"],
  ["Ctrl Tab", "Pasar a la pestaña siguiente"],
  ["Ctrl W", "Cerrar la pestaña"],
  ["Ctrl F", "Buscar en el tablero o dentro de la nota abierta"],
  ["F1", "Manual"],
  ["/", "Insertar una cita, una lista, un divisor…"],
  ["Ctrl S", "Guardar ahora"],
  ["Ctrl D", "Duplicar la nota"],
  ["Ctrl G", "Seleccionar notas o agrupar las elegidas"],
  ["Ctrl E", "Archivar o sacar del archivo"],
  ["Ctrl Mayús P", "Fijar o desfijar"],
  ["Ctrl Mayús K", "Solo lectura"],
  ["Ctrl Alt C / V", "Copiar o pegar el estilo"],
  ["Ctrl Mayús Supr", "Mover a la papelera"],
  ["Esc", "Cerrar, soltar o volver atrás"],
  ["Alt ← →", "Mover la tarea a otra columna"],
  ["Ctrl Z", "Deshacer en la nota, el dibujo o la pizarra"],
  ["Ctrl /", "Ver estos atajos"],
];

export function GlobalDialogs() {
  const question = useObservable(confirmation);
  const studio = useObservable(styleStudio);
  const shortcuts = useObservable(shortcutsOpen);
  return (
    <>
      {studio && <StyleStudio key={studio.draft.id} draft={studio.draft} isNew={studio.isNew} onClose={() => styleStudio.set(null)} />}
      {shortcuts && (
        <Dialog title="Atajos de teclado" className="modal-small" onClose={() => shortcutsOpen.set(false)}>
          <dl className="shortcuts">
            {SHORTCUTS.map(([keys, action]) => <Fragment key={keys}><dt>{action}</dt><dd><kbd>{keys}</kbd></dd></Fragment>)}
          </dl>
          <p className="hint">En el tablero, muévete con las flechas y abre con Intro. Los atajos actúan sobre la miniatura que tiene el foco. En un cuaderno, las flechas pasan de página.</p>
        </Dialog>
      )}
      {question && (
        <Dialog title={question.title} className="modal-small" onClose={() => question.resolve(false)}>
          <p className="modal-text">{question.message}</p>
          <footer className="modal-footer">
            <button type="button" className="button" onClick={() => question.resolve(false)}>Cancelar</button>
            <button type="button" className="button button-danger" onClick={() => question.resolve(true)}>{question.actionLabel}</button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
