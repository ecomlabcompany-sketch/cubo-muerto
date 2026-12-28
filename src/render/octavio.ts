/** Octavio Mesa, el arriero paisa: aguadeño, mostacho, poncho al hombro, carriel y alpargatas. Medidas en unidades de mundo. */
import type { Block, Patch } from './blocks';
import type { Hero } from './heroes';
import { band, patch, type Pose, stride } from './parts';

const SKIN = { side: '#cb8e5d', top: '#dba170', dark: '#b57b4e' };
const HAIR = { side: '#231914', top: '#3a2a22', grey: '#6b6059' };
const SHIRT = { side: '#f4f0e7', top: '#fcf9f1', fold: '#cfc7b7' };
/** Palma de iraca del sombrero. */
const PALM = { side: '#efe4c8', top: '#fbf4e1', crease: '#d6c69f' };
/** Charol negro: cinta del sombrero, cinturón, correa y carriel. */
const LACQUER = { side: '#1a1615', top: '#3a3432' };
const TROUSERS = { side: '#312e35', cuff: '#5a555f' };
const SANDAL = { side: '#efe7d3', sole: '#c59a5b', lace: '#1f1b1a' };
const PONCHO = { side: '#f8f5ec', edge: '#dcd5c5', fringe: '#f3eee0', gap: '#8f887a', blue: '#2f57a8', red: '#cf2f27' };
const LEATHER = { side: '#d79c33', knot: '#e0a93f' };
const FUR = { side: '#7a4826', light: '#8f5a33', dark: '#643a1d' };
const TRIM = { red: '#cf2f27', yellow: '#f4c22b' };

// ───────────────────────────── Ropa ─────────────────────────────

/** Pantalón remangado, canilla al aire y alpargata con suela de fique. */
function legs(pose: Pose): Block[] {
  const s = stride(pose, 4.2);
  const leg = (side: number, swing: number): Block[] => {
    const x = side * 3.5;
    const z = Math.max(0, swing * side * 0.12);
    return [
      {
        x, y: swing + 0.7, z, w: 5, d: 7.8, h: 2.1, color: SANDAL.side,
        patches: [...band(0, 0.42, SANDAL.sole), patch('left', 0.6, 0.42, 0.2, 0.58, SANDAL.lace), patch('right', 0.2, 0.42, 0.2, 0.58, SANDAL.lace)],
      },
      { x, y: swing + 0.1, z: z + 2, w: 4.2, d: 5.4, h: 3, color: SKIN.side, bias: 1.4 },
      { x, y: swing * 0.95, z: z + 4, w: 6, d: 6.4, h: 1.6, color: TROUSERS.cuff, bias: 1.6 },
      { x, y: swing * 0.85, z: z + 5.5, w: 5.5, d: 6, h: 3.2, color: TROUSERS.side, bias: 1.8 },
    ];
  };
  return [...leg(-1, s), ...leg(1, -s)];
}

/** Correa terciada: baja del hombro derecho al carriel. */
function strap(): Patch[] {
  const steps = 6;
  const width = 0.21;
  const h = 0.87 / steps;
  const out: Patch[] = [patch('top', 0.7, 0, width, 1, LACQUER.side)];
  for (let i = 0; i < steps; i++) {
    const u = 0.12 + (0.6 * i) / (steps - 1);
    const v = 1 - (i + 1) * h;
    out.push(patch('front', u, v, width, h + 0.005, LACQUER.side), patch('back', 1 - width - u, v, width, h + 0.005, LACQUER.side));
  }
  return out;
}

/** Poncho doblado sobre el hombro izquierdo: cae hasta la cintura por delante y por detrás, con flecos. */
function poncho(pose: Pose, z: number, free: boolean): Block[] {
  const [x, w] = [-4.4, 5.6];
  const top = z + 12.2;
  const sway = stride(pose, 0.05);
  const checks = [0.1, 0.34, 0.58, 0.82];
  const drop = (way: 1 | -1, bottom: number): Block[] => {
    const y = way * 5.3;
    const face = way > 0 ? 'front' : 'back';
    const hang = { pitch: way * -0.07 + sway, pivotY: y, pivotZ: top, bias: way > 0 ? 0.3 : -0.2 };
    return [
      {
        x, y, z: bottom, w, d: 1.5, h: top - bottom, color: PONCHO.side, ...hang,
        patches: [
          ...checks.map((v) => patch(face, 0, v, 1, 0.055, PONCHO.red)),
          ...[0.14, 0.62].map((at) => patch(face, face === 'front' ? 0.9 - at : at, 0, 0.1, 1, PONCHO.blue)),
          patch('left', 0, 0, 1, 1, PONCHO.edge), patch('right', 0, 0, 1, 1, PONCHO.edge),
        ],
      },
      {
        x, y, z: bottom - 1.6, w: w - 0.5, d: 0.9, h: 1.7, color: PONCHO.fringe, ...hang,
        patches: [0.17, 0.39, 0.61, 0.83].map((u) => patch(face, u - 0.045, 0, 0.09, 0.8, PONCHO.gap)),
      },
    ];
  };
  return [
    { x, y: 0, z: z + 11.2, w: w + 0.2, d: 12, h: 1.8, color: PONCHO.side, bias: 0.3 },
    // Lo que cae por fuera del hombro.
    {
      x: -7.9, y: 0, z: top - 2.6, w: 1.4, d: 11, h: 2.9, color: PONCHO.side, bias: 0.3,
      patches: [...checks.map((u) => patch('left', u, 0, 0.055, 1, PONCHO.red)), ...[0, 0.54].map((v) => patch('left', 0, v, 1, 0.15, PONCHO.blue))],
    },
    ...drop(1, z + 2.4),
    // Con el lanzallamas, los tanques ocupan la espalda.
    ...(free ? drop(-1, z + 1.4) : []),
  ];
}

/**
 * Carriel terciado, girado hacia delante para que se vea la tapa. Va en la cadera izquierda, al revés de lo
 * usual: en la derecha lo taparía el brazo del arma.
 */
function carriel(pose: Pose, z: number): Block[] {
  const y = -4.2;
  const turn = { yaw: -0.8 + stride(pose, 0.07), pivotY: y };
  const base = z - 4.6;
  const folds = (['front', 'back'] as const).flatMap((face) => [0.08, 0.38, 0.68].map((u) => patch(face, u, 0, 0.14, 1, LACQUER.side)));
  const spots: [number, number, number, number, string][] = [
    [0.1, 0.5, 0.12, 0.2, FUR.light], [0.36, 0.16, 0.12, 0.24, FUR.dark], [0.62, 0.52, 0.12, 0.2, FUR.light], [0.8, 0.12, 0.1, 0.26, FUR.dark],
  ];
  return [
    // Fuelles, frente redondeado, tapa y lengüeta en punta.
    { x: -8.8, y, z: base + 0.6, w: 3.8, d: 9, h: 7.6, color: LEATHER.side, top: LACQUER.side, ...turn, bias: 0.4, patches: folds },
    { x: -11.1, y, z: base + 0.8, w: 0.9, d: 9.8, h: 5, color: LACQUER.side, ...turn, bias: 0.8, patches: [patch('left', 0.07, 0, 0.86, 1, FUR.side)] },
    { x: -11.1, y, z: base - 0.3, w: 0.9, d: 7.4, h: 1.3, color: LACQUER.side, ...turn, bias: 0.7, patches: [patch('left', 0.06, 0.4, 0.88, 0.6, FUR.side)] },
    {
      x: -11.9, y, z: base + 3.2, w: 0.9, d: 10.4, h: 5.6, color: LACQUER.side, top: LACQUER.top, ...turn, bias: 1.2,
      patches: [
        patch('left', 0, 0.12, 1, 0.42, FUR.side), ...spots.map(([u, v, w, h, color]) => patch('left', u, 0.12 + v * 0.42, w, h * 0.42, color)),
        patch('left', 0, 0.54, 1, 0.08, TRIM.yellow), patch('left', 0, 0.62, 1, 0.12, TRIM.red),
        patch('left', 0.24, 0.74, 0.1, 0.07, TRIM.red), patch('left', 0.66, 0.74, 0.1, 0.07, TRIM.red),
        patch('left', 0, 0, 0.07, 1, LACQUER.side), patch('left', 0.93, 0, 0.07, 1, LACQUER.side),
      ],
    },
    {
      x: -12.6, y, z: base + 0.4, w: 0.7, d: 2.6, h: 3.4, color: LACQUER.side, ...turn, bias: 1.8,
      patches: [patch('left', 0.24, 0, 0.52, 0.6, FUR.side), patch('left', 0, 0.68, 1, 0.22, TRIM.yellow)],
    },
    { x: -12.6, y, z: base - 0.8, w: 0.7, d: 1.3, h: 1.3, color: LACQUER.side, ...turn, bias: 1.8 },
    ...[-4, 4].map((dy): Block => ({ x: -9.2, y: y + dy, z: base + 8, w: 1.8, d: 1.6, h: 1.5, color: LEATHER.knot, ...turn, bias: 1.4 })),
  ];
}

// ───────────────────────────── Cabeza ─────────────────────────────

/** Cara curtida, cejas pobladas y un mostacho que sobresale, con las puntas caídas. */
function head(z: number): Block[] {
  const eye = '#1c1411';
  return [
    {
      x: 0, y: 0, z: z + 10.2, w: 12.8, d: 11.6, h: 12, color: SKIN.side,
      patches: [
        patch('front', 0, 0, 1, 0.22, SKIN.dark), patch('left', 0, 0, 0.5, 0.22, SKIN.dark), patch('right', 0.5, 0, 0.5, 0.22, SKIN.dark),
        patch('front', 0.17, 0.5, 0.15, 0.145, eye), patch('front', 0.68, 0.5, 0.15, 0.145, eye),
        // La punta de adentro de cada ceja baja un poco: le da el gesto serio.
        patch('front', 0.1, 0.7, 0.16, 0.075, HAIR.side), patch('front', 0.25, 0.668, 0.13, 0.075, HAIR.side),
        patch('front', 0.74, 0.7, 0.16, 0.075, HAIR.side), patch('front', 0.62, 0.668, 0.13, 0.075, HAIR.side),
        patch('back', 0, 0.22, 1, 0.78, HAIR.side), patch('left', 0.56, 0.22, 0.44, 0.78, HAIR.side), patch('right', 0, 0.22, 0.44, 0.78, HAIR.side),
        patch('left', 0.42, 0.4, 0.14, 0.6, HAIR.grey), patch('right', 0.44, 0.4, 0.14, 0.6, HAIR.grey),
      ],
    },
    { x: 0, y: 6.4, z: z + 15, w: 2.6, d: 2, h: 2.7, color: SKIN.side, top: SKIN.top, bias: 0.6 },
    { x: 0, y: 6.4, z: z + 13.2, w: 7, d: 1.8, h: 1.9, color: HAIR.side, top: HAIR.top, bias: 1 },
    ...[-1, 1].map((side): Block => ({ x: side * 4.2, y: 6.3, z: z + 11.8, w: 2.4, d: 1.8, h: 2.7, color: HAIR.side, top: HAIR.top, bias: 1 })),
  ];
}

/** Sombrero aguadeño de ala redonda y cinta negra, echado un poco hacia atrás para que se vea la cara. */
function hat(z: number): Block[] {
  const tilt = (bias: number): Partial<Block> => ({ pitch: -0.16, pivotY: -1.4, pivotZ: z, bias });
  const palm = { color: PALM.side, top: PALM.top };
  return [
    // El ala, de una sola pieza y redonda.
    { x: 0, y: -1.3, z: z + 0.2, w: 20.6, d: 18.6, h: 0.9, round: 2.4, ...palm, ...tilt(6) },
    // Copa con su cinta, dos lomos y la hendidura en medio, cerrada por detrás.
    { x: 0, y: -1.5, z: z + 1, w: 11.4, d: 11.4, h: 2.7, color: LACQUER.side, top: PALM.top, ...tilt(14) },
    { x: 0, y: -1.5, z: z + 3.7, w: 10.8, d: 10.8, h: 2.4, color: PALM.side, top: PALM.crease, ...tilt(18) },
    ...[-1, 1].map((side): Block => ({ x: side * 3.3, y: -1.9, z: z + 6.1, w: 3.4, d: 9.2, h: 1.3, ...palm, ...tilt(26) })),
    { x: 0, y: -5.3, z: z + 6.1, w: 3.4, d: 2.4, h: 1.3, ...palm, ...tilt(26) },
    // Moño de la cinta.
    { x: -5.9, y: -1.5, z: z + 1.2, w: 0.8, d: 2.4, h: 2.2, color: LACQUER.top, ...tilt(15) },
  ];
}

export const OCTAVIO: Hero = {
  arms: { sleeve: SHIRT.side, hand: SKIN.side, handTop: SKIN.top, rings: [[0.6, 0.08, SHIRT.fold]] },
  body: (pose, z, free) => [
    ...legs(pose),
    {
      x: 0, y: 0, z, w: 14, d: 9, h: 11.5, color: SHIRT.side, top: SHIRT.top,
      patches: [patch('front', 0.47, 0.12, 0.06, 0.88, SHIRT.fold), ...band(0, 0.13, LACQUER.side), patch('front', 0.42, 0, 0.16, 0.13, '#d5d9dc'), ...strap()],
    },
    { x: 0, y: 0.5, z: z + 10.5, w: 9.6, d: 9.8, h: 1.6, color: SHIRT.top, patches: [patch('front', 0.44, 0, 0.12, 1, SHIRT.fold)] },
    ...poncho(pose, z, free),
    ...carriel(pose, z),
    ...head(z),
    ...hat(z + 21),
  ],
};
