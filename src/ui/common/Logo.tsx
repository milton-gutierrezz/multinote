interface LogoProps {
  // full: la nota completa. compact: nota apaisada para barras. mark: solo la inicial, para espacios pequeños.
  variant?: "full" | "compact" | "mark";
  className?: string;
}

const INK = "#262d36";
const PAPER = "#f6f1e5";
const EDGE = "#d8c3a5";
const RULE = "#e4d8c2";
const LINES = [364, 413, 462, 512, 561, 610, 660, 709];

function Tape({ transform }: { transform?: string }) {
  return <path transform={transform} d="M406 181l207-11-4 10 8 6-6 8 7 7-6 8 7 7-5 8 6 7-208 9 3-9-7-7 6-7-8-8 6-8-7-7 6-7z" fill="#e2cfae" fillOpacity=".88" />;
}

// Marca de la app. Los colores son los del papel, no los del tema: es la misma nota de día y de noche.
export function Logo({ variant = "full", className }: LogoProps) {
  if (variant === "mark") {
    return (
      <svg className={className} viewBox="0 0 1024 1024" role="img" aria-label="Multinote">
        <path d="M210 176h470l194 190v438a80 80 0 0 1-80 80H210a80 80 0 0 1-80-80V256a80 80 0 0 1 80-80z" fill={PAPER} />
        <path d="M680 176c26 58 6 118 20 158 12 36 80 34 174 32z" fill={EDGE} />
        <path d="M352 122l266-14-6 98-266 14z" fill="#dcc59d" />
        <path d="M206 664c70 26 122-62 172-134 30-42 66-28 54 18l-50 190M412 628c44-88 104-140 134-112 26 24-4 80-16 124l-26 98M530 640c44-84 104-150 138-122 30 26-4 96-14 142-12 54 16 84 62 66 34-14 66-44 98-52" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round" strokeWidth="58" />
      </svg>
    );
  }
  if (variant === "compact") {
    return (
      <svg className={className} viewBox="88 366 848 266" role="img" aria-label="Multinote">
        <path d="M120 392h736l72 66v136a28 28 0 0 1-28 28H120a28 28 0 0 1-28-28V420a28 28 0 0 1 28-28z" fill={PAPER} />
        <path d="M856 392c10 20 2 44 8 56 6 11 34 11 64 10z" fill={EDGE} />
        <path d="M140 592h740" stroke={RULE} strokeWidth="4" />
        <Tape transform="translate(0 194)" />
        <use href="#multinote-word" x="120" y="428" width="784" height="144" color={INK} />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="112 158 800 672" role="img" aria-label="Multinote">
      <path d="M212 206h503c18 0 28 6 40 18l84 82c10 10 13 18 13 32v440a40 40 0 0 1-40 40H212a40 40 0 0 1-40-40V246a40 40 0 0 1 40-40z" fill={PAPER} stroke={EDGE} strokeWidth="4" />
      <path d="M232 314h460M232 759h323" stroke={RULE} strokeWidth="3" />
      {LINES.map((y) => <path key={y} d={`M232 ${y}h560`} stroke={RULE} strokeWidth="3" />)}
      <path d="M726 210c10 26-4 58-4 88 0 32 22 44 56 42 30-2 58-6 74 0z" fill={EDGE} fillOpacity=".55" />
      <path d="M718 206c22 14 16 46 17 80 1 28 16 40 48 39 28-1 56 0 69 12-1-13-4-21-13-30l-84-83c-11-11-20-18-37-18z" fill="#faf6ec" stroke={EDGE} strokeWidth="4" strokeLinejoin="round" />
      <Tape />
      <use href="#multinote-pencil" x="570" y="630" width="220" height="144" color={INK} />
      {/* El contorno de papel mantiene legibles los rasgos que salen de la nota sobre fondos oscuros */}
      <use href="#multinote-word" x="120" y="428" width="784" height="144" stroke={PAPER} strokeWidth="14" strokeLinejoin="round" color={PAPER} />
      <use href="#multinote-word" x="120" y="428" width="784" height="144" color={INK} />
    </svg>
  );
}
