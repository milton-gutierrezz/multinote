import type { CSSProperties } from "react";
import type { TaskCount } from "../../editor/TaskStrike";
import { Observable, useObservable } from "../../state/observable";

const progress = new Observable<TaskCount>({ done: 0, total: 0 });

export function reportTasks({ done, total }: TaskCount): void {
  const current = progress.get();
  if (current.done !== done || current.total !== total) progress.set({ done, total });
}

// Avance de las tareas de la nota abierta. Sin tareas no ocupa sitio.
export function TaskProgress() {
  const { done, total } = useObservable(progress);
  if (total === 0) return null;
  return (
    <span className="task-progress" role="img" aria-label={`Tareas hechas: ${done} de ${total}`} style={{ "--done": done / total } as CSSProperties}>
      <i /><span>{done} de {total}</span>
    </span>
  );
}
