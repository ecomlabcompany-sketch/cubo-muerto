/**
 * El Juggernaut: un blindado de negro con franjas crema, visor dorado, guanteletes de acero y dos tambores de munición a la
 * espalda, de los que sale la cinta que alimenta su minigun. Mide lo que el diablo. Medidas en unidades de mundo.
 */
import type { Block, Patch } from './blocks';
import { along, limb, type Point, wall } from './joints';
import { minigun } from './minigun';
import { band, bob, patch, type Pose, ring, sides, STANDING, stride } from './parts';

const ARMOR = { side: '#2b2d33', top: '#454951', dark: '#1b1c20', edge: '#6a717b', line: '#0e0f11' };
const CLOTH = { side: '#212328', top: '#33363d', fold: '#17181b' };
const CREAM = { side: '#dccb9b', top: '#efe2bb', dark: '#a89870' };
const STEEL = { side: '#69707a', top: '#99a1aa', dark: '#444a53' };
const BRASS = { side: '#b98a2c', top: '#e0b04a', dark: '#6f5118', tip: '#9c4d2c', link: '#2b2a28' };
const RUBBER = { side: '#1a1b1e', top: '#3c4047' };
const GOLD = { side: '#e39f1f', top: '#ffd15a', dark: '#94600f', shine: '#fff2c0' };

/** Altura de la base del torso, sin contar el balanceo. */
const HIP = 12;
/** Altura de la argolla del arnés, de la que cuelga el cable. */
export const RING = 47;

const FLANKS = [-1, 1] as const;
/** La cara de fuera de lo que va a un costado. */
const outer = (s: 1 | -1): 'left' | 'right' => (s > 0 ? 'right' : 'left');

// ───────────────────────────── Piernas ─────────────────────────────

/** Bota, canillera con correa, muslo y rodillera. Pisa fuerte: levanta la que adelanta y la deja caer. */
export function heavyLegs(pose: Pose): Block[] {
  const swing = stride(pose, 4.6);
  const rise = pose.moving ? Math.cos(pose.step) * 2.1 : 0;
  return FLANKS.flatMap((s): Block[] => {
    const x = s * 5.4;
    const y = -s * swing;
    const up = Math.max(0, -s * rise);
    const face = outer(s);
    return [
      { x, y: y + 1.1, z: up, w: 8, d: 11, h: 3.2, color: ARMOR.dark, top: ARMOR.side, nose: [0.86, 0.86], patches: [...band(0, 0.34, ARMOR.line), patch('top', 0.1, 0.72, 0.8, 0.22, ARMOR.top)] },
      {
        x, y: y + 0.2, z: up + 2.8, w: 7.6, d: 8.6, h: 5.4, color: ARMOR.side, top: ARMOR.top, roof: [1.06, 1.04],
        patches: [...band(0.52, 0.17, CREAM.dark), patch('front', 0.18, 0, 0.64, 0.5, ARMOR.edge), patch('front', 0.26, 0.06, 0.48, 0.38, ARMOR.side), ...band(0, 0.1, ARMOR.line)],
      },
      {
        x, y: y * 0.8 + 0.1, z: up * 0.7 + 7.8, w: 8.2, d: 9, h: 5.8, color: CLOTH.side, top: CLOTH.top,
        patches: [patch(face, 0.12, 0.24, 0.76, 0.7, ARMOR.side), patch(face, 0.12, 0.8, 0.76, 0.14, ARMOR.edge), patch('back', 0.1, 0.3, 0.8, 0.14, CLOTH.fold)],
      },
      { x, y: y + 4.6, z: up + 6.6, w: 6.6, d: 2.6, h: 4.8, color: ARMOR.side, top: ARMOR.edge, nose: [0.72, 0.74, 0.12], bias: 1.4, patches: [patch('front', 0.16, 0.16, 0.68, 0.68, ARMOR.top), patch('front', 0.38, 0.38, 0.24, 0.24, ARMOR.line)] },
    ];
  });
}

// ───────────────────────────── Torso ─────────────────────────────

/** Tronco, láminas del vientre, peto, faldón y portacargadores. `z` es la altura de la base del torso. */
const trunk = (z: number): Block[] => [
  { x: 0, y: 0, z: z - 0.8, w: 18.4, d: 13, h: 4, color: CLOTH.side, top: CLOTH.top, patches: band(0.3, 0.46, ARMOR.dark) },
  { x: 0, y: 0, z: z + 2.6, w: 18.6, d: 12.4, h: 12.4, color: CLOTH.side, top: CLOTH.top, patches: [patch('left', 0.2, 0.2, 0.6, 0.14, ARMOR.edge), patch('right', 0.2, 0.2, 0.6, 0.14, ARMOR.edge)] },
  { x: 0, y: 6.5, z: z + 0.6, w: 16, d: 2.4, h: 2.6, color: ARMOR.side, top: ARMOR.edge, bias: 0.4 },
  { x: 0, y: 6.7, z: z + 3, w: 17, d: 2.8, h: 2.6, color: ARMOR.side, top: ARMOR.edge, bias: 0.5 },
  {
    x: 0, y: 7.4, z: z - 6.6, w: 9, d: 1.7, h: 7.6, color: ARMOR.side, top: ARMOR.edge, floor: [0.72, 1], bias: 2,
    patches: [patch('front', 0, 0, 1, 0.12, CREAM.dark), patch('front', 0.46, 0.14, 0.08, 0.8, ARMOR.dark), patch('front', 0, 0.86, 1, 0.14, ARMOR.top)],
  },
  ...[2.6, -2.4].map((y): Block => ({ x: -9.8, y, z: z - 0.4, w: 3, d: 4.4, h: 5, color: ARMOR.dark, top: ARMOR.top, patches: [patch('left', 0, 0.62, 1, 0.38, ARMOR.side), patch('left', 0.38, 0.5, 0.24, 0.2, CREAM.dark)] })),
  {
    x: 0, y: 6.9, z: z + 5.4, w: 16.4, d: 3.6, h: 7.2, color: ARMOR.side, top: ARMOR.edge, nose: [0.84, 0.86, 0.08], bias: 0.6,
    patches: [patch('front', 0.38, 0.3, 0.24, 0.4, STEEL.side), patch('front', 0.44, 0.4, 0.12, 0.2, ARMOR.line), patch('front', 0, 0.86, 1, 0.14, ARMOR.edge)],
  },
];

/** Tambor de munición acostado, a lo ancho de la espalda: tres bloques cruzados para que se vea redondo. */
const drum = (y: number, z: number, width: number, size: number, bias: number): Block[] => ([[1, 0.5], [0.8, 0.82], [0.5, 1]] as const).map(([d, h], i): Block => ({
  x: 0, y, z: z + (size * (1 - h)) / 2, w: width - i * 0.01, d: size * d, h: size * h, color: ARMOR.side, top: ARMOR.top, bias: bias + i * 0.02,
  patches: [
    ...(['back', 'top', 'front'] as const).flatMap((f) => [patch(f, 0.1, 0, 0.09, 1, CREAM.dark), patch(f, 0.81, 0, 0.09, 1, CREAM.dark), patch(f, 0.47, 0, 0.06, 1, ARMOR.line)]),
    patch('left', 0.3, 0.3, 0.4, 0.4, ARMOR.edge), patch('right', 0.3, 0.3, 0.4, 0.4, ARMOR.edge),
  ],
}));

/** Cuello blindado, bajo y abierto por delante. */
function collar(z: number): Block[] {
  const plate: Pick<Block, 'color' | 'top' | 'patches'> = {
    color: ARMOR.side, top: ARMOR.top,
    patches: [patch('top', 0, 0.62, 1, 0.38, CREAM.side), patch('front', 0, 0.84, 1, 0.16, CREAM.dark), patch('front', 0.1, 0.2, 0.8, 0.1, ARMOR.edge), patch('back', 0, 0, 1, 1, '#2c2623')],
  };
  return [
    wall(180, 6.8, 0, z + 11.4, 12.4, 2.4, 6.4, 1.8, plate),
    ...FLANKS.flatMap((s) => [
      wall(s * 137, 7.9, -0.2, z + 11.4, 7.6, 2.4, 6, 1.8, plate), wall(s * 90, 8.6, -0.4, z + 11.2, 8.8, 2.4, 5, 1.8, plate),
      wall(s * 45, 8.7, -0.6, z + 10.6, 7, 2.4, 3.8, 1.6, { ...plate, bias: 1 }),
    ]),
    wall(0, 7.6, 0, z + 9.8, 10, 2.4, 2.8, 1, { ...plate, bias: 1 }),
  ];
}

/** Casco cerrado: el visor dorado sube hasta media cúpula, así que también se ve desde arriba. Lleva auriculares y dos mangueras. */
const helmet = (z: number): Block[] => [
  { x: 0, y: 0, z: z + 12.8, w: 14.6, d: 14, h: 10.4, color: ARMOR.dark, top: ARMOR.side },
  {
    x: 0, y: 0, z: z + 23, w: 14.6, d: 14, h: 5, color: ARMOR.side, top: ARMOR.top, roof: [0.66, 0.62, 0.02],
    patches: [
      patch('front', 0.06, 0, 0.88, 0.96, GOLD.side), patch('front', 0.06, 0.5, 0.88, 0.46, GOLD.top), patch('front', 0.62, 0.1, 0.16, 0.74, GOLD.shine),
      patch('top', 0.02, 0.6, 0.96, 0.4, GOLD.top), patch('top', 0.6, 0.64, 0.2, 0.34, GOLD.shine), patch('top', 0, 0.53, 1, 0.07, ARMOR.line),
    ],
  },
  {
    x: 0, y: 6.7, z: z + 13.8, w: 13.4, d: 2.8, h: 9.6, color: GOLD.side, top: GOLD.top, roof: [0.96, 0.7, -0.1], bias: 1,
    patches: [patch('front', 0, 0, 1, 0.22, GOLD.dark), patch('front', 0, 0.66, 1, 0.34, GOLD.top), patch('front', 0.62, 0.3, 0.2, 0.52, GOLD.shine), patch('front', 0.5, 0.3, 0.06, 0.52, GOLD.shine)],
  },
  { x: 0, y: -2.6, z: z + 27.4, w: 2.6, d: 6.8, h: 1.5, color: ARMOR.dark, top: ARMOR.edge, bias: 1.4 },
  ...FLANKS.flatMap((s): Block[] => [
    { x: s * 7.9, y: -0.8, z: z + 15.6, w: 2.2, d: 5.4, h: 5.6, color: ARMOR.side, top: ARMOR.edge, bias: 1, patches: [patch(outer(s), 0.24, 0.24, 0.52, 0.52, ARMOR.line), patch(outer(s), 0.36, 0.36, 0.28, 0.28, CREAM.dark)] },
    limb([s * 6, 7, z + 13.6], [s * 6.8, 9.8, z + 11], 2, 2, { color: RUBBER.side, top: RUBBER.top, bias: 2, patches: ring(0.2, 0.2, ARMOR.edge) }),
    limb([s * 6.8, 9.6, z + 11.4], [s * 5.2, 9.4, z + 7.4], 2, 2, { color: RUBBER.side, top: RUBBER.top, bias: 2.2, patches: [...ring(0.3, 0.16, ARMOR.edge), ...ring(0.7, 0.16, ARMOR.edge)] }),
  ]),
];

// ───────────────────────────── Brazos y cinta ─────────────────────────────

/** Hombrera de una sola pieza y, debajo, tres franjas crema que rodean el brazo. */
function shoulder(s: 1 | -1, z: number): Block[] {
  const around = [outer(s), 'front', 'back'] as const;
  return [
    {
      x: s * 13.6, y: -0.4, z: z + 3.2, w: 7, d: 9, h: 8.4, color: CLOTH.side, top: CLOTH.top, bias: 0.4,
      patches: [...[0.04, 0.34, 0.64].flatMap((v) => around.map((f) => patch(f, 0, v, 1, 0.17, f === outer(s) ? CREAM.side : CREAM.dark))), patch('top', s > 0 ? 0.78 : 0, 0, 0.22, 1, CREAM.side)],
    },
    { x: s * 11.4, y: -0.4, z: z + 10.2, w: 8.6, d: 12.4, h: 2.8, color: ARMOR.side, top: ARMOR.top, bias: 1, patches: around.flatMap((f) => [patch(f, 0, 0, 1, 0.22, ARMOR.line), patch(f, 0, 0.3, 1, 0.2, ARMOR.edge)]) },
    {
      x: s * 11.4, y: -0.4, z: z + 13, w: 8.6, d: 12.4, h: 3.2, color: ARMOR.side, top: ARMOR.top, roof: [0.62, 0.66], bias: 1.4,
      patches: [patch('top', 0, 0, 1, 0.1, ARMOR.edge), patch('top', 0, 0.9, 1, 0.1, ARMOR.edge), patch('top', 0.42, 0.34, 0.16, 0.32, ARMOR.line)],
    },
  ];
}

const SLEEVE = { color: CLOTH.side, top: CLOTH.top };
const gauntlet = (from: Point, to: Point, h: number, look: Partial<Block>): Block => limb(from, to, 6.4, h, {
  color: STEEL.side, top: STEEL.top, patches: [...ring(0.07, 0.07, CREAM.side), ...ring(0.18, 0.05, ARMOR.line), ...ring(0.62, 0.06, STEEL.dark), ...sides(0.3, 0.26, 0.3, 0.4, STEEL.dark)], ...look,
});
const hand = (x: number, y: number, z: number, bias: number): Block =>
  ({ x, y, z, w: 4.8, d: 4.6, h: 4.6, color: ARMOR.dark, top: ARMOR.side, bias, patches: [0.12, 0.42, 0.72].map((u) => patch('top', u, 0.2, 0.2, 0.7, ARMOR.top)) });

/** La mano derecha en la empuñadura trasera de la minigun y la izquierda, por delante del pecho, en el asa de arriba. */
const arms = (z: number): Block[] => [
  limb([13.4, -1.6, z + 5.6], [12.6, 3.6, z + 3.8], 6, 6, SLEEVE), gauntlet([13.2, 1.4, z + 5], [8, 9.4, z + 7.6], 6.4, { nose: [0.8, 0.8, 0.1], bias: 1.6 }), hand(7.2, 9.8, z + 5.6, 4),
  limb([-13.2, 0, z + 5.8], [-11.4, 6.6, z + 5], 6, 6, SLEEVE), gauntlet([-12.2, 5.4, z + 5.2], [1.4, 16.4, z + 11.2], 6.2, { nose: [0.78, 0.8, 0.1], bias: 3 }), hand(3.6, 17.4, z + 10.2, 9),
];

/** Dibujo de cada bala de la cinta: fondo oscuro, punta de cobre y eslabón. */
const ROUND: readonly Patch[] = [
  patch('top', 0, 0, 1, 0.24, BRASS.dark), patch('front', 0, 0, 1, 0.24, BRASS.dark), patch('top', 0.76, 0, 0.24, 1, BRASS.tip), patch('front', 0, 0, 0.24, 1, BRASS.tip), patch('top', 0.34, 0, 0.18, 1, BRASS.link),
];
/** Cinta de los tambores a la minigun: sale por la derecha, rodea la cadera y entra en la caja de mecanismos. Cada bala va atravesada. */
const feed = (z: number): Block[] => along([
  [8.4, -9.6, z + 7.4], [13.2, -9.4, z + 5], [16.4, -4.2, z + 3], [16.8, 2.4, z + 2.2], [15.2, 8.8, z + 2.4], [12, 13.6, z + 3.2], [9.6, 15.4, z + 3.8],
], 1.95).map(({ at: [x, y, h], turn, lean }): Block => (
  { x: 0, y: 0, z: -0.9, w: 3.7, d: 1.5, h: 1.8, color: BRASS.side, top: BRASS.top, pitch: -lean, pivotY: 0, pivotZ: 0, bias: 1, at: { x, y, z: h, turn }, patches: ROUND }
));

// ───────────────────────────── Posturas ─────────────────────────────

/** De la cintura para arriba, con la minigun en las manos. `spin` es cuánto han girado sus cañones. */
export function heavyUpper(_person: number, pose: Pose, spin: number): Block[] {
  const z = HIP + bob(pose) * 1.2;
  return [
    ...trunk(z), { x: 0, y: -8, z: z + 2.6, w: 14, d: 4.4, h: 12.6, color: ARMOR.dark, top: ARMOR.top, bias: -1 }, ...drum(-11, z + 2, 17.4, 7, -0.8), ...drum(-10.4, z + 9, 15.4, 6.4, -0.4),
    ...collar(z), ...helmet(z), ...shoulder(-1, z), ...shoulder(1, z), ...feed(z), ...arms(z), ...minigun({ x: 5, h: z + 3, spin }),
  ];
}

/** Colgado del cable: de pie, con las piernas algo dobladas, el arnés tenso desde los hombros y la minigun lista. */
export function heavyOnRope(person: number, spin: number): Block[] {
  const strap = (x: number, y: number): Block => limb([x, y, HIP + 14], [x * 0.12, -1.4, RING - 1], 1.5, 1.2, { color: '#4a4334', top: CREAM.dark, bias: 6 });
  return [
    ...heavyLegs({ ...STANDING, moving: true, step: 0.5 }).map((b) => ({ ...b, z: b.z * 0.96 })), ...heavyUpper(person, STANDING, spin),
    strap(-10.6, -3), strap(10.6, -3), strap(-9.4, 3.4), strap(9.4, 3.4),
    { x: 0, y: -1.4, z: RING - 2.4, w: 4.2, d: 2, h: 3.4, color: STEEL.dark, top: STEEL.top, bias: 8, patches: [patch('front', 0.3, 0.24, 0.4, 0.5, ARMOR.line)] },
  ];
}
