/** Edificios del centro: almacenes viejos, oficinas, torres de vidrio y comercio popular, con sus locales saqueados y techos llenos de cosas. */
import type { Rng } from '../../core/rng';
import { mix } from '../color';
import { blockText } from '../font';
import { pill } from '../shapes';
import { paper } from './colors';
import { NORMAL_RISE, type Work } from './work';
import { arch, ledge } from './square';
import { laundry } from './hillside';
import { room } from './apartments';
import { scrawl, searched } from './murals';
import {
  area, blood, box, bullets, cistern, cover, fade, fracture, gate, grime, line, type Matter, nip, outline, pane, shutter, sign, slab, soft, soot, stone,
  tin, tint, under,
} from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;
type Data = Readonly<Record<string, string>>;

/** Alto de un piso y de la planta baja. */
export const STORY = 19;
export const SHOP = 29;

/** Pintura de fachada: el color pedido, tostado por el sol pero todavía vivo. */
export const sunny = (name: string, k = 0.2): string => mix(paper(name, 'crema'), '#b3a288', k);

/** Pared pintada: pañete, desconchones y mugre. */
export function painted(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, rng: Rng, wear = 1.1): Path2D {
  const p = box(x, y, w, h);
  cover(ctx, p, { tex: 'revoque', color }, [rng.range(0, 90), rng.range(0, 90)]);
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], wear);
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  tint(ctx, p, 'rgba(20,18,40,0.12)');
  return p;
}

// ───────────────────────────── Techos ─────────────────────────────

/** Bulto cuadrado sobre un techo: tapa, frente y sombra larga hacia la izquierda. */
export function lump(ctx: Ctx, x: number, y: number, w: number, d: number, tall: number, m: Matter): void {
  const s = tall * 0.95;
  const r = Math.min(3, 0.26 * Math.min(w, d));
  tint(ctx, soft([[x, y], [x - s, y + s * 0.8], [x - s, y + d + tall + s * 0.5], [x + w - s, y + d + tall + s * 0.5], [x + w, y + d + tall], [x + w, y]], r), 'rgba(14,18,42,0.42)');
  // El cuerpo entero va debajo: así la tapa puede tener las puntas redondas y el frente la sigue.
  const front = slab(x, y, w, d + tall, r);
  cover(ctx, front, m, [x, y]);
  tint(ctx, front, 'rgba(18,16,36,0.34)');
  outline(ctx, front, 0.7);
  const top = slab(x, y, w, d, r);
  cover(ctx, top, m, [y, x]);
  tint(ctx, top, 'rgba(255,244,218,0.16)');
  outline(ctx, top, 0.7);
}

function chiller(ctx: Ctx, x: number, y: number, rng: Rng): void {
  const [w, d] = [rng.range(24, 32), rng.range(17, 22)];
  lump(ctx, x - w / 2, y - d / 2 - 6, w, d, 12, { tex: 'revoque', color: rng.pick(['#c3c6bf', '#aab0ad', '#b9b19e']) });
  for (let i = 0; i < 6; i++) line(ctx, [[x - w / 2 + 2, y + d / 2 - 4 + i * 1.8], [x + w / 2 - 2, y + d / 2 - 4 + i * 1.8]], 'rgba(20,20,24,0.4)', 0.7);
  const r = d * 0.36;
  ctx.fillStyle = '#23262a';
  ctx.beginPath();
  ctx.ellipse(x, y - 6, r, r * 0.86, 0, 0, 7);
  ctx.fill();
  for (let i = 0; i < 4; i++) line(ctx, [[x, y - 6], [x + Math.cos(i * 1.57 + 0.4) * r * 0.9, y - 6 + Math.sin(i * 1.57 + 0.4) * r * 0.76]], '#7c8285', 2.2);
  ctx.strokeStyle = 'rgba(190,196,194,0.6)';
  ctx.lineWidth = 0.7;
  for (const k of [0.45, 0.75, 1]) { ctx.beginPath(); ctx.ellipse(x, y - 6, r * k, r * k * 0.86, 0, 0, 7); ctx.stroke(); }
}

function duct(ctx: Ctx, x: number, y: number, rng: Rng): void {
  const m: Matter = { tex: 'revoque', color: '#b4bab8' };
  lump(ctx, x - 24, y - 10, 46, 9, 7, m);
  lump(ctx, x + 12, y - 1, 10, rng.range(10, 18), 7, m);
  for (let k = 0; k < 5; k++) line(ctx, [[x - 20 + k * 9, y - 10], [x - 20 + k * 9, y + 6]], 'rgba(40,44,48,0.5)', 0.8);
}

/** Claraboya: caseta baja de vidrio, con varios paños rotos. */
function skylight(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng): void {
  lump(ctx, x - w / 2, y - d / 2, w, d, 7, { tex: 'concreto' });
  const [cols, rows] = [Math.max(2, Math.round(w / 13)), Math.max(1, Math.round(d / 13))];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const [px, py, pw, ph] = [x - w / 2 + 2 + (i * (w - 4)) / cols, y - d / 2 + 2 + (j * (d - 4)) / rows, (w - 4) / cols - 1.2, (d - 4) / rows - 1.2];
    const broken = rng.chance(0.32);
    ctx.fillStyle = broken ? '#14161a' : '#56788a';
    pill(ctx, px, py, pw, ph, 1.4);
    if (!broken) {
      ctx.fillStyle = 'rgba(232,244,248,0.42)';
      ctx.beginPath();
      ctx.moveTo(px + pw * 0.5, py); ctx.lineTo(px + pw * 0.85, py); ctx.lineTo(px + pw * 0.4, py + ph); ctx.lineTo(px + pw * 0.05, py + ph);
      ctx.fill();
    }
  }
}

/** Tapete de basura y colchones: alguien vivió aquí arriba. */
function camp(ctx: Ctx, x: number, y: number, rng: Rng): void {
  const p = soft([[x - 27, y - 15], [x + 20, y - 19], [x + 28, y + 9], [x - 22, y + 14]], 5);
  ctx.save();
  ctx.translate(-9, 9);
  tint(ctx, p, 'rgba(14,18,42,0.42)');
  ctx.restore();
  cover(ctx, p, { tex: 'lona', color: rng.pick(['#4b86b4', '#c98a3a', '#5f9a62', '#b9564a']) }, [x, y]);
  line(ctx, [[x - 24.6, y - 13.9], [x + 25.6, y + 8]], 'rgba(255,250,232,0.34)', 1.4);
  line(ctx, [[x + 18, y - 17.4], [x - 20, y + 12.4]], 'rgba(20,18,36,0.24)', 1.4);
  outline(ctx, p, 0.8);
  const bed = slab(x + 26, y - 4, 14, 24, 2.6);
  cover(ctx, bed, { tex: 'lona', color: '#c4b698' }, [y, x]);
  outline(ctx, bed, 0.6);
}

/** Azotea plana con su antepecho y todo lo que cabe encima, repartido para que nada se monte. */
export function flatRoof(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng, look: { floor: Matter; wall: Matter; kind: 'oficina' | 'popular' | 'vidrio'; keep?: readonly [x: number, y: number, r: number]; edge?: number }): void {
  const p = box(x, y, w, d);
  cover(ctx, p, look.floor, [rng.range(0, 90), rng.range(0, 90)]);
  ctx.save();
  ctx.clip(p);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 1.3);
  ctx.fillRect(x, y, w, d);
  ctx.restore();
  tint(ctx, p, 'rgba(255,240,206,0.12)');
  // Juntas del manto y parches de brea.
  for (let k = y + rng.range(14, 26); k < y + d - 6; k += rng.range(22, 34)) line(ctx, [[x + 4, k], [x + w - 4, k + rng.range(-1, 1)]], 'rgba(40,34,34,0.22)', 1.2);
  for (let i = 0; i < (w * d) / 9000; i++) tint(ctx, slab(x + rng.range(6, w - 40), y + rng.range(10, d - 22), rng.range(14, 34), rng.range(8, 16), 3), 'rgba(30,28,32,0.3)');
  const [cols, rows] = [Math.max(1, Math.floor((w - 14) / 60)), Math.max(1, Math.floor((d - 14) / 52))];
  // Lo que se apartan los trastos del antepecho de los lados.
  const edge = look.edge ?? 14;
  const spots: [number, number][] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) spots.push([x + edge + ((i + 0.5) * (w - edge * 2)) / cols, y + 14 + ((j + 0.45) * (d - 18)) / rows + (i % 2 ? 6 : -4) + rng.range(-5, 5)]);
  spots.sort(() => rng.next() - 0.5);
  const list = look.kind === 'vidrio' ? ['aire', 'aire', 'ducto', 'cuarto', 'aire'] : look.kind === 'oficina' ? ['aire', 'cuarto', 'tanques', 'claraboya', 'ducto', 'campo'] : ['tanques', 'lamina', 'ropa', 'campo', 'aire', 'claraboya'];
  spots.forEach(([cx, cy], i) => {
    if (i > 1 && rng.chance(0.3)) return;
    const sx = cx + rng.range(-11, 11);
    if (look.keep && Math.hypot(sx - look.keep[0], cy - look.keep[1]) < look.keep[2]) return;
    // Un solo cuarto por azotea: el segundo se vuelve ducto.
    const thing = list[i % list.length] === 'cuarto' && i >= list.length ? 'ducto' : list[i % list.length];
    if (thing === 'aire') chiller(ctx, sx, cy, rng);
    else if (thing === 'ducto') duct(ctx, sx, cy, rng);
    else if (thing === 'claraboya') skylight(ctx, sx, cy, 44, 26, rng);
    else if (thing === 'cuarto') room(ctx, sx - 22, cy - 20, 44, 20, 20, rng);
    else if (thing === 'campo') camp(ctx, sx, cy, rng);
    else if (thing === 'tanques') for (let k = 0; k < 2 + rng.int(2); k++) cistern(ctx, sx - 16 + k * 15, cy + 9, 6.6, 10, rng.chance(0.4) ? '#26282a' : '#2f5f8e');
    else if (thing === 'ropa') {
      for (const k of [sx - 24, sx + 24]) line(ctx, [[k, cy + 9], [k, cy - 3]], '#5a4634', 1.2);
      fade(ctx, sx - 32, cy + 8, 48, 5, 'rgba(14,18,42,0.34)', 'rgba(14,18,42,0)');
      laundry(ctx, sx - 24, cy - 3, 48, rng, 9);
    } else {
      const sheet = slab(sx - 25, cy - 18, 50, 26, 2.2);
      tint(ctx, slab(sx - 36, cy - 6, 50, 28, 2.2), 'rgba(14,18,42,0.4)');
      for (const k of [sx - 22, sx + 22]) line(ctx, [[k, cy + 8], [k, cy + 18]], '#4f3f31', 2);
      tin(ctx, sheet, [sx - 25, cy - 18, 50, 26], rng, { color: rng.chance(0.4) ? '#a9c6cc' : undefined });
      outline(ctx, sheet, 0.8);
    }
  });
  for (let i = 0; i < w / 40; i++) stone(ctx, x + rng.range(8, w - 8), y + rng.range(12, d - 6), rng.range(1, 2.4), rng, rng.chance(0.4) ? '#a4583a' : '#938a7b');
  if (rng.chance(0.5)) blood(ctx, x + w * rng.range(0.2, 0.8), y + d * rng.range(0.4, 0.9), 6, rng);
  // Antepecho: el de atrás da sombra hacia adentro, y el del lado del sol también.
  fade(ctx, x, y + 6, w, 9, 'rgba(14,18,42,0.52)', 'rgba(14,18,42,0)');
  fade(ctx, x + w - 22, y + 6, 17, d - 6, 'rgba(14,18,42,0.44)', 'rgba(14,18,42,0)', 'left');
  for (const [k, kw] of [[x, 5], [x + w - 5, 5]] as const) { cover(ctx, box(k, y, kw, d), look.wall, [k, y]); outline(ctx, box(k, y, kw, d), 0.6); }
  cover(ctx, box(x, y, w, 6), look.wall, [y, x]);
  tint(ctx, box(x, y, w, 6), 'rgba(255,244,218,0.14)');
  outline(ctx, box(x, y, w, 6), 0.6);
  outline(ctx, p);
}

/** Techo de teja a cuatro aguas con una claraboya al centro. */
export function hipRoof(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng, glass = true): void {
  const p = box(x, y, w, d);
  cover(ctx, p, { tex: 'teja' }, [rng.range(0, 90), rng.range(0, 90)]);
  ctx.save();
  ctx.clip(p);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 1.4);
  ctx.fillRect(x, y, w, d);
  ctx.restore();
  const inset = Math.min(w, d) * 0.42;
  const wide = w >= d;
  const [a, b]: [[number, number], [number, number]] = wide ? [[x + inset, y + d / 2], [x + w - inset, y + d / 2]] : [[x + w / 2, y + inset], [x + w / 2, y + d - inset]];
  const [tl, tr, br, bl]: [number, number][] = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  tint(ctx, area([tl, wide ? a : a, wide ? a : b, bl]), 'rgba(14,16,40,0.4)');
  tint(ctx, area([tr, wide ? b : a, wide ? b : b, br]), 'rgba(255,236,196,0.22)');
  tint(ctx, area(wide ? [bl, a, b, br] : [bl, b, br]), 'rgba(14,16,40,0.14)');
  for (const q of wide ? [[tl, a], [bl, a], [tr, b], [br, b], [a, b]] : [[tl, a], [tr, a], [bl, b], [br, b], [a, b]]) line(ctx, q, '#6b3d2a', 3.2);
  // Tejas caídas: se ve el entablado.
  for (let i = 0; i < 1 + rng.int(2); i++) {
    const [hx, hy] = [x + w * rng.range(0.2, 0.8), y + d * rng.range(0.2, 0.8)];
    const hole = soft([[hx - 11, hy - 5], [hx + 3, hy - 9], [hx + 13, hy + 1], [hx + 5, hy + 9], [hx - 9, hy + 6]], 3);
    tint(ctx, hole, '#1d1614');
    for (const k of [-6, 1, 8]) line(ctx, [[hx + k, hy - 6], [hx + k - 2, hy + 6]], '#5a4231', 1.8);
    outline(ctx, hole, 0.8);
  }
  if (glass && d > 80 && w > 100) skylight(ctx, x + w / 2, y + d / 2, Math.min(70, w * 0.32), 30, rng);
  outline(ctx, p);
}

// ───────────────────────────── Locales ─────────────────────────────

const TRADES = [['ROPA', '#b9403a'], ['CELULARES', '#2f6f9a'], ['RELOJERÍA', '#3f5a45'], ['JUGOS', '#d08a2a'], ['BOLSOS', '#7a4a78'], ['JUGUETES', '#c9a02c'], ['TELAS', '#4a8a84'], ['HERRAJES', '#4b4f52'], ['TINTO', '#7a4a2e'],
  ['DISCOS', '#34383e'], ['PERFUMES', '#a8527a'], ['LOTERÍA', '#4f8a4a'], ['CORREO', '#c0803a']] as const;

/** Toldo de lona a la calle: a rayas o liso, a veces rajado o descolgado de una punta. */
export function awning(ctx: Ctx, x: number, y: number, w: number, reach: number, color: string, rng: Rng, striped = rng.chance(0.5)): void {
  const droop = rng.chance(0.24) ? rng.range(4, 9) : 0;
  const p = soft([[x + 1, y], [x + w - 1, y], [x + w + 2, y + reach + droop], [x - 2, y + reach]], [1.4, 1.4, 2.6, 2.6]);
  fade(ctx, x - 3, y + reach - 1, w + 6, 9, 'rgba(12,10,24,0.55)', 'rgba(12,10,24,0)');
  cover(ctx, p, { tex: 'lona', color }, [x, y]);
  ctx.save();
  ctx.clip(p);
  if (striped) for (let k = x - 2; k < x + w + 4; k += 11) tint(ctx, area([[k, y - 1], [k + 5.5, y - 1], [k + 5.5, y + reach + 12], [k, y + reach + 12]]), 'rgba(240,232,212,0.72)');
  fade(ctx, x - 3, y, w + 6, reach, 'rgba(255,246,220,0.2)', 'rgba(20,16,34,0.26)');
  if (rng.chance(0.4)) { const tx = x + w * rng.range(0.2, 0.7); tint(ctx, area([[tx, y + 2], [tx + 8, y + 5], [tx + 5, y + reach + 1], [tx - 3, y + reach * 0.6]]), '#1a1513'); }
  ctx.restore();
  ctx.fillStyle = mix(color, '#17110f', 0.2);
  for (let k = x - 2; k < x + w; k += 6) { ctx.beginPath(); ctx.ellipse(k + 3, y + reach + (droop * (k - x)) / w, 3, 2.6, 0, 0, Math.PI); ctx.fill(); }
  outline(ctx, p, 0.8);
}

/** Vitrina grande: el marco, los vidrios rotos y las repisas vacías al fondo. */
export function showcase(ctx: Ctx, x: number, base: number, w: number, tall: number, rng: Rng): void {
  const y = base - tall;
  ctx.fillStyle = '#171315';
  ctx.fillRect(x, y, w, tall);
  fade(ctx, x, y, w, tall, 'rgba(84,72,58,0.12)', 'rgba(98,82,62,0.42)');
  for (const k of [0.42, 0.68]) if (rng.chance(0.8)) line(ctx, [[x + 3, y + tall * k], [x + w - 3, y + tall * k + rng.range(-1.6, 1.6)]], '#5b4a38', 1.6);
  for (let i = 0; i < w / 7; i++) {
    ctx.fillStyle = rng.pick(['#8a4a3c', '#4d6a7c', '#a88a4c', '#6c7450', '#8a7c68']);
    ctx.fillRect(x + rng.range(2, w - 5), y + tall * rng.range(0.6, 0.86), rng.range(2, 5), rng.range(1.6, 3.4));
  }
  const n = Math.max(1, Math.round(w / 19));
  for (let i = 0; i < n; i++) {
    const [gx, gw] = [x + (i * w) / n, w / n];
    if (rng.chance(0.3)) {
      ctx.fillStyle = 'rgba(126,166,180,0.42)';
      ctx.fillRect(gx, y, gw, tall - 2);
      ctx.fillStyle = 'rgba(236,246,248,0.34)';
      ctx.beginPath();
      ctx.moveTo(gx + gw * 0.5, y); ctx.lineTo(gx + gw * 0.8, y); ctx.lineTo(gx + gw * 0.36, base - 2); ctx.lineTo(gx + gw * 0.06, base - 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(158,192,202,0.7)';
      for (let k = 0; k < 6; k++) {
        const low = k % 2 === 0;
        const t = rng.range(0, 0.8);
        ctx.beginPath();
        ctx.moveTo(gx + gw * t, low ? base - 2 : y);
        ctx.lineTo(gx + gw * Math.min(1, t + rng.range(0.14, 0.34)), low ? base - 2 : y);
        ctx.lineTo(gx + gw * (t + 0.1), low ? base - 2 - tall * rng.range(0.14, 0.46) : y + tall * rng.range(0.1, 0.34));
        ctx.fill();
      }
    }
    line(ctx, [[gx, y], [gx, base]], '#8d8a80', 1.3);
  }
  ctx.fillStyle = '#7b7264';
  ctx.fillRect(x - 0.6, base - 2.6, w + 1.2, 2.6);
  under(ctx, x, y, w, 5, 0.6);
  outline(ctx, box(x, y, w, tall), 0.8);
}

/** Planta baja: locales, puerta del edificio, avisos y toldos. */
function shops(ctx: Ctx, x: number, base: number, w: number, tall: number, rng: Rng, look: { wall: Matter; names?: string; awnings?: number; door?: boolean }): void {
  const p = box(x, base - tall, w, tall);
  cover(ctx, p, look.wall, [rng.range(0, 90), 7]);
  tint(ctx, p, 'rgba(18,16,36,0.26)');
  const door = look.door !== false && w > 120;
  const n = Math.max(1, Math.round((w - (door ? 20 : 6)) / 54));
  const step = (w - (door ? 22 : 6)) / n;
  const entry = door ? rng.int(n) : -1;
  // `avisos=PAN+TINTO`: los nombres de los locales, si importan.
  const trades: (readonly [string, string])[] = look.names ? look.names.split('+').map((t, i): [string, string] => [t, TRADES[(i * 5 + t.length) % TRADES.length][1]]) : [...TRADES];
  let cx = x + 3;
  for (let i = 0; i < n; i++) {
    if (i === entry) {
      gate(ctx, cx + 2, base - 20, 13, 20, '#59493c', rng, rng.chance(0.5));
      if (rng.chance(0.6)) searched(ctx, cx + 8.4, base - 11, 3.6, rng);
      cx += 18;
    }
    const sw = step - 5;
    const kind = rng.next();
    if (kind < 0.44) {
      shutter(ctx, cx + 1, base - 18, sw, 18, rng.pick(['#8a8d86', '#5f8290', '#9a7a58', '#6f8a70', '#a0604e']), rng, kind < 0.16 ? rng.range(0.25, 0.7) : 0);
      if (rng.chance(0.42)) scrawl(ctx, cx + sw / 2, base - 5, 6, rng, rng.pick(['VACÍO', 'AYUDA', 'S.O.S.', 'CORRAN']));
    } else showcase(ctx, cx + 1, base, sw, 18, rng);
    const [text, back] = look.names ? trades[i % trades.length] : trades.splice(rng.int(trades.length), 1)[0];
    if (rng.chance(look.awnings ?? 0.45)) awning(ctx, cx, base - tall + 8, sw + 2, 9, mix(back, '#d8c9a8', 0.16), rng);
    if (rng.chance(0.9)) sign(ctx, cx + 1, base - tall - 0.6, sw, 8.4, text, back, '#f3ead2', rng, rng.chance(0.16) ? 0.045 : 0, 0.5);
    cx += step;
  }
  grime(ctx, x, base - tall, w, tall, rng, 0.7);
  outline(ctx, p, 0.6);
}

// ───────────────────────────── Fachadas ─────────────────────────────

/** Aire acondicionado de ventana, con su chorreón. */
function cooler(ctx: Ctx, x: number, y: number): void {
  const p = slab(x, y, 8, 5, 1.2);
  fade(ctx, x + 2, y + 5, 2.6, 13, 'rgba(24,18,14,0.5)', 'rgba(24,18,14,0)');
  cover(ctx, p, { tex: 'revoque', color: '#c9c6ba' });
  for (let k = 1; k < 5; k++) line(ctx, [[x + 1, y + k], [x + 7, y + k]], 'rgba(30,30,34,0.35)', 0.4);
  outline(ctx, p, 0.5);
}

interface Face { x: number; y: number; w: number; tall: number; base: number; floors: number; color: string; o: Data; rng: Rng }

/** Torre de vidrio: paños con el reflejo del cielo, muchos reventados. */
function glassFace(ctx: Ctx, { x, y, w, tall, base, rng }: Face): void {
  const p = box(x, y, w, tall);
  const top = base - SHOP;
  fade(ctx, x, y, w, tall, '#6f9db0', '#31505f');
  const [cols, rows] = [Math.round((w - 12) / 14), Math.round((top - y - 14) / 9.5)];
  const [pw, ph] = [(w - 12) / cols, (top - y - 14) / rows];
  const fire = { c: rng.int(cols), r: Math.floor(rows * rng.range(0.3, 0.7)) };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [px, py] = [x + 6 + c * pw, y + 14 + r * ph];
    const burnt = Math.abs(c - fire.c) <= 1 && Math.abs(r - fire.r) <= 1;
    const roll = rng.next();
    ctx.fillStyle = burnt || roll < 0.13 ? '#12161a' : roll < 0.18 ? '#8f7a5a' : mix(mix('#7fb0c4', '#2b4656', (r / rows) * 0.8 + 0.1), rng.chance(0.5) ? '#dff0f2' : '#152832', rng.range(0, 0.2));
    pill(ctx, px + 0.7, py + 0.7, pw - 1.4, ph - 1.4, 1.3);
    if (roll < 0.13 && !burnt) {
      ctx.fillStyle = 'rgba(170,206,216,0.75)';
      for (let k = 0; k < 3; k++) { const t = rng.range(0, 0.7); ctx.beginPath(); ctx.moveTo(px + pw * t, py + ph - 0.8); ctx.lineTo(px + pw * (t + 0.26), py + ph - 0.8); ctx.lineTo(px + pw * (t + 0.1), py + ph * rng.range(0.3, 0.7)); ctx.fill(); }
    }
  }
  ctx.save();
  ctx.clip(p);
  // Reflejo de una nube, en diagonal.
  for (const [u, k, a] of [[0.1, 0.24, 0.2], [0.46, 0.08, 0.16], [0.66, 0.16, 0.13]] as const) tint(ctx, area([[x + w * (u + 0.4), y], [x + w * (u + 0.4 + k), y], [x + w * (u + k), base], [x + w * u, base]]), `rgba(240,250,252,${a})`);
  ctx.restore();
  soot(ctx, x + 6 + (fire.c + 0.5) * pw, y + 14 + fire.r * ph, 34, 46, 0.8);
  const frame: Matter = { tex: 'concreto', color: '#e2ddd0' };
  for (const [k, kw] of [[x, 6], [x + w - 6, 6]] as const) { cover(ctx, box(k, y, kw, tall), frame, [k, y]); outline(ctx, box(k, y, kw, tall), 0.6); }
  cover(ctx, box(x, y, w, 13), frame, [x, y]);
  tint(ctx, box(x, y, w, 13), 'rgba(18,16,36,0.1)');
  outline(ctx, box(x, y, w, 13), 0.7);
}

/** Almacén de los años veinte: pilastras, cornisas, ventanas altas con postigos y balcones de hierro. */
function oldFace(ctx: Ctx, { x, y, w, tall, base, floors, color, rng }: Face): void {
  painted(ctx, x, y, w, tall, color, rng);
  const top = base - SHOP;
  const bays = Math.max(2, Math.round(w / 34));
  const step = w / bays;
  const trim: Matter = { tex: 'revoque', color: mix(color, '#f6ecd4', 0.62) };
  const wood = rng.pick(['#3f6a55', '#6a3f2e', '#3f5a78', '#7a5a34']);
  for (let b = 0; b <= bays; b++) {
    const px = Math.min(x + w - 6, Math.max(x, x + b * step - 3));
    const q = box(px, y + 8, 6, top - y - 8);
    cover(ctx, q, trim, [b * 9, 1]);
    fade(ctx, px - 3, y + 8, 4, top - y - 8, 'rgba(18,16,36,0)', 'rgba(18,16,36,0.26)', 'right');
    outline(ctx, q, 0.5, 'rgba(40,30,24,0.6)');
  }
  for (let f = 0; f < floors; f++) {
    const fy = top - f * STORY;
    if (fy - STORY < y + 2) break;
    for (let b = 0; b < bays; b++) {
      const cx = x + (b + 0.5) * step;
      const [ww, wh] = [Math.min(12, step * 0.36), 13.5];
      const round = f === floors - 1;
      const p = round ? arch(cx - ww / 2, fy - 2, ww, wh) : slab(cx - ww / 2, fy - 2 - wh, ww, wh, 1.4);
      const frame = round ? arch(cx - ww / 2 - 2, fy - 2, ww + 4, wh + 2) : slab(cx - ww / 2 - 2, fy - wh - 4, ww + 4, wh + 2, 1.8);
      cover(ctx, frame, trim, [b, f]);
      outline(ctx, frame, 0.5, 'rgba(40,30,24,0.6)');
      const roll = rng.next();
      tint(ctx, p, roll < 0.5 ? '#14110f' : '#42606c');
      if (roll >= 0.5) { ctx.save(); ctx.clip(p); fade(ctx, cx - ww / 2, fy - wh - 2, ww, wh, 'rgba(190,220,226,0.5)', 'rgba(190,220,226,0)'); ctx.restore(); }
      outline(ctx, p, 0.6);
      line(ctx, [[cx, fy - wh - 2], [cx, fy - 2]], trim.color ?? '#e8dcc0', 0.9);
      // Postigos: abiertos, uno caído o ninguno.
      for (const s of [-1, 1]) if (rng.chance(0.72)) {
        const q = slab(s < 0 ? cx - ww / 2 - 6.4 : cx + ww / 2 + 2, fy - wh - 1.4, 4.4, wh, 1);
        cover(ctx, q, { tex: 'revoque', color: wood }, [cx, fy]);
        for (let k = 2; k < wh; k += 2) line(ctx, [[(s < 0 ? cx - ww / 2 - 6 : cx + ww / 2 + 2.4), fy - wh - 1.4 + k], [(s < 0 ? cx - ww / 2 - 2.4 : cx + ww / 2 + 6), fy - wh - 1.4 + k]], 'rgba(12,10,14,0.4)', 0.5);
        outline(ctx, q, 0.5);
      }
      if (f === 0 && step > 24) {
        const [bx, bw] = [cx - step * 0.38, step * 0.76];
        fade(ctx, bx, fy + 1, bw, 6, 'rgba(12,9,20,0.5)', 'rgba(12,9,20,0)');
        cover(ctx, box(bx, fy - 1.6, bw, 3), trim, [b, 9]);
        outline(ctx, box(bx, fy - 1.6, bw, 3), 0.5);
        ctx.strokeStyle = '#211d1e';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (let k = bx + 0.8; k <= bx + bw; k += 2.6) { ctx.moveTo(k, fy - 9.6); ctx.lineTo(k, fy - 1.6); }
        ctx.stroke();
        line(ctx, [[bx, fy - 9.6], [bx + bw, fy - 9.6]], '#211d1e', 1.2);
      }
    }
    if (f > 0) ledge(ctx, x, fy, w, 2.6);
  }
  ledge(ctx, x - 1, y, w + 2, 6);
  for (let k = x + 4; k < x + w - 4; k += 6) { ctx.fillStyle = 'rgba(40,30,24,0.4)'; ctx.fillRect(k, y + 6.4, 2.4, 2.6); }
  ledge(ctx, x, top - 1, w, 3);
}

/** Oficinas de los setenta: franjas de ventana, antepechos de color y parales de concreto. */
export function officeFace(ctx: Ctx, { x, y, w, tall, base, floors, color, rng }: Face): void {
  const top = base - SHOP;
  const pale: Matter = { tex: 'concreto', color: '#eee6d6' };
  cover(ctx, box(x, y, w, tall), pale, [rng.range(0, 90), 4]);
  tint(ctx, box(x, y, w, tall), 'rgba(18,16,36,0.12)');
  const fire = 1 + rng.int(Math.max(1, floors - 2));
  for (let f = 0; f < floors; f++) {
    const fy = top - f * STORY;
    if (fy - STORY < y) break;
    // Franja de ventanas.
    const n = Math.max(3, Math.round((w - 8) / 11));
    const gw = (w - 8) / n;
    for (let i = 0; i < n; i++) {
      const burnt = f === fire && i < n * 0.5;
      const roll = rng.next();
      pane(ctx, x + 4 + i * gw + 0.5, fy - 17.4, gw - 1, 8.6, rng, { state: burnt ? 'quemada' : roll < 0.3 ? 'rota' : roll < 0.36 ? 'tablas' : roll < 0.52 ? 'cortina' : 'sana', frame: '#9a968a', sill: false });
    }
    const band = box(x, fy - 8, w, 7);
    cover(ctx, band, { tex: 'revoque', color }, [f * 17, 3]);
    line(ctx, [[x, fy - 8], [x + w, fy - 8]], 'rgba(255,248,226,0.45)', 0.9);
    fade(ctx, x, fy - 1, w, 3.4, 'rgba(12,10,24,0.55)', 'rgba(12,10,24,0)');
    outline(ctx, band, 0.5, 'rgba(30,24,22,0.6)');
    if (rng.chance(0.7)) cooler(ctx, x + w * rng.range(0.08, 0.86), fy - 9.6);
  }
  for (let k = 0; k <= Math.max(2, Math.round(w / 62)); k++) {
    const fx = Math.min(x + w - 4, x + (k * (w - 4)) / Math.max(2, Math.round(w / 62)));
    const fin = box(fx, y, 4, top - y);
    cover(ctx, fin, pale, [k * 5, 8]);
    fade(ctx, fx - 4, y, 4, top - y, 'rgba(12,10,24,0)', 'rgba(12,10,24,0.34)', 'right');
    outline(ctx, fin, 0.5);
  }
}

/** Comercio popular: dos tonos de pintura, ventanas dispares, aires, tableros pintados y pendones. */
function popularFace(ctx: Ctx, { x, y, w, tall, base, floors, color, o, rng }: Face): void {
  const top = base - SHOP;
  painted(ctx, x, y, w, tall, color, rng, 1.2);
  const split = rng.range(0.36, 0.62);
  const other = sunny(rng.pick(['crema', 'cielo', 'coral', 'limon', 'turquesa', 'ocre', 'salmon', 'menta'].filter((c) => c !== o.color)), 0.24);
  if (w > 150) { painted(ctx, x + w * split, y, w * (1 - split), tall, other, rng, 1.2); line(ctx, [[x + w * split, y], [x + w * split, base]], 'rgba(20,16,18,0.6)', 1.1); }
  for (let f = 0; f < floors; f++) {
    const fy = top - f * STORY;
    if (fy - STORY < y) break;
    cover(ctx, box(x, fy - 1.6, w, 2.6), { tex: 'concreto' }, [f * 7, 0]);
    fade(ctx, x, fy + 1, w, 3, 'rgba(12,10,24,0.4)', 'rgba(12,10,24,0)');
    for (let cx = x + 5 + rng.range(0, 4); cx < x + w - 18;) {
      const ww = rng.pick([13, 17, 24]);
      if (cx + ww > x + w - 4) break;
      const roll = rng.next();
      if (roll < 0.86) {
        pane(ctx, cx, fy - 14.6, ww, 9.6, rng, { frame: rng.pick(['#e2dccb', '#77786f', '#4b6a78']), bars: rng.chance(0.34) ? '#2f2c2c' : null });
        if (rng.chance(0.26)) cooler(ctx, cx + ww * 0.5, fy - 5.2);
      } else tint(ctx, slab(cx, fy - 15, ww, 12, 2), 'rgba(40,32,28,0.3)');
      cx += ww + rng.range(6, 13);
    }
  }
  for (let i = 0; i < w / 110; i++) {
    // Pendón de tela colgado de una ventana.
    const [px, py] = [x + w * rng.range(0.1, 0.86), y + (top - y) * rng.range(0.2, 0.5)];
    const cloth = soft([[px, py], [px + 13, py + 0.6], [px + 12.4, py + 32], [px + 6, py + 29], [px + 0.6, py + 34]], 1.8);
    cover(ctx, cloth, { tex: 'lona', color: rng.pick(['#c8463c', '#3f86ae', '#e0b23a', '#5f9a5c']) }, [px, py]);
    fade(ctx, px, py, 6, 32, 'rgba(18,16,36,0.3)', 'rgba(18,16,36,0)', 'right', cloth);
    outline(ctx, cloth, 0.6);
  }
  // Tableros pintados directamente en el muro.
  if (floors > 1 && !o.avisos) {
    const list = [['ROPA AL POR MAYOR', '#b23a34', '#f6ecd0'], ['LIQUIDACIÓN TOTAL', '#e0b02e', '#2a1f1a'], ['PROMOCIONES', '#2f6f9a', '#f6ecd0'], ['SOLO HOY', '#3f7a4a', '#f6ecd0'], ['TODO BARATO', '#d06a2c', '#fff2d6']] as const;
    const [text, back, ink] = rng.pick(list);
    const bw = Math.min(w * 0.62, 118);
    sign(ctx, x + (w - bw) * rng.range(0.1, 0.9), top - STORY * (1 + rng.int(Math.max(1, floors - 1))) - 16, bw, 14, text, back, ink, rng, rng.range(-0.02, 0.02), 0.55);
  }
  ledge(ctx, x - 0.6, y, w + 1.2, 3.6);
}

/**
 * Edificio del centro. `estilo` (vidrio, viejo, oficinas o popular), `pisos` sobre los locales, `color` y `letrero`.
 */
export function comercio({ ctx, w, h, o, rng }: Work): void {
  const floors = Number(o.pisos ?? 3);
  const style = o.estilo ?? 'popular';
  const H = Math.min(SHOP + floors * STORY + 8, h * 0.66 + NORMAL_RISE);
  const back = Math.max(0, H - NORMAL_RISE);
  const [x, y, bw] = [1, h - 1 - H, w - 2];
  const depth = h - 1 - back;
  const color = sunny(o.color ?? (style === 'vidrio' ? 'acero' : 'crema'));
  const wall: Matter = { tex: 'revoque', color: mix(color, '#f0e6d0', 0.3) };
  if (style === 'viejo') hipRoof(ctx, x, y - depth, bw, depth, rng);
  else flatRoof(ctx, x, y - depth, bw, depth, rng, {
    kind: style === 'vidrio' ? 'vidrio' : style === 'oficinas' ? 'oficina' : 'popular', wall,
    floor: style === 'vidrio' ? { tex: 'losa', color: '#e4e2da' } : style === 'oficinas' ? { tex: 'losa', color: '#efe6d6' } : { tex: 'revoque', color: rng.pick(['#c98a6a', '#d8c8a8', '#a9b39a']) },
  });
  const face: Face = { x, y, w: bw, tall: H, base: h - 1, floors, color, o, rng };
  (style === 'vidrio' ? glassFace : style === 'viejo' ? oldFace : style === 'oficinas' ? officeFace : popularFace)(ctx, face);
  shops(ctx, x, h - 1, bw, SHOP - 2, rng, { wall: { tex: 'concreto' }, names: o.avisos, awnings: style === 'vidrio' ? 0 : style === 'viejo' ? 0.7 : 0.45 });
  grime(ctx, x, y, bw, H - SHOP, rng, style === 'vidrio' ? 0.5 : 0.85);
  // El nombre del edificio, encima de los locales o en la corona de la torre.
  if (o.letrero) {
    const lw = Math.min(bw - 10, 26 + o.letrero.length * 9.4);
    const back2 = style === 'vidrio' ? '#20343e' : rng.pick(['#8f2f2a', '#25485e', '#2f4a36', '#c08a24', '#5a2f4a']);
    sign(ctx, x + (bw - lw) / 2, style === 'vidrio' ? y + 0.6 : h - 1 - SHOP - 15, lw, style === 'vidrio' ? 12 : 14.5, o.letrero, back2, back2 === '#c08a24' ? '#241a14' : '#f4ead0', rng, 0, 0.4);
  }
  // Letrero vertical en la esquina, con las letras apiladas.
  if (style === 'oficinas' && floors > 5 && (o.letrero ?? '').length < 8) {
    const name = o.letrero ?? '';
    const p = slab(x + bw - 17, y + 16, 12, name.length * 10 + 6, 3);
    cover(ctx, p, { tex: 'revoque', color: '#b23a34' }, [5, 5]);
    [...name].forEach((c, i) => blockText(ctx, c, x + bw - 11, y + 27.5 + i * 10, 8.4, { align: 'center', color: '#f6ecd0' }));
    fade(ctx, x + bw - 22, y + 20, 5, name.length * 10, 'rgba(12,10,24,0)', 'rgba(12,10,24,0.4)', 'right');
    outline(ctx, p, 0.8);
  }
  for (let i = Math.round(bw / 100) + 1; i > 0; i--) bullets(ctx, x + bw * rng.range(0.1, 0.9), y + (H - SHOP) * rng.range(0.2, 0.9), rng.range(18, 44), 6 + rng.int(8), rng);
  if (rng.chance(0.7)) fracture(ctx, x + bw * rng.range(0.1, 0.9), y + 6, (H - SHOP) * 0.6, rng);
  line(ctx, [[x + bw - 0.7, y + 1], [x + bw - 0.7, h - 1]], 'rgba(255,242,214,0.3)', 0.9);
  outline(ctx, box(x, y, bw, H));
  nip(ctx, x, y - depth, bw, depth + H);
}
