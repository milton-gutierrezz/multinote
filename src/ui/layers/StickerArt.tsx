import { memo, type ReactNode } from "react";
import type { StickerShape } from "../../core/layers";

// Pegatinas ilustradas en un cuadro de 100 × 100. "cut" es la silueta: se pinta detrás con el
// borde claro de una pegatina troquelada. Las piezas de papelería van sin borde.
interface Art { cut?: string; body: ReactNode }

const LINE = { stroke: "#4a3b2c", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const STAR = "M50 12l11.6 24.6 26.9 3.4-19.8 18.6 5.1 26.7L50 72.200 26.200 85.300l5.100-26.700L11.500 40l26.900-3.400z";
const HEART = "M50 84C24 66 13 52 13 37c0-12 9-20 19-20 8 0 14 4 18 11 4-7 10-11 18-11 10 0 19 8 19 20 0 15-11 29-37 47z";
const LEAF = "M20 82C12 44 34 16 84 14c2 48-24 76-58 64z";
const MOON = "M66 82A36 36 0 1 1 52 14a29 29 0 0 0 14 68z";
const CUP = "M20 40h50v6c14-2 18 5 17 12-1 9-10 13-20 12-4 9-11 14-22 14S20 74 20 54z";
const BULB = "M37 70c0-10-13-15-13-32a26 26 0 0 1 52 0c0 17-13 22-13 32v12c0 5-5 8-13 8s-13-3-13-8z";
const BOLT = "M57 10L22 55h22l-6 35 40-49H54z";
const ARROW = "M12 66C24 40 46 32 66 38l-4-16 28 24-24 24 0-15C50 48 34 54 25 72z";
const CHECK = "M16 52l12-11 15 16 34-38 11 10-44 52z";
const PEN = "M18 84l5-19 49-49c4-4 9-3 13 0s4 9 1 13L37 79z";
const STAMP = "M18 14h64v72H18z";
const BOOK = "M50 26c-9-8-24-9-38-6v56c14-3 29-2 38 6 9-8 24-9 38-6V20c-14-3-29-2-38 6z";
const LENS = "M43 14a29 29 0 1 0 14 54l21 21 11-11-21-21A29 29 0 0 0 43 14z";
const CAP = "M50 20L92 40 76 48v20c-14 13-38 13-52 0V48L8 40z";
const NOTE = "M18 16h64v44L60 84H18z";
const FLASK = "M38 14h24v24l22 38c3 6 0 12-7 12H23c-7 0-10-6-7-12l22-38z";
const TRIANGLE = "M50 14c3 0 5 1 7 4l32 56c3 6 0 11-7 11H18c-7 0-10-5-7-11l32-56c2-3 4-4 7-4z";
const BUBBLE = "M50 14c22 0 38 13 38 31S72 76 50 76c-4 0-8 0-11-1L22 88l2-20C16 62 12 54 12 45c0-18 16-31 38-31z";
const FLAG = "M22 12h8v6c14-7 28 8 50 0v36c-22 8-36-7-50 0v36h-8z";
const CLOCK = "M50 12a38 38 0 1 0 0 76 38 38 0 0 0 0-76z";
const TAPE = "M2 38l4 3-4 4 4 4-4 4 4 4-4 4 4 2h88l4-3-4-4 4-4-4-4 4-4-4-4 4-4-4-2z";
const PETALS = [0, 60, 120, 180, 240, 300];
const RAYS = Array.from({ length: 8 }, (_, index) => index * 45);

// Sello de goma: la tinta falla en algunos puntos, como al estampar deprisa
function Stamp({ text, color, angle }: { text: string; color: string; angle: number }) {
  return (
    <g transform={`rotate(${angle} 50 50)`} fill="none" stroke={color} opacity=".9">
      <rect x="3" y="30" width="94" height="40" rx="7" fill="#fbf7ee" fillOpacity=".5" strokeWidth="4.500" />
      <rect x="9" y="36" width="82" height="28" rx="3" strokeWidth="1.600" strokeDasharray="26 1.500 40 2" />
      <text x="50" y="55.500" textAnchor="middle" textLength="70" lengthAdjust="spacingAndGlyphs" fill={color} stroke="none" fontFamily="Poppins, sans-serif" fontSize="17" fontWeight="600">{text}</text>
    </g>
  );
}

const ART: Record<StickerShape, Art> = {
  estrella: {
    cut: STAR,
    body: <><path d={STAR} fill="#f2c14e" {...LINE} /><path d="M50 24l7 16 17 2" fill="none" stroke="#fbe3a1" strokeWidth="4" strokeLinecap="round" /></>,
  },
  corazon: {
    cut: HEART,
    body: <><path d={HEART} fill="#dd7b6c" {...LINE} /><path d="M24 38c0-7 4-10 9-11" fill="none" stroke="#f5bcb1" strokeWidth="4.500" strokeLinecap="round" /></>,
  },
  flor: {
    cut: "M50 10a17 17 0 0 1 17 13 17 17 0 0 1 20 27 17 17 0 0 1-20 27 17 17 0 0 1-34 0 17 17 0 0 1-20-27 17 17 0 0 1 20-27A17 17 0 0 1 50 10z",
    body: <>{PETALS.map((angle) => <ellipse key={angle} cx="50" cy="29" rx="12.500" ry="17" fill="#c9b5e2" transform={`rotate(${angle} 50 50)`} {...LINE} />)}<circle cx="50" cy="50" r="11" fill="#f2c14e" {...LINE} /></>,
  },
  hoja: {
    cut: LEAF,
    body: <><path d={LEAF} fill="#8fb07d" {...LINE} /><path d="M18 88C30 62 48 42 72 28M36 60l-3-17M50 45l-2-15M42 55l18 3" fill="none" {...LINE} /></>,
  },
  sol: {
    cut: "M50 8l10 13 16-5 3 17 15 8-8 14 6 16-16 5-4 17-16-3-13 11-10-13-17 3-2-17-15-8 8-14-6-15 16-6 3-17 17 4z",
    body: <>{RAYS.map((angle) => <path key={angle} d="M50 24V13" fill="none" {...LINE} strokeWidth="5" transform={`rotate(${angle} 50 50)`} />)}<circle cx="50" cy="50" r="19" fill="#f3b54a" {...LINE} /></>,
  },
  luna: {
    cut: MOON,
    body: <><path d={MOON} fill="#9db4d6" {...LINE} /><circle cx="33" cy="46" r="4" fill="#7e97bd" /><circle cx="42" cy="64" r="5.500" fill="#7e97bd" /></>,
  },
  taza: {
    cut: "M16 36h16l2-26h28l2 26 24 6v26L66 86H28L16 60z",
    body: (
      <>
        <path d="M36 31c-6-7 6-10 0-18M52 31c-6-7 6-10 0-18" fill="none" {...LINE} />
        <path d={CUP} fill="#c98f63" {...LINE} />
        <ellipse cx="45" cy="41" rx="25" ry="6.500" fill="#6b4428" {...LINE} />
        <path d="M70 53c8-1 10 2 9 6s-5 5-10 5" fill="none" {...LINE} />
        <path d="M16 88c18 5 40 5 58 0" fill="none" {...LINE} />
      </>
    ),
  },
  foco: {
    cut: BULB,
    body: <><path d={BULB} fill="#f7d873" {...LINE} /><path d="M37 70h26v12c0 5-5 8-13 8s-13-3-13-8z" fill="#a9b1b6" {...LINE} /><path d="M37 77h26M43 69V53l-6-8M57 69V53l6-8M43 53h14" fill="none" {...LINE} /></>,
  },
  sello: {
    body: (
      <>
        <path d={STAMP} fill="#fbf6ea" stroke="#fbf6ea" strokeWidth="9" strokeDasharray="0 9" strokeLinecap="round" />
        <path d="M23 19h54v62H23z" fill="#d99a78" />
        <path d="M23 66l15-17 11 11 12-16 16 20v17H23z" fill="#a9583a" />
        <circle cx="62" cy="33" r="6.500" fill="#f7dfa9" />
        <path d="M52 66c14-8 26 6 42-3M52 74c14-8 26 6 42-3M52 82c14-8 26 6 42-3" fill="none" stroke="#4a3b2c" strokeOpacity=".62" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  boligrafo: {
    cut: PEN,
    body: <><path d={PEN} fill="#565b60" {...LINE} /><path d="M18 84l5-19 14 14z" fill="#d8dbdc" {...LINE} /><path d="M61 27l13 13M30 58l13 13" fill="none" {...LINE} /><path d="M71 22l9 9-14 16" fill="none" stroke="#aeb4b8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></>,
  },
  clip: {
    body: (
      <g fill="none" strokeLinecap="round" transform="rotate(24 50 50)">
        <path d="M42 34v36a8 8 0 0 0 16 0V24a13 13 0 0 0-26 0v48a19 19 0 0 0 36 0V36" stroke="#000" strokeOpacity=".22" strokeWidth="5" transform="translate(2 2.500)" />
        <path d="M42 34v36a8 8 0 0 0 16 0V24a13 13 0 0 0-26 0v48a19 19 0 0 0 36 0V36" stroke="#8b959b" strokeWidth="5" />
        <path d="M42 34v36a8 8 0 0 0 16 0V24a13 13 0 0 0-26 0v48a19 19 0 0 0 36 0V36" stroke="#dfe4e6" strokeWidth="1.800" />
      </g>
    ),
  },
  libro: {
    cut: BOOK,
    body: <><path d={BOOK} fill="#7fa3bd" {...LINE} /><path d="M50 32c-8-6-19-7-31-5v42c12-2 23-1 31 5 8-6 19-7 31-5V27c-12-2-23-1-31 5z" fill="#fbf6ea" {...LINE} /><path d="M50 32v42M26 38c6 0 12 1 17 4M26 48c6 0 12 1 17 4M26 58c6 0 12 1 17 4M74 38c-6 0-12 1-17 4M74 48c-6 0-12 1-17 4" fill="none" {...LINE} strokeWidth="2" /></>,
  },
  lupa: {
    cut: LENS,
    body: <><path d="M60 64l6-6 23 20-11 11z" fill="#a9583a" {...LINE} /><circle cx="43" cy="43" r="28" fill="#565b60" {...LINE} /><circle cx="43" cy="43" r="20" fill="#cfe3ea" {...LINE} /><path d="M30 42c1-8 6-12 13-13" fill="none" stroke="#fbf7ee" strokeWidth="4.500" strokeLinecap="round" /></>,
  },
  regla: {
    cut: "M8 66L66 8l26 26-58 58z",
    body: <><path d="M8 66L66 8l26 26-58 58z" fill="#efc875" {...LINE} /><path d="M17 57l8 8M26 48l12 12M35 39l8 8M44 30l12 12M53 21l8 8" fill="none" {...LINE} /></>,
  },
  birrete: {
    cut: CAP,
    body: <><path d="M24 46v22c14 13 38 13 52 0V46z" fill="#4c5a78" {...LINE} /><path d="M50 20l42 20-42 20L8 40z" fill="#63749a" {...LINE} /><path d="M50 40l32 8v20" fill="none" stroke="#e7b84c" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" /><circle cx="82" cy="72" r="5" fill="#e7b84c" {...LINE} /></>,
  },
  papelito: {
    body: <><path d="M20 19h64v44L62 87H20z" fill="#000" fillOpacity=".16" /><path d={NOTE} fill="#f5dc7e" {...LINE} /><path d="M82 60H64c-3 0-4 1-4 4v20z" fill="#dcbb4f" {...LINE} /><path d="M28 32h44M28 43h44M28 54h26" fill="none" {...LINE} strokeWidth="2.800" stroke="#9a7a2a" /></>,
  },
  matraz: {
    cut: FLASK,
    body: <><path d={FLASK} fill="#e6eff0" {...LINE} /><path d="M29 54h42l12 22c2 5 0 9-6 9H23c-6 0-8-4-6-9z" fill="#7fb8a4" /><path d={FLASK} fill="none" {...LINE} /><path d="M33 14h34" fill="none" {...LINE} strokeWidth="5" /><circle cx="42" cy="68" r="4.500" fill="#d8efe5" /><circle cx="58" cy="75" r="3" fill="#d8efe5" /><circle cx="54" cy="61" r="2.500" fill="#d8efe5" /></>,
  },
  alerta: {
    cut: TRIANGLE,
    body: <><path d={TRIANGLE} fill="#f0b04b" {...LINE} /><path d="M50 36v22" stroke="#4a3b2c" strokeWidth="7" strokeLinecap="round" /><circle cx="50" cy="71" r="4.500" fill="#4a3b2c" /></>,
  },
  pregunta: {
    cut: BUBBLE,
    body: <><path d={BUBBLE} fill="#b9a4d8" {...LINE} /><path d="M40 37c0-7 4-11 10-11s11 4 11 10c0 8-10 8-10 15" fill="none" stroke="#4a3b2c" strokeWidth="6" strokeLinecap="round" /><circle cx="51" cy="63" r="4" fill="#4a3b2c" /></>,
  },
  reloj: {
    cut: CLOCK,
    body: <><path d={CLOCK} fill="#cf7a63" {...LINE} /><circle cx="50" cy="50" r="29" fill="#fbf6ea" {...LINE} /><path d="M50 32v18l12 8" fill="none" {...LINE} strokeWidth="4.500" /><path d="M50 25v2M75 50h-2M50 75v-2M25 50h2" fill="none" {...LINE} /></>,
  },
  bandera: {
    cut: FLAG,
    body: <><path d="M22 12h8v78h-8z" fill="#9c7552" {...LINE} /><path d="M30 18c14-7 28 8 50 0v36c-22 8-36-7-50 0z" fill="#cf6350" {...LINE} /><path d="M37 26c10-2 20 4 34 2" fill="none" stroke="#efa99d" strokeWidth="4" strokeLinecap="round" /></>,
  },
  lunares: {
    body: <g><path d={TAPE} fill="#a9c9c4" fillOpacity=".92" />{[14, 30, 46, 62, 78, 90].map((x, index) => <circle key={x} cx={x} cy={index % 2 ? 56 : 44} r="3.600" fill="#fbf7ee" fillOpacity=".9" />)}</g>,
  },
  rayas: {
    body: <g><path d={TAPE} fill="#e4a898" fillOpacity=".92" /><path d="M4 45h92M4 51h92M4 57h92" stroke="#fbf7ee" strokeOpacity=".8" strokeWidth="2.400" /></g>,
  },
  esquinera: {
    body: <><path d="M12 12h70L12 82z" fill="#000" fillOpacity=".18" transform="translate(2 3)" /><path d="M12 12h70L12 82z" fill="#5b5148" {...LINE} /><path d="M20 20h44L20 64z" fill="none" stroke="#b9a892" strokeWidth="2" strokeDasharray="5 4" /></>,
  },
  matasellos: {
    body: (
      <g fill="none" stroke="#3f5f86" strokeLinecap="round" opacity=".86" transform="rotate(-9 50 50)">
        <circle cx="38" cy="50" r="28" strokeWidth="3.500" />
        <circle cx="38" cy="50" r="19" strokeWidth="1.800" />
        <path d="M28 46h20M31 54h14" strokeWidth="3.500" />
        <path d="M70 36c8-5 14 5 26-1M71 45c8-5 14 5 26-1M71 54c8-5 14 5 26-1M70 63c8-5 14 5 26-1" strokeWidth="2.800" />
      </g>
    ),
  },
  lacre: {
    body: (
      <>
        <path d="M50 10c9 0 12 7 21 9s14 8 14 17 6 12 4 21-9 10-13 18-14 8-22 12-15-2-24-3-13-9-15-18-6-14-2-22 4-16 12-20 15-14 25-14z" fill="#000" fillOpacity=".2" transform="translate(1 3)" />
        <path d="M50 10c9 0 12 7 21 9s14 8 14 17 6 12 4 21-9 10-13 18-14 8-22 12-15-2-24-3-13-9-15-18-6-14-2-22 4-16 12-20 15-14 25-14z" fill="#a83c34" />
        <circle cx="50" cy="49" r="25" fill="#94302a" stroke="#c9675d" strokeWidth="2.500" />
        <path d="M50 34l4.600 9.700 10.600 1.300-7.800 7.300 2 10.500L50 57.700l-9.400 5.100 2-10.500-7.800-7.300 10.600-1.300z" fill="#c9675d" />
        <path d="M25 33c4-8 11-12 18-13" fill="none" stroke="#e39a91" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  aprobado: { body: <Stamp text="Aprobado" color="#3f7a4c" angle={-8} /> },
  urgente: { body: <Stamp text="Urgente" color="#b8402f" angle={7} /> },
  revisar: { body: <Stamp text="Revisar" color="#6a4a9c" angle={-5} /> },
  cinta: {
    body: (
      <g>
        <path d={TAPE} fill="#e6cfa4" fillOpacity=".88" />
        <path d="M16 36l-6 27M31 36l-6 27M46 36l-6 27M61 36l-6 27M76 36l-6 27M91 36l-6 27" stroke="#c9a869" strokeOpacity=".6" strokeWidth="4" />
      </g>
    ),
  },
  chincheta: {
    body: (
      <>
        <ellipse cx="59" cy="87" rx="16" ry="4" fill="#000" fillOpacity=".16" />
        <path d="M50 60v27" stroke="#9aa3a8" strokeWidth="4" strokeLinecap="round" />
        <path d="M35 14h30l-4 8v17l12 13c1 6-2 9-6 9H33c-4 0-7-3-6-9l12-13V22z" fill="#d1604d" {...LINE} />
        <path d="M45 24v15" stroke="#f0a99c" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  flecha: { cut: ARROW, body: <path d={ARROW} fill="#6f9bb8" {...LINE} /> },
  visto: { cut: CHECK, body: <path d={CHECK} fill="#7ba56c" {...LINE} /> },
  rayo: { cut: BOLT, body: <><path d={BOLT} fill="#f0a24b" {...LINE} /><path d="M50 24L34 47" stroke="#fbd6a4" strokeWidth="4" strokeLinecap="round" /></> },
};

export const StickerArt = memo(function StickerArt({ shape }: { shape: StickerShape }) {
  const { cut, body } = ART[shape];
  return (
    <>
      {cut && <path d={cut} fill="#000" fillOpacity=".2" stroke="#000" strokeOpacity=".2" strokeWidth="11" strokeLinejoin="round" transform="translate(1 2.500)" />}
      {cut && <path d={cut} fill="#fbf7ee" stroke="#fbf7ee" strokeWidth="11" strokeLinejoin="round" />}
      {body}
    </>
  );
});
