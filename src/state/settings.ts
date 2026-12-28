import { Observable, useObservable } from "./observable";
import { readPreference, writePreference } from "./preferences";

// Preferencias de lectura: densidad del tablero y tamaño del texto
export type Density = "studio" | "clean";
export type TextScale = 1 | 1.125 | 1.25;

export const TEXT_SCALES: ReadonlyArray<{ value: TextScale; label: string }> = [
  { value: 1, label: "Normal" },
  { value: 1.125, label: "Grande" },
  { value: 1.25, label: "Muy grande" },
];

const DENSITY_KEY = "notas-density";
const SCALE_KEY = "notas-text-scale";
const storedScale = Number(readPreference(SCALE_KEY));

const density = new Observable<Density>(readPreference(DENSITY_KEY) === "clean" ? "clean" : "studio");
const textScale = new Observable<TextScale>(TEXT_SCALES.find(({ value }) => value === storedScale)?.value ?? 1);

function applyScale(value: TextScale): void {
  document.documentElement.style.fontSize = value === 1 ? "" : `${value * 100}%`;
}

export const initSettings = () => applyScale(textScale.get());

export function toggleDensity(): void {
  const next: Density = density.get() === "studio" ? "clean" : "studio";
  writePreference(DENSITY_KEY, next);
  density.set(next);
}

export function setTextScale(value: TextScale): void {
  writePreference(SCALE_KEY, String(value));
  applyScale(value);
  textScale.set(value);
}

// Pizarra: ajustar a la cuadrícula y mostrar el mapa
function flag(key: string, initial: boolean) {
  const saved = readPreference(key);
  const value = new Observable(saved === null ? initial : saved === "on");
  return { value, toggle: () => { writePreference(key, value.get() ? "off" : "on"); value.set(!value.get()); } };
}
export const gridSnap = flag("multinote-grid", false);
export const miniMap = flag("multinote-map", true);

// Manual: se abre solo en el primer arranque. Si se desmarca "No volver a mostrar", también en los siguientes.
const MANUAL_KEY = "multinote-manual";
export const manualHidden = new Observable(readPreference(MANUAL_KEY) !== "show");
export const isFirstRun = () => readPreference(MANUAL_KEY) === null;

export function hideManual(hidden: boolean): void {
  writePreference(MANUAL_KEY, hidden ? "hidden" : "show");
  manualHidden.set(hidden);
}

export const useDensity = () => useObservable(density);
export const useTextScale = () => useObservable(textScale);
