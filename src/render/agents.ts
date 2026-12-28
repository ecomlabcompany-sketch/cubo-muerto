/**
 * Los agentes del helicóptero: nueve personas distintas con el uniforme de Lupe en versión nocturna. La ropa sigue
 * pieza por pieza a la de ella, en heroes.ts. Medidas en unidades de mundo.
 */
import { PEOPLE, type PersonName } from '../config/agents';
import type { Block, Patch } from './blocks';
import { type ArmLook, band, bob, dressArm, legs, patch, pixels, type Pose, sides, STANDING, stride, turned } from './parts';

const YELLOW = '#ffd42e';
const FBI = ['XXX.XX..XXX', 'X...X.X..X.', 'XX..XX...X.', 'X...X.X..X.', 'X...XX..XXX'];
const JACKET = { side: '#343945', top: '#4a505f', dark: '#20232b' };
const TROUSERS = { side: '#2b2f39', knee: '#191c22', pocket: '#363b47' };
const PLATE = { side: '#262b36', top: '#3a4150', dark: '#171a21', shaded: '#1c1f27' };
const CAP = { side: '#2b303c', top: '#3c4354', dark: '#1b1f28' };
const BADGE = { side: '#e9b024', top: '#ffd75e', dark: '#a87812' };
const GLOVE = '#1c1f26';
const SLEEVE: ArmLook = { sleeve: JACKET.side, hand: GLOVE, rings: [[0.18, 0.12, YELLOW], [0.56, 0.1, JACKET.dark]] };

// ───────────────────────────── Caras ─────────────────────────────

interface Face {
  skin: string;
  /** Ojos, cejas, boca, barba y pelo pintados sobre la cabeza. */
  patches: Patch[];
  /** Lo que sobresale: melena, moño, bigote. `z` es la base del torso. */
  extra?(z: number, pose: Pose): Block[];
}

const eyes = (v = 0.32): Patch[] => [patch('front', 0.17, v, 0.17, 0.24, '#1d1613'), patch('front', 0.66, v, 0.17, 0.24, '#1d1613')];
const brows = (color: string, v = 0.62): Patch[] => [patch('front', 0.13, v, 0.25, 0.08, color), patch('front', 0.62, v, 0.25, 0.08, color)];
const mouth = (color: string): Patch => patch('front', 0.36, 0.1, 0.28, 0.08, color);
/** Pelo corto: nuca y media cabeza a cada lado, hasta donde llega la gorra. */
const cropped = (color: string, low = 0.42): Patch[] => [
  patch('back', 0, low - 0.1, 1, 1.1 - low, color), patch('left', 0.5, low, 0.5, 1 - low, color), patch('right', 0, low, 0.5, 1 - low, color),
];
/** Melena: tapa la nuca y buena parte de los costados. */
const long = (color: string): Patch[] => [patch('back', 0, 0, 1, 1, color), patch('left', 0.4, 0, 0.6, 1, color), patch('right', 0, 0, 0.6, 1, color)];

const RIM = '#f0c04a';
const BEARD = '#2a1d17';
const CURLS = { side: '#472a19', top: '#5d3822', light: '#6a4026' };
const BLOND = { side: '#d9a04a', top: '#efbd68', dark: '#b07c2f' };
const GINGER = { side: '#b8491f', top: '#d96330' };
const curls = (face: Patch['face']): Patch[] => [[0.12, 0.6], [0.5, 0.74], [0.72, 0.36], [0.3, 0.2], [0.62, 0.06]].map(([u, v]) => patch(face, u, v, 0.2, 0.16, CURLS.light));

const FACES: Readonly<Record<PersonName, Face>> = {
  // Rizos castaños que no caben en la gorra.
  Díaz: {
    skin: '#a06b43', patches: [...eyes(), ...brows('#3a2115'), mouth('#b04c40'), ...long(CURLS.side)],
    extra: (z, pose) => {
      const hop = Math.abs(stride(pose, 0.5));
      return [
        { x: 0, y: -6.4, z: z + 14 + hop, w: 16, d: 4.6, h: 6.8, color: CURLS.side, top: CURLS.top, patches: curls('back') },
        ...([[-1, 'left'], [1, 'right']] as const).map(([s, face]): Block => ({ x: s * 7.6, y: -1.8, z: z + 10.6 + hop, w: 4.6, d: 8.4, h: 9.4, color: CURLS.side, top: CURLS.top, patches: curls(face) })),
      ];
    },
  },
  // Cicatriz en la ceja y auricular.
  Tanaka: {
    skin: '#e9c08e',
    patches: [
      ...eyes(0.34), ...brows('#17161a', 0.6), mouth('#a9654e'), ...cropped('#1b1a1f', 0.46), patch('front', 0, 0, 1, 0.08, '#c9a072'), patch('front', 0.14, 0.02, 0.72, 0.05, '#c9a072'),
      patch('front', 0.72, 0.22, 0.05, 0.54, '#b8604a'),
    ],
    extra: (z) => [
      { x: -6.8, y: 0.4, z: z + 13.6, w: 1.6, d: 3, h: 3.4, color: PLATE.dark, top: PLATE.top },
      { x: -6.6, y: -1.4, z: z + 9.8, w: 0.9, d: 1, h: 4.4, color: '#d8ccb2' },
    ],
  },
  // Pecas, patillas y bigote pelirrojos.
  Rossi: {
    skin: '#f5cdb3',
    patches: [
      ...eyes(0.38), ...brows('#a33f1b', 0.66), patch('front', 0.38, 0.06, 0.24, 0.07, '#a9533f'), ...cropped(GINGER.side, 0.3),
      ...[[0.08, 0.3], [0.2, 0.24], [0.74, 0.24], [0.88, 0.3], [0.46, 0.36]].map(([u, v]) => patch('front', u, v, 0.05, 0.05, '#d68f6c')),
      patch('left', 0.34, 0.1, 0.2, 0.6, GINGER.side), patch('right', 0.46, 0.1, 0.2, 0.6, GINGER.side),
    ],
    extra: (z) => [
      { x: 0, y: 6.4, z: z + 13.4, w: 8.4, d: 1.6, h: 2, color: GINGER.side, top: GINGER.top, bias: 0.8 },
      ...[-1, 1].map((s): Block => ({ x: s * 4.8, y: 6.3, z: z + 14.2, w: 1.8, d: 1.4, h: 2.2, color: GINGER.side, top: GINGER.top, bias: 0.8 })),
    ],
  },
  // Barba corta y gafas oscuras.
  Ruiz: {
    skin: '#c58a5c',
    patches: [
      ...cropped('#1f1612'), patch('front', 0, 0, 1, 0.24, BEARD), patch('front', 0.26, 0.24, 0.48, 0.07, BEARD), patch('front', 0.38, 0.1, 0.24, 0.07, '#a4614d'),
      patch('left', 0, 0, 0.56, 0.24, BEARD), patch('right', 0.44, 0, 0.56, 0.24, BEARD),
      patch('front', 0.08, 0.38, 0.38, 0.26, '#0f1014'), patch('front', 0.54, 0.38, 0.38, 0.26, '#0f1014'), patch('front', 0.08, 0.56, 0.84, 0.08, '#0f1014'),
      patch('front', 0.13, 0.5, 0.13, 0.08, '#7f97ad'), patch('front', 0.59, 0.5, 0.13, 0.08, '#7f97ad'), patch('left', 0, 0.54, 0.46, 0.1, '#0f1014'), patch('right', 0.54, 0.54, 0.46, 0.1, '#0f1014'),
    ],
  },
  // Melena negra y corta.
  Kim: {
    skin: '#f0cba2', patches: [...eyes(0.3), ...brows('#15151b', 0.6), mouth('#c0544c'), patch('front', 0, 0.8, 1, 0.2, '#15151b'), ...long('#15151b')],
    extra: (z) => [
      { x: 0, y: -5.7, z: z + 13, w: 13.8, d: 2.6, h: 8, color: '#1a1a21', top: '#2b2b35', patches: [patch('back', 0.3, 0, 0.05, 1, '#2f2f3a'), patch('back', 0.66, 0, 0.05, 1, '#2f2f3a')] },
      ...[-1, 1].map((s): Block => ({ x: s * 6.7, y: -1.4, z: z + 11.4, w: 2.2, d: 7.6, h: 9.2, color: '#1a1a21', top: '#2b2b35' })),
    ],
  },
  // Bigote y canas.
  Moss: {
    skin: '#704932',
    patches: [...eyes(0.36), ...brows('#dcd9d2', 0.64), patch('front', 0.38, 0.08, 0.24, 0.07, '#4a2a1d'), ...cropped('#cfccc4', 0.5), patch('front', 0.17, 0.3, 0.17, 0.04, '#5a3826'), patch('front', 0.66, 0.3, 0.17, 0.04, '#5a3826')],
    extra: (z) => [{ x: 0, y: 6.3, z: z + 13.7, w: 7.6, d: 1.5, h: 2, color: '#e6e3dc', top: '#f6f4ee', bias: 0.8 }],
  },
  // Trenza larga sobre el hombro.
  Vega: {
    skin: '#b67f54', patches: [...eyes(), ...brows('#2c1a11'), mouth('#a23f3a'), ...cropped('#33200f', 0.12), patch('front', 0, 0.84, 1, 0.16, '#33200f')],
    extra: (z, pose) => {
      const swing = stride(pose, 0.7);
      const strand = (y: number, h: number, w: number, tone: string): Block => ({ x: 6.6 + swing * 0.4, y, z: z + h, w, d: w, h: 3.6, color: tone, top: '#4a2c1c', bias: 1.4 });
      return [
        { x: 0, y: -5.8, z: z + 12.4, w: 13.2, d: 2.4, h: 8.6, color: '#33200f', top: '#4a2c1c' },
        strand(3.6, 11.4, 4, '#3b2413'), strand(5.6, 8.2, 3.8, '#33200f'), strand(6.6 + swing, 5, 3.5, '#3b2413'),
        { x: 6.6 + swing * 0.6, y: 6.8 + swing, z: z + 3.4, w: 2.8, d: 2.8, h: 1.8, color: YELLOW, bias: 1.6 },
      ];
    },
  },
  // Barba rubia y espesa.
  Olsen: {
    skin: '#f3cfae', patches: [...eyes(0.4), ...brows('#c98f38', 0.66), ...cropped(BLOND.side, 0.36), patch('left', 0, 0, 0.6, 0.4, BLOND.side), patch('right', 0.4, 0, 0.6, 0.4, BLOND.side)],
    extra: (z) => [{
      x: 0, y: 5.8, z: z + 9.8, w: 12.8, d: 3.4, h: 6.2, color: BLOND.side, top: BLOND.top, bias: 0.7,
      patches: [patch('front', 0.34, 0.56, 0.32, 0.14, '#8c3f33'), patch('front', 0.2, 0, 0.07, 0.5, BLOND.dark), patch('front', 0.73, 0, 0.07, 0.5, BLOND.dark)],
    }],
  },
  // Moño alto y gafas doradas.
  Brooks: {
    skin: '#56391f',
    patches: [
      ...eyes(0.36), mouth('#8f3b34'), ...cropped('#17100f', 0.2),
      ...[0.1, 0.56].flatMap((u) => [patch('front', u, 0.28, 0.34, 0.05, RIM), patch('front', u, 0.62, 0.34, 0.05, RIM), patch('front', u, 0.28, 0.045, 0.39, RIM), patch('front', u + 0.295, 0.28, 0.045, 0.39, RIM)]),
      patch('front', 0.44, 0.5, 0.12, 0.05, RIM), patch('left', 0, 0.54, 0.44, 0.06, RIM), patch('right', 0.56, 0.54, 0.44, 0.06, RIM),
    ],
    extra: (z, pose) => [
      { x: stride(pose, 0.2), y: -8.8, z: z + 17, w: 7, d: 5.4, h: 6.6, color: '#1d1514', top: '#33262a', patches: [patch('back', 0.2, 0.44, 0.6, 0.12, '#2f2326')] },
      { x: 0, y: -6.6, z: z + 18.2, w: 4.4, d: 2, h: 4, color: YELLOW },
    ],
  },
};

// ───────────────────────────── Uniforme ─────────────────────────────

/** Torso, cabeza y gorra. `z` es la altura de la base del torso. */
function upper(person: number, pose: Pose, z: number): Block[] {
  const { skin, patches, extra } = FACES[PEOPLE[person]];
  return [
    { x: 0, y: 0, z, w: 14, d: 9, h: 11.8, color: JACKET.side, top: JACKET.top, patches: band(0, 0.1, JACKET.dark) },
    {
      x: 0, y: 0, z: z + 1.6, w: 14.8, d: 10.8, h: 9.2, color: PLATE.side, top: PLATE.top,
      patches: [patch('front', 0.2, 0.68, 0.6, 0.18, YELLOW), patch('left', 0, 0.2, 1, 0.14, PLATE.top), patch('right', 0, 0.2, 1, 0.14, PLATE.top)],
    },
    // Letras reflectantes: brillan aunque a la espalda le dé la sombra.
    { x: 0, y: -5.5, z: z + 1.9, w: 12.6, d: 0.5, h: 7.6, color: PLATE.shaded, glow: true, bias: -0.2, patches: pixels('back', FBI, { X: YELLOW }, [0.04, 0.06, 0.92, 0.88]) },
    ...[-4.6, 0].map((x): Block => ({ x, y: 6.1, z: z + 1.8, w: 3.8, d: 1.8, h: 4, color: PLATE.top, top: PLATE.side, patches: [patch('front', 0, 0.62, 1, 0.38, PLATE.dark)] })),
    // Radio al hombro y placa.
    { x: -5.4, y: 5, z: z + 8.6, w: 2.6, d: 1.8, h: 3, color: '#14161b', top: PLATE.top, patches: [patch('front', 0.24, 0.2, 0.52, 0.2, '#6d7585'), patch('front', 0.6, 0.66, 0.24, 0.2, '#ff5a35')] },
    { x: 4.6, y: 6.4, z: z + 2.4, w: 3.2, d: 0.9, h: 3.6, color: BADGE.side, top: BADGE.top, bias: 0.6, patches: [patch('front', 0.3, 0.3, 0.4, 0.4, BADGE.dark), patch('front', 0.1, 0.78, 0.8, 0.12, BADGE.top)] },
    { x: 4.6, y: 6.3, z: z + 1.4, w: 1.6, d: 0.8, h: 1.2, color: BADGE.side, bias: 0.6 },
    { x: 0, y: 0, z: z + 11.6, w: 12.6, d: 11.8, h: 10, color: skin, patches },
    ...(extra?.(z, pose) ?? []),
    { x: 0, y: 6.9, z: z + 20.7, w: 11.6, d: 4, h: 1.4, color: CAP.dark, top: CAP.side },
    { x: 0, y: -0.9, z: z + 20.2, w: 13.8, d: 13, h: 5, color: CAP.side, top: CAP.top, patches: [...pixels('top', turned(FBI), { X: YELLOW }, [0.12, 0.36, 0.76, 0.56]), patch('back', 0.32, 0, 0.36, 0.4, skin)] },
  ];
}

/** Mano enguantada en la punta de un brazo. */
const glove = (from: number): Patch[] => [patch('front', 0, 0, 1, 1, GLOVE), patch('top', 0, from, 1, 1 - from, GLOVE), ...sides(from, 1 - from, 0, 1, GLOVE)];
const sleeve = (b: Omit<Block, 'color'>, from: number): Block => dressArm({ ...b, color: SLEEVE.sleeve, patches: glove(from) }, SLEEVE);

// ───────────────────────────── Posturas ─────────────────────────────

/** Piernas y funda. Son iguales en todos: basta con dibujarlas una vez para cualquiera. */
export const agentLegs = (pose: Pose): Block[] => [
  ...legs(pose, TROUSERS.side, GLOVE, { patches: [patch('front', 0.14, 0.42, 0.72, 0.24, TROUSERS.knee), patch('left', 0.2, 0.56, 0.6, 0.3, TROUSERS.pocket), patch('right', 0.2, 0.56, 0.6, 0.3, TROUSERS.pocket)] }),
  { x: 6.6, y: 0.4 - stride(pose, 4.2), z: 3, w: 1.9, d: 3.8, h: 4.8, color: PLATE.dark, top: '#0c0d10', patches: [patch('right', 0, 0.62, 1, 0.16, TROUSERS.side)] },
];

/** De la cintura para arriba, con la pistola empuñada a dos manos. */
export function agentUpper(person: number, pose: Pose): Block[] {
  const z = 8 + bob(pose);
  const arm = (x: number, y: number, h: number, length: number, yaw: number): Block => sleeve({ x, y, z: h, w: 4.4, d: length, h: 4.4, yaw, pivotY: 0 }, 0.68);
  return [
    ...upper(person, pose, z),
    arm(-6.8, 6.4, z + 4.6, 12.6, -0.42), arm(6.6, 5.8, z + 4.8, 11.4, 0.2),
    { x: 2.6, y: 15.4, z: z + 6.6, w: 2.6, d: 7.6, h: 3.4, color: '#3a3a40', top: '#5a5a62', bias: 3 },
  ];
}

/** Completo, de pie o andando. */
export const agent = (person: number, pose: Pose): Block[] => [...agentLegs(pose), ...agentUpper(person, pose)];

/** Bajando por la cuerda, que queda delante del pecho, con la pistola en su funda. */
export function agentOnRope(person: number): Block[] {
  const z = 8;
  // Un brazo por encima del otro, los dos hacia la cuerda.
  const arm = (side: number, h: number, lift: number): Block => sleeve({ x: side * 6.4, y: 5.6, z: z + h, w: 4.4, d: 11.4, h: 4.4, pitch: -lift, pivotY: 1, pivotZ: z + h + 2.2, yaw: side * 0.5, bias: 3 }, 0.66);
  const leg = (side: number, drop: number): Block[] => [
    { x: side * 3.4, y: 4.6, z: 3.4 + drop, w: 5.2, d: 9.6, h: 5, color: TROUSERS.side, patches: [patch('front', 0.1, 0.1, 0.8, 0.8, TROUSERS.knee)] },
    { x: side * 2.7, y: 8.4, z: -3.6 + drop, w: 4.8, d: 5.4, h: 7.6, color: TROUSERS.side, patches: band(0, 0.5, GLOVE) },
  ];
  return [
    ...leg(-1, 0.6), ...leg(1, -0.8),
    { x: 6.8, y: 2, z: 4.6, w: 2.1, d: 4, h: 4.8, color: PLATE.dark, top: '#3a3a40' },
    ...upper(person, STANDING, z), arm(-1, 9.4, 1.02), arm(1, 6, 0.7),
  ];
}

/** Sentado en el banco del helicóptero, con las piernas colgando. */
export function agentSeated(person: number): Block[] {
  const z = 8;
  return [
    ...[-1, 1].flatMap((s): Block[] => [
      { x: s * 3.4, y: 5, z: z - 0.4, w: 5.2, d: 10, h: 4.8, color: TROUSERS.side, patches: [patch('front', 0.1, 0.1, 0.8, 0.8, TROUSERS.knee)] },
      { x: s * 3.4, y: 9, z: z - 7.6, w: 5, d: 5.4, h: 8, color: TROUSERS.side, patches: band(0, 0.46, GLOVE) },
    ]),
    ...upper(person, STANDING, z),
    ...[-1, 1].map((s) => sleeve({ x: s * 7.4, y: 3.4, z: z + 3.6, w: 4.2, d: 8.6, h: 4.2, pitch: 0.5, pivotY: 0, pivotZ: z + 7 }, 0.66)),
  ];
}
