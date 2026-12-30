/**
 * Refugios en cartón, para una ciudad sin `estilo: real` (hoy no hay ninguna): una caja pintada del color de lo que guarda, con láminas clavadas en las
 * ventanas y bolsitas de té como sacos. Sin recortes (`clip`): así los puede pintar otro hilo.
 */
import { BONE, INK } from '../../config/palette';
import type { RefugeKind } from '../../config/types';
import { Rng } from '../../core/rng';
import { drawShadow } from '../blocks';
import { sign } from '../city/buildings';
import { box, corner, corrugated, disc, fibers, hazard, tone } from '../city/paint';
import { button, cap, flatRoof, matchbox, paperclip, spool } from '../city/roofs';
import { mix } from '../color';
import { DeepRaster } from '../deep';
import { pill } from '../shapes';
import { renderAt } from '../villa/work';
import { chest, furniture, iconRects, NAMES, PAINT, stores } from './goods';
import { ENTRY, LOW, type Painter, type Room, TALL, WALL } from './room';

type Ctx = CanvasRenderingContext2D;

const STEEL = '#8f959b';
const BAGS = ['#bda470', '#c6ae7c', '#b39a66'];

// ───────────────────────────── Piezas ─────────────────────────────

/** Pared cortada, vista desde arriba: dos hojas de cartón y la onda en medio. */
function cut(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#dcb385';
  ctx.fillRect(x, y, w, h);
  const wide = w >= h;
  const [long, thick] = wide ? [w, h] : [h, w];
  ctx.strokeStyle = '#9c6f43';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let k = 0; k <= long; k++) {
    const s = thick / 2 + Math.sin((k / 8.4) * Math.PI * 2) * (thick / 2 - 3);
    ctx.lineTo(...(wide ? [x + k, y + s] : [x + s, y + k]) as [number, number]);
  }
  ctx.stroke();
  ctx.fillStyle = '#b98a5a';
  if (wide) for (const k of [0.8, h - 2.3]) ctx.fillRect(x, y + k, w, 1.5);
  else for (const k of [0.8, w - 2.3]) ctx.fillRect(x + k, y, 1.5, h);
  ctx.strokeStyle = INK;
  ctx.strokeRect(x, y, w, h);
}

/** Bolsita de té: es un saco. (x, y) es la esquina de atrás de su base. */
function sack(ctx: Ctx, x: number, y: number, z: number, rng: Rng): void {
  box(ctx, x, y, z, 16.6, 10.6, 6, tone(rng.pick(BAGS)), 1.2, 4.8);
  ctx.fillStyle = 'rgba(70,50,20,0.35)';
  pill(ctx, x + 12.4, y - z - 5, 1, 9, 0.5);
}

/** Lámina clavada sobre una ventana, trancada con dos palitos. */
function plate(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = INK;
  pill(ctx, x - 1, y - 1, w + 2, h + 2, 2.4);
  ctx.fillStyle = STEEL;
  pill(ctx, x, y, w, h, 1.6);
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  pill(ctx, x + 1, y + 0.7, w - 2, 1.1, 0.5);
  ctx.fillStyle = 'rgba(30,34,40,0.28)';
  for (let k = x + 3; k < x + w - 1; k += 3.4) ctx.fillRect(k, y + 1.4, 1, h - 2.4);
  for (const v of [0.3, 0.72]) {
    ctx.fillStyle = INK;
    pill(ctx, x - 2.4, y + h * v - 1.7, w + 4.8, 3.4, 1.2);
    ctx.fillStyle = '#c79a63';
    pill(ctx, x - 1.7, y + h * v - 1, w + 3.4, 2, 0.8);
    for (const nail of [x - 0.2, x + w + 0.2]) disc(ctx, nail, y + h * v, 0.6, '#4a3520');
  }
}

/** El símbolo de una clase, en un solo trazo. */
function icon(ctx: Ctx, kind: RefugeKind, x: number, y: number, size: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  // Un pelo de más por lado: entre dos cuadritos no asoma ninguna rendija.
  for (const [rx, ry, rw, rh] of iconRects(kind, x, y, size)) ctx.rect(rx - 0.08, ry - 0.08, rw + 0.16, rh + 0.16);
  ctx.fill();
}

const shine = (ctx: Ctx, x: number, y: number, r: number, color: string): CanvasGradient => {
  const g = ctx.createRadialGradient(x, y, 10, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,226,160,0)');
  return g;
};
/** Sombra que se apaga de un punto a otro. */
const dusk = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number, strength: number): CanvasGradient => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, `rgba(30,16,8,${strength})`);
  g.addColorStop(1, 'rgba(30,16,8,0)');
  return g;
};

// ───────────────────────────── Adentro ─────────────────────────────

/** Piso de corcho: sin líneas, solo motas. */
function floor(ctx: Ctx, { kind, w, h, door, wide }: Room): void {
  const rng = new Rng(41);
  const [x0, y0, x1, y1] = [WALL / 2, WALL / 2, w - WALL / 2, h - WALL / 2];
  ctx.fillStyle = '#8f7352';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const dots = [new Path2D(), new Path2D(), new Path2D()];
  for (let i = (w * h) / 56; i > 0; i--) dots[rng.int(3)].roundRect(rng.range(x0, x1 - 4), rng.range(y0, y1 - 3), rng.range(1.2, 3.8), rng.range(0.9, 2.2), 0.8);
  ['rgba(58,34,16,0.26)', 'rgba(58,34,16,0.14)', 'rgba(255,226,180,0.17)'].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fill(dots[i]);
  });
  ctx.fillStyle = shine(ctx, w / 2, h * 0.52, 150, 'rgba(255,226,160,0.3)');
  ctx.fillRect(WALL, WALL, w - WALL * 2, h - WALL * 2);
  ctx.fillStyle = dusk(ctx, 0, WALL, 0, WALL + 20, 0.36);
  ctx.fillRect(WALL, WALL, w - WALL * 2, 20);
  ctx.fillStyle = dusk(ctx, w - WALL, 0, w - WALL - 22, 0, 0.34);
  ctx.fillRect(w - WALL - 22, WALL, 22, h - WALL * 2);
  // Riel de la puerta.
  ctx.fillStyle = '#5f646b';
  ctx.fillRect(door, h - WALL, wide, WALL);
  ctx.fillStyle = 'rgba(20,16,14,0.55)';
  for (const k of [3.4, 8.4]) ctx.fillRect(door, h - k - 1.6, wide, 1.6);
  ctx.save();
  ctx.translate(0, WALL);
  ctx.fillStyle = 'rgba(8,12,14,0.3)';
  drawShadow(ctx, furniture(kind, w), -Math.PI / 2);
  ctx.translate(w / 2, WALL - 1);
  drawShadow(ctx, chest(kind), -Math.PI / 2);
  ctx.restore();
}

function back(ctx: Ctx, { kind, w, h }: Room): void {
  const rng = new Rng(73);
  const paint = PAINT[kind];
  // Cara de adentro de la pared del fondo: crema, con una franja del color del refugio, zócalo y las ventanas tapiadas.
  ctx.fillStyle = '#cbb88f';
  ctx.fillRect(0, WALL - TALL, w, TALL);
  ctx.fillStyle = paint.side;
  ctx.fillRect(0, WALL - 12, w, 8);
  ctx.fillStyle = 'rgba(60,34,12,0.1)';
  for (let x = 3; x < w; x += 4) ctx.fillRect(x, WALL - TALL, 1.1, TALL);
  ctx.fillStyle = '#7f6442';
  ctx.fillRect(0, WALL - 4, w, 4);
  for (const x of [w / 2 - 51, w / 2 + 33]) plate(ctx, x, WALL - TALL + 5, 18, 11);
  renderAt(ctx, 0, WALL, (s) => new DeepRaster(() => [...furniture(kind, w), ...stores(kind, w)], -Math.PI / 2, s, { outline: 1.3 }).finish());
  // Sacos arrimados a las paredes de los lados.
  const pile = (x: number, y: number, n: number): void => {
    for (let r = 0; r < n; r++) sack(ctx, x + rng.range(-0.4, 0.4), y + r * 10.8, 0, rng);
    for (let r = 0; r < n - 1; r++) sack(ctx, x + rng.range(-0.4, 0.8), y + 4 + r * 10.8, 6, rng);
  };
  pile(WALL + 1.4, 58, 8);
  pile(w - WALL - 18, 108, 9);
  ctx.lineJoin = 'round';
  cut(ctx, 0, -TALL, w, WALL);
  for (const x of [0, w - WALL]) {
    ctx.fillStyle = '#a9824f';
    ctx.fillRect(x, h - WALL - TALL, WALL, TALL - LOW);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, h - WALL - TALL, WALL, TALL - LOW);
    cut(ctx, x, -TALL, WALL, h - WALL);
  }
  cut(ctx, 0.8, -TALL + 0.8, w - 1.6, WALL - 1.6);
}

function front(ctx: Ctx, { w, h, door, wide }: Room): void {
  const rng = new Rng(19);
  for (const [a, b] of [[WALL + 2, door - 3], [door + wide + 3, w - WALL - 2]]) {
    for (const [z, y] of [[0, h - WALL - 17], [6, h - WALL - 14]]) for (let x = a + z; x + 16.6 <= b; x += 17.2) sack(ctx, x, y, z, rng);
  }
  for (const [a, b] of [[0, door], [door + wide, w]]) {
    ctx.fillStyle = '#8f6b42';
    ctx.fillRect(a, h - LOW, b - a, LOW);
    ctx.fillStyle = 'rgba(30,16,6,0.16)';
    for (let x = a + 3; x < b - 1; x += 4) ctx.fillRect(x, h - LOW, 1.1, LOW);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(a, h - LOW, b - a, LOW);
    cut(ctx, a, h - WALL - LOW, b - a, WALL);
  }
}

function stump(ctx: Ctx, { door, wide, h }: Room, side: 0 | 1): void {
  const lw = wide / 2;
  const [x, top] = [door + side * lw, h - LOW - 11];
  ctx.fillStyle = INK;
  ctx.fillRect(x, top, lw, LOW + 7.4);
  ctx.fillStyle = '#cfd4d8';
  ctx.fillRect(x + 0.9, top + 0.9, lw - 1.8, 5.2);
  ctx.fillStyle = 'rgba(40,46,52,0.34)';
  ctx.fillRect(x + 0.9, top + 2.8, lw - 1.8, 1.4);
  hazard(ctx, x + 0.9, top + 7, lw - 1.8, LOW - 0.6, '#e2ab25', INK, 9, 0.6);
}

// ───────────────────────────── Afuera ─────────────────────────────

function shell(ctx: Ctx, { kind, w, h, door, wide }: Room): void {
  const rng = new Rng(311);
  const paint = PAINT[kind];
  const t = tone(paint.side);
  box(ctx, 0.8, 0.8, 0, w - 1.6, h - 1.6, TALL, t);
  corrugated(ctx, 0.8, h - 0.8 - TALL, w - 1.6, TALL, corner(w - 1.6, h - 1.6));
  flatRoof({ ctx, w, h, rise: TALL, look: 1, rng }, t, { items: false, inset: paint.top });
  // Símbolo enorme pintado en el techo: se reconoce desde lejos.
  const [mx, my] = [w / 2, h * 0.43 - TALL];
  disc(ctx, mx, my, 66, INK);
  disc(ctx, mx, my, 64.4, '#efe3c6');
  fibers(ctx, mx - 64, my - 64, 128, 128, rng, 64);
  ctx.strokeStyle = paint.side;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.arc(mx, my, 57.4, 0, 7);
  ctx.stroke();
  icon(ctx, kind, mx, my, 90, mix(paint.dark, INK, 0.3));
  for (const x of [9, w - 9 - 34]) hazard(ctx, x, h - TALL - 15, 34, 7, '#e2ab25', INK, 11);
  for (const x of [11, w - 28]) {
    sack(ctx, x, 13, TALL, rng);
    sack(ctx, x, 24, TALL, rng);
    sack(ctx, x + (x < 100 ? 0.8 : -0.8), 19, TALL + 6, rng);
  }

  // Y las cosas de casa que hay en todos los techos de la ciudad.
  matchbox(ctx, 40, h * 0.72, TALL, rng);
  cap(ctx, 36, h * 0.42, TALL, rng);
  button(ctx, w - 40, h * 0.76, TALL, rng);
  if (kind === 'apoyo') for (const x of [w - 52, w - 34]) paperclip(ctx, x, h * 0.36, TALL);
  else spool(ctx, w - 40, h * 0.4, TALL, rng);

  // Fachada: zócalo oscuro, ventanas con lámina y sacos a los lados de la puerta.
  const y = h - 0.8 - TALL;
  ctx.fillStyle = mix(paint.dark, INK, 0.35);
  pill(ctx, 1.6, h - 9.6, w - 3.2, 8.2, [0, 0, 7.4, 7.4]);
  for (const x of [15, 53, w - 73, w - 35]) plate(ctx, x, y + 6, 20, 10.4);
  // Vano de la puerta: queda transparente, para que se vean sus hojas y quien pase, con la penumbra de adentro.
  ctx.fillStyle = INK;
  pill(ctx, door - 5.4, h - ENTRY - 4.6, wide + 10.8, ENTRY + 4.2, [3.4, 3.4, 0, 0]);
  ctx.fillStyle = '#6a6f76';
  pill(ctx, door - 4.2, h - ENTRY - 3.4, wide + 8.4, ENTRY + 2.4, [2.6, 2.6, 0, 0]);
  hazard(ctx, door - 3, h - ENTRY - 2.6, wide + 6, 2.6, '#e2ab25', INK, 8, 0.6);
  ctx.clearRect(door, h - ENTRY, wide, ENTRY + 2);
  const gloom = ctx.createLinearGradient(0, h - ENTRY, 0, h);
  for (const [at, a] of [[0, 0.82], [0.4, 0.4], [1, 0.06]]) gloom.addColorStop(at, `rgba(12,8,6,${a})`);
  ctx.fillStyle = gloom;
  ctx.fillRect(door, h - ENTRY, wide, ENTRY);
  ctx.fillStyle = 'rgba(12,8,6,0.6)';
  for (const x of [door, door + wide - 1.4]) ctx.fillRect(x, h - ENTRY, 1.4, ENTRY - 0.6);
  for (const [a, dir] of [[door - 24, -1], [door + wide + 7.4, 1]]) {
    sack(ctx, a, h - 12, 0, rng);
    sack(ctx, a + dir * 17.2, h - 12, 0, rng);
    sack(ctx, a + dir * 8.6, h - 12, 6, rng);
  }
  sign(ctx, w / 2, y - 0.4, NAMES[kind], 17, BONE, mix(paint.dark, INK, 0.2), w - 60);
}

function leaf(ctx: Ctx, { door, wide, h }: Room, side: 0 | 1): void {
  const lw = wide / 2;
  const [x, y, tall] = [door + side * lw, h - ENTRY - 3, ENTRY + 0.4];
  ctx.fillStyle = INK;
  ctx.fillRect(x, y, lw, tall);
  ctx.fillStyle = STEEL;
  ctx.fillRect(x + 0.8, y + 0.8, lw - 1.6, tall - 1.6);
  ctx.fillStyle = 'rgba(30,34,40,0.2)';
  for (let k = x + 4; k < x + lw - 2; k += 4) ctx.fillRect(k, y + 1, 1.1, tall - 2);
  hazard(ctx, x + 0.8, y + 11, lw - 1.6, 5.4, '#e2ab25', INK, 9, 0.4);
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.fillRect(x + lw - 2, y + 1, 1, tall - 2);
  ctx.fillStyle = INK;
  pill(ctx, side === 0 ? x + lw - 5.6 : x + 2.6, y + 17.6, 3, 4.6, 1);
}

export const PAPER: Painter = { floor, back, front, stump, shell, leaf };
