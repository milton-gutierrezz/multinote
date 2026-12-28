// Medidas de lectura de una nota
export interface TextStats { words: number; characters: number; minutes: number }

const WORDS_PER_MINUTE = 220;

export function measureText(text: string): TextStats {
  const words = text.match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  const characters = [...text.replace(/\n/g, "")].length;
  return { words, characters, minutes: words === 0 ? 0 : Math.max(1, Math.round(words / WORDS_PER_MINUTE)) };
}
