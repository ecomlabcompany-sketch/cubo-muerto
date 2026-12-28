/** Lo que hay en los techos: objetos de casa que hacen de tanques, ventiladores, tragaluces y antenas. */
import { BONE, INK, RED } from '../../config/palette';
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { blockText } from '../font';
import { inset, pill } from '../shapes';
import { box, corner, disc, drum, fibers, type Job, tape, tone, type Tone } from './paint';

const CAPS = ['#c8402f', '#3d78b8', '#d9a62c', '#4f8f56', '#e7e2d3'];
const THREADS = ['#c8402f', '#3d78b8', '#e0a02c', '#7a5aa6', '#3f8f7a'];

/** Tapa de botella: ventilador del techo. */
export function cap(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, rng: Rng): void {
  const t = tone(rng.pick(CAPS));
  drum(ctx, x, y, z, 10, 4, t);
  ctx.strokeStyle = t.dark;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    ctx.moveTo(x + Math.cos(a) * 8.4, y - z - 4 + Math.sin(a) * 8.4);
    ctx.lineTo(x + Math.cos(a) * 10, y - z - 4 + Math.sin(a) * 10);
  }
  ctx.stroke();
  disc(ctx, x, y - z - 4, 6.4, t.light);
  disc(ctx, x, y - z - 4, 5.2, t.top);
}

/** Carrete de hilo: tanque de agua. */
export function spool(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, rng: Rng): void {
  const wood = tone('#d9b47c');
  const thread = tone(rng.pick(THREADS));
  drum(ctx, x, y, z, 12, 2.4, wood);
  drum(ctx, x, y, z + 2.4, 9.4, 11, thread);
  ctx.strokeStyle = thread.dark;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.8;
  for (let k = 2; k < 11; k += 2) {
    ctx.beginPath();
    ctx.arc(x, y - z - 2.4 - k, 9.2, 0.12, Math.PI - 0.12);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  drum(ctx, x, y, z + 13.4, 12, 2.4, wood);
  disc(ctx, x, y - z - 15.8, 3.2, '#4a3520');
}

/** Caja de fósforos: aire acondicionado. */
export function matchbox(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, rng: Rng): void {
  const color = rng.pick(['#3d78b8', '#c8402f', '#4f8f56']);
  box(ctx, x - 15, y - 10, z, 30, 19, 8, tone(color));
  const top = y - 10 - z - 8;
  ctx.fillStyle = BONE;
  pill(ctx, x - 10, top + 3.6, 20, 11.6, 2.6);
  ctx.fillStyle = color;
  disc(ctx, x, top + 9.4, 3.6, color);
  ctx.fillStyle = '#5a3a26';
  pill(ctx, x - 12.6, y + 9 - z - 6.4, 25.2, 4.6, 1.6);
}

/** Botón: respiradero. */
export function button(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, rng: Rng): void {
  const t = tone(rng.pick(['#8d8a84', '#b56a4a', '#5d86a8', '#d8cba8']));
  drum(ctx, x, y, z, 8, 2, t, 1.2);
  disc(ctx, x, y - z - 2, 5.6, t.light);
  for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) disc(ctx, x + dx, y - z - 2 + dy, 1.1, t.dark);
}

/** Tragaluz de celofán. */
function skylight(ctx: CanvasRenderingContext2D, x: number, y: number, z: number): void {
  box(ctx, x - 17, y - 12, z, 34, 24, 2.4, tone('#d9d2c0'), 1.2);
  const top = y - 12 - z - 2.4;
  ctx.fillStyle = '#5b8fa8';
  pill(ctx, x - 14, top + 3, 28, 18, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.moveTo(x - 4, top + 3);
  ctx.lineTo(x + 3, top + 3);
  ctx.lineTo(x - 5, top + 21);
  ctx.lineTo(x - 12, top + 21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9d2c0';
  ctx.fillRect(x - 0.8, top + 3, 1.6, 18);
}

/** Tendedero: hilo entre dos alfileres con ropa de papel. */
function clothesline(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, rng: Rng): void {
  const [left, right, high] = [x - 27, x + 27, y - z - 13];
  ctx.strokeStyle = 'rgba(16,10,8,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left - 5, y - z + 5);
  ctx.lineTo(right - 5, y - z + 5);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, high);
  ctx.quadraticCurveTo(x, high + 4, right, high);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const cx = left + 9 + i * 12;
    const w = rng.range(6, 9);
    const h = rng.range(6, 10);
    ctx.fillStyle = INK;
    pill(ctx, cx - w / 2 - 0.8, high + 1, w + 1.6, h + 1.8, [0.8, 0.8, 2.6, 2.6]);
    ctx.fillStyle = rng.pick(['#e9e1cc', '#c8402f', '#3d78b8', '#e0a02c', '#7fae5c']);
    pill(ctx, cx - w / 2, high + 1.8, w, h, [0.4, 0.4, 2, 2]);
  }
  for (const px of [left, right]) {
    ctx.fillStyle = INK;
    ctx.fillRect(px - 1.3, high, 2.6, 13);
    disc(ctx, px, high, 2.6, INK);
    disc(ctx, px, high, 1.8, '#e0453a');
  }
}

/** Clip de papel doblado: antena. */
export function paperclip(ctx: CanvasRenderingContext2D, x: number, y: number, z: number): void {
  disc(ctx, x, y - z, 5, 'rgba(16,10,8,0.35)');
  for (const [width, color] of [[3.4, INK], [1.5, '#cfd5da']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - z);
    ctx.lineTo(x, y - z - 23.4);
    ctx.arc(x + 4, y - z - 23, 4, Math.PI, 0);
    ctx.lineTo(x + 8, y - z - 15.2);
    ctx.arc(x + 5.8, y - z - 15.2, 2.2, 0, Math.PI);
    ctx.lineTo(x + 3.6, y - z - 23);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

/** Sombra de un pretil por dentro: una franja a lo largo del borde de arriba y del de la derecha, que sigue las esquinas. */
function parapet(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, size: number): void {
  const [right, bottom] = [x + w, y + h];
  const k = Math.min(size, r);
  /** Cuánto gira la curva de la esquina antes de llegar a esa distancia de la orilla. */
  const turn = Math.acos(Math.min(1, 1 - k / r));
  ctx.beginPath();
  ctx.moveTo(x + inset(r, size), y + size);
  if (size < r) ctx.arc(x + r, y + r, r, -Math.PI / 2 - turn, -Math.PI / 2);
  else ctx.arc(x + r, y + r, r, -Math.PI, -Math.PI / 2);
  ctx.arc(right - r, y + r, r, -Math.PI / 2, 0);
  if (size < r) ctx.arc(right - r, bottom - r, r, 0, turn);
  else ctx.arc(right - r, bottom - r, r, 0, Math.PI / 2);
  ctx.lineTo(right - size, bottom - inset(r, size));
  ctx.arc(right - size - r, y + size + r, r, 0, -Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();
}

/** Techo plano: orilla, fibras, cinta y objetos repartidos sin orden. */
export function flatRoof({ ctx, w, h, rise, rng, look }: Job, t: Tone, options: { items?: boolean; inset?: string } = {}): void {
  const top = -rise;
  const r = Math.max(2, corner(w - 1.6, h - 1.6) - 3.4);
  ctx.beginPath();
  ctx.roundRect(5, top + 5, w - 10, h - 10, r);
  ctx.fillStyle = options.inset ?? t.top;
  ctx.fill();
  ctx.strokeStyle = t.dark;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Sombra del pretil, que cae hacia abajo a la izquierda.
  ctx.fillStyle = 'rgba(20,10,4,0.16)';
  parapet(ctx, 5, top + 5, w - 10, h - 10, r, 4);
  fibers(ctx, 5, top + 5, w - 10, h - 10, rng, r);
  if (look % 3 === 0) {
    if (w >= h) tape(ctx, 5, top + h / 2 - 5, w - 10, 10);
    else tape(ctx, w / 2 - 5, top + 5, 10, h - 10);
  }
  if (options.items === false) return;

  const help = look % 7 === 2 && w > 230 && h > 130;
  if (help) distress(ctx, w / 2, top + h / 2, Math.min(52, h * 0.32), look % 2 === 0 ? 'SOS' : 'AYUDA', w - 60);
  const cols = Math.max(1, Math.floor((w - 20) / 62));
  const rows = Math.max(1, Math.floor((h - 22) / 54));
  const cw = (w - 20) / cols;
  const ch = (h - 22) / rows;
  let spools = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (rng.chance(0.16) || (help && r > 0 && r < rows - 1)) continue;
      const x = 10 + (c + 0.5) * cw + rng.range(-0.16, 0.16) * cw;
      const y = 14 + (r + 0.55) * ch + rng.range(-0.14, 0.14) * ch;
      if (help && Math.abs(y - h / 2) < h * 0.24) continue;
      const roll = rng.next();
      if (roll < 0.22) cap(ctx, x, y, rise, rng);
      else if (roll < 0.36 && spools < 2) {
        spool(ctx, x, y, rise, rng);
        spools++;
      } else if (roll < 0.56) matchbox(ctx, x, y, rise, rng);
      else if (roll < 0.7) button(ctx, x, y, rise, rng);
      else if (roll < 0.84) skylight(ctx, x, y, rise);
      else if (roll < 0.93 && cw > 58) clothesline(ctx, x, y, rise, rng);
      else paperclip(ctx, x, y, rise);
    }
  }
}

/** Mensaje de auxilio pintado con brocha en el techo. */
function distress(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, text: string, maxWidth: number): void {
  ctx.globalAlpha = 0.84;
  blockText(ctx, text, x, y + size / 2, size, { align: 'center', color: RED, maxWidth });
  ctx.globalAlpha = 1;
}

/** Helipuerto: círculo y H. */
export function helipad(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  disc(ctx, x, y, r, '#5d6470');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = '#ffcf4a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r - 6, 0, TAU);
  ctx.stroke();
  blockText(ctx, 'H', x, y + r * 0.42, r * 0.84, { align: 'center', color: BONE });
}
