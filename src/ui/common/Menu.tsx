import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { fadeOutCopy } from "./motion";

const GAP = 6;
const MARGIN = 8;

// Dentro de un menú las opciones son menuitem; en un panel de otro tipo, botones normales
const InMenu = createContext(true);

interface PopoverProps {
  label: string;
  title?: string;
  trigger: ReactNode;
  className?: string;
  panelClassName?: string;
  align?: "start" | "end";
  chevron?: boolean;
  role?: "menu" | "dialog";
  tabIndex?: number;
  children: (close: () => void) => ReactNode;
}

// Panel anclado a un botón. Vive en body para que ningún contenedor con scroll lo recorte.
export function Popover({ label, title, trigger, className = "", panelClassName = "", align = "start", chevron = false, role = "menu", tabIndex, children }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Abierto con el teclado, el foco entra en el panel; con el ratón se queda donde estaba
  const keyboard = useRef(false);

  const close = useCallback(() => {
    // Solo se devuelve el foco si estaba dentro del panel; si seguía en el editor, no se toca
    if (panel.current?.contains(document.activeElement)) button.current?.focus();
    if (panel.current) fadeOutCopy(panel.current);
    setOpen(false);
  }, []);

  useLayoutEffect(() => {
    if (!open || !button.current || !panel.current) return;
    const element = panel.current;
    const anchor = button.current.getBoundingClientRect();
    // Se abre hacia el lado con más espacio y nunca tapa su propio botón
    const spaceBelow = window.innerHeight - anchor.bottom - GAP - MARGIN;
    const spaceAbove = anchor.top - GAP - MARGIN;
    const below = element.offsetHeight <= spaceBelow || spaceBelow >= spaceAbove;
    element.style.maxHeight = `${Math.min(480, below ? spaceBelow : spaceAbove)}px`;
    const { offsetWidth: width, offsetHeight: height } = element;
    const left = align === "end" ? anchor.right - width : anchor.left;
    element.style.left = `${Math.max(MARGIN, Math.min(left, window.innerWidth - width - MARGIN))}px`;
    element.style.top = `${below ? anchor.bottom + GAP : anchor.top - GAP - height}px`;
    // La escala nace en el centro del botón que lo abrió
    const originX = anchor.left + anchor.width / 2 - Number.parseFloat(element.style.left);
    element.style.transformOrigin = `${originX}px ${below ? "0" : "100%"}`;
    if (keyboard.current) (element.querySelector<HTMLElement>("[aria-checked='true'], [aria-pressed='true']") ?? element.querySelector("button"))?.focus();
  }, [align, open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      const inside = panel.current?.contains(document.activeElement) ?? false;
      if (event.key === "Tab" && inside) {
        event.preventDefault();
        close();
        return;
      }
      const jump = { Home: 0, End: -1 }[event.key];
      if (jump !== undefined && inside) {
        event.preventDefault();
        [...(panel.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [])].at(jump)?.focus();
        return;
      }
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>("button:not(:disabled)")];
      if (items.length === 0) return;
      event.preventDefault();
      event.stopPropagation();
      const index = items.indexOf(document.activeElement as HTMLElement);
      items[(index + step + items.length) % items.length]?.focus();
    };
    const onResize = () => close();
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onResize);
    };
  }, [close, open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        tabIndex={tabIndex}
        aria-label={label}
        aria-haspopup={role}
        aria-expanded={open}
        data-tip={title}
        // Conserva la selección del editor al abrir el menú
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          keyboard.current = event.detail === 0;
          if (open) close(); else setOpen(true);
        }}
      >
        {trigger}
        {chevron && <ChevronDown size={14} className="chevron" />}
      </button>
      {open && createPortal(
        <div ref={panel} className={`popover ${panelClassName}`} role={role} aria-label={label} onMouseDown={(event) => event.preventDefault()}>
          <InMenu.Provider value={role === "menu"}>{children(close)}</InMenu.Provider>
        </div>,
        document.body,
      )}
    </>
  );
}

interface MenuItemProps { children: ReactNode; onSelect: () => void; icon?: ReactNode; checked?: boolean; multiple?: boolean; danger?: boolean }

export function MenuItem({ children, onSelect, icon, checked, multiple = false, danger = false }: MenuItemProps) {
  const inMenu = useContext(InMenu);
  const menuRole = checked === undefined ? "menuitem" : multiple ? "menuitemcheckbox" : "menuitemradio";
  return (
    <button
      type="button"
      className={`menu-item ${danger ? "menu-item-danger" : ""}`}
      role={inMenu ? menuRole : undefined}
      aria-checked={inMenu ? checked : undefined}
      aria-pressed={inMenu ? undefined : checked}
      onClick={onSelect}
    >
      {icon}
      <span className="menu-item-label">{children}</span>
      {checked && <Check size={15} className="menu-item-check" />}
    </button>
  );
}
