import { X } from "lucide-react";
import { useObservable } from "../../state/observable";
import { store } from "../../state/session";
import { dismissToast, toast } from "../../state/toasts";

// Avisos: errores persistentes y confirmaciones temporales
export function Notices() {
  const error = useObservable(store.error);
  const current = useObservable(toast);
  return (
    <div className="notices">
      {error && (
        <div className="notice notice-error" role="alert">
          <span>{error}</span>
          <button type="button" className="icon-button" onClick={() => store.error.set("")} aria-label="Cerrar aviso"><X size={16} /></button>
        </div>
      )}
      <div role="status">
        {current && (
          <div className="notice" key={current.id}>
            <span>{current.message}</span>
            {current.actionLabel && (
              <button type="button" className="notice-action" onClick={() => { dismissToast(); current.onAction?.(); }}>
                {current.actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
