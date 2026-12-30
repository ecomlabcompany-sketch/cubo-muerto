/** Hospital, mercado y taller de Cuarentena: un piso cada uno, con lo mismo que siempre tuvieron en el techo y en la fachada. */
import { TAU } from '../../core/math';
import type { Job } from '../city/paint';
import { mix } from '../color';
import { blockText } from '../font';
import { bag } from '../villa/army';
import { awning, flatRoof, lump, sunny } from '../villa/commerce';
import { slope } from '../villa/market';
import {
  blood, box, bullets, cistern, cover, fade, gate, glow, line, type Matter, outline, pane, shutter, sign, slab, soft, soot, tin, tint, tire, under,
} from '../villa/masonry';
import { arch, ledge } from '../villa/square';
import { fillOf } from '../villa/textures';
import { board } from './buildings';
import { CONCRETE, coping, type Ctx, finish, type Front, graffiti, planks, rolled, window_ } from './fronts';

const frontOf = ({ ctx, w, h, rise, rng }: Job): Front => ({ ctx, x: 1, y: h - 1 - rise, w: w - 2, tall: rise, base: h - 1, rng });

/** Algo pintado en una azotea: un disco con lo que lleve dentro, comido por el sol. */
function badge(ctx: Ctx, x: number, y: number, rx: number, ry: number, back: string, ring: string, inside: () => void, at: readonly [number, number]): void {
  const disc = new Path2D();
  disc.ellipse(x, y, rx, ry, 0, 0, TAU);
  tint(ctx, disc, back);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 6, ry - 5, 0, 0, TAU);
  ctx.stroke();
  inside();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = fillOf(ctx, 'escamas', at, 0.9);
  ctx.fill(disc);
  ctx.globalAlpha = 1;
}

/** Sábana colgada de la orilla del techo, con un mensaje. */
function sheet(ctx: Ctx, x: number, y: number, w: number, text: string): void {
  const p = soft([[x, y], [x + w, y + 0.8], [x + w - 1.6, y + 15], [x + w * 0.5, y + 13.6], [x + 1, y + 16]], 2);
  tint(ctx, soft([[x - 2, y + 2], [x + w - 2, y + 3], [x + w - 3.6, y + 17], [x - 1, y + 18]], 2), 'rgba(12,10,20,0.34)');
  cover(ctx, p, { tex: 'lona', color: '#e6dfcc' }, [x, y]);
  blockText(ctx, text, x + w / 2, y + 11, 7.6, { align: 'center', color: '#a8322a', maxWidth: w - 7 });
  outline(ctx, p, 0.7);
}

// ───────────────────────────── Hospital ─────────────────────────────

export function hospital(job: Job): void {
  const { ctx, w, h, rng } = job;
  const f = frontOf(job);
  const { x, y, base, tall } = f;
  const depth = h - 1;
  const top = y - depth;
  const wall: Matter = { tex: 'concreto', color: '#f0ece0' };
  const floor: Matter = { tex: 'losa', color: '#efe9da' };
  const green = sunny('verde', 0.12);
  // Dos alas: el helipuerto en una y la cruz en la otra, donde siempre estuvieron.
  const [hx, hy, hr] = [w * 0.24, top + depth * 0.5, 62];
  const [qx, qy, qr] = [w * 0.57, top + depth * 0.43, 54];
  const cut = w * 0.415;
  flatRoof(ctx, x, top, cut - x, depth, rng, { kind: 'vidrio', floor, wall, keep: [hx, hy, hr + 34] });
  flatRoof(ctx, cut, top, x + f.w - cut, depth, rng, { kind: 'oficina', floor, wall, keep: [qx, qy + 14, qr + 44] });
  badge(ctx, hx, hy, hr, hr * 0.84, 'rgba(62,68,72,0.8)', 'rgba(226,190,84,0.86)', () => {
    ctx.globalAlpha = 0.88;
    blockText(ctx, 'H', hx, hy + 20, 54, { align: 'center', color: '#e4dcc4' });
    ctx.globalAlpha = 1;
  }, [30, 12]);
  glow(ctx, hx - 20, hy + 14, 50, 30, 'rgba(12,10,10,0.42)', 'rgba(12,10,10,0)');
  badge(ctx, qx, qy, qr, qr * 0.86, mix(green, '#2f5a40', 0.42), 'rgba(242,236,220,0.8)', () => {
    ctx.fillStyle = '#f2ecdc';
    ctx.beginPath();
    ctx.roundRect(qx - 10, qy - 32, 20, 64, 3.4);
    ctx.roundRect(qx - 33, qy - 9.6, 66, 19.2, 3.4);
    ctx.fill();
  }, [80, 20]);
  ctx.globalAlpha = 0.84;
  blockText(ctx, 'NO HAY CAMAS', qx, qy + qr * 0.86 + 24, 15, { align: 'center', color: '#a8322a', maxWidth: 170 });
  ctx.globalAlpha = 1;

  // Fachada clara con la franja verde.
  const face = box(x, y, f.w, tall);
  cover(ctx, face, { tex: 'revoque', color: '#e6e0d0' }, [12, 44]);
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'escamas', [90, 14], 1.2);
  ctx.fill(face);
  ctx.globalAlpha = 1;
  tint(ctx, face, 'rgba(18,16,40,0.13)');
  coping(ctx, x, y, f.w, 2.8);
  cover(ctx, box(x, y + 4.4, f.w, 4.4), { tex: 'revoque', color: green }, [8, 3]);
  line(ctx, [[x, y + 9.6], [x + f.w, y + 9.6]], 'rgba(120,150,120,0.5)', 0.9);
  const foot = box(x, base - 4.4, f.w, 4.4);
  cover(ctx, foot, CONCRETE, [8, 3]);
  tint(ctx, foot, 'rgba(18,16,36,0.3)');

  const middle = w / 2;
  const [ux, uw] = [w * 0.71, 118];
  /** Lo que ya tiene algo encima: el grafiti, la farmacia, la sábana, la entrada, la otra sábana y urgencias. */
  const [help, kids] = [w * 0.344, middle + 47];
  const busy = [[w * 0.075, w * 0.156], [w * 0.2, w * 0.2 + 78], [help, middle + 42], [kids, ux + uw + 8]];
  const n = Math.round(f.w / 31);
  for (let i = 0; i < n; i++) {
    const cx = x + ((i + 0.5) * f.w) / n;
    if (busy.some(([from, to]) => cx + 11 > from && cx - 11 < to)) continue;
    window_(ctx, cx - 9.5, y + 12, 19, 11.4, rng, { frame: '#b8b6aa', bars: rng.chance(0.75) ? '#3a3735' : null });
  }
  // Farmacia saqueada.
  sign(ctx, w * 0.2, base - 27.4, 78, 8.6, 'FARMACIA', '#3f7f58', '#f4ecd6', rng, 0.02, 0.45);
  shutter(ctx, w * 0.2 + 1, base - 17.4, 76, 17.4, '#8f9b92', rng, 0.52);
  // Entrada principal de vidrio, trancada con camillas y sacos.
  tint(ctx, box(middle - 34, base - 21, 68, 21), '#15110f');
  for (const k of [-34, 20]) pane(ctx, middle + k, base - 20.4, 14, 18, rng, { state: 'rota', frame: '#a8aaa2', sill: false });
  gate(ctx, middle - 18, base - 21, 17.4, 21, '#7f98a0', rng, true);
  gate(ctx, middle + 0.6, base - 21, 17.4, 21, '#7f98a0', rng);
  const hood = slab(middle - 42, base - 26, 84, 5.4, 1.8);
  under(ctx, middle - 42, base - 20.6, 84, 7, 0.65);
  cover(ctx, hood, wall, [4, 9]);
  tint(ctx, slab(middle - 42, base - 26, 84, 1.9, 0.9), 'rgba(255,246,222,0.4)');
  outline(ctx, hood, 0.8);
  // Urgencias: marquesina roja sobre columnas, vidrios reventados y el rastro.
  tint(ctx, box(ux, base - 20, uw, 20), '#15110f');
  for (let k = ux + 3; k < ux + uw - 18; k += 22.4) pane(ctx, k, base - 18.6, 20.4, 16, rng, { state: rng.chance(0.75) ? 'rota' : 'tablas', frame: '#a8aaa2', sill: false });
  for (let k = 0; k <= 3; k++) {
    const post = box(ux - 4 + (k * (uw + 2)) / 3, base - 21, 5.6, 21);
    cover(ctx, post, wall, [k, k]);
    outline(ctx, post, 0.6);
  }
  under(ctx, ux - 8, base - 20.4, uw + 16, 8, 0.7);
  const marquee = slab(ux - 8, base - 30.4, uw + 16, 10.4, 2.4);
  cover(ctx, marquee, { tex: 'revoque', color: '#c23a30' }, [8, 8]);
  tint(ctx, slab(ux - 8, base - 30.4, uw + 16, 2.2, 1.1), 'rgba(255,244,218,0.34)');
  blockText(ctx, 'URGENCIAS', ux + uw / 2, base - 22.2, 7.4, { align: 'center', color: '#f8efd8' });
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = fillOf(ctx, 'escamas', [9, 9], 0.6);
  ctx.fill(marquee);
  ctx.globalAlpha = 1;
  outline(ctx, marquee, 0.9);
  blood(ctx, ux + uw * 0.5, base - 3, 8, rng);
  graffiti(ctx, w * 0.115, base - 6, 8, rng, 'VÁYANSE', '#a8322a');
  finish(f, depth, 0.8, 2);
  sheet(ctx, help, y + 3, 44, 'AYUDA');
  sheet(ctx, kids, y + 3, 56, 'HAY NIÑOS');
  for (let l = 0; l < 2; l++) for (const s of [-1, 1]) for (let k = 0; k < 2 - l; k++) bag(ctx, middle + s * (24 + k * 14 + l * 7) - (s < 0 ? 14 : 0), base - 7.4 - l * 5.2, 14, 7.2, rng, 0.08 * (1 - l));
  board(ctx, middle, y, 'HOSPITAL', 21, '#2f6a4a', '#f4ecd6', w - 40, rng);
}

// ───────────────────────────── Mercado ─────────────────────────────

const STALLS = ['FRUTAS', 'CARNES', 'GRANOS', 'QUESOS', '', 'PESCADO', 'HIERBAS', 'VERDURAS', 'HUEVOS'] as const;
/** Puestos que cerraron con cortina, y lo que les escribieron. */
const SHUT: Readonly<Record<number, readonly [string, string]>> = { 1: ['VACÍO', '#e6dfcd'], 7: ['PESTE', '#a8322a'] };

export function mercado(job: Job): void {
  const { ctx, w, h, rng } = job;
  const f = frontOf(job);
  const { x, y, base, tall } = f;
  const depth = h - 1;
  const top = y - depth;
  // Dos faldones de zinc y, en la cumbrera, la linterna de vidrio.
  const ridge = top + depth * 0.46;
  slope(ctx, x, top, f.w, ridge - top, 'rgba(255,244,214,0.07)', rng);
  slope(ctx, x, ridge, f.w, y - ridge, 'rgba(14,16,40,0.17)', rng);
  const [lx, lw, ly] = [w * 0.08, w * 0.84, ridge - 23];
  tint(ctx, soft([[lx, ly + 10], [lx - 18, ly + 27], [lx - 18, ly + 58], [lx + lw - 18, ly + 58], [lx + lw, ly + 40], [lx + lw, ly + 10]], 2), 'rgba(14,18,42,0.42)');
  slope(ctx, lx, ly, lw, 25, 'rgba(255,244,214,0.12)', rng);
  const strip = box(lx, ly + 25, lw, 15);
  tint(ctx, strip, '#1b2226');
  for (let k = lx + 2; k < lx + lw - 12; k += 15.4) {
    if (rng.chance(0.34)) continue;
    const glass = slab(k, ly + 27, 13, 10.4, 1.5);
    tint(ctx, glass, rng.chance(0.5) ? '#6f97a6' : '#8fb4bf');
    fade(ctx, k, ly + 27, 13, 10.4, 'rgba(240,250,250,0.42)', 'rgba(240,250,250,0)', 'down', glass);
  }
  for (let k = lx; k <= lx + lw; k += 15.4) line(ctx, [[k, ly + 25], [k, ly + 40]], '#4f6a62', 1.5);
  outline(ctx, strip);
  soot(ctx, w * 0.74, ridge + 40, 44, 46, 0.7);

  // Ladrillo con portales en arco, friso de color y un toldo rojo y crema sobre cada puerta.
  const face = box(x, y, f.w, tall);
  cover(ctx, face, { tex: 'ladrillo' }, [7, 3]);
  tint(ctx, face, 'rgba(18,16,40,0.12)');
  const frieze = box(x, y, f.w, 7);
  cover(ctx, frieze, { tex: 'revoque', color: '#3f8f8a' }, [9, 5]);
  ctx.fillStyle = fillOf(ctx, 'escamas', [30, 70], 0.9);
  ctx.fill(frieze);
  outline(ctx, frieze, 0.6);
  const bays = Math.max(3, Math.round(f.w / 62) | 1);
  const step = f.w / bays;
  for (let b = 0; b < bays; b++) {
    const cx = x + (b + 0.5) * step;
    const main = b === (bays - 1) / 2;
    const [aw, ah] = main ? [step * 0.72, 20] : [step * 0.6, 17.4];
    const frame = arch(cx - aw / 2 - 2.6, base, aw + 5.2, ah + 2);
    cover(ctx, frame, { tex: 'revoque', color: '#e6d6b0' }, [b * 7, 2]);
    outline(ctx, frame, 0.6);
    const hole = arch(cx - aw / 2, base, aw, ah);
    tint(ctx, hole, '#14100f');
    // Reja de lanzas cerrada, a medio abrir, tapiada o en el piso.
    const roll = main ? 0.5 : rng.next();
    if (SHUT[b]) {
      shutter(ctx, cx - aw / 2 + 1.4, base - 12, aw - 2.8, 12, '#8d7a5e', rng);
      graffiti(ctx, cx, base - 3.4, 7, rng, ...SHUT[b]);
    } else if (roll < 0.62) {
      const until = roll < 0.4 ? aw - 3 : aw * 0.45;
      for (let k = 4; k < until; k += 4) line(ctx, [[cx - aw / 2 + k, base - ah + 5.4], [cx - aw / 2 + k, base]], '#3f4a48', 1.1);
      line(ctx, [[cx - aw / 2 + 1.4, base - ah * 0.44], [cx - aw / 2 + until, base - ah * 0.44]], '#3f4a48', 1.3);
    } else if (roll < 0.86) planks(ctx, cx - aw / 2 + 2, base - ah + 5, aw - 4, ah - 7, rng, 3);
    outline(ctx, hole, 0.8);
    if (rng.chance(0.62) && !main && !SHUT[b]) awning(ctx, cx - step * 0.36, y + 7.6, step * 0.72, 8, '#c8402f', rng, true);
    else if (!main) sign(ctx, cx - 21, y + 7.4, 42, 7.6, STALLS[b % STALLS.length], '#efe0b8', '#6a2a22', rng, 0, 0.45);
  }
  ledge(ctx, x - 0.6, y, f.w + 1.2, 3.4);
  blood(ctx, w / 2 + 12, base - 2, 7, rng);
  finish(f, depth, 0.8, 0);
  bullets(ctx, x + step * 5.5, y + tall * 0.5, 30, 6, rng);
  board(ctx, w / 2, y, 'MERCADO', 23, '#8f2f2a', '#f6e8c4', w - 60, rng, 0.006);
}

// ───────────────────────────── Taller ─────────────────────────────

const JOBS = ['LLANTAS', 'FRENOS', 'LATONERÍA', 'ACEITE'] as const;

export function taller(job: Job): void {
  const { ctx, w, h, rng } = job;
  const f = frontOf(job);
  const { x, y, base, tall } = f;
  const depth = h - 1;
  const top = y - depth;
  // Techo de lámina de una sola agua, con remiendos, llantas para que no se vuele y el tanque.
  const roof = box(x, top, f.w, depth);
  tin(ctx, roof, [x, top, f.w, depth], rng, { color: '#ccd2d0', rust: 0.75, load: false });
  for (let k = top + depth * 0.32; k < y - 8; k += depth * 0.32) { line(ctx, [[x, k], [x + f.w, k]], 'rgba(24,26,30,0.4)', 1.6); line(ctx, [[x, k + 1.4], [x + f.w, k + 1.4]], 'rgba(240,246,240,0.26)', 0.9); }
  for (let i = 0; i < 3; i++) {
    const patch = slab(w * (0.12 + i * 0.27) + rng.range(-10, 10), top + depth * rng.range(0.14, 0.6), rng.range(34, 52), rng.range(24, 36), 1.4);
    cover(ctx, patch, { tex: 'zinc', color: rng.pick(['#a9c6cc', '#d8d2c0', '#b98a6a']), turn: rng.chance(0.4) }, [i * 40, 7]);
    outline(ctx, patch, 0.7);
  }
  lump(ctx, w * 0.12, top + depth * 0.62, 40, 24, 11, { tex: 'revoque', color: '#b4bab8' });
  for (const [u, v, r] of [[0.9, 0.36, 9.4], [0.925, 0.43, 9], [0.86, 0.45, 9.2], [0.5, 0.2, 8.4], [0.3, 0.42, 8]] as const) tire(ctx, w * u, top + depth * v, r);
  for (let i = 0; i < 2; i++) cistern(ctx, w * 0.68 + i * 15, top + depth * 0.3, 6.6, 10, i ? '#2f5f8e' : '#26282a');
  fade(ctx, x, top, f.w, 7, 'rgba(14,18,42,0.4)', 'rgba(14,18,42,0)');
  outline(ctx, roof);

  // Bloque pintado y portones: uno quedó abierto, con la fosa a la vista.
  const face = box(x, y, f.w, tall);
  cover(ctx, face, { tex: 'bloque', color: '#cfd2cc' }, [4, 9]);
  tint(ctx, face, 'rgba(18,16,36,0.2)');
  const doors = Math.max(2, Math.floor((f.w - 24) / 82));
  const step = f.w / doors;
  for (let i = 0; i < doors; i++) {
    const gx = x + i * step + step / 2 - 31;
    if (i === 1) {
      tint(ctx, slab(gx - 1.4, base - 21, 64.8, 21, [2.4, 2.4, 0, 0]), '#5c5850');
      tint(ctx, box(gx, base - 19.6, 62, 19.6), '#120f0f');
      fade(ctx, gx, base - 10, 62, 10, 'rgba(110,92,66,0)', 'rgba(110,92,66,0.5)');
      // Un motor colgado de la cadena y el carro que nadie terminó de arreglar.
      line(ctx, [[gx + 14, base - 19.6], [gx + 14, base - 12]], '#8f938c', 0.9);
      const engine = slab(gx + 9.6, base - 12.4, 9, 6, 1.4);
      cover(ctx, engine, { tex: 'revoque', color: '#6c706c' });
      outline(ctx, engine, 0.6);
      const car = soft([[gx + 27, base - 1.6], [gx + 27, base - 7], [gx + 32, base - 12.4], [gx + 49, base - 12.4], [gx + 55, base - 7], [gx + 55, base - 1.6]], 2.4);
      cover(ctx, car, { tex: 'revoque', color: '#6f3a30' }, [3, 3]);
      tint(ctx, slab(gx + 32.6, base - 11, 16, 4, 1.2), '#1c2226');
      for (const k of [30, 48]) tint(ctx, slab(gx + k, base - 6.4, 4.4, 2.4, 1), '#c9c1a4');
      outline(ctx, car, 0.7);
      under(ctx, gx, base - 19.6, 62, 6, 0.7);
    } else {
      rolled(ctx, gx, base, 62, 20, i % 2 ? '#8d7a5e' : '#7d8a86', rng, i === doors - 1 ? 0.3 : 0, 0.75, 7.2, 7);
    }
    // Franja de peligro en el umbral.
    ctx.fillStyle = '#c99a2c';
    ctx.fillRect(gx, base - 2.2, 62, 2.2);
    ctx.fillStyle = '#1f1b1a';
    for (let k = 0; k < 62; k += 8) ctx.fillRect(gx + k, base - 2.2, 4, 2.2);
    if (i > 0) sign(ctx, x + i * step - 17, base - 18, 34, 7, JOBS[i % JOBS.length], '#2c3036', '#e2c46a', rng, rng.range(-0.03, 0.03), 0.45);
  }
  coping(ctx, x, y, f.w, 2.8);
  glow(ctx, w * 0.5, base - 2, 30, 7, 'rgba(12,10,10,0.6)', 'rgba(12,10,10,0)');
  finish(f, depth, 1, 2);
  board(ctx, w * 0.36, y, 'TALLER', 21, '#2c3036', '#efbf4a', w - 60, rng, -0.01);
}
