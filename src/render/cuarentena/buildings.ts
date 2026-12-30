/**
 * Edificios, tiendas y casas de Cuarentena con el dibujo realista de Villa Guayacán. Ocupan lo mismo, suben lo mismo y se llaman igual que
 * los de cartón: solo cambia de qué están hechos y qué les pasó.
 */
import { TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import type { Job } from '../city/paint';
import { mix } from '../color';
import { blockText } from '../font';
import { roof as terraces } from '../villa/apartments';
import { awning, flatRoof, hipRoof, lump, painted, showcase, sunny } from '../villa/commerce';
import { laundry } from '../villa/hillside';
import { slope } from '../villa/market';
import { box, cistern, cover, fade, gate, line, type Matter, outline, sign, slab, soft, stone, tint } from '../villa/masonry';
import { searched } from '../villa/murals';
import { fillOf } from '../villa/textures';
import { crown, GREENS } from '../villa/trees';
import { bankFront, brickFront, coping, type Ctx, depotFront, finish, type Front, graffiti, notice, officeFront, oldFront, planks, popularFront, rolled, tradesOf, window_ } from './fronts';

const frontOf = ({ ctx, w, h, rise, rng }: Job): Front => ({ ctx, x: 1, y: h - 1 - rise, w: w - 2, tall: rise, base: h - 1, rng });

// ───────────────────────────── Techos ─────────────────────────────

/** Extractor de techo: cilindro de aletas que gira con el viento. */
function vent(ctx: Ctx, x: number, y: number, r = 6.4): void {
  ctx.fillStyle = 'rgba(14,18,42,0.42)';
  ctx.beginPath();
  ctx.ellipse(x - 7, y + 5, r * 1.2, r * 0.7, -0.4, 0, TAU);
  ctx.fill();
  const body = slab(x - r, y - 9, r * 2, 10, 2.4);
  cover(ctx, body, { tex: 'revoque', color: '#aab0ad' }, [x, y]);
  fade(ctx, x - r, y - 9, r * 1.3, 10, 'rgba(16,16,30,0.5)', 'rgba(16,16,30,0)', 'right', body);
  for (let k = -r + 1.6; k < r; k += 2.2) line(ctx, [[x + k, y - 8.4], [x + k, y + 0.6]], 'rgba(30,32,38,0.5)', 0.7);
  outline(ctx, body, 0.7);
  const cap = new Path2D();
  cap.ellipse(x, y - 9, r, r * 0.56, 0, 0, TAU);
  cover(ctx, cap, { tex: 'revoque', color: '#ccd0ca' }, [y, x]);
  outline(ctx, cap, 0.7);
}

/** Dos aguas de zinc con la cumbrera a lo largo: techo de bodega. */
function depotRoof(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng): void {
  const ridge = y + d * 0.47;
  slope(ctx, x, y, w, ridge - y, 'rgba(255,244,214,0.08)', rng);
  slope(ctx, x, ridge, w, y + d - ridge, 'rgba(14,16,40,0.17)', rng);
  line(ctx, [[x, ridge], [x + w, ridge]], '#59615f', 5);
  line(ctx, [[x, ridge - 1.6], [x + w, ridge - 1.6]], 'rgba(240,246,240,0.5)', 1.2);
  const n = Math.max(2, Math.round(w / 92));
  for (let i = 0; i < n; i++) vent(ctx, x + ((i + 0.5) * w) / n + rng.range(-8, 8), ridge + 1);
}

/** Mensaje de auxilio pintado en la azotea con lo que hubiera: brocha gorda, trazo desigual. */
function distress(ctx: Ctx, x: number, y: number, size: number, text: string, maxWidth: number, rng: Rng): void {
  for (const [dx, dy, a] of [[0, 0, 0.62], [1.1, 0.7, 0.3], [-0.8, 0.9, 0.24]] as const) {
    ctx.globalAlpha = a;
    blockText(ctx, text, x + dx, y + size / 2 + dy, size, { align: 'center', color: '#a8322a', maxWidth });
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = `rgba(168,50,42,${rng.range(0.3, 0.6).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x + rng.range(-0.5, 0.5) * maxWidth, y + rng.range(-0.7, 0.8) * size, rng.range(0.8, 2.2), rng.range(0.7, 1.6), 0, 0, TAU);
    ctx.fill();
  }
}

// ───────────────────────────── Edificios ─────────────────────────────

const STYLES = ['ladrillo', 'viejo', 'oficinas', 'popular', 'bodega'] as const;
/** Semilla del estilo de cada edificio, elegida para que dos vecinos no se repitan. */
const STYLE_SEED = 79042;
const OFFICES = [['NOTARÍA', 'petroleo'], ['SEGUROS', 'mostaza'], ['CLÍNICA DENTAL', 'turquesa'], ['ABOGADOS', 'vino']] as const;
const DEPOTS = ['BODEGA 3', 'DEPÓSITO', 'BODEGA 7'] as const;

export function edificio(job: Job): void {
  const { ctx, w, h, look, rng } = job;
  const f = frontOf(job);
  const depth = h - 1;
  const top = f.y - depth;
  // Los que pedían auxilio desde el techo lo siguen pidiendo.
  const help = look % 7 === 2 && w > 230 && h > 130 ? (look % 2 === 0 ? 'SOS' : 'AYUDA') : '';
  const flat = (kind: 'oficina' | 'popular', floor: Matter, wall: Matter): void => {
    const size = Math.min(52, h * 0.32);
    flatRoof(ctx, f.x, top, f.w, depth, rng, { kind, floor, wall, edge: 28, keep: help ? [w / 2, top + depth / 2, w * 0.36] : undefined });
    if (help) distress(ctx, w / 2, top + depth / 2, size, help, w * 0.6, rng);
  };
  const color = sunny(rng.pick(['crema', 'coral', 'ocre', 'cielo', 'menta', 'salmon']));
  switch (STYLES[new Rng(look + STYLE_SEED).int(STYLES.length)]) {
    case 'ladrillo':
      terraces(ctx, f.x, top, f.w, depth, rng, help ? { azotea: help } : {});
      brickFront(f, tradesOf(look));
      break;
    case 'viejo':
      hipRoof(ctx, f.x, top, f.w, depth, rng);
      oldFront(f, color);
      break;
    case 'oficinas': {
      const [name, paint] = OFFICES[look % OFFICES.length];
      flat('oficina', { tex: 'losa', color: '#efe6d6' }, { tex: 'concreto', color: '#e8e0d0' });
      officeFront(f, sunny(paint), name);
      break;
    }
    case 'popular':
      flat('popular', { tex: 'revoque', color: rng.pick(['#c98a6a', '#d8c8a8', '#a9b39a']) }, { tex: 'revoque', color: mix(color, '#f0e6d0', 0.3) });
      popularFront(f, color, tradesOf(look));
      break;
    default:
      depotRoof(ctx, f.x, top, f.w, depth, rng);
      depotFront(f, DEPOTS[look % DEPOTS.length]);
  }
  finish(f, depth);
}

// ───────────────────────────── Tiendas ─────────────────────────────

interface Trade { wall: string; cloth: string; board: string; ink: string; roof: 'azotea' | 'teja' | 'zinc'; floor?: string }
/** Los mismos nombres de siempre, en el mismo orden: cada tienda sigue siendo la que era. */
const SMALL: readonly (readonly [string, Trade])[] = [
  ['PAN', { wall: 'mostaza', cloth: '#b5683a', board: '#7a4a2e', ink: '#f6e6c4', roof: 'teja' }],
  ['CAFÉ', { wall: 'crema', cloth: '#5a3f30', board: '#4a3126', ink: '#ecd9b0', roof: 'zinc' }],
  ['JUGOS', { wall: 'limon', cloth: '#5f9a4c', board: '#e6dcc0', ink: '#3f7a3a', roof: 'azotea', floor: '#a9b39a' }],
  ['ROPA', { wall: 'gris', cloth: '#7a5a92', board: '#e6dcc4', ink: '#5b3f78', roof: 'azotea', floor: '#c98a6a' }],
  ['FLORES', { wall: 'turquesa', cloth: '#cf7a2c', board: '#2a2422', ink: '#efbf4a', roof: 'teja' }],
  ['LIBROS', { wall: 'azul', cloth: '#93372f', board: '#25384a', ink: '#ece2c8', roof: 'zinc' }],
];
const BIG: readonly (readonly [string, Trade])[] = [
  ['TEATRO', { wall: 'vino', cloth: '#93372f', board: '#5e1f1f', ink: '#f2c74e', roof: 'zinc' }],
  ['HOTEL', { wall: 'coral', cloth: '#b5683a', board: '#25485e', ink: '#f4ead0', roof: 'teja' }],
  ['BANCO', { wall: 'arena', cloth: '#4b4f52', board: '#2f4a36', ink: '#f0e2b4', roof: 'azotea', floor: '#d8c8a8' }],
];

/** Lo que quedó en una vitrina. */
function goods(ctx: Ctx, name: string, x: number, base: number, w: number, rng: Rng): void {
  if (name === 'ROPA') laundry(ctx, x + 3, base - 13.4, w - 8, rng, 7);
  else if (name === 'FLORES') for (let k = x + 6; k < x + w - 4; k += rng.range(8, 12)) crown(ctx, k, base - 5.4, 4.6, 4, rng.chance(0.4) ? ['#4a2f24', '#7a4a34', '#9c6a48', '#c08a60'] : GREENS[rng.int(4)], rng, 1.4);
  else if (name === 'JUGOS') {
    for (let k = 0; k < w / 3; k++) {
      ctx.fillStyle = rng.pick(['#d8742c', '#c8452f', '#e0b23a', '#7a9a3a']);
      ctx.beginPath();
      ctx.ellipse(x + rng.range(4, w - 4), base - rng.range(3.4, 6.4), 1.9, 1.7, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** Tablero con el nombre, parado en la orilla del techo sobre dos patas de hierro. */
export function board(ctx: Ctx, cx: number, y: number, text: string, tall: number, back: string, ink: string, maxWidth: number, rng: Rng, tilt = 0): void {
  const w = Math.min(maxWidth, 16 + text.length * tall * 0.64);
  for (const s of [-1, 1]) {
    line(ctx, [[cx + s * w * 0.36 - 7, y + 2.6], [cx + s * w * 0.36, y - 2]], 'rgba(14,18,42,0.4)', 2);
    line(ctx, [[cx + s * w * 0.36, y - 5], [cx + s * w * 0.36, y + 1.6]], '#3b3a3a', 2.2);
  }
  sign(ctx, cx - w / 2, y - tall - 2.6, w, tall, text, back, ink, rng, tilt, 0.5);
}

export function tienda(job: Job): void {
  const { ctx, w, h, look, rng } = job;
  const f = frontOf(job);
  const { x, y, base, tall } = f;
  const depth = h - 1;
  const top = y - depth;
  const big = w > 230;
  const [name, t] = big ? BIG[look % BIG.length] : SMALL[look % SMALL.length];
  const color = sunny(t.wall);
  const wall: Matter = { tex: 'revoque', color: mix(color, '#f0e6d0', 0.3) };
  if (t.roof === 'teja') hipRoof(ctx, x, top, f.w, depth, rng);
  else if (t.roof === 'zinc') depotRoof(ctx, x, top, f.w, depth, rng);
  else flatRoof(ctx, x, top, f.w, depth, rng, { kind: big ? 'oficina' : 'popular', floor: { tex: 'revoque', color: t.floor }, wall, edge: big ? 28 : undefined });

  if (name === 'BANCO') bankFront(f);
  else if (big) oldFront(f, color);
  else {
    painted(ctx, x, y, f.w, tall, color, rng);
    const foot = box(x, base - 4, f.w, 4);
    cover(ctx, foot, { tex: 'revoque', color: mix(color, '#4a2f28', 0.52) }, [x, 3]);
    // La puerta sigue del lado de siempre.
    const right = look % 2 === 0;
    const [from, span] = [right ? 6 : 27, w - 33];
    const n = Math.max(2, Math.round(span / 58));
    const shut = rng.int(n);
    for (let i = 0; i < n; i++) {
      const [vx, vw] = [from + (i * span) / n + 1.6, span / n - 3.2];
      if (i === shut) {
        rolled(ctx, vx, base, vw, 15.4, rng.pick(['#8a8d86', '#9a7a58', '#6f8a70']), rng, rng.chance(0.5) ? 0.4 : 0, 0.7, 6, 3.4);
      } else {
        showcase(ctx, vx, base, vw, 15.4, rng);
        goods(ctx, name, vx, base, vw, rng);
      }
    }
    const dx = right ? w - 22.6 : 8.6;
    gate(ctx, dx, base - 18.4, 13.6, 18.4, '#6b4a34', rng, rng.chance(0.4));
    if (rng.chance(0.5)) planks(ctx, dx, base - 16, 13.6, 12, rng, 2);
    else searched(ctx, dx + 6.8, base - 9.4, 3.8, rng);
    notice(ctx, right ? dx + 17 : dx - 3.6, base - 10, rng);
    // Un toldo por vitrina: así alguno puede estar vencido.
    for (let i = 0; i < n; i++) awning(ctx, from + (i * span) / n + 0.6, y + 2.6, span / n - 1.2, 8, t.cloth, rng, true);
    coping(ctx, x, y, f.w, 2.6);
  }
  finish(f, depth);
  board(ctx, w / 2, y, name, big ? 24 : 18, t.board, t.ink, w - 20, rng, rng.range(-0.012, 0.012));
}

// ───────────────────────────── Casas ─────────────────────────────

/** Alto del muro y de la cumbrera sobre él. Suman 28, como en la casa de cartón: lo que ganó el muro lo perdió el techo, que quedó más tendido. */
export const HOUSE = { wall: 22, peak: 6 };
const HOUSES = [['crema', '#7a4a34'], ['cielo', '#3f5a72'], ['salmon', '#4f6a58'], ['lila', '#8a6a42']] as const;

export function casa({ ctx, w, h, look, rng }: Job): void {
  const { wall, peak } = HOUSE;
  const [x, bw, base, eave] = [4, w - 8, h - 1, h - 1 - wall];
  const ridge = h / 2 - wall - peak;
  const [paint, wood] = HOUSES[look % HOUSES.length];
  const color = sunny(paint, 0.16);
  // Muro, metido bajo el alero.
  painted(ctx, x, eave, bw, wall, color, rng);
  const foot = box(x, base - wall * 0.3, bw, wall * 0.3);
  cover(ctx, foot, { tex: 'revoque', color: mix(color, '#4a2f28', 0.55) }, [x, 3]);
  const doorAt = w * (look % 2 === 0 ? 0.3 : 0.62);
  const dh = Math.min(20, wall - 1.4);
  gate(ctx, doorAt - 1, base - dh, 12, dh, wood, rng, rng.chance(0.3));
  if (rng.chance(0.6)) planks(ctx, doorAt - 1, base - dh + 1.4, 12, dh - 3, rng, 2);
  const ph = Math.min(11, wall - 7.4);
  for (const u of [0.1, 0.46, 0.79]) {
    const px = w * u;
    if (Math.abs(px + 9 - doorAt - 5) < 19) continue;
    window_(ctx, px, eave + wall * 0.3, 19, ph, rng, { frame: '#efe7d2', bars: rng.chance(0.7) ? '#2f2c2c' : null });
  }
  const written = wall > 18 && rng.chance(0.6);
  if (written) {
    // En el paño libre que queda entre dos ventanas, a su medida.
    const word = rng.pick(['VACÍO', 'AYUDA', 'S.O.S.', 'NO ABRIR']);
    const [gx, gap] = look % 2 === 0 ? [w * 0.68, 38] : [w * 0.334, 43];
    graffiti(ctx, gx, base - wall * 0.24, Math.min(7, (gap - 5) / (word.length * 0.74)), rng, word);
  }
  finish({ ctx, x, y: eave, w: bw, tall: wall, base, rng }, 0, 0.8, written || wall < 18 ? 0 : 1);

  // Techo de teja a dos aguas: la de atrás, al sol, y la del frente, a media sombra.
  const back = soft([[0.6, -wall], [w - 0.6, -wall], [w - 0.6, ridge], [0.6, ridge]], [3.4, 3.4, 0, 0]);
  const front = soft([[0.6, ridge], [w - 0.6, ridge], [w - 0.4, eave + 2.4], [0.4, eave + 2.4]], [0, 0, 2.6, 2.6]);
  for (const [p, shade] of [[back, 'rgba(255,238,200,0.14)'], [front, 'rgba(14,16,40,0.16)']] as const) {
    cover(ctx, p, { tex: 'teja', color: look % 3 === 1 ? '#d8c4b4' : undefined }, [rng.range(0, 90), rng.range(0, 90)]);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 1.2);
    ctx.fill(p);
    ctx.restore();
    tint(ctx, p, shade);
    outline(ctx, p);
  }
  fade(ctx, 1, eave - 5, w - 2, 6.4, 'rgba(14,16,40,0)', 'rgba(14,16,40,0.3)');
  line(ctx, [[0.8, ridge], [w - 0.8, ridge]], '#6b3d2a', 4.4);
  line(ctx, [[0.8, ridge - 1.3], [w - 0.8, ridge - 1.3]], 'rgba(255,226,186,0.45)', 1.1);
  // Tejas que faltan: asoma el entablado.
  for (let i = 1 + rng.int(2); i > 0; i--) {
    const [hx, hy] = [w * rng.range(0.16, 0.84), (rng.chance(0.4) ? -wall + 22 : ridge + 26) + rng.range(0, 34)];
    const hole = soft([[hx - 11, hy - 5], [hx + 3, hy - 9], [hx + 12, hy + 1], [hx + 4, hy + 8], [hx - 9, hy + 6]], 3);
    tint(ctx, hole, '#1d1614');
    for (const k of [-6, 1, 8]) line(ctx, [[hx + k, hy - 6], [hx + k - 2, hy + 6]], '#5a4231', 1.7);
    outline(ctx, hole, 0.8);
  }
  for (let i = 0; i < 7; i++) stone(ctx, w * rng.range(0.06, 0.94), -wall + (eave + wall) * rng.range(0.1, 0.94), rng.range(0.9, 2), rng, '#a4583a');
  // El tanque o la chimenea, del lado contrario al de la casa vecina.
  const at = w * (look % 4 < 2 ? 0.72 : 0.18);
  if (look % 3 === 0) cistern(ctx, at + 6, ridge - 14, 6.6, 10, look % 2 ? '#26282a' : '#2f5f8e');
  else {
    // Chimenea de ladrillo, con su boca tiznada.
    lump(ctx, at, ridge - 26, 14, 11, 11, { tex: 'ladrillo' });
    tint(ctx, slab(at + 3, ridge - 23.4, 8, 5.6, 1.4), '#15100f');
  }
}
