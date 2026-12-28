/**
 * Los soldados del helicóptero: nueve personas distintas con el uniforme de Beto y una M16. La ropa es literalmente la de
 * él, en heroes.ts; aquí están sus caras y sus posturas. Medidas en unidades de mundo.
 */
import { SOLDIERS, type SoldierName } from '../config/agents';
import type { Block, Patch } from './blocks';
import { INFANTRY } from './heroes';
import { m16, m16Across } from './m16';
import { band, bob, dressArm, patch, pixels, type Pose, sides, STANDING, stride } from './parts';

// ───────────────────────────── Caras ─────────────────────────────
// Entre el casco y el cuello quedan 8 unidades a la vista: la barbilla abajo y las cejas arriba.

interface Face {
  skin: string;
  /** Ojos, cejas, boca, barba y pintura sobre la cabeza. */
  patches: Patch[];
  /** Lo que sobresale: pelo, bigote, gafas, pañuelo. `z` es la base del torso. */
  extra?(z: number, pose: Pose): Block[];
}

const EYE = '#1d1613';
const eyes = (v = 0.36): Patch[] => [patch('front', 0.17, v, 0.17, 0.27, EYE), patch('front', 0.66, v, 0.17, 0.27, EYE)];
const brows = (color: string, v = 0.7): Patch[] => [patch('front', 0.13, v, 0.25, 0.1, color), patch('front', 0.62, v, 0.25, 0.1, color)];
const mouth = (color: string): Patch => patch('front', 0.36, 0.12, 0.28, 0.08, color);
const nape = (color: string): Patch[] => [patch('back', 0, 0, 1, 1, color), patch('left', 0.5, 0.3, 0.5, 0.7, color), patch('right', 0, 0.3, 0.5, 0.7, color)];
/** Correa del casco, por delante de las orejas. */
const STRAP: Patch[] = [patch('left', 0, 0, 0.14, 1, INFANTRY.cloth.strap), patch('right', 0.86, 0, 0.14, 1, INFANTRY.cloth.strap)];

const CHESTNUT = { side: '#4b2b1a', top: '#66402a' };
const WHEAT = { side: '#dba03f', top: '#f3c46c' };
const JET = { side: '#1b1b22', top: '#2d2d38' };
const COAL = { side: '#1d1512', top: '#3a2c24' };
const SCARF = { side: '#dccb9c', top: '#efe1b8', check: '#6b4d30' };
const PAINT = { D: '#2f3a20', L: '#a5b06a' };

const FACES: Readonly<Record<SoldierName, Face>> = {
  // Cola de caballo castaña y pómulos pintados.
  Mora: {
    skin: '#c98d62', patches: [...eyes(), ...brows('#3a2115'), mouth('#a8463d'), patch('front', 0.14, 0.24, 0.22, 0.09, '#23201b'), patch('front', 0.64, 0.24, 0.22, 0.09, '#23201b'), ...nape(CHESTNUT.side)],
    extra: (z, pose) => {
      const wag = stride(pose, 1.4);
      return [
        { x: 0, y: -8.4, z: z + 13.6, w: 4.4, d: 2, h: 3, color: '#d4261c', bias: 0.4 },
        { x: wag * 0.4, y: -9.8, z: z + 9.4, w: 5.4, d: 3.4, h: 6, color: CHESTNUT.side, top: CHESTNUT.top, bias: 0.6, patches: [patch('back', 0.22, 0, 0.12, 1, CHESTNUT.top), patch('back', 0.62, 0, 0.12, 1, CHESTNUT.top)] },
        { x: wag, y: -10.2, z: z + 5.4, w: 3.8, d: 2.8, h: 4.6, color: CHESTNUT.side, top: CHESTNUT.top, bias: 0.5 },
      ];
    },
  },
  // Bigote rubio de herradura.
  Novak: {
    skin: '#f2c9a8', patches: [...eyes(0.5), ...brows('#c08a2e', 0.82), patch('front', 0.38, 0.04, 0.24, 0.08, '#a9533f'), ...nape('#d9a04a')],
    extra: (z) => [
      { x: 0, y: 6.3, z: z + 12.6, w: 7.6, d: 0.9, h: 1.7, color: WHEAT.side, top: WHEAT.top, bias: 0.8 },
      ...[-1, 1].map((s): Block => ({ x: s * 3.4, y: 6.3, z: z + 9.8, w: 1.7, d: 0.9, h: 3.4, color: WHEAT.side, top: WHEAT.top, bias: 0.8 })),
    ],
  },
  // Gafas de tiro amarillas y barba de candado.
  Okoro: {
    skin: '#5a3a24', patches: [patch('front', 0.34, 0, 0.32, 0.22, '#1c1210'), mouth('#7d3b30'), ...nape('#1c1210')],
    extra: (z) => [{
      x: 0, y: 6.2, z: z + 14, w: 12.4, d: 1.4, h: 3.2, color: '#1d1f23', top: '#3a3e45', bias: 0.7,
      patches: [0.05, 0.55].flatMap((u) => [patch('front', u, 0.14, 0.4, 0.72, '#ffc02e'), patch('front', u + 0.05, 0.5, 0.14, 0.26, '#fff0b0')]),
    }],
  },
  // Barba negra cerrada y pañuelo al cuello.
  Reyes: {
    skin: '#a8744c',
    patches: [
      ...eyes(0.48), ...brows('#17120f', 0.82), patch('front', 0, 0, 1, 0.32, '#1d1714'), patch('front', 0.34, 0.16, 0.32, 0.08, '#a85a48'), ...nape('#17120f'),
      patch('left', 0, 0, 0.6, 0.6, '#1d1714'), patch('right', 0.4, 0, 0.6, 0.6, '#1d1714'),
    ],
    extra: (z) => [
      { x: 0, y: 0.4, z: z + 9, w: 14.4, d: 12.6, h: 3.4, color: SCARF.side, top: SCARF.top, patches: [0.08, 0.3, 0.52, 0.74].flatMap((u) => (['front', 'back', 'left', 'right'] as const).map((f) => patch(f, u, 0.3, 0.12, 0.36, SCARF.check))) },
      { x: -2.4, y: 6.6, z: z + 6, w: 5, d: 1.3, h: 3.8, color: SCARF.side, bias: 0.6, patches: [patch('front', 0.16, 0.2, 0.22, 0.24, SCARF.check), patch('front', 0.6, 0.5, 0.22, 0.24, SCARF.check)] },
    ],
  },
  // Flequillo negro, moño bajo y curita en la nariz.
  Chen: {
    skin: '#f0cba2',
    patches: [...eyes(0.32), mouth('#c0544c'), patch('front', 0.38, 0.28, 0.24, 0.12, '#f7ead0'), patch('front', 0, 0.74, 1, 0.26, '#17171d'), patch('front', 0, 0.5, 0.12, 0.3, '#17171d'), patch('front', 0.88, 0.5, 0.12, 0.3, '#17171d'), ...nape('#17171d')],
    extra: (z) => [
      ...[-1, 1].map((s): Block => ({ x: s * 6.8, y: 3, z: z + 9.6, w: 2, d: 3.6, h: 6.4, color: JET.side, top: JET.top, bias: 0.3 })),
      { x: 0, y: -8.4, z: z + 10.4, w: 7, d: 3.6, h: 5, color: JET.side, top: JET.top, bias: 0.4, patches: [patch('back', 0.12, 0.42, 0.76, 0.16, '#4fc3b8')] },
    ],
  },
  // Veterano de barba gris y ceja partida.
  Walker: {
    skin: '#d99a78',
    patches: [
      ...eyes(0.5), patch('front', 0.13, 0.82, 0.25, 0.1, '#c9c5ba'), patch('front', 0.62, 0.82, 0.09, 0.1, '#c9c5ba'), patch('front', 0.77, 0.82, 0.1, 0.1, '#c9c5ba'),
      patch('front', 0.71, 0.42, 0.06, 0.54, '#a8553f'), ...nape('#a9a59b'),
    ],
    extra: (z) => [{
      x: 0, y: 6, z: z + 8.2, w: 11.4, d: 1.6, h: 5, color: '#c4c0b4', top: '#dedbd1', bias: 0.7,
      patches: [patch('front', 0.34, 0.6, 0.32, 0.16, '#7d3d31'), patch('front', 0.2, 0, 0.08, 0.5, '#98948a'), patch('front', 0.72, 0, 0.08, 0.5, '#98948a')],
    }],
  },
  // Cara pintada de camuflaje: solo se le ven los ojos.
  Silva: {
    skin: '#6f8045',
    patches: [
      ...pixels('front', ['DDDDGGGGDD', 'GGDDDDGGGG', 'GGGGDDDDGG', 'LLGGGGDDDD', 'LLLLGGGGDD', 'DDLLLLGGGG'], PAINT), ...pixels('left', ['DDGGLL', 'GDDGGL', 'GGDDGG'], PAINT), ...pixels('right', ['LLGGDD', 'LGGDDG', 'GGDDGG'], PAINT),
      patch('front', 0.14, 0.36, 0.24, 0.28, '#fff6e2'), patch('front', 0.62, 0.36, 0.24, 0.28, '#fff6e2'), patch('front', 0.22, 0.38, 0.12, 0.24, EYE), patch('front', 0.68, 0.38, 0.12, 0.24, EYE), patch('back', 0, 0, 1, 1, '#2a1d14'),
    ],
  },
  // Gran bigote negro de puntas caídas.
  Zapata: {
    skin: '#b97d50', patches: [...eyes(0.5), ...brows('#120e0c', 0.82), patch('front', 0.38, 0.03, 0.24, 0.08, '#8f4a3b'), ...nape('#15100d')],
    extra: (z) => [
      { x: 0, y: 6.4, z: z + 12.2, w: 8.6, d: 1.1, h: 2.1, color: COAL.side, top: COAL.top, bias: 0.9 },
      ...[-1, 1].map((s): Block => ({ x: s * 4.8, y: 6.3, z: z + 10.9, w: 2, d: 1, h: 2.3, color: COAL.side, top: COAL.top, bias: 0.9 })),
    ],
  },
  // Pasamontañas negro y ojos claros.
  Petrov: {
    skin: '#23262b',
    patches: [
      patch('front', 0.06, 0.34, 0.88, 0.34, '#efc3a0'), patch('left', 0, 0.34, 0.16, 0.34, '#efc3a0'), patch('right', 0.84, 0.34, 0.16, 0.34, '#efc3a0'),
      patch('front', 0.17, 0.38, 0.17, 0.25, '#4f9fd0'), patch('front', 0.66, 0.38, 0.17, 0.25, '#4f9fd0'), patch('front', 0.22, 0.4, 0.07, 0.2, EYE), patch('front', 0.71, 0.4, 0.07, 0.2, EYE), patch('front', 0.3, 0.12, 0.4, 0.05, '#3a3e46'),
    ],
  },
};

// ───────────────────────────── Posturas ─────────────────────────────

/** Torso, radio, cabeza y casco. `z` es la altura de la base del torso y `slung`, lo que lleva cruzado a la espalda. */
function upper(person: number, pose: Pose, z: number, slung: readonly Block[] = []): Block[] {
  const { skin, patches, extra } = FACES[SOLDIERS[person]];
  return [
    ...INFANTRY.torso(z), ...INFANTRY.radio(z), ...slung,
    { x: 0, y: 0, z: z + 11.2, w: 12.6, d: 11.8, h: 8, color: skin, patches: [...patches, ...STRAP] },
    ...(extra?.(z, pose) ?? []), ...INFANTRY.helmet(z),
  ];
}

const { cloth, arms } = INFANTRY;
/** Manga con su guante, que empieza a la altura `from` del brazo. */
const sleeve = (b: Omit<Block, 'color'>, from: number): Block => dressArm({
  ...b, color: arms.sleeve, patches: [patch('front', 0, 0, 1, 1, arms.hand), patch('top', 0, from, 1, 1 - from, arms.hand), ...sides(from, 1 - from, 0, 1, arms.hand)],
}, arms);

/** Piernas. Son iguales en todos: basta con dibujarlas una vez para cualquiera. */
export const soldierLegs = INFANTRY.legs;

/** De la cintura para arriba, con la M16 al frente: la mano izquierda va hasta el guardamanos. */
export function soldierUpper(person: number, pose: Pose): Block[] {
  const z = 8 + bob(pose);
  return [
    ...upper(person, pose, z),
    sleeve({ x: -6.4, y: 7, z: z + 4.4, w: 4.4, d: 13.4, h: 4.4, yaw: -0.42, pivotY: 0 }, 0.7),
    sleeve({ x: 6.5, y: 4.8, z: z + 4.2, w: 4.4, d: 10, h: 4.4 }, 0.68),
    ...m16(3, z + 6),
  ];
}

/** Bajando por la cuerda, que queda delante del pecho, con el fusil cruzado a la espalda. */
export function soldierOnRope(person: number): Block[] {
  const z = 8;
  // Un brazo por encima del otro, los dos hacia la cuerda.
  const arm = (side: number, h: number, lift: number): Block => sleeve({ x: side * 6.4, y: 5.6, z: z + h, w: 4.4, d: 11.4, h: 4.4, pitch: -lift, pivotY: 1, pivotZ: z + h + 2.2, yaw: side * 0.5, bias: 3 }, 0.66);
  const leg = (side: number, drop: number): Block[] => [
    { x: side * 3.4, y: 4.6, z: 3.4 + drop, w: 5.2, d: 9.6, h: 5, color: cloth.side, patches: [patch('front', 0.1, 0.1, 0.8, 0.8, cloth.knee), ...sides(0.3, 0.4, 0.3, 0.4, cloth.dark)] },
    { x: side * 2.7, y: 8.4, z: -3.6 + drop, w: 4.8, d: 5.4, h: 7.6, color: cloth.side, patches: band(0, 0.5, cloth.boots) },
  ];
  return [...leg(-1, 0.6), ...leg(1, -0.8), ...upper(person, STANDING, z, m16Across(-13, z + 8, 1.02, -1)), arm(-1, 9.4, 1.02), arm(1, 6, 0.7)];
}

/** Sentado en la puerta del helicóptero, con las piernas por fuera y el fusil sobre ellas. */
export function soldierSeated(person: number): Block[] {
  const z = 8;
  return [
    ...[-1, 1].flatMap((s): Block[] => [
      { x: s * 3.4, y: 5, z: z - 0.4, w: 5.2, d: 10, h: 4.8, color: cloth.side, patches: [patch('front', 0.1, 0.1, 0.8, 0.8, cloth.knee)] },
      { x: s * 3.4, y: 9, z: z - 7.6, w: 5, d: 5.4, h: 8, color: cloth.side, patches: band(0, 0.46, cloth.boots) },
    ]),
    ...upper(person, STANDING, z),
    ...[-1, 1].map((s) => sleeve({ x: s * 7.2, y: 4.4, z: z + 3.8, w: 4.2, d: 9.4, h: 4.2, pitch: 0.34, pivotY: 0, pivotZ: z + 7 }, 0.66)),
    ...m16Across(8.6, z + 4.4, 0.3, 5),
  ];
}
