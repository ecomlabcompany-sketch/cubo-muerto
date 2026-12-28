/**
 * La M16 de los soldados, armada con bloques a la misma escala que la AK-47. Vista desde arriba la distinguen el asa de
 * transporte, la mira delantera triangular, la culata recta y el cañón más largo. Medidas en unidades de mundo.
 */
import type { Block } from './blocks';
import { band, patch, ring, sides } from './parts';

const STEEL = { black: '#1b1d21', dark: '#26292e', mid: '#363a41', edge: '#4d535b', light: '#7f868e', shine: '#a9b0b7' };
const POLYMER = { side: '#2b2e34', top: '#474c55', dark: '#1b1d21', edge: '#6a717b', line: '#111215' };
const HOLE = '#060708';

/** Cargador casi recto, en dos tramos. */
function magazine(x: number, y: number, top: number): Block[] {
  const length = 2.3;
  return [0, 1].map((i): Block => {
    const lean = 0.08 + 0.04 * i;
    const py = y + (i ? Math.sin(0.08) * length : 0);
    const pz = top - (i ? Math.cos(0.08) * length : 0);
    return {
      x, y: py, z: pz - length * 1.1, w: 2.2, d: 3.3, h: length * 1.2, color: STEEL.mid, pitch: -lean, pivotY: py, pivotZ: pz, bias: 2 - i * 0.15,
      patches: [...sides(0.24, 0.14, 0, 1, STEEL.light), ...sides(0.62, 0.14, 0, 1, STEEL.light), patch('front', 0.36, 0, 0.28, 1, STEEL.light), ...(i ? band(0, 0.34, STEEL.shine) : [])],
    };
  });
}

/** El fusil apuntando al frente. `x` es su lado y `h`, la altura de su caja de mecanismos. */
export const m16 = (x: number, h: number): Block[] => [
  // Culata recta: por arriba sigue la línea del cañón y por debajo cae hacia atrás.
  {
    x, y: 4.2, z: h - 1.9, w: 2.7, d: 7, h: 5.1, color: POLYMER.side, top: POLYMER.top, nose: [0.86, 0.56, 0.4], bias: 1,
    patches: [patch('top', 0.4, 0.2, 0.2, 0.74, POLYMER.edge), ...sides(0.26, 0.5, 0.36, 0.12, POLYMER.edge), ...ring(0, 0.13, POLYMER.line)],
  },
  { x, y: 8.2, z: h + 0.4, w: 1.9, d: 1.8, h: 2.4, color: STEEL.mid, top: STEEL.light, bias: 1.4 },
  { x, y: 10.2, z: h - 3.8, w: 2, d: 2.3, h: 4.1, color: POLYMER.dark, top: POLYMER.side, pitch: 0.32, pivotY: 10.2, pivotZ: h, bias: 1 },
  // Caja de mecanismos, con su ventana de expulsión, y el alojamiento del cargador.
  {
    x, y: 12.4, z: h - 0.2, w: 3.1, d: 7.4, h: 3.5, color: STEEL.dark, top: STEEL.mid, bias: 3,
    patches: [patch('right', 0.34, 0.5, 0.36, 0.28, STEEL.light), patch('left', 0.4, 0.3, 0.12, 0.2, STEEL.light), patch('left', 0.66, 0.5, 0.2, 0.16, STEEL.light)],
  },
  { x, y: 14.6, z: h - 1.9, w: 2.8, d: 3.8, h: 2.2, color: STEEL.dark, top: STEEL.mid, bias: 2.4 },
  // Asa de transporte: dos apoyos y una barra, con el hueco de debajo.
  { x, y: 12.4, z: h + 3.3, w: 2.4, d: 5.6, h: 0.3, color: HOLE, bias: 3.6 },
  { x, y: 9.3, z: h + 3.2, w: 2.4, d: 1.9, h: 4, color: STEEL.dark, top: STEEL.light, bias: 4, patches: [patch('back', 0.34, 0.5, 0.32, 0.3, HOLE)] },
  { x, y: 15.7, z: h + 3.2, w: 1.5, d: 1.2, h: 3.4, color: STEEL.dark, top: STEEL.mid, pitch: -0.42, pivotY: 15.7, pivotZ: h + 3.2, bias: 4 },
  { x, y: 12.4, z: h + 6.2, w: 1.5, d: 6.4, h: 1.1, color: STEEL.dark, top: STEEL.light, bias: 5, patches: [patch('top', 0.3, 0.06, 0.4, 0.88, STEEL.mid)] },
  ...magazine(x, 14.7, h - 1.2),
  // Guardamanos triangular, más ancho atrás, con sus agujeros de ventilación.
  {
    x, y: 20.4, z: h - 0.2, w: 4, d: 8.4, h: 3.8, color: POLYMER.side, top: POLYMER.top, nose: [0.72, 0.76, 0.1], roof: [0.72, 1], bias: 3,
    patches: [
      ...[0.12, 0.29, 0.46, 0.63, 0.8].flatMap((v) => [patch('top', 0.14, v, 0.24, 0.08, HOLE), patch('top', 0.62, v, 0.24, 0.08, HOLE)]),
      patch('top', 0.44, 0.04, 0.12, 0.92, POLYMER.edge), ...sides(0.08, 0.84, 0.3, 0.14, POLYMER.edge), ...ring(0, 0.07, STEEL.light),
    ],
  },
  // Cañón fino, mira delantera en triángulo y bocacha ranurada.
  { x, y: 27.3, z: h + 1, w: 1.5, d: 6.4, h: 1.5, color: STEEL.black, top: STEEL.light, bias: 3 },
  { x, y: 25.5, z: h + 0.7, w: 2, d: 2.6, h: 2.1, color: STEEL.dark, top: STEEL.edge, bias: 3.4 },
  { x, y: 25.6, z: h + 2.5, w: 1.3, d: 3.8, h: 3.7, color: STEEL.black, top: STEEL.shine, roof: [0.8, 0.26, -0.2], bias: 4.2 },
  {
    x, y: 31, z: h + 0.8, w: 1.9, d: 1.9, h: 1.9, color: STEEL.dark, top: STEEL.edge, bias: 3.6,
    patches: [patch('front', 0.26, 0.26, 0.48, 0.48, HOLE), patch('top', 0.16, 0.2, 0.2, 0.56, HOLE), patch('top', 0.64, 0.2, 0.2, 0.56, HOLE), ...sides(0.22, 0.52, 0.36, 0.26, HOLE)],
  },
];

/** Versión sencilla para llevarla cruzada: su centro en (0, y, z), con la boca hacia la izquierda y `lift` radianes hacia arriba. */
export const m16Across = (y: number, z: number, lift: number, bias: number): Block[] => ([
  { x: 0, y: -11, z: -1.6, w: 2.4, d: 7, h: 4.4, color: POLYMER.side, top: POLYMER.top, nose: [0.9, 0.6, 0.38] },
  { x: 0, y: -3.6, z: 0, w: 2.8, d: 8, h: 3.2, color: STEEL.dark, top: STEEL.mid },
  { x: 0, y: -3.4, z: 4.2, w: 1.5, d: 5.6, h: 1, color: STEEL.dark, top: STEEL.light },
  { x: 0, y: -1.6, z: -4.4, w: 2, d: 3, h: 4.6, color: STEEL.mid },
  { x: 0, y: 4.4, z: 0, w: 3.4, d: 8, h: 3.2, color: POLYMER.side, top: POLYMER.top, nose: [0.76, 0.8, 0.1] },
  { x: 0, y: 11, z: 1, w: 1.5, d: 6, h: 1.5, color: STEEL.black, top: STEEL.light },
  { x: 0, y: 9.4, z: 2.2, w: 1.2, d: 1.8, h: 2.6, color: STEEL.black, top: STEEL.light },
] satisfies Block[]).map((b) => ({ ...b, y: b.y + y, z: b.z + z, pitch: -lift, pivotY: y, pivotZ: z, yaw: Math.PI / 2, bias }));
