/** Barrio de ladera: casas de bloque y ladrillo encaramadas unas sobre otras, con planchas, zinc, rejas y ropa colgada. */
import type { Rng } from '../../core/rng';
import { pill } from '../shapes';
import type { Work } from './work';
import {
  area, box, bullets, cistern, cover, fade, fracture, gate, grime, line, type Matter, nip, outline, pane, type PaneState, rebar, shutter, sign, slab,
  soft, stone, tin, tint, under,
} from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;

/** Pinturas de fachada: colores alegres que ya aguantaron muchos años de sol. */
const FADED = ['#d6a84e', '#6da89f', '#cc7a58', '#a3b469', '#7198b5', '#dfc78e', '#b96d7a', '#d8924f', '#8d82ab'] as const;
const DOORS = ['#5d6a62', '#6b4a3a', '#4e5d70', '#7a6f5e', '#73413a', '#8c8779'] as const;
const SHOPS = [
  ['TIENDA LA LOMA', '#8f3a30', '#efe4c8'], ['MINUTOS', '#c9a94e', '#2a2320'], ['BARBERÍA', '#3f5668', '#e9e0cc'], ['PANADERÍA', '#a8783e', '#f2e6cc'], ['ARREGLO DE ROPA', '#6f7a5c', '#efe6d0'],
  ['MISCELÁNEA', '#7a4a5c', '#efe4d2'], ['CARNES', '#93372f', '#f0e6d2'], ['TALLER', '#4b4f52', '#e2c46a'], ['DROGUERÍA', '#4f7a6a', '#eef0e4'],
] as const;

export const FLOOR = 20;

interface House {
  x: number;
  w: number;
  /** Dónde pisa la fachada y cuánto mide hacia atrás. */
  front: number;
  depth: number;
  floors: number;
  matter: Matter;
  frame: boolean;
  roof: 'zinc' | 'plancha' | 'teja';
}

const isRaw = (m: Matter): boolean => m.tex === 'ladrillo' || m.tex === 'bloque';

/** Alto de la fachada. */
const heightOf = (h: House): number => h.floors * FLOOR + (h.roof === 'plancha' ? 5 : 2);

/** Manzana de casas. Con fondo de cuatro casillas o más lleva dos filas: la de atrás asoma por encima. */
export function vecindad({ ctx, w, h, o, rng }: Work): void {
  // El suelo entre casa y casa: solar de tierra, casi siempre a la sombra.
  const ground = box(1, 4, w - 2, h - 5);
  cover(ctx, ground, { tex: 'tierra' });
  tint(ctx, ground, 'rgba(18,12,12,0.5)');
  const painted = Number(o.pintadas ?? 36) / 100;
  const tall = Number(o.pisos ?? 3);
  const tiers = h >= 130 ? 2 : 1;
  const rows: House[][] = [];
  for (let t = 0; t < tiers; t++) {
    const last = t === tiers - 1;
    const line_: House[] = [];
    for (let x = 1; x < w - 30;) {
      let hw = rng.range(56, 104);
      if (w - 1 - x - hw < 44) hw = w - 1 - x;
      const front = last ? h - 1 : h * 0.5 + rng.range(-5, 6);
      const roll0 = rng.next();
      const floors = last ? (roll0 < 0.2 ? 1 : roll0 < 0.82 ? 2 : 3) : Math.min(tall, roll0 < 0.72 ? 3 : 2);
      const roll = rng.next();
      const matter: Matter = roll < painted ? { tex: 'revoque', color: rng.pick(FADED) } : roll < painted + 0.12 ? { tex: 'revoque', color: '#a39c90' } : roll < 0.72 ? { tex: 'bloque' } : { tex: 'ladrillo' };
      const roof: House['roof'] = rng.chance(last ? 0.5 : 0.62) ? 'zinc' : 'plancha';
      const house: House = { x, w: hw, front, depth: 0, floors, matter, frame: isRaw(matter), roof };
      // Nada sube más de lo permitido por encima de la orilla de atrás.
      const top = last ? (tiers === 1 ? -29 : h * 0.5 - 24) : -29;
      house.depth = Math.max(18, Math.min(last ? h * (tiers === 1 ? 0.9 : 0.44) : h * 0.5, front - heightOf(house) - top));
      line_.push(house);
      x += hw;
    }
    rows.push(line_);
  }
  for (const [t, line_] of rows.entries()) {
    for (const [i, house] of line_.entries()) dwelling(ctx, house, rng, t === rows.length - 1, line_[i + 1] ? heightOf(line_[i + 1]) : 0, o);
    cables(ctx, line_, rng);
  }
  nip(ctx, 1, 0, w - 2, h - 1, 3.4, [0, 0, 1, 1]);
}

/** Cables de luz que van de fachada en fachada, colgados sin mucho cuidado. */
function cables(ctx: Ctx, row: readonly House[], rng: Rng): void {
  ctx.strokeStyle = 'rgba(20,16,16,0.8)';
  ctx.lineWidth = 0.55;
  for (let i = 0; i + 1 < row.length; i++) {
    const [a, b] = [row[i], row[i + 1]];
    for (let k = 0; k < 2; k++) {
      const [x0, x1] = [a.x + a.w * rng.range(0.1, 0.5), b.x + b.w * rng.range(0.4, 0.9)];
      const [y0, y1] = [a.front - heightOf(a) * rng.range(0.55, 0.9), b.front - heightOf(b) * rng.range(0.55, 0.9)];
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + rng.range(4, 12), x1, y1);
      ctx.stroke();
    }
  }
}

function dwelling(ctx: Ctx, h: House, rng: Rng, street: boolean, next: number, o: Readonly<Record<string, string>>): void {
  const H = heightOf(h);
  const [x, w] = [h.x, h.w];
  const wallTop = h.front - H;
  const roofTop = wallTop - h.depth;
  // Techo.
  if (h.roof === 'zinc') {
    const over = 2.4;
    const p = soft([[x - 1, roofTop], [x + w + 1, roofTop], [x + w + 1.4, wallTop + over], [x - 1.4, wallTop + over]], 2.6);
    tin(ctx, p, [x, roofTop, w, h.depth + over], rng, { color: rng.chance(0.34) ? rng.pick(['#b9c4b0', '#c9a493', '#b4bfca', '#d2c6ac']) : undefined });
    outline(ctx, p);
  } else plancha(ctx, x, roofTop, w, h.depth, rng, h);
  // La vecina de la derecha, si es más alta, le tapa el sol.
  const shade = Math.max(0, next - H) * 0.85;
  if (shade > 3) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, roofTop, w, h.depth);
    ctx.clip();
    tint(ctx, area([[x + w, roofTop], [x + w - shade, roofTop + shade * 0.8], [x + w - shade, wallTop + 40], [x + w, wallTop + 40]]), 'rgba(16,14,26,0.44)');
    ctx.restore();
  }

  // Fachada.
  const face = box(x, wallTop, w, H);
  cover(ctx, face, h.matter, [x + rng.range(0, 40), h.front + rng.range(0, 40)]);
  if (h.matter.color) {
    ctx.save();
    ctx.clip(face);
    ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], rng.range(0.6, 0.95));
    ctx.fillRect(x, wallTop, w, H);
    ctx.restore();
  }
  if (h.frame) {
    const beam: Matter = { tex: 'concreto' };
    for (let f = 0; f < h.floors; f++) {
      const y = h.front - (f + 1) * FLOOR;
      cover(ctx, box(x, y, w, 2.8), beam, [x, y]);
      ctx.fillStyle = 'rgba(12,9,9,0.34)';
      ctx.fillRect(x, y + 2.8, w, 1);
    }
    for (const px of [x, x + w - 3.6]) cover(ctx, box(px, wallTop, 3.6, H), beam, [px, wallTop]);
  }
  tint(ctx, face, 'rgba(20,16,30,0.16)');
  grime(ctx, x, wallTop, w, H, rng);
  if (h.roof === 'zinc') under(ctx, x, wallTop + 1.6, w, 8, 0.62);

  // Vanos, piso por piso.
  const bars = rng.pick(['#d5cfc0', '#2c2a2a', '#8d8a82', null]);
  const door = rng.pick(DOORS);
  for (let f = 0; f < h.floors; f++) {
    const base = h.front - f * FLOOR;
    const bays = Math.max(2, Math.round(w / 25));
    const shop = street && f === 0 && w > 62 && rng.chance(0.4);
    const balcony = f > 0 && rng.chance(0.34);
    const doorAt = f === 0 ? rng.int(bays) : balcony ? 0 : -1;
    if (shop) {
      const sw = Math.min(34, w * 0.44);
      const sx = x + (rng.chance(0.5) ? 5 : w - sw - 5);
      shutter(ctx, sx, base - 14.5, sw, 14.5, rng.pick(['#7c7a74', '#6c7a80', '#86705a']), rng, rng.chance(0.3) ? rng.range(0.3, 0.6) : 0);
      const rest = sx > x + w / 2 ? x + 5 : sx + sw + 5;
      gate(ctx, rest + 1, base - 15, 9, 15, door, rng, rng.chance(0.24));
      if (w - sw > 34) pane(ctx, rest + 14, base - 14, 11, 8, rng, { bars });
      const [text, back, ink] = rng.pick(SHOPS);
      sign(ctx, sx - 1, base - 22.6, sw + 2, 6.4, o.aviso ?? text, back, ink, rng, rng.range(-0.02, 0.02));
      continue;
    }
    for (let b = 0; b < bays; b++) {
      const cx = x + ((b + 0.5) * w) / bays;
      if (b === doorAt) {
        gate(ctx, cx - 4.6, base - 15.4, 9.2, 15.4, f === 0 ? door : '#6d675d', rng, rng.chance(0.2));
        continue;
      }
      if (rng.chance(0.12)) {
        if (rng.chance(0.5)) bullets(ctx, cx, base - 10, 16, 4 + rng.int(5), rng);
        continue;
      }
      const state: PaneState | undefined = rng.chance(0.1) ? 'tablas' : rng.chance(0.07) ? 'quemada' : rng.chance(0.26) ? 'cortina' : undefined;
      const [pw, ph] = [rng.range(9.5, 13), f === 0 ? 8 : 9];
      pane(ctx, cx - pw / 2, base - 14.4, pw, ph, rng, { bars: rng.chance(0.7) ? bars : null, state, frame: rng.pick(['#8f8c84', '#d8d2c2', '#5e5f60']) });
    }
    if (balcony) terrace(ctx, x + 3, base, w * rng.range(0.42, 0.96) - 6, rng);
  }
  if (rng.chance(0.34)) bullets(ctx, x + w * rng.range(0.2, 0.8), h.front - H * rng.range(0.25, 0.7), rng.range(16, 34), 5 + rng.int(7), rng);
  if (rng.chance(0.3)) fracture(ctx, x + w * rng.range(0.1, 0.9), wallTop + 3, H * 0.6, rng);
  // Contador, bajante y un filo de luz en la esquina del sol.
  const px = x + w - rng.range(4.6, 8);
  line(ctx, [[px, wallTop + 2], [px, h.front]], '#55504a', 1.5);
  line(ctx, [[px + 0.5, wallTop + 2], [px + 0.5, h.front]], 'rgba(230,222,204,0.4)', 0.5);
  if (street) {
    ctx.fillStyle = '#8f8b80';
    pill(ctx, px - 5.4, h.front - 13, 3.6, 4.6, 0.9);
    ctx.fillStyle = '#2d3336';
    pill(ctx, px - 4.7, h.front - 12.2, 2.2, 1.8, 0.5);
  }
  line(ctx, [[x + w - 0.6, wallTop + 1], [x + w - 0.6, h.front]], 'rgba(255,240,214,0.22)', 0.8);
  outline(ctx, face);
}

/** Balcón angosto: losa, baranda y casi siempre ropa o matas. */
function terrace(ctx: Ctx, x: number, base: number, w: number, rng: Rng): void {
  if (w < 18) return;
  const y = base - 1;
  ctx.fillStyle = 'rgba(12,9,10,0.5)';
  ctx.fillRect(x, y + 2.6, w, 5);
  const floor = slab(x - 1, y - 0.4, w + 2, 3, 0.9);
  cover(ctx, floor, { tex: 'concreto' }, [x, y]);
  outline(ctx, floor, 0.5);
  const rail = rng.pick(['#2e2b2a', '#8b8679', '#7a4a34']);
  line(ctx, [[x, y - 8], [x + w, y - 8]], rail, 1);
  line(ctx, [[x, y - 0.6], [x + w, y - 0.6]], rail, 0.7);
  ctx.strokeStyle = rail;
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  for (let k = x + 1; k < x + w; k += 2.4) { ctx.moveTo(k, y - 8); ctx.lineTo(k, y); }
  ctx.stroke();
  if (rng.chance(0.6)) laundry(ctx, x + 2, y - 8, Math.min(w - 4, rng.range(16, 34)), rng, 5.6);
  if (rng.chance(0.5)) {
    const px = x + w - rng.range(3, 7);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = rng.pick(['#4c5a30', '#667441', '#39461f']);
      ctx.beginPath();
      ctx.ellipse(px + rng.range(-3, 3), y - 3 + rng.range(-3.4, 1.6), 1.5, 0.9, rng.range(0, 3), 0, 7);
      ctx.fill();
    }
  }
}

/** Ropa tendida, con los colores lavados. */
export function laundry(ctx: Ctx, x: number, y: number, w: number, rng: Rng, drop = 8): void {
  line(ctx, [[x, y], [x + w, y]], 'rgba(40,34,30,0.9)', 0.5);
  for (let k = x + 1; k < x + w - 3;) {
    const cw = rng.range(3.4, 6.4);
    const ch = drop * rng.range(0.7, 1.2);
    const c = rng.pick(['#c9c2b2', '#7f8d99', '#9c6a5e', '#a3a184', '#6b7472', '#b79a72', '#d6d0c4', '#57606b']);
    const p = soft([[k, y], [k + cw, y + 0.3], [k + cw * 0.94, y + ch], [k + cw * 0.5, y + ch * 0.94], [k + 0.3, y + ch * 1.04]], [0, 0, 1.5, 0.6, 1.5]);
    tint(ctx, p, c);
    fade(ctx, k, y, cw * 0.5, ch * 0.9, 'rgba(16,12,20,0.3)', 'rgba(16,12,20,0)', 'right', p);
    outline(ctx, p, 0.4, 'rgba(24,18,16,0.6)');
    k += cw + rng.range(0.4, 2.6);
  }
}

/** Plancha de concreto con su muro bajo, varillas a la espera de otro piso, tanque y chécheres. */
function plancha(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng, h: House): void {
  const p = box(x, y, w, d);
  cover(ctx, p, { tex: 'concreto' }, [x + rng.range(0, 60), y]);
  tint(ctx, p, 'rgba(255,240,214,0.08)');
  ctx.save();
  ctx.clip(p);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 0.8);
  ctx.fillRect(x, y, w, d);
  ctx.restore();
  // Muro bajo: atrás y a los lados, con su sombra hacia adentro.
  const wall: Matter = isRaw(h.matter) ? h.matter : { tex: 'ladrillo' };
  cover(ctx, box(x, y, w, 4.6), wall, [x, y]);
  tint(ctx, box(x, y, w, 4.6), 'rgba(20,14,26,0.3)');
  fade(ctx, x, y + 4.6, w, 4, 'rgba(12,9,14,0.5)', 'rgba(12,9,14,0)');
  fade(ctx, x + w - 12, y, 12, d, 'rgba(12,9,14,0.42)', 'rgba(12,9,14,0)', 'left');
  for (const k of [x, x + w - 2.4]) cover(ctx, box(k, y, 2.4, d), { tex: 'concreto' }, [k, y]);
  outline(ctx, p);
  const room = (u: number, v: number): [number, number] => [x + 8 + (w - 16) * u, y + 10 + (d - 13) * v];
  if (d > 20) {
    const things = rng.int(3) + 1;
    if (rng.chance(0.62)) cistern(ctx, ...room(rng.range(0.08, 0.3), rng.range(0.3, 0.7)), rng.range(5, 6.6), 8, rng.chance(0.55) ? '#26282a' : '#2f4f6e');
    if (rng.chance(0.55)) {
      const [lx, ly] = room(rng.range(0.34, 0.5), rng.range(0.1, 0.5));
      const lw = Math.min(w * 0.44, 40);
      for (const k of [lx, lx + lw]) line(ctx, [[k, ly + 9], [k, ly - 2]], '#5a4634', 1.1);
      fade(ctx, lx - 7, ly + 9, lw, 5, 'rgba(12,9,14,0.34)', 'rgba(12,9,14,0)');
      laundry(ctx, lx, ly - 2, lw, rng, 8);
    }
    for (let i = 0; i < things; i++) {
      const [bx, by] = room(rng.next(), rng.range(0.4, 1));
      for (let k = 0; k < 4; k++) stone(ctx, bx + rng.range(-4, 4), by + rng.range(-2, 2), rng.range(1.1, 2), rng, rng.chance(0.6) ? '#a4583a' : '#938a7b');
    }
  }
  for (const [u, v] of [[0.03, 0.02], [0.97, 0.02], [0.97, 1], [0.03, 1]] as const) if (rng.chance(0.62)) rebar(ctx, x + w * u, y + d * v, rng.range(7, 13), rng);
  // El borde de la losa, hacia la calle.
  const rim = slab(x - 0.6, y + d - 1, w + 1.2, 4, 1.2);
  cover(ctx, rim, { tex: 'concreto' }, [x, y]);
  line(ctx, [[x, y + d - 0.8], [x + w, y + d - 0.8]], 'rgba(255,246,226,0.4)', 0.8);
  outline(ctx, rim, 0.6);
}
