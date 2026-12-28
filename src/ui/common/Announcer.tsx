import { useEffect } from "react";
import { announce, announcement } from "../../state/announcer";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";

export function Announcer({ noteId }: { noteId: string }) {
  const message = useObservable(announcement);
  const status = useObservable(store.saves, (saves) => saves[noteId]);
  // Se anuncia el resultado, no cada paso intermedio del guardado
  useEffect(() => {
    if (status === "saved") announce("Guardado");
    if (status === "error") announce("No se pudo guardar");
  }, [status]);
  return <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">{message}</div>;
}
