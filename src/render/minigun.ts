/**
 * La minigun calibre .50 del Juggernaut: seis cañones que giran unidos por discos, caja de mecanismos con su motor a un
 * lado, defensa curva, asa de transporte con cinta y empuñadura trasera de gatillo rojo. Medidas en unidades de mundo.
 */
import type { Block, Patch } from './blocks';
import { band, patch, ring, sides } from './parts';

const TAU = Math.PI * 2;
const STEEL = { black: '#15161a', dark: '#22242a', mid: '#33363e', edge: '#50565f', light: '#7f868f', shine: '#aab1b8' };
const BARREL = { side: '#565c66', top: '#8b929b' };
const TAPE = '#cdbf98';
const MOTOR = { side: '#33414e', top: '#4b5b6a', cap: '#cfc7ae' };
const HOLE = '#050607';

/** Dónde va el arma: a la derecha del cuerpo, a qué altura está el eje de los cañones y cuánto han girado, en radianes. */
export interface Hold { x: number; h: number; spin: number }

/** Cuánto va adelantada: la empuñadura queda delante del peto. */
const AHEAD = 3;

/** Disco de canto: tres bloques cruzados que dan un octágono. */
const disc = (x: number, y: number, h: number, size: number, thick: number, color: string, top: string, bias: number): Block[] =>
  ([[1, 0.44], [0.86, 0.76], [0.56, 1]] as const).map(([w, t], i): Block => ({
    x, y, z: h - (size * t) / 2, w: size * w, d: thick, h: size * t, color, top, bias: bias + i * 0.02,
  }));

/** Seis cañones entre dos puntos, separados alrededor de un eje oscuro. Van por tramos: así cada disco los tapa por el lado que toca. */
function barrels(x: number, h: number, spin: number, from: number, to: number, radius: number, size: number): Block[] {
  const rod = (dx: number, dz: number, w: number, color: string, top: string, bias: number): Block =>
    ({ x: x + dx, y: (from + to) / 2, z: h + dz - w / 2, w, d: to - from, h: w, color, top, bias });
  return [
    rod(0, 0, radius * 1.1, HOLE, HOLE, 0),
    ...[0, 1, 2, 3, 4, 5].map((k) => {
      const a = spin + (k / 6) * TAU;
      return rod(Math.cos(a) * radius, Math.sin(a) * radius, size, BARREL.side, BARREL.top, Math.sin(a) * 0.8);
    }),
  ];
}

/** Cara delantera: la boca de cada cañón, que gira con ellos, y el hueco del centro. */
function face(x: number, y: number, h: number, size: number, spin: number): Block {
  const w = 0.88;
  const t = 0.88;
  const patches: Patch[] = [patch('front', 0.37, 0.37, 0.26, 0.26, HOLE)];
  for (let k = 0; k < 6; k++) {
    const a = spin + (k / 6) * TAU;
    // Vista de frente, la derecha del arma queda a la izquierda.
    const u = 0.5 - Math.cos(a) * 0.35;
    const v = 0.5 + Math.sin(a) * 0.35;
    patches.push(patch('front', u - 0.115, v - 0.115, 0.23, 0.23, STEEL.shine), patch('front', u - 0.07, v - 0.07, 0.14, 0.14, HOLE));
  }
  return { x, y, z: h - (size * t) / 2, w: size * w, d: 0.5, h: size * t, color: STEEL.mid, top: STEEL.light, bias: 3, patches };
}

export function minigun({ x, h, spin }: Hold): Block[] {
  const blocks: Block[] = [
    // Empuñadura trasera: brazo, mango inclinado y gatillo rojo.
    { x: x + 1.6, y: 7.4, z: h + 1.4, w: 2.2, d: 5.4, h: 1.5, color: STEEL.dark, top: STEEL.edge, bias: 2 },
    { x: x + 1.6, y: 6.2, z: h + 2.4, w: 2.3, d: 2.6, h: 5.6, color: STEEL.black, top: STEEL.mid, pitch: 0.2, pivotY: 6.2, pivotZ: h + 2.4, bias: 2.4 },
    { x: x + 1.6, y: 7.9, z: h + 4.8, w: 1.1, d: 0.9, h: 1.9, color: '#c23122', top: '#ea5a44', bias: 3 },
    // Motor eléctrico: cilindro con tapa crema, abajo a la derecha.
    { x: x + 4.9, y: 9.4, z: h - 4.9, w: 4.6, d: 10.6, h: 3.2, color: MOTOR.side, top: MOTOR.top, bias: 1, patches: [...ring(0, 0.16, MOTOR.cap), ...ring(0.6, 0.08, STEEL.black), ...ring(0.94, 0.06, STEEL.edge)] },
    { x: x + 4.9, y: 9.4, z: h - 5.8, w: 3, d: 10.6, h: 5, color: MOTOR.side, top: MOTOR.top, bias: 1.1, patches: [...ring(0, 0.16, MOTOR.cap), ...ring(0.6, 0.08, STEEL.black), ...ring(0.94, 0.06, STEEL.edge), patch('back', 0.2, 0.2, 0.6, 0.6, STEEL.light)] },
    // Caja de mecanismos, con sus tornillos y su tapa.
    {
      x, y: 12.4, z: h - 4.2, w: 8.6, d: 8.8, h: 8.2, color: STEEL.dark, top: STEEL.mid, roof: [0.74, 0.94], floor: [0.74, 1], bias: 1.6,
      patches: [
        ...ring(0.06, 0.08, STEEL.black), ...ring(0.84, 0.08, STEEL.edge), ...sides(0.26, 0.44, 0.56, 0.16, STEEL.edge), ...sides(0.3, 0.1, 0.22, 0.14, STEEL.light), ...sides(0.56, 0.1, 0.22, 0.14, STEEL.light),
        patch('top', 0.12, 0.2, 0.14, 0.5, STEEL.edge), patch('top', 0.74, 0.2, 0.14, 0.5, STEEL.edge),
      ],
    },
    // Anillo grande y su defensa curva, que sale por la izquierda y baja por delante.
    ...disc(x, 17.8, h, 9.8, 2, STEEL.mid, STEEL.edge, 2.4),
    { x: x - 5.4, y: 20.4, z: h + 1.4, w: 1.5, d: 6.8, h: 1.6, color: STEEL.dark, top: STEEL.light, bias: 2.4, yaw: 0.16, pivotY: 20.4 },
    { x: x - 6.2, y: 24.2, z: h - 3.8, w: 1.5, d: 1.7, h: 6.6, color: STEEL.dark, top: STEEL.light, bias: 2.6 },
    { x: x - 5, y: 20.8, z: h - 5.4, w: 1.5, d: 6.8, h: 1.6, color: STEEL.dark, top: STEEL.edge, bias: 2, yaw: 0.16, pivotY: 20.8 },
    // Cañones gruesos, abrazadera, placas con tornillos, cañones finos y los dos discos juntos.
    ...barrels(x, h, spin, 18.8, 23.6, 3, 1.75),
    ...disc(x, 24.4, h, 9, 1.6, STEEL.dark, STEEL.edge, 2.4),
    ...barrels(x, h, spin, 25.2, 29.8, 2.8, 1.4),
    ...([1, -1] as const).map((s): Block => ({ x: x + s * 3, y: 27.4, z: h - 1.2, w: 1.7, d: 3.2, h: 2.4, color: STEEL.black, top: STEEL.edge, bias: 1.6, patches: [...sides(0.14, 0.14, 0.4, 0.3, STEEL.shine), ...sides(0.7, 0.14, 0.4, 0.3, STEEL.shine)] })),
    ...disc(x, 30.3, h, 8, 1, STEEL.dark, STEEL.edge, 2.2),
    ...barrels(x, h, spin, 30.8, 32, 2.8, 1.3),
    ...disc(x, 32.5, h, 8, 1, STEEL.dark, STEEL.edge, 2.2),
    ...barrels(x, h, spin, 33, 36.8, 2.8, 1.3),
    ...disc(x, 37.4, h, 8.4, 1.2, STEEL.mid, STEEL.light, 2.2), face(x, 37.9, h, 8.4, spin),
    // Riel de arriba, caja con su etiqueta amarilla y asa de transporte con cinta.
    { x, y: 14.8, z: h + 3.9, w: 3.8, d: 13, h: 1.2, color: STEEL.black, top: STEEL.mid, bias: 4, patches: [0.12, 0.32, 0.52, 0.72, 0.92].map((v) => patch('top', 0.1, v - 0.03, 0.8, 0.05, STEEL.edge)) },
    { x: x - 3, y: 12.6, z: h + 3.6, w: 2.9, d: 5.4, h: 3, color: STEEL.dark, top: STEEL.mid, bias: 4.4, patches: [patch('top', 0.16, 0.5, 0.68, 0.26, '#d9c13a'), patch('front', 0.22, 0.24, 0.5, 0.5, HOLE), patch('left', 0.2, 0.24, 0.34, 0.4, '#c8453a')] },
    { x, y: 9.8, z: h + 5, w: 1.7, d: 1.7, h: 4.6, color: STEEL.dark, top: STEEL.edge, bias: 5, patches: band(0.2, 0.34, TAPE) },
    { x, y: 19.4, z: h + 5, w: 1.7, d: 1.7, h: 4.6, color: STEEL.dark, top: STEEL.edge, bias: 5 },
    {
      x, y: 14.6, z: h + 9, w: 1.9, d: 11.4, h: 1.8, color: STEEL.dark, top: STEEL.edge, bias: 6,
      patches: [0.07, 0.18, 0.29].flatMap((v) => ring(v, 0.08, TAPE)),
    },
  ];
  return blocks.map((b) => ({ ...b, y: b.y + AHEAD, pivotY: b.pivotY === undefined ? undefined : b.pivotY + AHEAD }));
}
