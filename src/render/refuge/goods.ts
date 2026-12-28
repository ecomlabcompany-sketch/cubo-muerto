/**
 * Lo que guardan los refugios: las mismas armas, granadas y minas que el jugador lleva en la mano, su baúl y lo que hay arrimado a las
 * paredes. Todo va con la x a la derecha, la y hacia el fondo y la z hacia arriba: la cara que mira a la cámara es la de atrás (`back`).
 */
import type { RefugeKind, SquadId } from '../../config/types';
import type { Block, Frame, Patch, Vec } from '../blocks';
import { mix } from '../color';
import { rifle } from '../guns';
import { m16 } from '../m16';
import { band, patch, pixels, ring, sides } from '../parts';
import { beacon } from '../smoke';

/** Hacia dónde quedan la derecha, el frente y lo alto de un objeto. */
type Basis = Pick<Frame, 'x' | 'y' | 'z'>;
/** Acostado de perfil, con el cañón a la derecha o a la izquierda. */
const FLAT: Basis = { x: [0, 0, 1], y: [1, 0, 0], z: [0, 1, 0] };
const FLAT_LEFT: Basis = { x: [0, 0, -1], y: [-1, 0, 0], z: [0, 1, 0] };
/** Colgado en una pared, de perfil. */
const HUNG: Basis = { x: [0, -1, 0], y: [1, 0, 0], z: [0, 0, 1] };

/** Gira una orientación `a` radianes alrededor del eje vertical. */
function turned(b: Basis, a: number): Basis {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const spin = ([x, y, z]: Vec): Vec => [x * c - y * s, x * s + y * c, z];
  return { x: spin(b.x), y: spin(b.y), z: spin(b.z) };
}

/** Pone un objeto en un lugar: `middle` es el punto suyo que cae ahí. */
function put({ blocks, middle }: Thing, at: Vec, basis: Basis, size = 1): Block[] {
  const axis = (v: Vec): Vec => [v[0] * size, v[1] * size, v[2] * size];
  const [x, y, z] = [axis(basis.x), axis(basis.y), axis(basis.z)];
  const o = [0, 1, 2].map((i) => at[i] - x[i] * middle[0] - y[i] * middle[1] - z[i] * middle[2]) as unknown as Vec;
  return blocks.map((b) => ({ ...b, frame: { o, x, y, z } }));
}
/** Lo mismo, parado y sin girarlo más que alrededor de su eje vertical. */
const stand = (blocks: readonly Block[], x: number, y: number, z: number, turn = 0): Block[] =>
  put({ blocks, middle: [0, 0, 0] }, [x, y, z], turned({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, turn));

const WOOD = { side: '#a8683a', top: '#c07d49', dark: '#7a4724' };
const STEEL = { black: '#17181b', dark: '#2b2c31', mid: '#4a4c53', light: '#74777f' };

// ───────────────────────────── Cosas ─────────────────────────────

/** Un arma y su centro, que no siempre cae en el origen. */
interface Thing { blocks: readonly Block[]; middle: Vec }
const AK47: Thing = { blocks: rifle({ z: 0, recoil: 0, time: 0, sleeve: '#000000', hand: '#000000' }).slice(2), middle: [3, 16, 6.4] };
const M16: Thing = { blocks: m16(0, 6), middle: [0, 16.4, 7] };
export const SHOTGUN: Thing = {
  middle: [0, -1, 0.4],
  blocks: [
    { x: 0, y: 0, z: 0, w: 3.2, d: 9, h: 3.4, color: STEEL.mid, top: STEEL.light, patches: sides(0.3, 0.36, 0.4, 0.3, STEEL.black) },
    { x: 0, y: 8.6, z: 1.6, w: 1.9, d: 10, h: 1.8, color: STEEL.mid, top: STEEL.light }, { x: 0, y: 7.6, z: 0, w: 1.7, d: 8, h: 1.5, color: STEEL.dark, top: STEEL.mid },
    { x: 0, y: 7, z: -0.5, w: 3, d: 5, h: 2.6, color: WOOD.side, top: WOOD.top, patches: sides(0.1, 0.8, 0.4, 0.2, WOOD.dark) },
    { x: 0, y: -9, z: -1.9, w: 2.7, d: 9.4, h: 4.4, color: WOOD.side, top: WOOD.top, nose: [0.9, 0.62, 0.36], patches: [...ring(0, 0.1, STEEL.black), ...sides(0.2, 0.6, 0.5, 0.12, WOOD.dark)] },
    { x: 0, y: -3.4, z: -2.6, w: 1.4, d: 2.6, h: 2.6, color: STEEL.black },
  ],
};

/** Parada sobre su base. */
export const GRENADE: readonly Block[] = [
  { x: 0, y: 0, z: 0, w: 6, d: 6, h: 6.6, color: '#4f8a3b', top: '#6fb054', patches: band(0.42, 0.14, '#356127') },
  { x: 0, y: 0, z: 6.6, w: 3, d: 3, h: 2.2, color: '#c9ced1', top: '#e4e8ea' },
  { x: 1.9, y: 0, z: 5, w: 1.1, d: 2, h: 3.6, color: '#98a1ab', top: '#cdd3d9' },
];
export const CLAYMORE: readonly Block[] = [
  { x: -4, y: 0, z: 0, w: 1.4, d: 3.4, h: 3, color: '#3d4a2a' }, { x: 4, y: 0, z: 0, w: 1.4, d: 3.4, h: 3, color: '#3d4a2a' },
  {
    x: 0, y: 0, z: 2.4, w: 14, d: 4.2, h: 8.4, color: '#64803f', top: '#8fae5e',
    patches: [patch('back', 0.1, 0.62, 0.8, 0.16, '#33401f'), patch('back', 0.1, 0.24, 0.8, 0.16, '#33401f'), patch('top', 0.42, 0.1, 0.16, 0.8, '#ff4a35')],
  },
];
/** Carga remota: el bloque rojo con su receptor y su antena. */
export const CHARGE: readonly Block[] = [
  {
    x: 0, y: 0, z: 0, w: 13, d: 9, h: 6, color: '#c23b2b', top: '#e8e1d2',
    patches: [patch('top', 0.28, 0.24, 0.44, 0.5, '#24242a'), patch('top', 0.4, 0.38, 0.2, 0.22, '#7dff6a'), patch('back', 0, 0.36, 1, 0.24, '#24242a')],
  },
  { x: 4.6, y: 2.4, z: 6, w: 1.3, d: 1.3, h: 8, color: '#24242a', top: '#7dff6a', patches: band(0.84, 0.16, '#7dff6a') },
];
/** Proyectil de mortero parado, con la punta hacia arriba. */
const SHELL: readonly Block[] = [
  { x: 0, y: 0, z: 0, w: 5.4, d: 5.4, h: 2.4, color: '#2c3a32' }, { x: 0, y: 0, z: 2, w: 3, d: 3, h: 4, color: '#2c3a32' },
  { x: 0, y: 0, z: 5.4, w: 6.8, d: 6.8, h: 9, color: '#425b4b', top: '#5a7a66', floor: [0.6, 0.6], patches: band(0.62, 0.16, '#e0a92c') },
  { x: 0, y: 0, z: 14.4, w: 6.8, d: 6.8, h: 5, color: '#425b4b', top: '#c9ced3', roof: [0.42, 0.42] }, { x: 0, y: 0, z: 19.4, w: 2.4, d: 2.4, h: 2, color: '#c9a04a', top: '#e6c878' },
];

const flare = (squad: SquadId): Block[] => beacon(squad, true, false);

/** Radio de campaña con su auricular y su antena. */
const RADIO: readonly Block[] = [
  {
    x: 0, y: 0, z: 0, w: 14, d: 7, h: 11, color: '#55634a', top: '#6d7d5e',
    patches: [
      patch('back', 0.08, 0.12, 0.4, 0.5, '#2a3126'), ...[0.2, 0.32, 0.44].map((v) => patch('back', 0.12, v, 0.32, 0.05, '#6d7d5e')),
      patch('back', 0.56, 0.52, 0.34, 0.3, '#ffb84a'), patch('back', 0.56, 0.16, 0.13, 0.2, '#d8d3c2'), patch('back', 0.77, 0.16, 0.13, 0.2, '#d8432f'),
    ],
  },
  { x: -3, y: 0.4, z: 11, w: 7.4, d: 3, h: 2, color: '#24272b', top: '#3f444b' }, { x: -6, y: 0.4, z: 10.4, w: 2.6, d: 3.6, h: 3.6, color: '#24272b', top: '#3f444b' }, { x: 0, y: 0.4, z: 10.4, w: 2.6, d: 3.6, h: 3.6, color: '#24272b', top: '#3f444b' },
  { x: 5.4, y: 2, z: 11, w: 1.2, d: 1.2, h: 16, color: '#2a2d33', top: '#ff5a35', patches: band(0.88, 0.12, '#ff5a35') },
];
/** Paracaídas doblado, con sus correas. */
const CHUTE: readonly Block[] = [
  {
    x: 0, y: 0, z: 0, w: 14, d: 10, h: 7.4, color: '#d9822b', top: '#f0a04a',
    patches: [...(['back', 'front'] as const).flatMap((f) => [patch(f, 0.2, 0, 0.1, 1, '#4a3423'), patch(f, 0.7, 0, 0.1, 1, '#4a3423')]), patch('top', 0.2, 0, 0.1, 1, '#4a3423'), patch('top', 0.7, 0, 0.1, 1, '#4a3423'), patch('back', 0.4, 0.3, 0.2, 0.4, '#d3d8dc')],
  },
];
/** Manga de viento, de las que marcan dónde bajar. */
const WINDSOCK: readonly Block[] = [
  { x: 0, y: 0, z: 0, w: 7, d: 7, h: 2, color: '#4a4c53', top: '#74777f' },
  { x: 0, y: 0, z: 2, w: 1.7, d: 1.7, h: 33, color: '#c9ced3', top: '#eef1f3' },
  ...[0, 1, 2, 3].map((i): Block => ({ x: -3.4 - i * 4.6, y: 0, z: 27.2 - i * 0.35, w: 4.7, d: 6.4 - i * 0.9, h: 6.4 - i * 0.9, color: i % 2 ? '#f3ede0' : '#ea6a24', top: i % 2 ? '#ffffff' : '#ff8a45' })),
];

// ───────────────────────────── Colores y símbolos ─────────────────────────────

/** Pintura de cada clase: verde las armas, rojo los explosivos y azul el apoyo aéreo. */
export const PAINT: Readonly<Record<RefugeKind, { side: string; top: string; dark: string; ink: string }>> = {
  armas: { side: '#66783f', top: '#7c9050', dark: '#414e27', ink: '#f1e8d4' },
  explosivos: { side: '#c4472d', top: '#dd5f41', dark: '#7f2a1a', ink: '#ffd34d' },
  apoyo: { side: '#33709f', top: '#4488ba', dark: '#1e4666', ink: '#f1f6fa' },
};
export const NAMES: Readonly<Record<RefugeKind, string>> = { armas: 'ARMAS', explosivos: 'EXPLOSIVOS', apoyo: 'APOYO AÉREO' };

/** Símbolo de cada refugio, por cuadritos: fusil, granada y helicóptero. */
const ICONS: Readonly<Record<RefugeKind, readonly string[]>> = {
  armas: [
    '......XXXX.........X..',
    'XX....XXXX.......X.X..',
    'XXXX.XXXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXXX.....',
    'XXX..XX..XXXX.........',
    'X....XX...XXXX........',
    '...........XXXX.......',
    '............XXX.......',
  ],
  explosivos: [
    '.........X.X.',
    '......XX..X..',
    '.....X..XX.XX',
    '....XXX...X..',
    '....XXX..X.X.',
    '..XXXXXXX....',
    '.XXXXXXXXX...',
    'XXX..XXXXXX..',
    'XX.XXXXXXXX..',
    'XX.XXXXXXXX..',
    'XXXXXXXXXXX..',
    '.XXXXXXXXX...',
    '..XXXXXXX....',
  ],
  apoyo: [
    'XXXXXXXXXXXXXXXX..',
    '........XX........',
    'XX....XXXXXXX.....',
    'XXXXXXXXXXX..XX...',
    'XXXXXXXXXXX...XX..',
    '.....XXXXXXXXXXX..',
    '.......XXXXXXXXX..',
    '......X......X....',
    '....XXXXXXXXXXXX..',
  ],
};
/** Ancho de cada símbolo: así los tres se ven del mismo tamaño. */
const ICON_SIZE: Readonly<Record<RefugeKind, number>> = { armas: 1, explosivos: 0.58, apoyo: 0.92 };

/** Un símbolo centrado en (x, y), como rectángulos: uno por cada tira seguida de cuadritos. `size` es su ancho antes de ajustarlo. */
export function iconRects(kind: RefugeKind, x: number, y: number, size: number): [x: number, y: number, w: number, h: number][] {
  const rows = ICONS[kind];
  const cols = rows[0].length;
  const k = (size * ICON_SIZE[kind]) / cols;
  const list: [number, number, number, number][] = [];
  rows.forEach((row, r) => {
    for (const { index, 0: run } of row.matchAll(/X+/g)) list.push([x + (index - cols / 2) * k, y + (r - rows.length / 2) * k, run.length * k, k]);
  });
  return list;
}

// ───────────────────────────── Baúl ─────────────────────────────

const KRAFT = { edge: '#dcb385', wave: '#a87a4c' };
const METAL = { side: '#c0a04c', top: '#e6cb78', dark: '#6f5a20' };

/** Canto del cartón: se le ven las ondas de adentro. */
const waves = (n: number): Patch[] => [patch('top', 0, 0, 1, 1, KRAFT.edge), ...Array.from({ length: n }, (_, k) => patch('top', (k + 0.3) / n, 0.26, 0.4 / n, 0.48, KRAFT.wave))];
const wavesDown = (n: number): Patch[] => [patch('top', 0, 0, 1, 1, KRAFT.edge), ...Array.from({ length: n }, (_, k) => patch('top', 0.26, (k + 0.3) / n, 0.48, 0.4 / n, KRAFT.wave))];

/** Medidas del baúl y alto de su tapa. */
export const CHEST = { w: 51, d: 21.6, h: 11, lid: 16.4 };

/** Baúl militar de cartón pintado, con la tapa abierta hacia atrás. */
export function chest(kind: RefugeKind): Block[] {
  const { side, dark, ink } = PAINT[kind];
  const { w, d, h, lid } = CHEST;
  const t = 2.2;
  const inside = mix(dark, '#17110e', 0.35);
  const rows = ICONS[kind];
  const wide = 24 * ICON_SIZE[kind];
  const tall = (wide * rows.length) / rows[0].length;
  const corner = (u: number): Patch[] => [patch('back', u, 0, 0.07, 0.34, METAL.side), patch('back', u, 0.68, 0.07, 0.32, METAL.side)];
  return [
    // Las cuatro paredes, con el canto de cartón a la vista, y la espuma de adentro.
    { x: 0, y: -d / 2 + t / 2, z: 0, w, d: t, h, color: side, top: KRAFT.edge, patches: [patch('back', 0, 0, 1, 0.14, dark), ...corner(0), ...corner(0.93), ...waves(26)] },
    { x: 0, y: d / 2 - t / 2, z: 0, w, d: t, h, color: side, top: KRAFT.edge, patches: waves(26) },
    ...[-1, 1].map((s): Block => ({ x: s * (w / 2 - t / 2), y: 0, z: 0, w: t, d: d - t, h, color: side, top: KRAFT.edge, patches: wavesDown(10) })),
    { x: 0, y: 0, z: 0.6, w: w - t * 2, d: d - t * 2, h: 7, color: inside, top: mix(dark, '#17110e', 0.12), round: 0 },
    // Tapa abierta, apoyada hacia atrás.
    {
      x: 0, y: d / 2 + 0.6, z: h - 0.6, w, d: t, h: lid, color: side, top: KRAFT.edge, pitch: 0.24, pivotY: d / 2 + 0.6, pivotZ: h - 0.6,
      patches: [patch('back', 0.035, 0.08, 0.93, 0.84, inside), ...pixels('back', rows, { X: ink }, [(1 - wide / w) / 2, (1 - tall / lid) / 2 + 0.01, wide / w, tall / lid]), ...waves(24)],
    },
    ...[-15.4, 15.4].map((x): Block => (
      { x, y: -d / 2 - 0.6, z: h - 5, w: 4.6, d: 1.4, h: 5.6, color: METAL.side, top: METAL.top, patches: [patch('back', 0.28, 0.14, 0.44, 0.34, METAL.dark)] }
    )),
    // Asas de cuerda.
    ...[-1, 1].flatMap((s): Block[] => [
      { x: s * (w / 2 + 0.9), y: 0, z: h - 5.6, w: 1.8, d: 9, h: 1.8, color: '#d8c08a', top: '#eedaa8' },
      ...[-4.4, 4.4].map((y): Block => ({ x: s * (w / 2 + 0.6), y, z: h - 5.6, w: 1.6, d: 1.8, h: 4, color: '#d8c08a', top: '#eedaa8' })),
    ]),
    ...contents(kind),
  ];
}

/** Lo que lleva el baúl adentro. */
export function contents(kind: RefugeKind): Block[] {
  const z = 7.6;
  if (kind === 'armas') return [
    ...put(AK47, [-8.4, 0.9, z + 1.6], turned(FLAT, -0.03), 0.96), ...put(M16, [6.8, 4.4, z + 1.8], turned(FLAT_LEFT, 0.04), 0.94),
    ...put(SHOTGUN, [9.8, -4.6, z + 1.6], turned(FLAT, 0.02), 0.96),
  ];
  if (kind === 'explosivos') return [
    ...[0, 1, 2].flatMap((c) => [0, 1].flatMap((r) => stand(GRENADE, -19.4 + c * 7, -4.2 + r * 8, z))),
    ...stand(CLAYMORE, 5, 4.6, z), ...stand(CLAYMORE, 5, -3.6, z, 0.05), ...stand(CHARGE, 17.2, 4.2, z), ...stand(CHARGE, 17.2, -4.8, z, -0.05),
  ];
  return [
    ...stand(RADIO, -14.8, 2.4, z), ...stand(CHUTE, 13.4, 5, z),
    ...stand(flare('fbi'), -2.2, -3, z, 0.4), ...stand(flare('army'), 7.6, -3.4, z, 0.4), ...stand(flare('heavy'), 17.4, -3.4, z, 0.4),
  ];
}

// ───────────────────────────── Lo que hay contra las paredes ─────────────────────────────

/** Caja de madera con una franja y el símbolo de lo que lleva. */
function box(x: number, y: number, z: number, w: number, d: number, h: number, kind: RefugeKind, plain = false): Block {
  const { side, dark, ink } = PAINT[kind];
  const rows = ICONS[kind];
  const wide = Math.min(w * 0.62, 17) * ICON_SIZE[kind];
  const tall = (wide * rows.length) / rows[0].length;
  return {
    x, y, z, w, d, h, color: '#b98a5a', top: '#c8965e',
    patches: [
      patch('top', 0, 0.42, 1, 0.16, '#a87a4c'), patch('back', 0, 0, 1, 0.12, '#8a6038'),
      ...(plain ? [patch('back', 0, 0.36, 1, 0.26, side)] : [patch('back', 0.1, 0.14, 0.8, 0.78, dark), ...pixels('back', rows, { X: ink }, [(1 - wide / w) / 2, 0.53 - tall / h / 2, wide / w, tall / h])]),
    ],
  };
}

/**
 * Muebles y reservas de un refugio de ese ancho. Van en la franja que queda entre cada pared y el piso libre, así que no estorban. La x
 * se cuenta desde su orilla izquierda y la y, desde la cara de adentro de la pared del fondo: hacia la cámara es negativa.
 */
export function furniture(kind: RefugeKind, w: number): Block[] {
  if (kind === 'armas') return [
    // Panel con dos fusiles colgados y munición debajo.
    { x: 56, y: -1, z: 6, w: 60, d: 2, h: 21, color: '#6d5236', top: '#8f6d48', patches: [0.3, 0.63].map((v) => patch('back', 0.02, v, 0.96, 0.05, '#57402a')) },
    ...put(AK47, [41.6, -3.6, 18.4], HUNG), ...put(M16, [70, -3.6, 16.6], HUNG),
    ...[34, 52, 70].map((x, i): Block => ({ x, y: -13, z: 0, w: 14, d: 9, h: 6.4, color: '#5c6b3a', top: '#72844a', patches: [...band(0.4, 0.22, '#e3b53a'), patch('top', 0.3, 0.4, 0.4, 0.2, i % 2 ? '#c9ced3' : '#3d4926')] })),
    box(206, -10, 0, 27, 17, 12, kind), box(236, -10, 0, 27, 17, 12, kind, true), box(219, -8, 12, 27, 14, 11, kind, true),
  ];
  if (kind === 'explosivos') return [
    // Proyectiles parados en su banca y, del otro lado, cajas con el detonador de émbolo.
    { x: 56, y: -10, z: 0, w: 62, d: 16, h: 5, color: '#7a5432', top: '#a5774a', patches: [patch('back', 0, 0.3, 1, 0.3, '#e0a92c')] },
    ...Array.from({ length: 5 }, (_, i) => stand(SHELL, 32.4 + i * 11.8, -8 - (i % 2) * 3.4, 5)).flat(),
    box(206, -10, 0, 27, 17, 12, kind), box(236, -10, 0, 27, 17, 12, kind),
    { x: 206, y: -9, z: 12, w: 13, d: 11, h: 9, color: '#c23b2b', top: '#e05a45', patches: [patch('back', 0, 0.4, 1, 0.22, '#24242a')] },
    { x: 206, y: -9, z: 21, w: 1.8, d: 1.8, h: 5, color: '#c9ced3' }, { x: 206, y: -9, z: 26, w: 11, d: 2.4, h: 2.4, color: '#24242a', top: '#4a4c53' },
    ...stand(CLAYMORE, 235, -9, 12),
  ];
  return [
    // Mesa de radio bajo el mapa y, del otro lado, paracaídas y la manga de viento.
    { x: 44, y: -0.6, z: 9.6, w: 32, d: 0.9, h: 17, color: '#efe3c6', patches: [patch('back', 0.06, 0.1, 0.42, 0.44, '#8fb98a'), patch('back', 0.48, 0.42, 0.46, 0.48, '#8fb8d0'), patch('back', 0.5, 0.12, 0.42, 0.2, '#e2c98c'), patch('back', 0.44, 0.5, 0.1, 0.18, '#d4261c'), patch('back', 0.2, 0.3, 0.05, 0.1, '#1b1714')] },
    ...[[28, -17], [84, -17], [28, -4], [84, -4]].map(([x, y]): Block => ({ x, y, z: 0, w: 2.6, d: 2.6, h: 8, color: '#6d5236' })),
    { x: 56, y: -10.4, z: 8, w: 62, d: 16, h: 2.4, color: '#8f6d48', top: '#b98f60' },
    ...stand(RADIO, 74, -8, 10.4), ...stand(flare('fbi'), 34, -11, 10.4), { x: 52, y: -12, z: 10.4, w: 13, d: 8, h: 0.6, color: '#efe3c6', top: '#fff6dc', patches: [patch('top', 0.12, 0.2, 0.7, 0.1, '#33709f'), patch('top', 0.12, 0.45, 0.5, 0.1, '#33709f')] },
    ...stand(CHUTE, 198, -9, 0), ...stand(CHUTE, 214, -9, 0), ...stand(CHUTE, 206, -8, 7.4), ...stand(WINDSOCK, w - 24, -10, 0),
  ];
}

/** Cajas arrimadas a las paredes de los lados, en las mismas medidas. */
export const stores = (kind: RefugeKind, w: number): Block[] => [
  box(24.4, -164, 0, 18, 20, 11, kind, true), box(24.4, -184, 0, 18, 18, 9, kind, true), box(w - 24.4, -48, 0, 18, 20, 11, kind, true), box(w - 24.4, -70, 0, 18, 20, 9, kind, true),
];
