import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { BookOpen, Brush, Network, Share2, StickyNote, X, type LucideIcon } from "lucide-react";
import { manual } from "../../state/dialogs";
import { useObservable } from "../../state/observable";
import { hideManual, manualHidden } from "../../state/settings";
import { fadeOutCopy } from "../common/motion";

export type ManualTab = "tablero" | "cuaderno" | "pizarra" | "capas" | "exportar";
interface Entry { title: string; text: ReactNode; keys?: string }
interface Chapter { id: ManualTab; label: string; Icon: LucideIcon; intro: string; entries: readonly Entry[] }

const CHAPTERS: readonly Chapter[] = [
  {
    id: "tablero", label: "Tablero", Icon: StickyNote, intro: "Todas tus notas como miniaturas. Cada una se abre en su propia pestaña.",
    entries: [
      { title: "Crear", text: "Con Nueva nota, o desde un bloc: cada plantilla trae ya su estructura.", keys: "Ctrl N" },
      { title: "Comandos", text: "Busca cualquier nota o acción escribiendo su nombre.", keys: "Ctrl K" },
      { title: "Buscar y filtrar", text: "El campo de arriba busca en el texto de todas las notas. Los filtros se combinan entre sí.", keys: "Ctrl F" },
      { title: "Agrupar", text: "Pulsa Seleccionar, elige varias notas y júntalas en un cuaderno o una pizarra.", keys: "Ctrl G" },
      { title: "Copiar un estilo", text: "En los tres puntos de una nota, Copiar estilo a otras. Después pulsa las notas que deban llevarlo." },
      { title: "Guardar", text: "Se guarda solo en este equipo. Lo que tires se puede recuperar durante 30 días." },
    ],
  },
  {
    id: "cuaderno", label: "Cuaderno", Icon: BookOpen, intro: "Varias notas en páginas, con su Índice a la izquierda. Aquí también está lo básico para escribir.",
    entries: [
      { title: "Pasar página", text: "Con las flechas o desde el Índice. El doble clic abre la página para editarla.", keys: "← →" },
      { title: "Ordenar", text: "Las flechas al pie del Índice adelantan o atrasan la página actual." },
      { title: "Insertar al escribir", text: <>Escribe <b>/</b> en un renglón y elige: <b>/cita</b>, <b>/lista</b>, <b>/divisor</b>, <b>/tareas</b>, <b>/fecha</b>.</>, keys: "/" },
      { title: "Buscar en la nota", text: "Marca las coincidencias y salta de una a otra con Intro.", keys: "Ctrl F" },
      { title: "Solo lectura", text: "El candado protege el texto, los dibujos y el estilo de cambios sin querer. En un grupo, también su orden y su pizarra.", keys: "Ctrl Mayús K" },
      { title: "Estilo", text: "La paleta de la cabecera cambia papel, letra y acabado. También copia y pega estilos entre notas.", keys: "Ctrl Alt C / V" },
    ],
  },
  {
    id: "pizarra", label: "Pizarra", Icon: Network, intro: "Un lienzo sin límites para ordenar las notas de un grupo. En el tablero se resume en un Mapa.",
    entries: [
      { title: "Moverse", text: "Arrastra el fondo para desplazarte. Ctrl y la rueda acercan o alejan." },
      { title: "Conectar", text: "Pulsa el icono de curva de una nota y después la de destino. Repetirlo quita la flecha." },
      { title: "Marcos", text: "Delimitan una sección. Al mover un marco por su cabecera, lo que contiene va con él." },
      { title: "Texto suelto", text: "Doble clic en el fondo para escribir una anotación. Ctrl e Intro la terminan." },
      { title: "Deshacer", text: "Cada pizarra recuerda sus pasos mientras la app esté abierta.", keys: "Ctrl Z" },
      { title: "Cuadrícula", text: "Encaja las piezas y muestra una guía cuando coinciden con otras." },
      { title: "Orientarse", text: "Ver todo encuadra la pizarra, Centrar conserva el zoom y el Mapa te lleva a donde pulses." },
    ],
  },
  {
    id: "capas", label: "Lápiz y capas", Icon: Brush, intro: "Dibuja y pega sobre la hoja, por encima o por debajo del texto.",
    entries: [
      { title: "Lápiz, Pincel y Borrador", text: "Pulsa Dibujar. El Pincel es un marcador translúcido y el Borrador quita trazos enteros." },
      { title: "Deshacer", text: "El dibujo lleva su propio historial, separado del texto.", keys: "Ctrl Z" },
      { title: "Pegatinas", text: "Están por categorías. Se arrastran, se giran por arriba y se escalan por la esquina." },
      { title: "Orden", text: "Con una capa elegida: Traer al frente, Enviar al fondo, Subir o Bajar.", keys: "RePág AvPág" },
      { title: "Respecto al texto", text: "Encima del texto o Debajo del texto la colocan de un solo paso." },
      { title: "Volver a escribir", text: "Listo, o la tecla Esc.", keys: "Esc" },
    ],
  },
  {
    id: "exportar", label: "Exportar", Icon: Share2, intro: "Desde el botón Compartir de una nota o un grupo.",
    entries: [
      { title: "Captura", text: "Una imagen PNG de lo que ves: la nota, la página del cuaderno o la pizarra entera. Se copia lista para pegar en un chat o se guarda en un archivo." },
      { title: "Pliego", text: "Un PDF en A4, con páginas numeradas. El de un cuaderno lleva portada e índice; el de una pizarra empieza por el lienzo completo." },
      { title: "Markdown", text: "Solo el texto, para llevarlo a otra app." },
      { title: "Copia .json", text: "La nota completa, con su estilo y sus capas. Se vuelve a abrir con Importar respaldo." },
      { title: "Respaldo completo", text: "En los tres puntos del lateral del tablero. Guárdalo de vez en cuando en otro disco." },
    ],
  },
];

// Manual flotante. No es modal: la nota sigue visible y el cursor se queda donde estaba.
export function ManualPanel({ context }: { context: ManualTab }) {
  const request = useObservable(manual);
  const hidden = useObservable(manualHidden);
  const panel = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<ManualTab>(context);
  const chapter = CHAPTERS.find(({ id }) => id === tab) ?? CHAPTERS[0];

  // Al cambiar de sitio en la app, pasa a la sección que corresponde
  useEffect(() => setTab(context), [context]);

  // Con el teclado, el foco entra en el panel y al cerrar vuelve a donde estaba
  const origin = useRef<Element | null>(null);
  useEffect(() => {
    if (!request?.focus) return;
    if (!panel.current?.contains(document.activeElement)) origin.current = document.activeElement;
    panel.current?.querySelector<HTMLElement>("[role='tab'][aria-selected='true']")?.focus();
  }, [request]);

  useLayoutEffect(() => {
    const element = panel.current;
    return () => {
      if (!element) return;
      const back = element.contains(document.activeElement) ? origin.current : null;
      fadeOutCopy(element);
      if (back instanceof HTMLElement) window.setTimeout(() => back.focus(), 0);
    };
  }, []);
  const close = () => manual.set(null);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open], .popover:not(.is-leaving), .find-bar")) return;
      event.preventDefault();
      event.stopPropagation();
      manual.set(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Se puede apartar arrastrando la cabecera, sin salir de la ventana
  const drag = (event: PointerEvent) => {
    const element = panel.current;
    if (!element || event.button !== 0 || (event.target as Element).closest("button")) return;
    const box = element.getBoundingClientRect();
    const move = (moved: globalThis.PointerEvent) => {
      const left = Math.min(window.innerWidth - box.width - 8, Math.max(8, box.left + moved.clientX - event.clientX));
      const top = Math.min(window.innerHeight - 80, Math.max(8, box.top + moved.clientY - event.clientY));
      Object.assign(element.style, { left: `${left}px`, top: `${top}px`, right: "auto", bottom: "auto" });
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const onTabKey = (event: KeyboardEvent) => {
    const index = CHAPTERS.findIndex(({ id }) => id === tab);
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: CHAPTERS.length - 1 }[event.key];
    const next = target === undefined ? undefined : CHAPTERS[(target + CHAPTERS.length) % CHAPTERS.length];
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    setTab(next.id);
    panel.current?.querySelector<HTMLElement>(`#manual-${next.id}`)?.focus();
  };

  if (!chapter) return null;
  return (
    // Pulsar dentro no le quita el cursor a la nota
    <aside ref={panel} className="manual" role="dialog" aria-label="Manual" onMouseDown={(event) => event.preventDefault()}>
      <header onPointerDown={drag}>
        <h2>Manual</h2>
        <button type="button" className="icon-button" onClick={close} aria-label="Cerrar el manual" data-tip="Cerrar (Esc)"><X size={17} /></button>
      </header>
      <div className="manual-tabs" role="tablist" aria-label="Secciones del manual" onKeyDown={onTabKey}>
        {CHAPTERS.map(({ id, label, Icon }) => (
          <button key={id} type="button" id={`manual-${id}`} role="tab" aria-selected={id === tab} aria-controls="manual-page" tabIndex={id === tab ? 0 : -1} onClick={() => setTab(id)}><Icon size={17} />{label}</button>
        ))}
      </div>
      <div className="manual-page" id="manual-page" role="tabpanel" aria-labelledby={`manual-${tab}`} tabIndex={0} key={tab}>
        <p>{chapter.intro}</p>
        <dl>
          {chapter.entries.map(({ title, text, keys }) => (
            <div key={title}><dt>{title}{keys && <kbd>{keys}</kbd>}</dt><dd>{text}</dd></div>
          ))}
        </dl>
      </div>
      <footer>
        <label><input type="checkbox" className="check" checked={hidden} onChange={(event) => hideManual(event.target.checked)} />No volver a mostrar al abrir la app</label>
        <kbd>F1</kbd>
      </footer>
    </aside>
  );
}
