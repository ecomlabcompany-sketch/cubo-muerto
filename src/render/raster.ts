/**
 * Pinta figuras calculando sus píxeles, sin pasar por el lienzo. Allí cada cara cuesta un trazo aparte y la tarjeta gráfica tarda en
 * atenderlos; aquí cuesta lo mismo una lisa que una de esquinas redondas y luz suave. Las piezas van de atrás hacia delante, como en
 * `drawFigure`, y se ve igual. Lo que se prepara de antemano se puede pintar por partes, unos milisegundos en cada cuadro.
 */
import { INK } from '../config/palette';
import { makeCanvas, sparingGraphics, type Sprite } from '../core/screen';
import { type Block, boundsOf, buildSolids, type FigureOptions, GROW, type Soft, type Solid } from './blocks';
import { type Canvas, FINE, FROM, HOLE_FROM, HOLE_TO, lean, MIDDLE, pack, ring, rows, scan, shrink, slope, TO } from './scan';

/** Lo que se hace entre una mirada al reloj y la siguiente: piezas rellenas, y renglones reducidos a píxeles. */
const REST = { faces: 90, rows: 90 };

/** Milisegundos por cuadro para adelantar dibujos: si ya vienen en camino, y si solo se preparan por si acaso. */
export const SLICE = { asked: 4, maybe: 2 };

/** Los puntos de cada dibujo. Se reutilizan de uno a otro; cada uno a medias tiene los suyos. */
const free: Uint32Array[] = [];

/** Rellena un polígono convexo. */
function fill(c: Canvas, p: readonly number[], color: number): void {
  scan(c, p);
  const { paint, w } = c;
  for (let row = rows.first; row < rows.end; row++) {
    const end = row * w + TO[row];
    let i = row * w + FROM[row];
    if (end - i > 40) paint.fill(color, i, end);
    else for (; i < end; i++) paint[i] = color;
  }
}

/** Cambia poco a poco la luz de una franja. */
function soften(c: Canvas, s: Soft): void {
  scan(c, s.points);
  lean(c, s);
  const { paint, w } = c;
  const { across, extra } = slope;
  for (let row = rows.first; row < rows.end; row++) {
    const end = row * w + TO[row];
    let v = slope.at + FROM[row] * across + row * slope.down;
    // Junto a una esquina redonda la franja se sale un poco del cubo: donde no hay nada, nada cambia.
    for (let i = row * w + FROM[row]; i < end; i++, v += across) if (paint[i] !== 0) paint[i] = (paint[i] & 0xffffff) | ((MIDDLE + extra * v * v) << 24);
  }
}

/** Contorno de un cubo: va por debajo de todas las piezas. */
function outlined(c: Canvas, hull: readonly number[], reach: number, color: number): void {
  ring(c, hull, reach);
  const { paint, w } = c;
  for (let row = rows.first; row < rows.end; row++) {
    const at = row * w;
    for (let i = at + FROM[row], end = at + HOLE_FROM[row]; i < end; i++) paint[i] = color;
    for (let i = at + HOLE_TO[row], end = at + TO[row]; i < end; i++) paint[i] = color;
  }
}

/** Una figura vista desde un ángulo, que se puede pintar por partes. `scale` son los píxeles por unidad. */
export class Raster {
  private readonly work: Generator<void, Sprite>;
  private sprite: Sprite | null = null;

  constructor(blocks: () => readonly Block[], angle: number, scale: number, options: FigureOptions = {}) {
    this.work = steps(blocks, angle, scale, options);
  }

  /** Sigue pintando hasta gastar ese tiempo, en milisegundos. Devuelve el dibujo cuando ya está listo. */
  advance(budget: number): Sprite | null {
    const end = performance.now() + budget;
    while (!this.sprite && performance.now() < end) this.next();
    return this.sprite;
  }

  /** Lo termina ya: hace falta en este cuadro. */
  finish(): Sprite {
    while (!this.sprite) this.next();
    return this.sprite;
  }

  private next(): void {
    const { done, value } = this.work.next();
    if (done) this.sprite = value;
  }
}

/** Pinta la figura y la recorta a su contorno. Cada `yield` es un buen momento para dejarla a medias. */
function* steps(blocks: () => readonly Block[], angle: number, scale: number, options: FigureOptions): Generator<void, Sprite> {
  const { outline = 1.5 } = options;
  const list = blocks();
  yield;
  const solids = buildSolids(list, 0, 0, angle, { ...options, dense: scale }, GROW);
  yield;
  const b = boundsOf(solids, outline + 1);
  // Su punto de apoyo cae en un píxel entero: así no tiembla al pasar de una postura a otra.
  const [left, top] = [Math.floor(b.left * scale) / scale, Math.floor(b.top * scale) / scale];
  // En un lienzo del procesador: en uno de la tarjeta gráfica, entregarle los píxeles cuesta más que calcularlos.
  const [image, ctx] = sparingGraphics(() => makeCanvas((b.right - left) * scale, (b.bottom - top) * scale));
  const { width, height } = image;
  const [w, h] = [width * FINE, height * FINE];
  let paint = free.pop();
  if (!paint || paint.length < w * h) paint = new Uint32Array(w * h);
  paint.fill(0, 0, w * h);
  const c: Canvas = { paint, w, h, k: scale * FINE, left, top };
  yield* cover(c, solids, outline - GROW);
  const out = ctx.createImageData(width, height);
  const cells = new Uint32Array(out.data.buffer);
  for (let y = 0; y < height; y += REST.rows) {
    shrink(paint, cells, y, Math.min(height, y + REST.rows), width, width);
    yield;
  }
  ctx.putImageData(out, 0, 0);
  free.push(paint);
  return { image, w: width / scale, h: height / scale, ax: -left, ay: -top };
}

/** Pinta los puntos de todos los cubos, de atrás hacia delante, sobre su contorno. */
function* cover(c: Canvas, solids: readonly Solid[], outline: number): Generator<void, void> {
  if (outline > 0) {
    const ink = pack(INK, 1);
    for (const { hull } of solids) outlined(c, hull, outline, ink);
  }
  let faces = 0;
  for (const { pieces, softs } of solids) {
    for (const p of pieces) fill(c, p.points, pack(p.color, p.light));
    for (const s of softs) soften(c, s);
    faces += pieces.length + softs.length;
    if (faces < REST.faces) continue;
    faces = 0;
    yield;
  }
}

/** Mesa para las figuras que cambian en cada cuadro: un lienzo del procesador, que se reutiliza, y sus píxeles. */
let table: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; image: ImageData; cells: Uint32Array } | null = null;

/** Dibuja una figura directamente en un lienzo, a la resolución a la que se está viendo. `ox` y `oy` son el lugar de sus pies. */
export function drawFigure(ctx: CanvasRenderingContext2D, blocks: readonly Block[], ox: number, oy: number, angle: number, options: FigureOptions = {}): void {
  const { scale = 1, outline = 1.5 } = options;
  const m = ctx.getTransform();
  const px = m.a * scale;
  const [x, y] = [m.a * ox + m.e, m.d * oy + m.f];
  const solids = buildSolids(blocks, 0, 0, angle, { ...options, scale: 1, dense: px }, GROW);
  const b = boundsOf(solids, outline + 1);
  // La esquina cae en un píxel entero: el dibujo se copia sin volver a suavizarlo.
  const [x0, y0] = [Math.floor(x + b.left * px), Math.floor(y + b.top * px)];
  const [width, height] = [Math.ceil(x + b.right * px) - x0, Math.ceil(y + b.bottom * px) - y0];
  if (!table || table.canvas.width < width || table.canvas.height < height) {
    const [w, h] = [Math.max(width, table?.canvas.width ?? 256), Math.max(height, table?.canvas.height ?? 256)];
    const [canvas, own] = sparingGraphics(() => makeCanvas(w, h));
    const image = own.createImageData(w, h);
    table = { canvas, ctx: own, image, cells: new Uint32Array(image.data.buffer) };
  }
  const [w, h] = [width * FINE, height * FINE];
  let paint = free.pop();
  if (!paint || paint.length < w * h) paint = new Uint32Array(w * h);
  paint.fill(0, 0, w * h);
  const work = cover({ paint, w, h, k: px * FINE, left: (x0 - x) / px, top: (y0 - y) / px }, solids, outline - GROW);
  while (!work.next().done);
  const { canvas, image, cells } = table;
  for (let row = 0; row < height; row++) cells.fill(0, row * canvas.width, row * canvas.width + width);
  shrink(paint, cells, 0, height, width, canvas.width);
  free.push(paint);
  table.ctx.putImageData(image, 0, 0, 0, 0, width, height);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(canvas, 0, 0, width, height, x0, y0, width, height);
  ctx.restore();
  // Los marcos y el marcador que se dibujan después cuentan con las uniones redondas.
  ctx.lineJoin = 'round';
}

/** Las posturas que muestran los menús, ya pintadas, y cuántos píxeles suman. Las que llevan más tiempo sin verse se sueltan. */
const posed = new Map<string, Sprite>();
let held = 0;
const MOST_HELD = 9e6;

/** Como `drawFigure`, para lo que se repite cuadro tras cuadro: pinta cada postura una sola vez. `key` la distingue de las demás. */
export function drawPosed(
  ctx: CanvasRenderingContext2D, key: string, blocks: () => readonly Block[], ox: number, oy: number, angle: number, options: FigureOptions = {},
): void {
  const { scale = 1 } = options;
  const m = ctx.getTransform();
  const px = m.a * scale;
  const name = `${key}@${px.toFixed(3)}`;
  let sprite = posed.get(name);
  if (sprite) posed.delete(name);
  else {
    sprite = new Raster(blocks, angle, px, { ...options, scale: 1 }).finish();
    held += sprite.image.width * sprite.image.height;
    for (const [old, { image }] of posed) {
      if (held <= MOST_HELD) break;
      posed.delete(old);
      held -= image.width * image.height;
    }
  }
  posed.set(name, sprite); // al final: la recién usada es la última en soltarse
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sprite.image, Math.round(m.a * ox + m.e - sprite.ax * px), Math.round(m.d * oy + m.f - sprite.ay * px));
  ctx.restore();
  ctx.lineJoin = 'round';
}

/** Redondea una medida que cambia sin parar a una de las posturas que se guardan: `n` por unidad. */
export const nearest = (value: number, n: number): number => Math.round(value * n) / n;
