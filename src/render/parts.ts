/** Piezas comunes a las figuras de bloques: postura, parches de color, piernas y brazos. */
import type { Block, Face, Patch } from './blocks';

export interface Pose {
  /** Fase del paso, en radianes. */
  step: number;
  moving: boolean;
  /** Retroceso del arma, 0 a 2. */
  recoil: number;
  /** Avance del golpe de un enemigo, 0 a 1. */
  swing: number;
  /** El diablo prepara una bola de fuego, 0 a 1. */
  cast: number;
  /** Segundos de juego, para lo que se mueve solo: la llama piloto del lanzallamas. */
  time?: number;
  /** Cuánto han girado los cañones de la minigun, en radianes. */
  spin?: number;
}

export const STANDING: Pose = { step: 0, moving: false, recoil: 0, swing: 0, cast: 0 };

export const stride = (pose: Pose, size: number): number => (pose.moving ? Math.sin(pose.step) * size : 0);
export const bob = (pose: Pose): number => (pose.moving ? Math.abs(Math.cos(pose.step)) * 1.1 : 0);

// ───────────────────────────── Parches ─────────────────────────────

export const patch = (face: Face, u: number, v: number, w: number, h: number, color: string): Patch =>
  ({ face, u, v, w, h, color });

/** Franja que rodea los cuatro lados de un bloque vertical. */
export const band = (v: number, h: number, color: string): Patch[] =>
  (['front', 'back', 'left', 'right'] as const).map((face) => patch(face, 0, v, 1, h, color));

/** Marca en los dos costados de un bloque acostado, medida desde su parte trasera. En la cara izquierda la u va al revés. */
export const sides = (at: number, width: number, v: number, h: number, color: string): Patch[] => [
  patch('right', at, v, width, h, color), patch('left', 1 - at - width, v, width, h, color),
];

/** Franja que rodea un bloque acostado por arriba y por los costados. */
export const ring = (at: number, width: number, color: string): Patch[] => [patch('top', 0, at, 1, width, color), ...sides(at, width, 0, 1, color)];

/** Recorte de una cara: esquina inferior izquierda, ancho y alto. */
export type Area = readonly [u: number, v: number, w: number, h: number];

/**
 * Dibujo por cuadritos: cada texto es una fila, de arriba abajo, y cada letra un color. Lo que no tiene color
 * queda transparente. Los cuadritos iguales seguidos se unen en un solo parche, y solo se redondean las puntas de la mancha entera:
 * donde un cuadrito toca a otro igual, aunque sea de esquina, el dibujo sigue. Así las letras no se deshacen.
 */
export function pixels(face: Face, rows: readonly string[], colors: Readonly<Record<string, string>>, area: Area = [0, 0, 1, 1]): readonly Patch[] {
  // Cada postura pide los mismos dibujos, decenas por figura: se arman una sola vez.
  let named = palettes.get(colors);
  if (named === undefined) palettes.set(colors, (named = Object.entries(colors).join()));
  const key = `${face} ${area} ${rows} ${named}`;
  let out = drawn.get(key);
  if (!out) drawn.set(key, (out = squares(face, rows, colors, area)));
  return out;
}
const palettes = new WeakMap<object, string>();
const drawn = new Map<string, readonly Patch[]>();

function squares(face: Face, rows: readonly string[], colors: Readonly<Record<string, string>>, [u0, v0, w0, h0]: Area): Patch[] {
  const out: Patch[] = [];
  const h = h0 / rows.length;
  rows.forEach((row, r) => {
    const w = w0 / row.length;
    for (let i = 0; i < row.length;) {
      let end = i + 1;
      while (end < row.length && row[end] === row[i]) end++;
      const color = colors[row[i]];
      const same = (line: number, x: number): boolean => rows[line]?.length === row.length && rows[line][x] === row[i];
      /** ¿Está suelta esa punta? `x` es su último cuadrito, `out` el que sigue hacia fuera y `line` la fila de al lado. */
      const loose = (line: number, x: number, out: number): boolean => !same(line, x) && !same(line, out);
      if (color) {
        const soft = (loose(r + 1, i, i - 1) ? 1 : 0) | (loose(r + 1, end - 1, end) ? 2 : 0) | (loose(r - 1, end - 1, end) ? 4 : 0) | (loose(r - 1, i, i - 1) ? 8 : 0);
        out.push({ ...patch(face, u0 + i * w, v0 + h0 - (r + 1) * h, (end - i) * w, h, color), soft });
      }
      i = end;
    }
  });
  return out;
}

/** Da media vuelta a un dibujo: puesto en la cara de arriba, se lee cuando la figura mira a la cámara. */
export const turned = (rows: readonly string[]): string[] => rows.map((r) => [...r].reverse().join('')).reverse();

// ───────────────────────────── Piernas y brazos ─────────────────────────────

export interface LegLook { width?: number; height?: number; gap?: number; depth?: number; patches?: readonly Patch[] }

export function legs(
  pose: Pose, color: string, boots: string, { width = 5.4, height = 8, gap = 3.4, depth = 6.4, patches = [] }: LegLook = {},
): Block[] {
  const s = stride(pose, 4.2);
  const leg = (side: number, swing: number): Block => ({
    x: side * gap, y: swing, z: Math.max(0, swing * side * 0.12), w: width, d: depth, h: height, color,
    patches: [...patches, ...band(0, 0.36, boots)],
  });
  return [leg(-1, s), leg(1, -s)];
}

/** Cómo es el brazo de un personaje. */
export interface ArmLook {
  sleeve: string;
  hand: string;
  /** Color de la mano por encima, donde le da la luz. Si falta, es toda igual. */
  handTop?: string;
  /** Grosor, en proporción al normal. */
  thick?: number;
  /** Franjas que rodean la manga: dónde empiezan (0 es el hombro), cuánto miden y su color. */
  rings?: readonly (readonly [at: number, width: number, color: string])[];
}

/** Da a un brazo el grosor, las franjas y el tono de mano de su dueño. */
export function dressArm(b: Block, { hand, handTop, thick = 1, rings = [] }: ArmLook): Block {
  if (thick === 1 && rings.length === 0 && !handTop) return b;
  const own = (b.patches ?? []).map((p) => (handTop && p.face === 'top' && p.color === hand ? { ...p, color: handTop } : p));
  return {
    ...b, w: b.w * thick, h: b.h * thick, z: b.z - (b.h * (thick - 1)) / 2,
    patches: [...rings.flatMap(([at, width, color]) => ring(at, width, color)), ...own],
  };
}
