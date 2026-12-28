export const TAU = Math.PI * 2;

export const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;


const D = Math.SQRT1_2;
/** Las 8 direcciones de mirada, desde el este y en el sentido del reloj (y hacia abajo). */
export const DIR_X: readonly number[] = [1, D, 0, -D, -1, -D, 0, D];
export const DIR_Y: readonly number[] = [0, D, 1, D, 0, -D, -1, -D];

/** Dirección (0-7) que corresponde a un vector. */
export function toDir8(x: number, y: number): number {
  return (Math.round((Math.atan2(y, x) / TAU) * 8) + 8) % 8;
}

/** Giro más corto, en radianes, para pasar de un ángulo a otro. */
export function turnTo(from: number, to: number): number {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
}
