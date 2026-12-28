/**
 * El señuelo: un tití cabeciblanco de peluche que choca dos platillos dorados. En la mochila lleva tres barras de dinamita con la mecha
 * encendida. Medidas en unidades de mundo, antes de achicarlo.
 */
import { DECOY } from '../config/balance';
import { clamp, TAU } from '../core/math';
import type { Sprite } from '../core/screen';
import { type Block, type Frame, LIFT } from './blocks';
import { DeepRaster } from './deep';
import { limb, type Point, tilt, within } from './joints';
import { band, patch } from './parts';

const RUST = { side: '#a4532a', top: '#c86d39' };
const CREAM = { side: '#f1e4ca', top: '#fff8e6' };
const COTTON = { side: '#f6f3ec', top: '#ffffff', dark: '#d2ccc0' };
const DARK = { side: '#43332d', top: '#5c4940', nose: '#806b60' };
const GOLD = { side: '#f2b632', top: '#ffe08a', shine: '#fff3c4' };
const BAG = { side: '#5c6b3a', top: '#76884b', dark: '#333d1e' };
const STICK = { side: '#e0311f', top: '#ff5b45', band: '#1f1714', cap: '#8f1713' };
const EYE = { iris: '#ffcf45', hot: '#ff5a3c', pupil: '#140e0b' };

/** Cuánto se achica, y altura del centro de su cuerpo ya achicado: alrededor de ella da la voltereta. */
const SIZE = 0.58;
const MIDDLE = 5.8;
const OUTLINE = 1.15;
const SIDES = [-1, 1] as const;

// ───────────────────────────── Piezas ─────────────────────────────

/** Disco liso de cara al frente: una placa redondeada del todo. */
const plate = (r: number, y: number, d: number, color: string): Block => ({ x: 0, y, z: -r, w: r * 2, d, h: r * 2, color, round: 1.56, bias: 3 });

/** Un platillo de banda con la mano en el centro. `open` va de 0, chocando con el otro, a 1, abierto y de cara al público. */
function cymbal(s: -1 | 1, open: number): Block[] {
  const [x, y, z] = [s * (1 + 7.8 * open), 8 - 2.6 * open, 6.4 + 2.4 * open];
  return [
    limb([s * 4, 1, 8.2], [x + s * 0.4, y - 1.4, z], 3, 3, { color: CREAM.side, top: CREAM.top, bias: 2 }),
    // Cerrado mira hacia adentro; abierto, hacia el frente y un poco hacia arriba.
    ...within(tilt([0, 0, 0], 0, -0.3 * open, s * (1 - open) * 1.35, [x, y, z]), [
      plate(5, 0, 1, GOLD.side), plate(3.9, 0.5, 0.5, GOLD.top), plate(3.3, 0.7, 0.5, GOLD.side), { ...plate(1.7, 1.2, 1, GOLD.shine), bias: 4 },
      { x: 0, y: -1.1, z: -1.5, w: 3.4, d: 1.6, h: 3, color: CREAM.side, top: CREAM.top, bias: 2 },
    ]),
  ];
}

/** Rayitos del golpe. `k` va de 0, recién chocados, a 1. */
const clash = (k: number): Block[] => [-1.45, -0.95, 0.95, 1.45].flatMap((a) => within(tilt([0, 9, 7.4], a), [
  { x: 0, y: 9, z: 13.8 + k * 2.4, w: 1.1, d: 0.8, h: 3.2 - k * 1.4, color: '#fff3b0', glow: true, bias: 6, round: 0.8 },
]));

/** Chispa en estrella: tres rayos cruzados que giran y un centro casi blanco. */
const spark = ([x, y, z]: Point, turn: number): Block[] => [
  ...[0, 1, 2].flatMap((k) => within(tilt([x, y, z], turn + (k * TAU) / 6), [
    { x, y, z: z - 3.4, w: 1.3, d: 1.3, h: 6.8, color: k === 1 ? '#ffd34d' : '#ff9326', glow: true, bias: 5, round: 0.8 },
  ])),
  { x, y: y + 0.4, z: z - 1.5, w: 3, d: 2.6, h: 3, color: '#fff6c9', glow: true, bias: 6 },
];

/** Por dónde va la mecha, desde la barra del medio. */
const WICK: readonly Point[] = [[0, -6.4, 23.4], [0.8, -6.4, 25.6], [2.8, -6.2, 27.2], [5.2, -6, 27.4], [7.2, -5.8, 26.2]];

/** Mochila de lona con las tres barras asomadas. `fuse` es cuánta mecha queda, de 0 a 1; null, sin encender. */
function pack(fuse: number | null): Block[] {
  const run = (fuse ?? 1) * (WICK.length - 1);
  const last = Math.min(WICK.length - 2, Math.floor(run));
  const [from, to] = [WICK[last], WICK[last + 1]];
  const k = Math.min(1, run - last);
  const tip: Point = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
  return [
    {
      x: 0, y: -6.2, z: 1.4, w: 11.4, d: 6.2, h: 9.4, color: BAG.side, top: BAG.dark, bias: -2,
      patches: [
        patch('back', 0.14, 0.08, 0.72, 0.42, BAG.top), ...(['back', 'left', 'right'] as const).map((face) => patch(face, 0, 0.62, 1, 0.12, BAG.dark)),
        ...[0.24, 0.66].map((u) => patch('back', u, 0.4, 0.1, 0.34, GOLD.side)),
      ],
    },
    // En abanico: por delante asoman a los lados de la cresta y por encima.
    ...[-1, 0, 1].flatMap((s) => within(tilt([s * 2.9, -6.4, 6], s * 0.27), [
      { x: s * 2.9, y: -6.4, z: 6, w: 4, d: 4, h: s === 0 ? 17.6 : 15.8, color: STICK.side, top: STICK.top, bias: -3, patches: [...band(0.46, 0.15, STICK.band), patch('top', 0.3, 0.3, 0.4, 0.4, STICK.cap)] },
    ])),
    ...WICK.slice(1, last + 2).map((p, i): Block => limb(WICK[i], i === last ? tip : p, 1.3, 1.3, { color: '#d9c7a0', top: '#f3e6c6', bias: 1 })),
    ...(fuse === null ? [] : spark(tip, fuse * 60)),
  ];
}

/** Mechones de la cresta: hacia qué lado se abre cada uno, cuánto mide y dónde nace. */
const TUFTS = [[-0.95, 5, -2.6, -1.4], [0.95, 5, 2.6, -1.4], [-0.5, 6.6, -1.6, -0.8], [0.5, 6.6, 1.6, -0.8], [0, 7.8, 0, 0]] as const;

/** Cabeza de piel oscura, con melena y cresta de algodón. `hot`: los ojos encendidos del final. */
const head = (hot: boolean): Block[] => [
  {
    x: 0, y: 0, z: 8.6, w: 10.6, d: 8, h: 8.6, color: DARK.side, top: COTTON.top,
    patches: [patch('left', 0.3, 0, 0.7, 1, COTTON.side), patch('right', 0, 0, 0.7, 1, COTTON.side), patch('back', 0, 0, 1, 1, COTTON.side)],
  },
  // Entradas de pelo blanco: le dejan la frente en punta.
  ...SIDES.flatMap((s) => within(tilt([s * 4.6, 0, 17], s * -0.62), [{ x: s * 4.6, y: 3.7, z: 14.4, w: 5.6, d: 1.3, h: 3.6, color: COTTON.side, top: COTTON.top, bias: 1 }])),
  ...SIDES.flatMap((s): Block[] => [
    { x: s * 2.5, y: 4.4, z: 10.55, w: 3.7, d: 1, h: 4, color: hot ? EYE.hot : EYE.iris, bias: 3 },
    { x: s * 2.28, y: 4.9, z: 11.66, w: 1.55, d: 0.7, h: 1.7, color: EYE.pupil, bias: 4, round: 1.4 },
    { x: s * 6.2, y: -0.6, z: 9, w: 3.6, d: 6.4, h: 7.6, color: COTTON.side, top: COTTON.top, roof: [0.8, 0.8], floor: [0.7, 0.7], bias: 1 },
  ]),
  {
    x: 0, y: 4.9, z: 8.4, w: 5.6, d: 2.2, h: 3.6, color: DARK.nose, top: '#a99487', bias: 4,
    patches: [patch('front', 0.12, 0.08, 0.76, 0.56, '#6d0f1a'), patch('front', 0.2, 0.4, 0.6, 0.22, '#ffffff')],
  },
  ...TUFTS.flatMap(([side, h, x, y]) => within(tilt([x, y, 16], side), [
    { x, y: y - 0.4, z: 15.4, w: 4.4, d: 6.8, h, color: COTTON.side, top: COTTON.top, roof: [0.62, 0.66, -0.14], bias: 2, patches: [patch('front', 0.46, 0.1, 0.08, 0.7, COTTON.dark)] },
  ])),
];

// ───────────────────────────── Figura ─────────────────────────────

interface Pose {
  /** Qué tan abiertos van los platillos, de 0 a 1. */
  open: number;
  /** Vaivén de la cola. */
  tail: number;
  /** Mecha que le queda, de 0 a 1; null, sin encender. */
  fuse: number | null;
  /** Le parpadean los ojos: está por estallar. */
  hot: boolean;
  /** Cuánto ha girado sobre sí mismo. */
  turn: number;
}

function monkey({ open, tail, fuse, hot, turn }: Pose): Block[] {
  // Siempre se echa hacia el lado contrario a la cámara: así muestra bien la cara o, de espaldas, la mochila.
  const lean = (z: number): Frame => tilt([0, 0, z], -0.3 * Math.sin(turn), -0.3 * Math.cos(turn));
  const curl: readonly Point[] = [[1.6, -2.6, 1.6], [6.6, -4.4, 1.4], [10 + tail, -4.6, 3.2], [10.6 + tail * 1.6, -4.4, 6.6]];
  return [
    ...curl.slice(1).map((p, i): Block => {
      const { side, top } = i === 0 ? RUST : DARK;
      return limb(curl[i], p, 2.4, 2.4, { color: side, top, bias: -5 });
    }),
    // Sentado, con las patas estiradas y la planta de frente.
    ...SIDES.flatMap((s): Block[] => [
      limb([s * 2.6, 0.8, 2], [s * 4.8, 5.6, 1.8], 3.4, 3.4, { color: CREAM.side, top: CREAM.top, bias: 1 }),
      { x: s * 5, y: 6.4, z: 0, w: 4.2, d: 2, h: 4.4, color: CREAM.side, top: CREAM.top, bias: 2, patches: [patch('front', 0.2, 0.16, 0.6, 0.5, '#e0988a')] },
    ]),
    ...within(lean(1), [
      // Pecho claro, con las correas de la mochila.
      {
        x: 0, y: 0, z: 1, w: 9, d: 6.8, h: 8.6, color: RUST.side, top: RUST.top,
        patches: [patch('front', 0.14, 0, 0.72, 0.96, CREAM.side), patch('front', 0.14, 0.1, 0.14, 0.9, BAG.dark), patch('front', 0.72, 0.1, 0.14, 0.9, BAG.dark)],
      },
      ...pack(fuse),
      ...SIDES.flatMap((s) => cymbal(s, open)),
      ...(open < 0.3 ? clash(open / 0.3) : []),
      ...within(lean(9), head(hot)),
    ]),
  ];
}

const resting = monkey({ open: 0.86, tail: 0, fuse: null, hot: false, turn: 0 });
/** Quieto y con la mecha sin encender: así va en la mano, en las teclas y en la caja. (x, y, z) es el lugar de sus patas. */
export const titi = (x = 0, y = 0, z = 0, turn = 0): Block[] => within(tilt([0, 0, 0], 0, 0, turn, [x, y, z], SIZE), resting);

// ───────────────────────────── En el suelo ─────────────────────────────

/** Golpes de platillo que lleva dados a los `t` segundos de caer: cada vez toca más rápido. De aquí salen el dibujo y el sonido. */
export function claps(t: number): number {
  const [slow, fast] = DECOY.tempo;
  return slow * t + ((fast - slow) * t * t) / (2 * DECOY.life);
}

/** En qué partes de su tiempo empieza a dar media vuelta, y cuánto tarda, en segundos. */
const TURNS = [0.19, 0.39, 0.61, 0.79];
const TURNING = 0.36;
const ease = (k: number): number => k * k * (3 - 2 * k);

/** Cuánto abre los platillos en cada parte del golpe: cerrados un instante, abiertos casi todo el tiempo y otra vez hacia el choque. */
function opening(phase: number): number {
  if (phase < 0.18) return 0;
  return Math.sin(Math.min(1, (phase - 0.18) / 0.42) * (TAU / 4)) * (phase > 0.78 ? 1 - ((phase - 0.78) / 0.22) ** 2 : 1);
}

/** Tocando, a los `t` segundos de caer. Dos veces da media vuelta y toca un rato de espaldas, para que se le vea la dinamita. */
function playing(t: number): Block[] {
  const beat = claps(t);
  const sway = Math.sin(beat * (TAU / 2));
  const open = opening(beat % 1);
  const left = DECOY.life - t;
  const turn = TURNS.reduce((sum, at) => sum + ease(clamp((t - at * DECOY.life) / TURNING, 0, 1)), 0) * (TAU / 2) + sway * 0.16;
  const pose: Pose = { open, tail: sway * 1.2, fuse: clamp(left / DECOY.life, 0, 1), hot: isHot(t), turn };
  return within(tilt([0, 0, 0], sway * 0.11, 0, turn, [0, 0, open * 0.8], SIZE), monkey(pose));
}

/** En el último segundo parpadea, como la granada. */
export function isHot(t: number): boolean {
  const left = DECOY.life - t;
  return left < 1 && Math.floor(left * 9) % 2 === 0;
}

// ───────────────────────────── Dibujos ─────────────────────────────

/** Cuadros por segundo con que toca y pasos de su voltereta. */
export const RATE = 30;
export const TUMBLES = 16;
/** Altura de más con que se pinta en el aire: así el suelo no tapa lo que va cabeza abajo. */
const ALOFT = 40;

/** Tocando en el suelo, de cara a la cámara, a los `frame` cuadros de caer. */
export const paintPlaying = (frame: number, scale: number): Sprite => new DeepRaster(() => playing(frame / RATE), TAU / 4, scale, { outline: OUTLINE }).finish();

/** En el aire, a los `step` pasos de su voltereta hacia `dir`, en octavos de vuelta. */
export function paintTumbling(dir: number, step: number, scale: number): Sprite {
  const s = new DeepRaster(() => titi(0, 0, ALOFT), (dir / 8) * TAU, scale, { outline: OUTLINE, pitch: (step / TUMBLES) * TAU, pivotZ: ALOFT + MIDDLE }).finish();
  return { ...s, ay: s.ay - ALOFT * LIFT };
}
