import type { NoteStyle } from "./note";

export type Theme = "dark" | "light";
interface Oklch { l: number; c: number; h: number }

// Conversión sRGB <-> OKLCH
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function hexToLinear(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
}

function hexToOklch(hex: string): Oklch {
  const [r, g, b] = hexToLinear(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, bb), h: Math.atan2(bb, a) };
}

function oklchToHex({ l, c, h }: Oklch): string {
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  return `#${channels
    .map((v) => Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToLinear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Razón de contraste WCAG 2.x
export function contrastRatio(first: string, second: string): number {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export const isDarkPaper = (hex: string) => luminance(hex) < 0.2;

export const MIN_CONTRAST = 4.5;

// Texto legible con el tono del papel. En papeles de luminosidad media sube hasta donde haga falta;
// los extremos de cada lista solo se usan cuando ningún otro llega al mínimo.
export function readableText(background: string): string {
  const { h } = hexToOklch(background);
  const light = [0.93, 0.98, 1].map((l) => oklchToHex({ l, c: l < 1 ? 0.01 : 0, h }));
  const dark = [0.29, 0.2, 0.12, 0.06].map((l) => oklchToHex({ l, c: l / 10, h }));
  const options = isDarkPaper(background) ? [...light, ...dark] : [...dark, ...light];
  const best = [...options].sort((a, b) => contrastRatio(background, b) - contrastRatio(background, a))[0];
  return options.find((option) => contrastRatio(background, option) >= MIN_CONTRAST) ?? best ?? "#1c1c1c";
}

// Hueso: base común que hermana todos los papeles del modo claro
const BONE = hexToOklch("#ece3d2");
const BONE_SHARE = 0.34;

function towardsBone(hex: string): string {
  const { l, c, h } = hexToOklch(hex);
  const a = c * Math.cos(h) * (1 - BONE_SHARE) + BONE.c * Math.cos(BONE.h) * BONE_SHARE;
  const b = c * Math.sin(h) * (1 - BONE_SHARE) + BONE.c * Math.sin(BONE.h) * BONE_SHARE;
  return oklchToHex({ l, c: Math.hypot(a, b), h: Math.atan2(b, a) });
}

function shift(hex: string, l: number, minC: number, maxC: number): string {
  const color = hexToOklch(hex);
  const c = color.c < 0.004 ? color.c : Math.min(maxC, Math.max(minC, color.c));
  return oklchToHex({ l, c, h: color.h });
}

// De noche el papel sigue siendo claro, pero con menos luz. Los topes hacen que repetirlo no cambie nada.
function dimPaper(style: NoteStyle): NoteStyle {
  const paper = hexToOklch(style.backgroundColor);
  const backgroundColor = oklchToHex({ ...paper, l: Math.min(paper.l, paper.c < 0.035 ? 0.92 : 0.82) });
  const accent = hexToOklch(style.accentColor);
  const textColor = contrastRatio(backgroundColor, style.textColor) >= 7 ? style.textColor : readableText(backgroundColor);
  return { ...style, backgroundColor, accentColor: oklchToHex({ ...accent, l: Math.min(accent.l, 0.47) }), textColor };
}

// Traduce el papel al tema activo manteniendo el tono. El original guardado nunca se modifica.
const cache = new WeakMap<NoteStyle, Partial<Record<Theme, NoteStyle>>>();

export function resolveStyle(style: NoteStyle, theme: Theme): NoteStyle {
  const darkPaper = isDarkPaper(style.backgroundColor);
  if (!style.adaptive || darkPaper === (theme === "dark")) return style;

  const cached = cache.get(style)?.[theme];
  if (cached) return cached;

  const resolved: NoteStyle = theme === "light"
    ? {
        ...style,
        backgroundColor: towardsBone(shift(style.backgroundColor, 0.89, 0.014, 0.045)),
        accentColor: shift(style.accentColor, 0.53, 0.05, 0.115),
        textColor: shift(style.backgroundColor, 0.3, 0.012, 0.035),
      }
    : dimPaper(style);
  cache.set(style, { ...cache.get(style), [theme]: resolved });
  return resolved;
}
