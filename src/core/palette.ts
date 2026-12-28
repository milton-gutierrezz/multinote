import type { NoteStyle } from "./note";

// Las tintas se guardan como variables CSS para que sigan siendo legibles al cambiar de tema.
export const INKS = [
  { id: "cian", label: "Cian" },
  { id: "ocre", label: "Ocre" },
  { id: "coral", label: "Coral" },
  { id: "musgo", label: "Musgo" },
  { id: "tinta", label: "Azul tinta" },
  { id: "ciruela", label: "Ciruela" },
] as const;

export const MARKS = [
  { id: "ocre", label: "Ocre" },
  { id: "musgo", label: "Musgo" },
  { id: "cian", label: "Cian" },
  { id: "coral", label: "Coral" },
] as const;

export const inkVar = (id: string) => `var(--ink-${id})`;
export const markVar = (id: string) => `var(--mark-${id})`;

export interface PaperPreset { id: string; name: string; backgroundColor: string; accentColor: string; textColor: string }

export const PAPERS: readonly PaperPreset[] = [
  { id: "hueso", name: "Hueso", backgroundColor: "#f4eddf", accentColor: "#a07437", textColor: "#2c2a26" },
  { id: "salvia", name: "Salvia", backgroundColor: "#c5d5ba", accentColor: "#4d6e42", textColor: "#22301e" },
  { id: "cielo", name: "Cielo", backgroundColor: "#bfd2e2", accentColor: "#3a6488", textColor: "#1e2c3a" },
  { id: "marea", name: "Marea", backgroundColor: "#b7d5d4", accentColor: "#2a686e", textColor: "#1a2f31" },
  { id: "arena", name: "Arena", backgroundColor: "#f2d8a0", accentColor: "#8d6217", textColor: "#332715" },
  { id: "mostaza", name: "Mostaza", backgroundColor: "#e6da98", accentColor: "#736516", textColor: "#2e2a14" },
  { id: "terracota", name: "Terracota", backgroundColor: "#e9bda5", accentColor: "#944826", textColor: "#3a2118" },
  { id: "rosa", name: "Rosa", backgroundColor: "#eec8c4", accentColor: "#96434b", textColor: "#3b2024" },
  { id: "lavanda", name: "Lavanda", backgroundColor: "#d0c6e0", accentColor: "#634b8b", textColor: "#2b2338" },
  { id: "grafito", name: "Grafito", backgroundColor: "#3f4144", accentColor: "#dcc290", textColor: "#efece6" },
];

export function paperColors(id: string): Pick<PaperPreset, "backgroundColor" | "accentColor" | "textColor"> {
  const { backgroundColor, accentColor, textColor } = PAPERS.find((paper) => paper.id === id) ?? { backgroundColor: "#f4eddf", accentColor: "#a07437", textColor: "#2c2a26" };
  return { backgroundColor, accentColor, textColor };
}
// Papeles de la versión 0.4 y su equivalente actual. Solo cambian los que nadie había retocado.
const LEGACY_PAPERS: ReadonlyArray<readonly [background: string, accent: string, text: string, id: string]> = [
  ["#37444b", "#8cc0c9", "#e9eeef", "hueso"],
  ["#1f4a56", "#7fc6d4", "#e2eff1", "marea"],
  ["#345233", "#a9d089", "#ebf3e4", "salvia"],
  ["#54491f", "#dcc86a", "#f4efd9", "mostaza"],
  ["#6a4a26", "#f0b56b", "#fbefdc", "arena"],
  ["#6b3a30", "#f0a08a", "#fbe9e4", "terracota"],
  ["#5f3450", "#e69cc2", "#f8e6f0", "rosa"],
  ["#3c3f63", "#aab0f0", "#eaeafa", "lavanda"],
  ["#24395e", "#8db4f0", "#e2ebf8", "cielo"],
  ["#3f3e3b", "#c9c2b2", "#efece6", "grafito"],
];

export function upgradeLegacyPaper(style: NoteStyle): NoteStyle {
  if (!style.adaptive) return style;
  const legacy = LEGACY_PAPERS.find(([background, accent, text]) => background === style.backgroundColor && accent === style.accentColor && text === style.textColor);
  return legacy ? { ...style, ...paperColors(legacy[3]) } : style;
}

// Colores fijos de la versión 0.1 y su equivalente adaptable
const LEGACY: ReadonlyArray<readonly [hex: string, rgb: string, replacement: string]> = [
  ["#e1e6e5", "225, 230, 229", "inherit"],
  ["#75b9c3", "117, 185, 195", inkVar("cian")],
  ["#d8a477", "216, 164, 119", inkVar("ocre")],
  ["#d98f91", "217, 143, 145", inkVar("coral")],
  ["#a9c28a", "169, 194, 138", inkVar("musgo")],
  ["#a6add0", "166, 173, 208", inkVar("tinta")],
  ["#d9b866", "217, 184, 102", markVar("ocre")],
  ["#74aa91", "116, 170, 145", markVar("musgo")],
  ["#6e9db0", "110, 157, 176", markVar("cian")],
  ["#bf8290", "191, 130, 144", markVar("coral")],
];

export function upgradeLegacyColors(html: string): string {
  if (!/style="|data-color="/.test(html)) return html;
  return html.replace(/(?:style|data-color)="[^"]*"/g, (attribute) =>
    LEGACY.reduce(
      (current, [hex, rgb, replacement]) => current.replaceAll(hex, replacement).replaceAll(`rgb(${rgb})`, replacement),
      attribute,
    ),
  );
}
