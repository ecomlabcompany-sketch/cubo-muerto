/** Casas de barrio con techo de teja, patio y antejardín, y las graderías de la cancha. */
import type { Rng } from '../../core/rng';
import { mix } from '../color';
import { NORMAL_RISE, type Work } from './work';
import { crown, GREENS } from './trees';
import { laundry } from './hillside';
import { ledge } from './square';
import { painted, sunny } from './commerce';
import { scrawl, searched } from './murals';
import {
  blood, box, bullets, cistern, cover, fade, gate, grime, line, nip, outline, pane, shutter, slab, soft, soot, stone, tin, tint, under,
} from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;

const COLORS = ['amarillo', 'turquesa', 'coral', 'verde', 'cielo', 'crema', 'salmon', 'lila', 'ocre', 'menta', 'rosa'] as const;

/** Techo a dos aguas con la cumbrera de lado a lado. */
function gable(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng): void {
  const p = box(x, y, w, d);
  cover(ctx, p, { tex: 'teja' }, [rng.range(0, 90), rng.range(0, 90)]);
  ctx.save();
  ctx.clip(p);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 1.2);
  ctx.fillRect(x, y, w, d);
  ctx.restore();
  tint(ctx, box(x, y, w, d * 0.42), 'rgba(255,238,200,0.12)');
  tint(ctx, box(x, y + d * 0.42, w, d * 0.58), 'rgba(14,16,40,0.14)');
  line(ctx, [[x, y + d * 0.42], [x + w, y + d * 0.42]], '#6b3d2a', 4);
  line(ctx, [[x, y + d * 0.42 - 1.2], [x + w, y + d * 0.42 - 1.2]], 'rgba(255,226,186,0.4)', 1);
  if (rng.chance(0.6)) {
    const [hx, hy] = [x + w * rng.range(0.2, 0.8), y + d * rng.range(0.55, 0.85)];
    const hole = soft([[hx - 10, hy - 5], [hx + 3, hy - 8], [hx + 11, hy + 1], [hx + 4, hy + 8], [hx - 8, hy + 5]], 3);
    tint(ctx, hole, '#1d1614');
    for (const k of [-6, 1, 7]) line(ctx, [[hx + k, hy - 6], [hx + k - 2, hy + 6]], '#5a4231', 1.7);
    outline(ctx, hole, 0.8);
  }
  if (rng.chance(0.5)) cistern(ctx, x + w * rng.range(0.15, 0.85), y + d * 0.3, 6.4, 10, rng.chance(0.5) ? '#26282a' : '#2f5f8e');
  outline(ctx, p);
}

/** Patio trasero: piso de baldosa, lavadero, ropa y una mata. */
function yard(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng): void {
  const p = box(x, y, w, d);
  cover(ctx, p, rng.chance(0.5) ? { tex: 'revoque', color: '#c07a58' } : { tex: 'losa', color: '#d9d2be' }, [x, y]);
  ctx.save();
  ctx.clip(p);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 0.8);
  ctx.fillRect(x, y, w, d);
  ctx.restore();
  cover(ctx, box(x, y, w, 6), { tex: 'ladrillo' }, [x, 1]);
  fade(ctx, x, y + 6, w, 8, 'rgba(14,18,42,0.5)', 'rgba(14,18,42,0)');
  fade(ctx, x + w - 20, y, 15, d, 'rgba(14,18,42,0.44)', 'rgba(14,18,42,0)', 'left');
  for (const k of [x, x + w - 4]) { cover(ctx, box(k, y, 4, d), { tex: 'ladrillo' }, [k, y]); outline(ctx, box(k, y, 4, d), 0.6); }
  if (d > 34) {
    const flip = rng.chance(0.5);
    const lx = flip ? x + w * 0.52 : x + 14;
    for (const k of [lx, lx + w * 0.42]) line(ctx, [[k, y + d * 0.6], [k, y + d * 0.6 - 13]], '#5a4634', 1.2);
    laundry(ctx, lx, y + d * 0.6 - 13, w * 0.42, rng, 9);
    crown(ctx, flip ? x + 25 : x + w - 26, y + d * rng.range(0.36, 0.56), rng.range(12, 18), rng.range(11, 15), GREENS[rng.int(GREENS.length)], rng, 1.1);
    const [sx, sy] = [x + w * (flip ? 0.36 : 0.58), y + d * 0.7];
    const sink = slab(sx, sy, 20, 11, 2.4);
    cover(ctx, sink, { tex: 'concreto' });
    tint(ctx, slab(sx + 2, sy + 2, 10, 6, 1.8), '#2a3a40');
    outline(ctx, sink, 0.7);
    for (let i = 0; i < 5; i++) stone(ctx, x + rng.range(10, w - 10), y + d * rng.range(0.7, 0.95), rng.range(1, 2.4), rng);
  } else for (let i = 0; i < 4; i++) stone(ctx, x + rng.range(8, w - 8), y + d * rng.range(0.4, 0.9), rng.range(1, 2.4), rng);
  outline(ctx, p);
}

/** Casa: patio atrás, techo de teja y fachada pintada de uno o dos pisos. */
function house(ctx: Ctx, x: number, w: number, h: number, i: number, rng: Rng): void {
  const floors = 1 + ((i + rng.int(2)) % 2);
  const tall = 7 + floors * 23;
  const back = Math.max(0, tall - NORMAL_RISE);
  const base = h - 1;
  const top = base - tall;
  const depth = base - back;
  const patio = depth > 120 ? depth * rng.range(0.3, 0.4) : 0;
  if (patio) yard(ctx, x, top - depth, w, patio, rng);
  if (rng.chance(0.24) && patio) {
    const p = box(x, top - depth + patio, w, depth - patio);
    tin(ctx, p, [x, top - depth + patio, w, depth - patio], rng, { color: '#dfe6e6' });
    outline(ctx, p);
  } else gable(ctx, x, top - depth + patio, w, depth - patio, rng);
  if (patio) fade(ctx, x, top - depth + patio - 5, w, 5, 'rgba(14,18,42,0)', 'rgba(14,18,42,0.4)');
  const color = sunny(COLORS[(i * 3) % COLORS.length], 0.16);
  painted(ctx, x, top, w, tall, color, rng);
  // Zócalo de otro color y alero.
  cover(ctx, box(x, base - 10, w, 10), { tex: 'revoque', color: mix(color, '#4a2f28', 0.52) }, [x, 3]);
  under(ctx, x, top, w, 8, 0.6);
  line(ctx, [[x, top + 0.8], [x + w, top + 0.8]], '#7b4a33', 2.4);
  const wood = rng.pick(['#4f6a58', '#7a4a34', '#3f5a72', '#8a6a42']);
  const garage = w > 130 && rng.chance(0.7);
  const dx = x + w * (garage ? 0.12 : rng.range(0.4, 0.6));
  gate(ctx, dx, base - 20, 12, 20, wood, rng, rng.chance(0.4));
  if (rng.chance(0.75)) searched(ctx, dx + 6, base - 11, 3.8, rng);
  if (garage) {
    shutter(ctx, x + w * 0.58, base - 20, Math.min(46, w * 0.34), 20, rng.pick(['#8f938c', '#7f97a0', '#a08a6a']), rng, rng.chance(0.3) ? 0.4 : 0);
    pane(ctx, x + w * 0.3, base - 18, 22, 11, rng, { bars: '#f0e8d4', frame: '#efe7d2' });
  } else for (const u of [0.1, 0.72]) pane(ctx, x + w * u, base - 18, 20, 11, rng, { bars: '#2f2c2c', frame: '#efe7d2' });
  if (floors > 1) {
    line(ctx, [[x, base - 24], [x + w, base - 24]], 'rgba(20,16,22,0.4)', 1);
    const n = Math.max(2, Math.round(w / 52));
    const fire = rng.chance(0.3) ? rng.int(n) : -1;
    for (let k = 0; k < n; k++) {
      const cx = x + ((k + 0.5) * w) / n;
      if (k === fire) soot(ctx, cx, base - 40, 26, 30, 0.9);
      pane(ctx, cx - 9, base - 43, 18, 12, rng, { frame: '#efe7d2', state: k === fire ? 'quemada' : rng.chance(0.2) ? 'tablas' : undefined });
    }
    if (rng.chance(0.6)) {
      const [bx, bw] = [x + w * 0.24, w * 0.5];
      ledge(ctx, bx, base - 27, bw, 3);
      for (let k = bx + 1; k < bx + bw; k += 3) line(ctx, [[k, base - 36], [k, base - 27]], '#f0e8d4', 0.8);
      line(ctx, [[bx, base - 36], [bx + bw, base - 36]], '#f0e8d4', 1.5);
    }
  }
  if (rng.chance(0.4)) scrawl(ctx, x + w * 0.5, base - 3, 6.6, rng, rng.pick(['AYUDA', 'VACÍO', 'CORRAN', 'S.O.S.']));
  grime(ctx, x, top, w, tall, rng, 0.8);
  if (rng.chance(0.6)) bullets(ctx, x + w * rng.range(0.2, 0.8), base - tall * 0.5, 40, 7, rng);
  if (rng.chance(0.3)) blood(ctx, dx + 8, base - 3, 6, rng);
  line(ctx, [[x + w - 0.8, top], [x + w - 0.8, base]], 'rgba(255,242,214,0.3)', 0.9);
  outline(ctx, box(x, top, w, tall));
  nip(ctx, x, top - depth, w, depth + tall, 3.6);
}

/** Hilera de casas de barrio; una sola si es angosta. `n` cambia colores y formas. */
export function casas({ ctx, w, h, n, rng }: Work): void {
  const count = Math.max(1, Math.round(w / 150));
  let x = 1;
  for (let i = 0; i < count; i++) {
    const cw = i === count - 1 ? w - 1 - x : (w - 2) / count + rng.range(-9, 9);
    house(ctx, x, cw, h, n + i * 3, rng);
    x += cw;
  }
}

/** Gradería corta de concreto con tablones pintados. */
export function tribuna({ ctx, w, h, rng }: Work): void {
  const paint = ['#4a8fb0', '#e0b23a', '#c65a3e'];
  for (let i = 0; i < 3; i++) {
    const z = (3 - i) * 8;
    const y = 3 + i * 10 - z;
    const top = slab(2, y, w - 4, 11, [2.4, 2.4, 0, 0]);
    cover(ctx, top, { tex: 'concreto' }, [i * 17, 4]);
    outline(ctx, top, 0.6);
    const plank = slab(5, y + 1.6, w - 10, 6, 1.5);
    cover(ctx, plank, { tex: 'madera', color: paint[i] }, [i * 31, 6]);
    outline(ctx, plank, 0.6);
    const face = slab(2, y + 11, w - 4, i === 2 ? h - 3 - y - 11 : 8, i === 2 ? [0, 0, 2.4, 2.4] : 0);
    cover(ctx, face, { tex: 'concreto' }, [i * 9, 60]);
    tint(ctx, face, 'rgba(18,16,40,0.36)');
    outline(ctx, face, 0.6);
  }
  for (let k = 0; k < 3; k++) blood(ctx, rng.range(20, w - 20), rng.range(-10, h - 12), rng.range(4, 7), rng);
  bullets(ctx, w * 0.6, h - 8, 60, 8, rng);
}
