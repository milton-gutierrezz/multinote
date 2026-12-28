import { flushSync } from "react-dom";
import type { BoardView } from "../../core/views";

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type TransitionKind = "open" | "close" | "theme";
const CAPTURE_LIMIT_MS = 180;
const EASE = "cubic-bezier(.2, .8, .2, 1)";

// Transición compartida entre vistas; sin soporte o con movimiento reducido, el cambio es inmediato
export function transition(kind: TransitionKind, update: () => void): Promise<void> {
  if (!("startViewTransition" in document) || prefersReducedMotion()) {
    flushSync(update);
    return Promise.resolve();
  }
  const root = document.documentElement;
  root.dataset.transition = kind;
  let applied = false;
  const view = document.startViewTransition(() => {
    applied = true;
    flushSync(update);
  });
  view.ready.catch(() => undefined);
  // En un equipo lento, el cambio de vista importa más que la animación: si tarda, se omite
  window.setTimeout(() => { if (!applied) view.skipTransition(); }, CAPTURE_LIMIT_MS);
  return view.finished.catch(() => undefined).then(() => {
    if (root.dataset.transition === kind) delete root.dataset.transition;
  });
}

const sheetOf = (noteId: string) => document.querySelector<HTMLElement>(`[data-note="${CSS.escape(noteId)}"] .miniatura-sheet`);

// Salida de una miniatura hacia el separador al que va. Solo anima transform y opacity.
export async function sendCardTo(noteId: string, view: BoardView): Promise<void> {
  const card = sheetOf(noteId);
  const tab = document.querySelector<HTMLElement>(`[data-view="${view}"]`);
  if (!card || !tab || prefersReducedMotion()) return;
  const from = card.getBoundingClientRect();
  const to = tab.getBoundingClientRect();
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - from.top;
  await card.animate(
    [{ transform: "none", opacity: 1 }, { transform: `translate(${x * 0.35}px, ${y * 0.35}px) scale(.72) rotate(-3deg)`, opacity: 0.85, offset: 0.45 }, { transform: `translate(${x}px, ${y}px) scale(.08)`, opacity: 0 }],
    { duration: 340, easing: "cubic-bezier(.5, 0, .75, .4)", fill: "forwards" },
  ).finished.catch(() => undefined);
  tab.animate([{ transform: "none" }, { transform: "translateX(4px)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
}

// Pulso único que confirma fijar, duplicar o copiar
export function pulseCard(noteId: string): void {
  if (prefersReducedMotion()) return;
  sheetOf(noteId)?.animate([{ transform: "scale(1)" }, { transform: "scale(1.018)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
}

// Despedida de un menú o diálogo que React ya va a desmontar: se anima una copia inerte
export function fadeOutCopy(element: HTMLElement, scale = 0.98): void {
  if (prefersReducedMotion() || !element.isConnected) return;
  const { left, top, width, height } = element.getBoundingClientRect();
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute("open");
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  Object.assign(copy.style, { position: "fixed", display: "block", inset: "auto", left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, maxHeight: "none", margin: "0", animation: "none", overflow: "hidden", transformOrigin: getComputedStyle(element).transformOrigin });
  copy.classList.add("is-leaving");
  document.body.append(copy);
  copy.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `scale(${scale})` }], { duration: 130, easing: EASE, fill: "forwards" })
    .finished.catch(() => undefined).then(() => copy.remove());
}
