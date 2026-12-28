/** Encargo de una pieza de Villa Guayacán: lo que recibe quien la dibuja. */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import type { Sprite } from '../../core/screen';
import type { Piece } from '../../world/pieces';

/**
 * Lo que asoma un edificio por encima de la orilla norte de su base. Uno alto retira su parte de arriba tanto como sube: así se ve
 * enorme sin esconder a quien camina por detrás.
 */
export const NORMAL_RISE = 29;

/** Su base mide w × h unidades y va de (0, 0) a (w, h). */
export interface Work {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  p: Piece;
  /** Datos del renglón. */
  o: Readonly<Record<string, string>>;
  /** Variante: el dato `n` o, si falta, una que sale de sus medidas. */
  n: number;
  rng: Rng;
}

/** Pega en (x, y) un dibujo hecho aparte, a la misma resolución a la que se está pintando. */
export function renderAt(ctx: CanvasRenderingContext2D, x: number, y: number, make: (scale: number) => Sprite): void {
  const m = ctx.getTransform();
  const s = make(Math.hypot(m.a, m.b));
  ctx.drawImage(s.image, x - s.ax, y - s.ay, s.w, s.h);
}

/** Contorno cerrado. */
export type Ring = readonly (readonly [x: number, y: number])[];

export const oval = (cx: number, cy: number, rx: number, ry: number, n = 28): Ring =>
  Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * TAU) * rx, cy + Math.sin((i / n) * TAU) * ry] as const);
