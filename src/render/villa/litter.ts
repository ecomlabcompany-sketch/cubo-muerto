/** Lo que queda regado por el piso: maleza, papeles, casquillos y vidrios. */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { pill } from '../shapes';

type Ctx = CanvasRenderingContext2D;

/** Mata de hierba que sale por una grieta. */
export function weed(ctx: Ctx, x: number, y: number, rng: Rng): void {
  ctx.lineWidth = 0.7;
  for (let i = 5 + rng.int(5); i > 0; i--) {
    ctx.strokeStyle = rng.pick(['#5f6a34', '#77793f', '#47522a', '#8f8650']);
    ctx.beginPath();
    ctx.moveTo(x + rng.range(-1.6, 1.6), y);
    ctx.quadraticCurveTo(x + rng.range(-3, 3), y - 3, x + rng.range(-5, 5), y - rng.range(2.6, 6));
    ctx.stroke();
  }
}

/** Hoja de periódico o volante, con su sombra. */
export function sheet(ctx: Ctx, x: number, y: number, rng: Rng): void {
  const [w, h] = [rng.range(3, 6), rng.range(2.6, 4.4)];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rng.range(0, TAU));
  ctx.fillStyle = 'rgba(14,12,18,0.36)';
  pill(ctx, -w / 2 - 0.7, -h / 2 + 0.7, w, h, 0.8);
  ctx.fillStyle = rng.pick(['#c9c1ae', '#b7ae9b', '#a89c84', '#d2ccbd']);
  pill(ctx, -w / 2, -h / 2, w, h, 0.8);
  ctx.fillStyle = 'rgba(40,36,34,0.45)';
  for (let k = -h / 2 + 0.8; k < h / 2 - 0.4; k += 0.9) ctx.fillRect(-w / 2 + 0.6, k, w * rng.range(0.4, 0.76), 0.35);
  ctx.restore();
}

/** Casquillos de bala. */
export function shells(ctx: Ctx, x: number, y: number, rng: Rng, count = 9): void {
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate(x + rng.range(-9, 9), y + rng.range(-6, 6));
    ctx.rotate(rng.range(0, TAU));
    ctx.fillStyle = 'rgba(12,10,14,0.5)';
    ctx.fillRect(-1.1, 0.2, 2.1, 0.8);
    ctx.fillStyle = '#b08c43';
    ctx.fillRect(-1, -0.35, 2, 0.75);
    ctx.restore();
  }
}

/** Vidrio roto regado. */
export function shards(ctx: Ctx, x: number, y: number, rng: Rng, count = 16, spread = 11): void {
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU);
    const d = spread * Math.sqrt(rng.next());
    const [px, py, r] = [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, rng.range(0.5, 1.6)];
    ctx.fillStyle = rng.chance(0.4) ? 'rgba(226,238,240,0.8)' : 'rgba(136,160,168,0.5)';
    ctx.beginPath();
    ctx.moveTo(px - r, py);
    ctx.lineTo(px + r * rng.range(0.1, 0.8), py - r);
    ctx.lineTo(px + r, py + r * 0.6);
    ctx.fill();
  }
}
