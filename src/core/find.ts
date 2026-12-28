import { fold } from "./query";

const MAX_MATCHES = 2000;

// Coincidencias sin distinguir tildes ni mayúsculas, como pares [inicio, fin] del texto original
export function findAll(text: string, query: string): Array<[number, number]> {
  const needle = fold(query);
  if (!needle.trim()) return [];
  let plain = "";
  // Posición original de cada letra ya simplificada
  const origin: number[] = [];
  let position = 0;
  for (const char of text) {
    const folded = fold(char);
    for (let i = 0; i < folded.length; i += 1) origin.push(position);
    plain += folded;
    position += char.length;
  }
  const matches: Array<[number, number]> = [];
  for (let at = plain.indexOf(needle); at >= 0 && matches.length < MAX_MATCHES; at = plain.indexOf(needle, at + needle.length)) {
    matches.push([origin[at] ?? 0, origin[at + needle.length] ?? text.length]);
  }
  return matches;
}
