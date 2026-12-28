/** Ayudas para armar figuras con piezas inclinadas: brazos entre dos puntos, paredes en ronda y cintas que siguen una curva. */
import { type Block, type Frame, placed, type Vec } from './blocks';

export type Point = readonly [x: number, y: number, z: number];
type Look = Partial<Block> & Pick<Block, 'color'>;

/** Una pieza alargada que va de un punto a otro. Su cara de delante queda en el segundo. */
export function limb([x0, y0, z0]: Point, [x1, y1, z1]: Point, w: number, h: number, look: Look): Block {
  const flat = Math.hypot(x1 - x0, y1 - y0);
  const length = Math.hypot(flat, z1 - z0);
  return {
    x: 0, y: length / 2, z: -h / 2, w, d: length, h, pitch: -Math.atan2(z1 - z0, flat), pivotY: 0, pivotZ: 0, ...look,
    at: { x: x0, y: y0, z: z0, turn: Math.atan2(-(x1 - x0), y1 - y0) },
  };
}

/** Pared de un cuello: `around` es hacia dónde mira su cara de fuera, en grados desde el frente y hacia la derecha; `lean`, cuánto se abre arriba. */
export const wall = (around: number, reach: number, y: number, z: number, length: number, thick: number, h: number, lean: number, look: Look): Block => ({
  x: 0, y: y + reach, z, w: length, d: thick, h, pivotY: y, yaw: (-around * Math.PI) / 180, roof: [1 + (lean * 1.1) / length, 1, lean / thick], ...look,
});

/** Puntos parejos, cada `step` unidades, a lo largo de una curva que pasa por todos los dados. */
export function along(points: readonly Point[], step: number): { at: Point; turn: number; lean: number }[] {
  const fine: Point[] = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n - 1, i + 2)]];
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const mix = (j: 0 | 1 | 2): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      fine.push([mix(0), mix(1), mix(2)]);
    }
  }
  fine.push(points[n - 1]);
  const out: { at: Point; turn: number; lean: number }[] = [];
  let left = 0;
  for (let i = 1; i < fine.length; i++) {
    const [p, q] = [fine[i - 1], fine[i]];
    left -= Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    if (left > 0) continue;
    left += step;
    out.push({ at: q, turn: Math.atan2(-(q[0] - p[0]), q[1] - p[1]), lean: Math.atan2(q[2] - p[2], Math.hypot(q[0] - p[0], q[1] - p[1])) });
  }
  return out;
}

// ───────────────────────────── Marcos ─────────────────────────────

const direct = ({ x, y, z }: Frame, [a, b, c]: Vec): Vec => [x[0] * a + y[0] * b + z[0] * c, x[1] * a + y[1] * b + z[1] * c, x[2] * a + y[2] * b + z[2] * c];
/** Lleva unas piezas a un marco: se corren, se giran o se achican juntas. Las que ya iban en otro marco se mueven con él. */
export const within = (m: Frame, blocks: readonly Block[]): Block[] => blocks.map(({ frame: f, ...b }) => ({
  ...b, frame: f ? { o: placed(m, f.o[0], f.o[1], f.o[2]), x: direct(m, f.x), y: direct(m, f.y), z: direct(m, f.z) } : m,
}));

/**
 * Marco inclinado alrededor de un punto que no se mueve: `roll` lleva lo de arriba hacia la derecha, `pitch`, hacia delante, y `yaw` gira
 * después sobre el eje vertical. `shift` lo corre y `size` lo achica.
 */
export function tilt([px, py, pz]: Point, roll: number, pitch = 0, yaw = 0, [dx, dy, dz]: Point = [0, 0, 0], size = 1): Frame {
  const [cr, sr, cp, sp, cy, sy] = [Math.cos(roll), Math.sin(roll), Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)];
  const turn = ([x, y, z]: Vec): Vec => {
    const [a, h] = [x * cr + z * sr, z * cr - x * sr];
    const [b, c] = [y * cp + h * sp, h * cp - y * sp];
    return [(a * cy - b * sy) * size, (a * sy + b * cy) * size, c * size];
  };
  const back = turn([px, py, pz]);
  return { o: [px + dx - back[0], py + dy - back[1], pz + dz - back[2]], x: turn([1, 0, 0]), y: turn([0, 1, 0]), z: turn([0, 0, 1]) };
}
