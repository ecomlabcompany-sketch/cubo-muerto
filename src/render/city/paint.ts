/**
 * Pinceles de la maqueta de la ciudad. Todo se dibuja con su base en el suelo: `y` es la profundidad y `z` la
 * altura, que en pantalla sube.
 */
import { INK } from '../../config/palette';
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { alpha, mix } from '../color';
import { inset, pill, roundBox, within } from '../shapes';

/** Encargo de una construcción: su base mide w × h y va de (0, 0) a (w, h). */
export interface Job {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Altura de sus paredes. */
  rise: number;
  /** Variante, para elegir colores, letreros y objetos. */
  look: number;
  rng: Rng;
}

export interface Tone { top: string; front: string; light: string; dark: string }

/** Tonos de un material: cara de arriba, cara del frente, filo iluminado y sombra. */
export const tone = (color: string): Tone => ({
  top: color, front: mix(color, '#1c120c', 0.36), light: mix(color, '#fff4dc', 0.36), dark: mix(color, '#1c120c', 0.62),
});

/** Cuánto se redondean las esquinas de una caja de ese ancho y fondo: los edificios, un poco más que las cajas del mapa. */
export const corner = (w: number, d: number): number => Math.min(8.5, 0.3 * Math.min(w, d));

/** Caja con su cara de arriba y la del frente, contorno, luz en los filos de arriba y de la derecha, y aristas suaves. */
export function box(
  ctx: CanvasRenderingContext2D, x: number, y: number, z: number, w: number, d: number, rise: number, t: Tone, line = 1.5, r = corner(w, d),
): void {
  const top = y - z - rise;
  const edge = top + d;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(x, top, w, d + rise, r);
  ctx.fillStyle = t.front;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.stroke();
  ctx.fillStyle = t.top;
  pill(ctx, x, top, w, d, r);
  if (r > 2.4) {
    // Hacia el frente y hacia la izquierda, la cara de arriba se va oscureciendo; el frente se aclara junto a ella.
    const lid = [x + line / 2, top + line / 2, w - line, d - line / 2, r - line / 2] as const;
    veil(ctx, 0, edge, 0, edge - r * 1.5, t.dark, 0.34, () => ctx.roundRect(...lid));
    veil(ctx, x, 0, x + r * 1.3, 0, t.dark, 0.26, () => ctx.roundRect(...lid));
    if (rise > 5) veil(ctx, 0, edge, 0, edge + Math.min(rise * 0.5, r), t.light, 0.3, () => ctx.rect(x + line / 2, edge, w - line, Math.min(rise * 0.5, r)));
  }
  // El doblez entre las dos caras y el filo de luz siguen las esquinas.
  ctx.lineCap = 'round';
  ctx.strokeStyle = t.dark;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(x + r, edge - r, r - 0.6, Math.PI * 0.94, Math.PI / 2, true);
  ctx.arc(x + w - r, edge - r, r - 0.6, Math.PI / 2, Math.PI * 0.06, true);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const rim = Math.max(0.5, r - 1.4);
  ctx.strokeStyle = t.light;
  ctx.beginPath();
  ctx.moveTo(x + r, top + 1.4);
  ctx.arc(x + w - 1.4 - rim, top + 1.4 + rim, rim, -Math.PI / 2, 0);
  ctx.lineTo(x + w - 1.4, Math.max(top + 1.4 + rim, edge - r));
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** Un velo que se apaga de (x0, y0) a (x1, y1): rápido al principio y despacio al final, para que no se note dónde termina. */
function veil(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, strength: number, path: () => void): void {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, part] of [[0, 1], [0.35, 0.42], [0.7, 0.09], [1, 0]]) g.addColorStop(at, alpha(color, strength * part));
  ctx.fillStyle = g;
  ctx.beginPath();
  path();
  ctx.fill();
}

/** Cilindro de pie: tapas, carretes, botones y macetas. */
export function drum(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, r: number, rise: number, t: Tone, line = 1.4): void {
  const top = y - z - rise;
  ctx.beginPath();
  ctx.arc(x, y - z, r, 0, Math.PI);
  ctx.lineTo(x - r, top);
  ctx.arc(x, top, r, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = t.front;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.stroke();
  disc(ctx, x, top, r, t.top);
}

export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Fibras del cartón. `r`: esquinas de la hoja sobre la que van. */
export function fibers(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rng: Rng, r = 0): void {
  // Son cientos: se juntan en dos trazos para que dibujar un techo no cueste un tirón.
  const threads = [new Path2D(), new Path2D()];
  for (let i = (w * h) / 95; i > 0; i--) {
    const thread = threads[rng.int(2)];
    const [from, at, length] = [rng.range(0, w - 6), rng.range(1, h - 1), rng.range(2, 9)];
    // Ninguna se sale de la hoja.
    const edge = inset(r, Math.min(at, h - at));
    const [a, b] = [Math.max(from, edge), Math.min(from + length, w - edge)];
    if (b > a) thread.rect(x + a, y + at, b - a, 0.7);
  }
  threads.forEach((path, i) => {
    ctx.fillStyle = i === 0 ? 'rgba(255,240,210,0.11)' : 'rgba(50,28,12,0.11)';
    ctx.fill(path);
  });
}

/** Canto corrugado: el cartón visto de frente, oscuro hacia el suelo. `r`: sus esquinas de abajo. */
export function corrugated(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 0): void {
  ctx.fillStyle = 'rgba(30,16,6,0.12)';
  ctx.beginPath();
  for (let k = x + 3; k < x + w - 1; k += 4) ctx.rect(k, y, 1.1, h - inset(r, Math.min(k - x, x + w - k - 1.1)));
  ctx.fill();
  const shadow = ctx.createLinearGradient(0, y, 0, y + h);
  shadow.addColorStop(0, 'rgba(20,10,4,0)');
  shadow.addColorStop(1, 'rgba(20,10,4,0.34)');
  ctx.fillStyle = shadow;
  pill(ctx, x + 0.8, y, w - 1.6, h, [0, 0, r, r]);
}

/** Tira de cinta de embalar, casi transparente. */
export function tape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(240,218,170,0.42)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(x, y, w > h ? w : 1, w > h ? 1 : h);
}

export type Glass = 'dark' | 'lit' | 'boarded';

/** Ventana de papel. Algunas están encendidas y otras tapiadas con dos palitos. */
export function pane(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, glass: Glass): void {
  const r = Math.min(2, h * 0.24);
  ctx.fillStyle = INK;
  pill(ctx, x - 0.8, y - 0.8, w + 1.6, h + 1.6, r + 0.6);
  ctx.fillStyle = glass === 'lit' ? '#ffd772' : '#33434f';
  pill(ctx, x, y, w, h, r);
  if (glass === 'boarded') {
    ctx.strokeStyle = '#c79a63';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 0.9, y + 1.4);
    ctx.lineTo(x + w - 0.9, y + h - 1.4);
    ctx.moveTo(x + w - 0.9, y + 1.4);
    ctx.lineTo(x + 0.9, y + h - 1.4);
    ctx.stroke();
    ctx.lineCap = 'butt';
    return;
  }
  ctx.fillStyle = glass === 'lit' ? 'rgba(255,255,255,0.5)' : 'rgba(190,220,235,0.4)';
  pill(ctx, x + w - 2.6, y + 1, 1.4, h - 2, 0.7);
  ctx.fillStyle = 'rgba(20,14,10,0.6)';
  ctx.fillRect(x, y + h / 2 - 0.5, w, 1);
}

/** Fila de ventanas repartidas a lo ancho. `skip` deja libre el hueco de la puerta. */
export function panes(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, size: { w: number; h: number; pitch: number }, rng: Rng, skip?: (cx: number) => boolean,
): void {
  const n = Math.max(1, Math.floor((w - 6) / size.pitch));
  const start = x + (w - n * size.pitch) / 2 + (size.pitch - size.w) / 2;
  for (let i = 0; i < n; i++) {
    const roll = rng.next();
    const at = start + i * size.pitch;
    if (skip?.(at + size.w / 2)) continue;
    pane(ctx, at, y, size.w, size.h, roll < 0.1 ? 'lit' : roll < 0.3 ? 'boarded' : 'dark');
  }
}

/** Franjas inclinadas de peligro dentro de un recuadro de esquinas `r`. */
export function hazard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a = '#e2ab25', b = INK, pitch = 9, r = Math.min(1.4, h * 0.3)): void {
  ctx.fillStyle = a;
  pill(ctx, x, y, w, h, r);
  const frame = roundBox(x, y, w, h, r);
  const half = pitch * 0.42 * Math.SQRT1_2;
  ctx.fillStyle = b;
  ctx.beginPath();
  for (let k = -h; k < w + h; k += pitch) {
    const [low, high] = [x + k + 1, x + k + h + 1];
    const stripe = within(frame, [high - half, y, low - half, y + h, low + half, y + h, high + half, y]);
    for (let i = 0; i < stripe.length; i += 2) i === 0 ? ctx.moveTo(stripe[0], stripe[1]) : ctx.lineTo(stripe[i], stripe[i + 1]);
  }
  ctx.fill();
}

/** Cruz médica, con brazos de grosor t. */
export function cross(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, t = size * 0.34): void {
  const r = t * 0.22;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - size / 2, y - t / 2, size, t, r);
  ctx.roundRect(x - t / 2, y - size / 2, t, size, r);
  ctx.fill();
}
