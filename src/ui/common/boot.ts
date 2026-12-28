import type { NotesStore } from "../../state/NotesStore";
import { prefersReducedMotion } from "./motion";

// Duración total: 5 s. Los tiempos de la cascada, el cristal y el rótulo están en base.css.
const SHOW_MS = 4300;
const DISSOLVE_MS = 700;
const SKIP_MS = 220;
const MODIFIERS = new Set(["Control", "Shift", "Alt", "AltGraph", "Meta"]);

const wait = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });

function whenLoaded(phase: NotesStore["phase"]): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (phase.get() === "loading") return;
      unsubscribe();
      resolve();
    };
    const unsubscribe = phase.subscribe(check);
    check();
  });
}

// La ventana nace oculta y se muestra al cargar la página: antes de eso, la animación se perdería
async function whenVisible(): Promise<void> {
  if (document.readyState !== "complete") await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

// Un clic o una tecla omiten la portada. La tecla no llega a la app, salvo que sea un atajo.
function whenSkipped(boot: HTMLElement, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    boot.addEventListener("click", () => resolve(), { signal });
    window.addEventListener("keydown", (event) => {
      if (MODIFIERS.has(event.key)) return;
      if (!event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      if (!event.repeat) resolve();
    }, { capture: true, signal });
  });
}

// Portada de arranque. Vive en index.html para verse antes que React y nunca se retira sin las notas cargadas.
export async function dismissBoot(phase: NotesStore["phase"]): Promise<void> {
  const boot = document.getElementById("boot");
  if (!boot) return;
  const loaded = whenLoaded(phase);
  if (prefersReducedMotion()) {
    boot.dataset.playing = "";
    await loaded;
    boot.remove();
    return;
  }

  const app = document.getElementById("root");
  const listeners = new AbortController();
  if (app) app.inert = true;
  let fade = DISSOLVE_MS;
  const skipped = whenSkipped(boot, listeners.signal).then(() => { fade = SKIP_MS; });
  const shown = whenVisible().then(() => {
    boot.dataset.playing = "";
    return wait(SHOW_MS);
  });
  await Promise.race([shown, skipped]);
  await loaded;

  // Disolución: la app ya responde mientras la portada se desvanece
  listeners.abort();
  if (app) app.inert = false;
  boot.style.pointerEvents = "none";
  const timing: KeyframeAnimationOptions = { duration: fade, easing: "ease-in-out", fill: "forwards" };
  boot.querySelector(".boot-grid")?.animate([{ transform: "none" }, { transform: "scale(1.05)" }], timing);
  await boot.animate([{ opacity: 1 }, { opacity: 0 }], timing).finished.catch(() => undefined);
  boot.remove();
}
