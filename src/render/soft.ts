/** Formas redondas y suaves para lo que vuela, arde o se derrama: bolitas, manchas y migajas. */
import { TAU } from '../core/math';
import { makeCanvas } from '../core/screen';
import { alpha, shade } from './color';

/** Lo que mide una bolita que cubre lo mismo que un cuadrito girado de radio 1. */
export const ROUND = 0.84;

export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Contorno cerrado que pasa suave junto a esos puntos: x, y, x, y… */
export function blob(ctx: CanvasRenderingContext2D, p: readonly number[]): void {
  const n = p.length;
  ctx.beginPath();
  ctx.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2);
  for (let i = 0; i < n; i += 2) ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[(i + 2) % n]) / 2, (p[i + 1] + p[(i + 3) % n]) / 2);
  ctx.closePath();
}

/** Un dibujo pequeño que se pinta una vez y luego se copia. Como mapa de bits se copia más rápido que desde un lienzo. */
type Stamp = HTMLCanvasElement | ImageBitmap;
const stamps = new Map<string, Stamp>();
function stampOf(key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): Stamp {
  let image = stamps.get(key);
  if (image) return image;
  if (typeof OffscreenCanvas === 'undefined') {
    const [canvas, ctx] = makeCanvas(w, h);
    paint(ctx);
    image = canvas;
  } else {
    const canvas = new OffscreenCanvas(Math.ceil(w), Math.ceil(h));
    paint(canvas.getContext('2d') as unknown as CanvasRenderingContext2D);
    image = canvas.transferToImageBitmap();
  }
  stamps.set(key, image);
  return image;
}

/** Degradado de una bola encendida: el centro de un color, la orilla del otro y el borde que se desvanece. (dx, dy): cuánto se corre el centro. */
export function ember(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, dx: number, dy: number, inner: string, outer: string): CanvasGradient {
  const g = ctx.createRadialGradient(x + dx, y + dy, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.36, inner);
  g.addColorStop(0.6, outer);
  g.addColorStop(0.82, outer);
  g.addColorStop(1, alpha(outer, 0));
  return g;
}

/** Lado de las bolas ya pintadas, en píxeles: son puro degradado, así que ampliadas se ven igual. */
const BALL = 96;

/** Copia una bola de fuego de radio `r`. */
export function paintEmber(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, inner: string, outer: string): void {
  const image = stampOf(`fuego${inner}${outer}`, BALL, BALL, (c) => {
    c.fillStyle = ember(c, BALL / 2, BALL / 2, BALL / 2 - 1, 2.5, -3.5, inner, outer);
    dot(c, BALL / 2, BALL / 2, BALL / 2 - 1);
  });
  ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
}

/** Copia una nube de humo o de polvo de radio `r`: densa en el centro y sin borde. */
export function paintPuff(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  const image = stampOf(`humo${color}`, BALL, BALL, (c) => {
    const g = c.createRadialGradient(BALL / 2, BALL / 2, 0, BALL / 2, BALL / 2, BALL / 2 - 1);
    for (const [at, part] of [[0, 1], [0.45, 0.92], [0.7, 0.6], [0.88, 0.2], [1, 0]]) g.addColorStop(at, alpha(color, part));
    c.fillStyle = g;
    c.fillRect(0, 0, BALL, BALL);
  });
  ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
}

/** Tamaño con el que se pinta cada migaja, en unidades, cuánto mide de alto y sus píxeles por unidad. */
const CRUMB = { size: 5, tall: 1.28, sharp: 5 };

/**
 * Copia una migaja con su base en (x, y): un cubito de esquinas muy redondas con su cara de arriba, la de enfrente y su contorno. El giro
 * se insinúa cambiando el ancho.
 */
export function paintCrumb(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number, color: string, light: number, line: string): void {
  const { size: s, tall, sharp } = CRUMB;
  const image = stampOf(`migaja${color}${light}`, (s + 1.2) * sharp, (s * tall + 1.2) * sharp, (c) => {
    c.scale(sharp, sharp);
    const part = (fill: string, px: number, py: number, w: number, h: number, r: number): void => {
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(px, py, w, h, r);
      c.fill();
    };
    part(line, 0, 0, s + 1.2, s * tall + 1.2, s * 0.52);
    part(shade(color, 0.7 * light), 0.6, 0.6, s, s * tall, s * 0.44);
    part(shade(color, 0.86 * light), 0.6, 0.6, s, s * 1.02, s * 0.44);
    part(shade(color, light), 0.75, 0.65, s - 0.3, s * 0.86, s * 0.4);
    part(shade(color, light * 1.14), 1.7, 1.15, s - 2, s * 0.34, s * 0.17);
  });
  const w = size * (0.82 + 0.18 * Math.abs(Math.cos(angle)));
  ctx.drawImage(image, x - w / 2 - 0.6, y - size * 0.86 - 0.6, w + 1.2, size * tall + 1.2);
}
