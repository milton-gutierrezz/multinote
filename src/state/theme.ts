import type { Theme } from "../core/color";
import { platform } from "../platform";
import { Observable, useObservable } from "./observable";
import { readPreference, writePreference } from "./preferences";

const STORAGE_KEY = "notas-theme";
const CHROME: Record<Theme, string> = { dark: "#26292c", light: "#e8e1d5" };

const theme = new Observable<Theme>(readPreference(STORAGE_KEY) === "light" ? "light" : "dark");

function apply(value: Theme): void {
  document.documentElement.dataset.theme = value;
  document.querySelector("meta[name='theme-color']")?.setAttribute("content", CHROME[value]);
  platform.syncTheme(value);
}

export const initTheme = () => apply(theme.get());

export function toggleTheme(): void {
  const next: Theme = theme.get() === "dark" ? "light" : "dark";
  writePreference(STORAGE_KEY, next);
  apply(next);
  theme.set(next);
}

export const currentTheme = (): Theme => theme.get();
export const useTheme = () => useObservable(theme);
