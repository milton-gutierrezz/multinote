import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { trapFocus } from "./focus";
import { fadeOutCopy } from "./motion";

interface DialogProps {
  title: string;
  className?: string;
  onClose: () => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  children: ReactNode;
}

// Diálogo nativo: el navegador bloquea el fondo, atiende Esc y devuelve el foco al cerrar
export function Dialog({ title, className = "", onClose, onKeyDown, children }: DialogProps) {
  const element = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = element.current;
    dialog?.showModal();
    // El autoFocus de React llega antes de que el diálogo sea visible
    dialog?.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => {
      if (!dialog) return;
      fadeOutCopy(dialog);
      dialog.close();
    };
  }, []);
  return (
    <dialog ref={element} className={`modal ${className}`} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }} onKeyDown={(event) => { onKeyDown?.(event); trapFocus(event); }}>
      <header className="modal-header">
        <h2>{title}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
      </header>
      {children}
    </dialog>
  );
}
