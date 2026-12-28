import { useEffect, useRef } from "react";

const DELAY_MS = 380;
const GAP = 8;

// Ayudas emergentes: una sola capa para toda la app. Lee data-tip y separa el atajo entre paréntesis.
export function Tooltips() {
  const tip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = tip.current;
    if (!element) return;
    // La capa superior del navegador la mantiene visible también sobre los diálogos
    element.setAttribute("popover", "manual");
    let timer = 0;
    let owner: Element | null = null;

    const hide = () => {
      window.clearTimeout(timer);
      owner = null;
      if (element.matches(":popover-open")) element.hidePopover();
    };
    const show = (target: HTMLElement) => {
      const [, label = "", keys = ""] = /^(.*?)(?:\s\(([^)]+)\))?$/.exec(target.dataset.tip ?? "") ?? [];
      if (!label || !target.isConnected || target.getAttribute("aria-expanded") === "true") return;
      element.replaceChildren(label);
      if (keys) element.append(Object.assign(document.createElement("kbd"), { textContent: keys.replaceAll("+", " ") }));
      element.showPopover();
      const box = target.getBoundingClientRect();
      const above = box.top > element.offsetHeight + GAP * 2;
      element.style.left = `${Math.max(GAP, Math.min(box.left + box.width / 2 - element.offsetWidth / 2, window.innerWidth - element.offsetWidth - GAP))}px`;
      element.style.top = `${above ? box.top - element.offsetHeight - GAP : box.bottom + GAP}px`;
    };
    const enter = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === "touch") return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tip]") : null;
      if (target === owner) return;
      hide();
      if (!target || (event.type === "focusin" && !target.matches(":focus-visible"))) return;
      owner = target;
      timer = window.setTimeout(() => show(target), DELAY_MS);
    };

    document.addEventListener("pointerover", enter);
    document.addEventListener("focusin", enter);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("keydown", hide, true);
    document.addEventListener("scroll", hide, true);
    return () => {
      hide();
      document.removeEventListener("pointerover", enter);
      document.removeEventListener("focusin", enter);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("keydown", hide, true);
      document.removeEventListener("scroll", hide, true);
    };
  }, []);

  // El nombre accesible ya está en aria-label: la ayuda es solo visual
  return <div ref={tip} className="tooltip" aria-hidden="true" />;
}
