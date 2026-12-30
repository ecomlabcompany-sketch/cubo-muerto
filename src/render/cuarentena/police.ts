/** Comisaría de Cuarentena: la misma policía de Villa Guayacán en un edificio largo y bajo, atrincherada hasta que se acabaron las balas. */
import { TAU } from '../../core/math';
import type { Job } from '../city/paint';
import { blockText } from '../font';
import { bag, razor } from '../villa/army';
import { lump } from '../villa/commerce';
import { blood, box, cistern, cover, fade, gate, glow, line, outline, pane, shutter, slab, soot, stone, tint, under } from '../villa/masonry';
import { fillOf } from '../villa/textures';
import { board } from './buildings';
import { finish, graffiti, notice } from './fronts';

const PAINT = { wall: '#a9aca4', band: 'rgba(52,92,66,0.9)', cream: 'rgba(214,206,186,0.8)' };

export function comisaria({ ctx, w, h, rise, rng }: Job): void {
  const [x, y, bw, base] = [1, h - 1 - rise, w - 2, h - 1];
  const depth = h - 1;
  const top = y - depth;

  // Azotea de concreto con su antepecho, el helipuerto improvisado y lo que subieron para resistir.
  const roof = box(x, top, bw, depth);
  cover(ctx, roof, { tex: 'concreto' }, [20, 6]);
  tint(ctx, roof, 'rgba(255,240,212,0.1)');
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [70, 32], 1.2);
  ctx.fill(roof);
  ctx.restore();
  fade(ctx, w - 24, top + 6, 17, depth - 6, 'rgba(12,9,14,0.44)', 'rgba(12,9,14,0)', 'left');
  fade(ctx, x, top + 7, bw, 7, 'rgba(12,9,14,0.5)', 'rgba(12,9,14,0)');
  for (const k of [x, w - 7]) { cover(ctx, box(k, top, 6, depth), { tex: 'concreto' }, [k, 0]); outline(ctx, box(k, top, 6, depth), 0.6); }
  cover(ctx, box(x, top, bw, 7), { tex: 'concreto' }, [2, 2]);
  outline(ctx, box(x, top, bw, 7), 0.6);
  outline(ctx, roof);
  const [hx, hy] = [w * 0.25, top + depth * 0.5];
  const pad = new Path2D();
  pad.ellipse(hx, hy, 60, 50, 0, 0, TAU);
  tint(ctx, pad, 'rgba(58,66,62,0.78)');
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = fillOf(ctx, 'escamas', [5, 70], 0.9);
  ctx.fill(pad);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(222,212,186,0.85)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 54, 45, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.86;
  blockText(ctx, 'H', hx, hy + 18, 50, { align: 'center', color: '#ded4ba' });
  ctx.globalAlpha = 1;
  glow(ctx, hx + 24, hy + 8, 52, 34, 'rgba(12,10,10,0.5)', 'rgba(12,10,10,0)');
  // Cuarto de radio con la antena.
  lump(ctx, w * 0.6, top + depth * 0.2, 62, 36, 15, { tex: 'concreto' });
  pane(ctx, w * 0.6 + 8, top + depth * 0.2 + 39, 14, 8, rng, { state: 'rota', frame: '#77766f' });
  gate(ctx, w * 0.6 + 40, top + depth * 0.2 + 36.6, 10, 14.4, '#4a5a50', rng, true);
  const [ax, ay] = [w * 0.6 + 46, top + depth * 0.2 + 14];
  for (const d of [-4, 4]) line(ctx, [[ax + d, ay + 2], [ax, ay - 40]], '#3d3a37', 1.6);
  for (let k = 0; k < 6; k++) line(ctx, [[ax - 3.6 + k * 0.6, ay - k * 6.6], [ax + 3.6 - k * 0.6, ay - k * 6.6 - 4]], '#59544d', 0.9);
  line(ctx, [[ax, ay - 40], [ax, ay - 49]], '#8f2a22', 1.6);
  for (let i = 0; i < 3; i++) cistern(ctx, w * 0.86 + i * 14.6, top + 40, 6.4, 10, i === 1 ? '#2f5f8e' : '#26282a');
  for (let i = 0; i < 9; i++) stone(ctx, w * rng.range(0.05, 0.95), top + depth * rng.range(0.2, 0.95), rng.range(1, 2.4), rng);
  blood(ctx, w * 0.5, top + depth * 0.74, 7, rng);
  // Nido de sacos en cada esquina del frente y alambre entre los dos.
  for (const [from, to] of [[8, w * 0.2], [w * 0.8, w - 10]]) {
    for (let l = 0; l < 2; l++) for (let k = from + l * 7; k + 14 < to - l * 5; k += 15) bag(ctx, k, y - 11 - l * 5.6, 14.6, 7.6, rng, 0.06 * (1 - l));
  }
  razor(ctx, w * 0.22, y - 3, w * 0.38, y - 3, 5);
  razor(ctx, w * 0.62, y - 3, w * 0.78, y - 3, 5);

  // Fachada: pañete gris con la franja verde, rejas y la entrada blindada en medio.
  const face = box(x, y, bw, rise);
  cover(ctx, face, { tex: 'revoque', color: PAINT.wall }, [3, 7]);
  ctx.fillStyle = fillOf(ctx, 'escamas', [10, 41], 1.3);
  ctx.fill(face);
  tint(ctx, box(x, y + 2.4, bw, 4.4), PAINT.band);
  tint(ctx, box(x, y + 7.2, bw, 1.1), PAINT.cream);
  tint(ctx, face, 'rgba(20,16,30,0.14)');
  const foot = box(x, base - 4, bw, 4);
  cover(ctx, foot, { tex: 'concreto' }, [8, 3]);
  tint(ctx, foot, 'rgba(18,16,36,0.3)');
  const n = Math.round(bw / 35);
  const step = bw / n;
  const middle = w / 2;
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * step;
    if (Math.abs(cx - middle) < step * 0.8) continue;
    if (i === 1 || i === 2) {
      shutter(ctx, cx - step / 2 + 2, base - 17.6, step - 4, 17.6, '#5f6d66', rng, i === 1 ? 0.55 : 0);
      continue;
    }
    pane(ctx, cx - 9, y + 10, 18, 11, rng, { state: i === n - 2 ? 'quemada' : rng.chance(0.34) ? 'tablas' : rng.chance(0.6) ? 'rota' : 'sana', bars: '#3a3735', frame: '#77766f' });
  }
  soot(ctx, x + (n - 1.5) * step, y + 9, 17, 20, 0.6);
  gate(ctx, middle - 13, base - 21, 26, 21, '#39463f', rng, true);
  const hood = slab(middle - 25, base - 25.6, 50, 5, 1.6);
  under(ctx, middle - 25, base - 20.6, 50, 6, 0.6);
  cover(ctx, hood, { tex: 'concreto' });
  tint(ctx, slab(middle - 25, base - 25.6, 50, 1.8, 0.8), 'rgba(255,244,218,0.34)');
  outline(ctx, hood, 0.8);
  graffiti(ctx, w * 0.236, base - 5, 7.8, rng, 'SIN MUNICIÓN', '#a8322a');
  graffiti(ctx, w * 0.76, base - 5, 7.4, rng, 'NO DISPAREN', '#d8d2c0');
  for (const s of [-1, 1]) notice(ctx, middle + s * 31, y + 13, rng);
  blood(ctx, middle + 10, base - 2, 5, rng);
  finish({ ctx, x, y, w: bw, tall: rise, base, rng }, depth, 0.9);
  for (let l = 0; l < 3; l++) for (const s of [-1, 1]) for (let k = 0; k < 2 - (l >> 1); k++) bag(ctx, middle + s * (18 + k * 14.4 + (l % 2) * 5) - (s < 0 ? 14.4 : 0), base - 7.4 - l * 5.2, 14.4, 7.2, rng, 0.08 * (2 - l));
  board(ctx, middle, y, 'POLICÍA', 19, '#2f4a3a', '#e4e0d0', w - 40, rng, -0.006);
}
