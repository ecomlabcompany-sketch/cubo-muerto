/**
 * Lo que comparten quienes pintan figuras punto por punto: recorrer polígonos por renglones, cambiar la luz junto a las aristas y
 * reducir los puntos a píxeles. En cada punto van juntos su color, ya con la luz de su cara, y cuánto se aclara o se oscurece ahí.
 */
import type { Soft } from './blocks';
import { shade } from './color';

/** Puntos por lado que se calculan en cada píxel. */
export const FINE = 2;
/** En un renglón se miran un poco a la izquierda y en el siguiente, a la derecha: con cuatro puntos, los bordes salen casi tan lisos como con nueve. */
const SHIFT = [0.75, 0.25] as const;

/** Primer punto cubierto de cada renglón y el que sigue al último. */
export let FROM = new Int32Array(2048);
export let TO = new Int32Array(2048);
let low = new Float64Array(2048).fill(Infinity);
let high = new Float64Array(2048).fill(-Infinity);

/** Renglones que ocupó el último polígono: el primero y el que sigue al último. */
export const rows = { first: 0, end: 0 };

/** Un dibujo a medio pintar: sus puntos, cuántos caben a lo ancho y a lo alto, cuántos hay por unidad y qué lugar es su esquina. */
export interface Canvas { paint: Uint32Array; w: number; h: number; k: number; left: number; top: number }

/** Deja en FROM y TO los puntos que cubre un polígono convexo en cada renglón. Dos polígonos que comparten un borde no dejan rendija ni se pisan. */
export function scan({ w, h, k, left, top }: Canvas, p: readonly number[]): void {
  if (h > low.length) {
    FROM = new Int32Array(h);
    TO = new Int32Array(h);
    low = new Float64Array(h).fill(Infinity);
    high = new Float64Array(h).fill(-Infinity);
  }
  // Copias locales: leerlas del módulo en cada vuelta cuesta más que la cuenta.
  const [least, most, from, to] = [low, high, FROM, TO];
  let first = h;
  let end = 0;
  const n = p.length;
  let x0 = (p[n - 2] - left) * k;
  let y0 = (p[n - 1] - top) * k - 0.5;
  for (let i = 0; i < n; i += 2) {
    const x1 = (p[i] - left) * k;
    const y1 = (p[i + 1] - top) * k - 0.5;
    let row = Math.ceil(y0 < y1 ? y0 : y1);
    let stop = Math.ceil(y0 < y1 ? y1 : y0);
    if (row < 0) row = 0;
    if (stop > h) stop = h;
    if (row < stop) {
      const slope = (x1 - x0) / (y1 - y0);
      let x = x0 + (row - y0) * slope;
      if (row < first) first = row;
      if (stop > end) end = stop;
      for (; row < stop; row++, x += slope) {
        if (x < least[row]) least[row] = x;
        if (x > most[row]) most[row] = x;
      }
    }
    x0 = x1;
    y0 = y1;
  }
  for (let row = first; row < end; row++) {
    const shift = SHIFT[row & 1];
    const a = Math.ceil(least[row] - shift);
    const b = Math.ceil(most[row] - shift);
    from[row] = a < 0 ? 0 : a;
    to[row] = b > w ? w : b;
    least[row] = Infinity;
    most[row] = -Infinity;
  }
  rows.first = first;
  rows.end = end;
}

// ───────────────────────────── Contorno ─────────────────────────────

/** Hueco del anillo en cada renglón: dónde termina su lado izquierdo y dónde empieza el derecho. */
export let HOLE_FROM = new Int32Array(2048);
export let HOLE_TO = new Int32Array(2048);

/** Calcula el anillo entre una silueta y la misma, ensanchada: ese es el contorno de un cubo. El borde de afuera queda en FROM y TO; el hueco, en HOLE_FROM y HOLE_TO. */
export function ring(c: Canvas, hull: readonly number[], reach: number): void {
  if (c.h > HOLE_FROM.length) [HOLE_FROM, HOLE_TO] = [new Int32Array(c.h), new Int32Array(c.h)];
  scan(c, hull);
  const { first, end } = rows;
  for (let row = first; row < end; row++) {
    HOLE_FROM[row] = FROM[row];
    HOLE_TO[row] = TO[row];
  }
  scan(c, widen(hull, reach));
  for (let row = rows.first; row < rows.end; row++) {
    const [a, b] = [FROM[row], TO[row]];
    // Arriba y abajo del cubo, o donde es más delgado que un punto, no hay hueco.
    const open = row >= first && row < end && HOLE_TO[row] > HOLE_FROM[row];
    HOLE_FROM[row] = open ? Math.min(b, Math.max(a, HOLE_FROM[row])) : b;
    HOLE_TO[row] = open ? Math.min(b, Math.max(a, HOLE_TO[row])) : b;
  }
}

/** Una silueta, ensanchada hacia todos lados. */
function widen(p: readonly number[], reach: number): number[] {
  const out: number[] = [];
  const n = p.length;
  let [px, py] = [p[n - 2], p[n - 1]];
  let [qx, qy] = [p[0], p[1]];
  let d = Math.hypot(qx - px, qy - py) || 1;
  // Hacia fuera de cada lado: las siluetas giran como las caras.
  let [nx, ny] = [(-(qy - py) / d) * reach, ((qx - px) / d) * reach];
  for (let i = 0; i < n; i += 2) {
    [px, py] = [qx, qy];
    [qx, qy] = [p[(i + 2) % n], p[(i + 3) % n]];
    d = Math.sqrt((qx - px) ** 2 + (qy - py) ** 2);
    if (d < 1e-6) continue;
    const [mx, my] = [(-(qy - py) / d) * reach, ((qx - px) / d) * reach];
    // En un giro cerrado, el contorno es un arco: uno o dos puntos de más lo dejan redondo.
    const turn = (nx * mx + ny * my) / (reach * reach);
    out.push(px + nx, py + ny);
    if (turn < 0.94) {
      const more = turn < 0.5 ? 3 : 1;
      for (let j = 1; j <= more; j++) {
        const t = j / (more + 1);
        const [ax, ay] = [nx + (mx - nx) * t, ny + (my - ny) * t];
        const s = reach / (Math.sqrt(ax * ax + ay * ay) || 1);
        out.push(px + ax * s, py + ay * s);
      }
    }
    out.push(px + mx, py + my);
    [nx, ny] = [mx, my];
  }
  return out;
}

// ───────────────────────────── Color y luz ─────────────────────────────

/** Lo que vale la luz de un punto que se queda como está. Va en el byte que sobra de su color. */
const PLAIN = 128;

/** Cada valor de color (0 a 255) con cada luz. */
const TONES = ((): Uint8Array => {
  const out = new Uint8Array(256 * 256);
  for (let l = 0; l < 256; l++) for (let v = 0; v < 256; v++) out[(l << 8) | v] = Math.min(255, Math.round((v * l) / PLAIN));
  return out;
})();

/** Cada color con cada una de sus luces, que van de a cuarentavos como en `shade`. */
const packed = new Map<string, Uint32Array>();
/** Un color #rrggbb con la luz de su cara, en el orden en que lo guarda la memoria. */
export function pack(color: string, light: number): number {
  let list = packed.get(color);
  if (!list) packed.set(color, (list = new Uint32Array(64)));
  const level = Math.round(light * 40);
  let value = list[level];
  if (value === 0) {
    const [r, g, b] = shade(color, light).match(/\d+/g)!.map(Number);
    list[level] = value = ((PLAIN << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return value;
}

/**
 * Cómo cambia la luz dentro de una franja. Lo cerca que está cada punto del borde va de 0, muy adentro, a 1: cuánto vale en el (0, 0) del
 * dibujo y cuánto cambia por punto a la derecha y hacia abajo. La luz cambia `extra` por el cuadrado de eso: así no se nota dónde
 * empieza la franja.
 */
export const slope = { at: 0, across: 0, down: 0, extra: 0 };
export const MIDDLE = PLAIN + 0.5;
export function lean({ k, left, top }: Canvas, { points: p, edge, inside, start }: Soft): void {
  const dx = (p[2] - p[0]) * k;
  const dy = (p[3] - p[1]) * k;
  const deep = ((p[6] - p[0]) * dy - (p[7] - p[1]) * dx) * k;
  const step = Math.abs(deep) < 1e-6 ? 0 : (start - 1) / deep;
  slope.across = step * dy;
  slope.down = -step * dx;
  // Los puntos se miran en su centro.
  slope.at = 1 + (0.5 - (p[0] - left) * k) * slope.across + (0.5 - (p[1] - top) * k) * slope.down;
  slope.extra = (edge / inside - 1) * PLAIN;
}

/** Desde dónde alcanza a cambiar en algo el color, si la luz pasa de `inside` a `edge`. */
export const visibleFrom = (edge: number, inside: number): number => Math.min(0.9, Math.sqrt(0.5 / Math.abs((edge / inside - 1) * PLAIN)));

/** Convierte unos renglones de puntos en píxeles: los cubiertos dan el color y cuántos son, la transparencia. `stride`: píxeles por renglón de `cells`. */
export function shrink(paint: Uint32Array, cells: Uint32Array, from: number, to: number, width: number, stride: number): void {
  const w = width * FINE;
  for (let y = from; y < to; y++) {
    let i = y * FINE * w;
    let cell = y * stride;
    for (const last = cell + width; cell < last; cell++, i += FINE) {
      const j = i + w;
      const a = paint[i];
      const b = paint[i + 1];
      const c = paint[j];
      const d = paint[j + 1];
      if (a === b && a === c && a === d) {
        if (a === 0) continue;
        if (a >>> 24 === PLAIN) {
          cells[cell] = (a | 0xff000000) >>> 0;
          continue;
        }
      }
      if ((((a ^ b) | (a ^ c) | (a ^ d)) & 0xffffff) === 0 && a !== 0 && b !== 0 && c !== 0 && d !== 0) {
        // Del mismo color: basta con su luz media.
        const light = ((a >>> 24) + (b >>> 24) + (c >>> 24) + (d >>> 24)) >> 2;
        if (light === PLAIN) cells[cell] = (a | 0xff000000) >>> 0;
        else {
          const tone = light << 8;
          cells[cell] = (0xff000000 | (TONES[tone | ((a >> 16) & 255)] << 16) | (TONES[tone | ((a >> 8) & 255)] << 8) | TONES[tone | (a & 255)]) >>> 0;
        }
        continue;
      }
      let red = 0;
      let green = 0;
      let blue = 0;
      let full = 0;
      for (let s = 0; s < 4; s++) {
        const v = s === 0 ? a : s === 1 ? b : s === 2 ? c : d;
        if (v === 0) continue;
        const tone = (v >>> 24) << 8;
        red += TONES[tone | (v & 255)];
        green += TONES[tone | ((v >> 8) & 255)];
        blue += TONES[tone | ((v >> 16) & 255)];
        full++;
      }
      const half = full >> 1;
      cells[cell] = (ALPHA[full] | ((((blue + half) / full) | 0) << 16) | ((((green + half) / full) | 0) << 8) | (((red + half) / full) | 0)) >>> 0;
    }
  }
}
const ALPHA = [0, 64 << 24, 128 << 24, 191 << 24, 255 << 24];
