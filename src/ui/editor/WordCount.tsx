import { useEffect } from "react";
import { measureText, type TextStats } from "../../core/stats";
import { Observable, useObservable } from "../../state/observable";
import { Popover } from "../common/Menu";

const EMPTY: TextStats = { words: 0, characters: 0, minutes: 0 };
const stats = new Observable<TextStats>(EMPTY);
const QUIET_MS = 250;
let timer = 0;

// El recuento espera una pausa: contar en cada tecla penalizaría las notas largas
export function reportText(text: string | (() => string)): void {
  window.clearTimeout(timer);
  if (typeof text === "string") stats.set(measureText(text));
  else timer = window.setTimeout(() => stats.set(measureText(text())), QUIET_MS);
}

const number = new Intl.NumberFormat("es");

export function WordCount({ noteId }: { noteId: string }) {
  const { words, characters, minutes } = useObservable(stats);
  useEffect(() => () => {
    window.clearTimeout(timer);
  }, [noteId]);
  const label = `${words === 1 ? "1 palabra" : `${number.format(words)} palabras`}${minutes ? `, ${minutes} min` : ""}`;
  return (
    <Popover role="dialog" label={`Recuento: ${label}`} className="word-count" align="end" trigger={label}>
      {() => (
        <dl className="stats">
          <dt>Palabras</dt><dd>{number.format(words)}</dd>
          <dt>Caracteres</dt><dd>{number.format(characters)}</dd>
          <dt>Lectura</dt><dd>{minutes === 0 ? "Sin texto" : `${minutes} min`}</dd>
        </dl>
      )}
    </Popover>
  );
}
