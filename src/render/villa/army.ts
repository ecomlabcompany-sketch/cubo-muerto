/** Lo que puso el ejército: muro de paneles, sacos, barreras, torre, carpas y camiones. Y la basura que quedó. */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { mix } from '../color';
import { blockText } from '../font';
import { area, box, bullets, cover, fade, grime, line, outline, slab, soft, stone, tint, under } from './masonry';
import { grain, Mesh, rough, type Skin } from './mesh';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;

/** Saco de arena: tela de costal, panza y la boca cosida. */
export function bag(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng, tone = 0): void {
  const p = new Path2D();
  const k = h * 0.42;
  p.moveTo(x + k, y);
  p.quadraticCurveTo(x + w / 2, y - h * 0.14, x + w - k, y);
  p.quadraticCurveTo(x + w + k * 0.2, y + h * 0.1, x + w, y + h * 0.56);
  p.quadraticCurveTo(x + w - k * 0.2, y + h, x + w - k, y + h);
  p.quadraticCurveTo(x + w / 2, y + h * 1.08, x + k, y + h);
  p.quadraticCurveTo(x - k * 0.1, y + h * 0.96, x, y + h * 0.5);
  p.quadraticCurveTo(x, y + h * 0.06, x + k, y);
  cover(ctx, p, { tex: 'lona', color: mix(rng.pick(['#cdb88d', '#bfa97e', '#d3c29b', '#b5a076']), '#3a2c1e', tone), size: 0.8 }, [rng.range(0, 80), rng.range(0, 80)]);
  ctx.save();
  ctx.clip(p);
  fade(ctx, x, y + h * 0.42, w, h * 0.66, 'rgba(44,30,20,0)', 'rgba(44,30,20,0.5)');
  fade(ctx, x, y, w * 0.34, h * 1.1, 'rgba(44,30,20,0.24)', 'rgba(44,30,20,0)', 'right');
  ctx.fillStyle = 'rgba(255,240,206,0.2)';
  ctx.fillRect(x + w * 0.3, y, w * 0.6, h * 0.2);
  ctx.strokeStyle = 'rgba(40,30,20,0.26)';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (let i = y + 1; i < y + h; i += 1.3) { ctx.moveTo(x, i); ctx.lineTo(x + w, i + 0.4); }
  ctx.stroke();
  ctx.restore();
  line(ctx, [[x + w - k * 0.8, y + h * 0.2], [x + w - k * 0.7, y + h * 0.8]], 'rgba(60,44,28,0.7)', 0.6);
  outline(ctx, p, 0.55, 'rgba(48,34,24,0.86)');
}

/** Trinchera de sacos, trabados como ladrillos. */
export function sandbags(ctx: Ctx, w: number, h: number, rng: Rng): void {
  const narrow = w < 40;
  const [bw, bh, lift] = [narrow ? 31 : 17, 8, 5.8];
  const layers = 3;
  const deep = h > 40 ? Math.round(h / 9.5) : 3;
  for (let d = 0; d < deep; d++) {
    const base = 9 + ((h - 14) * d) / Math.max(1, deep - 1);
    for (let l = 0; l < layers; l++) {
      const inset = l * 1.2;
      const shift = narrow ? 0 : (l + d) % 2 ? bw / 2 : 0;
      for (let x = inset + 1 - shift; x < w - inset - 3; x += bw) {
        const from = Math.max(inset + 0.6, x);
        const to = Math.min(w - inset - 0.6, x + bw - 0.6);
        if (to - from < 4) continue;
        if (l === layers - 1 && rng.chance(0.14)) continue;
        bag(ctx, from + (narrow ? rng.range(-1.6, 1.6) : 0), base - l * lift - bh + 2 + rng.range(-0.5, 0.5), to - from, bh, rng, (layers - 1 - l) * 0.12);
      }
    }
  }
}

/** Barrera de concreto en cuña, con restos de pintura. */
export function jersey(ctx: Ctx, w: number, h: number, rng: Rng): void {
  const long = w >= h;
  const n = Math.max(1, Math.round((long ? w : h) / 35));
  for (let i = 0; i < n; i++) {
    const [x, y, bw] = long ? [i * 35 + 1.4, h / 2 + 6, 32.4] : [w / 2 - 9, i * 35 + 30, 18];
    const tall = 14;
    const top = soft([[x + 1.6, y - tall - 5], [x + bw - 1.6, y - tall - 5], [x + bw - 1.6, y - tall], [x + 1.6, y - tall]], [2, 2, 0, 0]);
    const face = soft([[x + 1.6, y - tall], [x + bw - 1.6, y - tall], [x + bw - 1, y - 5], [x + bw + 1, y], [x - 1, y], [x + 1, y - 5]], [0, 0, 2.4, 1.6, 1.6, 2.4]);
    cover(ctx, top, { tex: 'concreto' }, [x, y]);
    tint(ctx, top, 'rgba(255,244,220,0.16)');
    cover(ctx, face, { tex: 'concreto' }, [x + 40, y]);
    tint(ctx, face, 'rgba(18,14,24,0.24)');
    ctx.save();
    ctx.clip(face);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#b0552e';
    for (let k = x - 14; k < x + bw + 14; k += 12) {
      ctx.beginPath();
      ctx.moveTo(k, y - tall + 1.6);
      ctx.lineTo(k + 6, y - tall + 1.6);
      ctx.lineTo(k - 1, y - 6);
      ctx.lineTo(k - 7, y - 6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], 0.45);
    ctx.fillRect(x - 2, y - tall, bw + 4, tall);
    ctx.restore();
    fade(ctx, x - 1, y - 5, bw + 2, 5, 'rgba(18,14,20,0)', 'rgba(18,14,20,0.4)', 'down', face);
    if (rng.chance(0.5)) bullets(ctx, x + bw / 2, y - tall / 2, 12, 3 + rng.int(3), rng);
    line(ctx, [[x + 1.6, y - tall], [x + bw - 1.6, y - tall]], 'rgba(255,246,226,0.42)', 0.6);
    outline(ctx, face);
    outline(ctx, top);
  }
}

/** Alambre de cuchillas en espiral. */
export function razor(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, r = 5): void {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4.2));
  for (const [c, w, off] of [['rgba(16,14,18,0.35)', 1, 2.4], ['#5f6063', 0.8, 0], ['rgba(222,224,222,0.6)', 0.35, -0.4]] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / n - off, y0 + ((y1 - y0) * i) / n + off];
      ctx.moveTo(x + r * 0.62, y);
      ctx.ellipse(x, y, r * 0.62, r, 0.34, 0, TAU);
    }
    ctx.stroke();
  }
}

/** Muro de la cuarentena: paneles de concreto parados, con alambre encima. */
export function perimeter(ctx: Ctx, w: number, h: number, rise: number, look: number, rng: Rng): void {
  const top = box(0, -rise, w, h);
  cover(ctx, top, { tex: 'concreto' }, [look * 31, look * 17]);
  tint(ctx, top, 'rgba(120,110,96,0.2)');
  const face = box(0, h - rise, w, rise);
  cover(ctx, face, { tex: 'concreto' }, [look * 13, 40]);
  tint(ctx, face, 'rgba(18,14,26,0.34)');
  grime(ctx, 0, h - rise, w, rise, rng);
  under(ctx, 0, h - rise, w, 3, 0.3);
  // Uniones entre paneles y ojos de izaje.
  for (let x = 0; x <= w; x += 23.3) {
    line(ctx, [[x, -rise], [x, h]], 'rgba(18,14,14,0.62)', 1);
    line(ctx, [[x + 1, h - rise], [x + 1, h]], 'rgba(255,244,222,0.14)', 0.7);
    if (x + 12 < w) {
      ctx.fillStyle = 'rgba(16,12,12,0.7)';
      ctx.beginPath();
      ctx.arc(x + 11.6, h - rise + 6, 1.5, 0, TAU);
      ctx.fill();
    }
  }
  if (h > w) for (let y = -rise + 24; y < h - rise; y += 24) line(ctx, [[0, y], [w, y]], 'rgba(18,14,14,0.5)', 0.9);
  if (w > 60 && look % 3 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    blockText(ctx, ['ZONA MILITAR', 'NO CRUZAR', 'CUARENTENA'][Math.floor(look / 3) % 3], w / 2, h - rise * 0.32, 7.4, { align: 'center', color: '#a83b2c', maxWidth: w - 12 });
    ctx.restore();
  } else if (look % 3 === 1) bullets(ctx, w / 2, h - rise * 0.5, w * 0.5, 6, rng);
  line(ctx, [[0, h - rise], [w, h - rise]], 'rgba(255,246,226,0.36)', 0.8);
  outline(ctx, box(0, h - rise, w, rise));
  if (w >= h) razor(ctx, 0, -rise + h * 0.5, w, -rise + h * 0.5, 7);
  else razor(ctx, w / 2, -rise + 2, w / 2, h - rise - 2, 7);
}

/** Torre de vigilancia: patas de madera, plataforma con sacos y techo de zinc. */
export function watchtower(ctx: Ctx, w: number, h: number, rng: Rng): void {
  const deck = 32;
  const leg = (x: number, y: number): void => {
    const p = slab(x - 2.4, y - deck, 4.8, deck, 1.3);
    cover(ctx, p, { tex: 'madera', turn: true, size: 0.5 }, [x, y]);
    fade(ctx, x - 2.4, y - deck, 3, deck, 'rgba(16,12,18,0.5)', 'rgba(16,12,18,0)', 'right');
    outline(ctx, p, 0.8);
  };
  for (const [x, y] of [[8, 16], [w - 8, 16], [8, h - 4], [w - 8, h - 4]]) leg(x, y);
  for (const [a, b] of [[8, w - 8], [w - 8, 8]]) line(ctx, [[a, h - 4], [b, h - deck + 2]], '#5b4632', 2.4);
  const floor = slab(2, -deck + 6, w - 4, h - 10, 2.6);
  cover(ctx, floor, { tex: 'madera' });
  tint(ctx, floor, 'rgba(16,12,18,0.4)');
  outline(ctx, floor);
  const front = h - deck - 4;
  for (let l = 0; l < 2; l++) for (let x = 2 - (l % 2) * 6; x < w - 6; x += 13.4) bag(ctx, Math.max(2, x), front - l * 5.4 - 4, Math.min(13, w - 2 - Math.max(2, x)), 7, rng, 0.1);
  for (const x of [5, w - 5]) line(ctx, [[x, front - 2], [x, front - 34]], '#4f3d2c', 2.6);
  const roof = soft([[-3, front - 60], [w + 3, front - 60], [w + 4, front - 30], [-4, front - 30]], 4);
  cover(ctx, roof, { tex: 'zinc' }, [4, 9]);
  ctx.save();
  ctx.clip(roof);
  ctx.fillStyle = fillOf(ctx, 'oxido', [31, 80], 0.6);
  ctx.fillRect(-6, front - 62, w + 12, 40);
  ctx.restore();
  outline(ctx, roof);
  fade(ctx, 0, front - 30, w, 8, 'rgba(12,9,14,0.6)', 'rgba(12,9,14,0)');
}

/** Carpa de campaña: lona con pliegues, vientos y manchas. La médica es clara. */
export function tent(ctx: Ctx, w: number, h: number, medical: boolean, rng: Rng): void {
  const color = medical ? '#e2dac4' : '#767a52';
  const [wall, peak] = [16, 15];
  const ridge = h * 0.46 - wall - peak;
  const back = soft([[4, 4 - wall], [w - 4, 4 - wall], [w - 2, ridge], [2, ridge]], [5, 5, 0, 0]);
  const slope = area([[2, ridge], [w - 2, ridge], [w - 1, h - 6 - wall], [1, h - 6 - wall]]);
  const face = soft([[3, h - 6 - wall], [w - 3, h - 6 - wall], [w - 4, h - 5], [4, h - 5]], [0, 0, 3, 3]);
  const cloth = (p: Path2D, shade: string, y0: number, y1: number): void => {
    cover(ctx, p, { tex: 'lona', color }, [rng.range(0, 90), rng.range(0, 90)]);
    tint(ctx, p, shade);
    ctx.save();
    ctx.clip(p);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = fillOf(ctx, 'nubes', [rng.range(0, 128), rng.range(0, 128)], 0.9);
    ctx.fillRect(0, -60, w, h + 80);
    ctx.globalCompositeOperation = 'source-over';
    // Pliegues que caen desde la cumbrera.
    // La lona se hunde entre una vara y otra: panza oscura y lomo claro.
    const poles = Math.max(3, Math.round(w / 42));
    for (let k = 0; k < poles; k++) {
      const [a, b] = [(w * k) / poles, (w * (k + 1)) / poles];
      const g = ctx.createLinearGradient(a, 0, b, 0);
      g.addColorStop(0, 'rgba(255,250,232,0.3)');
      g.addColorStop(0.3, 'rgba(24,18,20,0.02)');
      g.addColorStop(0.62, 'rgba(24,18,20,0.2)');
      g.addColorStop(1, 'rgba(255,250,232,0.16)');
      ctx.fillStyle = g;
      ctx.fillRect(a, y0 - 30, b - a, y1 - y0 + 60);
      line(ctx, [[a, y0], [a, y1]], 'rgba(24,18,18,0.34)', 0.8);
    }
    for (let x = rng.range(4, 14); x < w; x += rng.range(16, 34)) {
      ctx.strokeStyle = 'rgba(24,18,20,0.16)';
      ctx.lineWidth = rng.range(0.8, 1.8);
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.quadraticCurveTo(x + rng.range(-10, 10), (y0 + y1) / 2, x + rng.range(-7, 7), y1);
      ctx.stroke();
    }
    ctx.restore();
    outline(ctx, p);
  };
  cloth(back, 'rgba(255,246,222,0.14)', -wall, ridge);
  cloth(slope, 'rgba(18,14,24,0.14)', ridge, h - wall);
  cloth(face, 'rgba(18,14,24,0.4)', h - 6 - wall, h);
  const door = soft([[w / 2 - 9, h - 5], [w / 2 - 6, h - 5 - wall], [w / 2 + 6, h - 5 - wall], [w / 2 + 10, h - 5]], [0, 3, 3, 0]);
  tint(ctx, door, '#15110f');
  line(ctx, [[w / 2 + 6, h - 5 - wall], [w / 2 + 13, h - 6]], mix(color, '#1c1612', 0.3), 3);
  if (medical) {
    const [cx, cy] = [w / 2, (ridge + h - 6 - wall) / 2];
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#8f2f28';
    ctx.beginPath();
    ctx.roundRect(cx - 5, cy - 14, 10, 28, 2);
    ctx.roundRect(cx - 14, cy - 5, 28, 10, 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Un desgarrón deja ver lo oscuro de adentro.
  const [tx, ty] = [w * rng.range(0.12, 0.8), ridge + (h - 6 - wall - ridge) * rng.range(0.2, 0.5)];
  tint(ctx, area([[tx, ty], [tx + 10, ty + 3], [tx + 13, ty + 9], [tx + 5, ty + 7], [tx + 1, ty + 5]]), '#1b1613');
  for (const [x, dx] of [[4, -7], [w - 4, 7]] as const) {
    line(ctx, [[x, h - 6 - wall], [x + dx, h + 2]], 'rgba(40,34,28,0.8)', 0.6);
    line(ctx, [[x, 4 - wall], [x + dx, 14]], 'rgba(40,34,28,0.6)', 0.6);
  }
}

/** Bolsas negras y cajas mojadas. */
export function trash(ctx: Ctx, w: number, h: number, rng: Rng): void {
  const n = Math.round((w * h) / 210);
  const items = Array.from({ length: n }, () => ({ x: rng.range(6, w - 6), y: rng.range(9, h - 3), r: rng.range(5, 8.4), k: rng.next() })).sort((a, b) => a.y - b.y);
  for (const { x, y, r, k } of items) {
    if (k < 0.24) {
      const p = soft([[x - r, y - r * 0.9], [x + r * 0.8, y - r], [x + r, y], [x - r * 0.8, y + r * 0.2]], 1.8);
      cover(ctx, p, { tex: 'revoque', color: '#9a7d57', size: 0.4 }, [x, y]);
      fade(ctx, x - r, y - r * 0.3, r * 2, r * 0.5, 'rgba(20,14,12,0)', 'rgba(20,14,12,0.4)', 'down', p);
      outline(ctx, p, 0.7);
      continue;
    }
    const p = soft(Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * TAU;
      const d = r * rng.range(0.86, 1.1);
      return [x + Math.cos(a) * d, y - r * 0.5 + Math.sin(a) * d * 0.8] as const;
    }), r);
    ctx.fillStyle = k > 0.86 ? '#7d8791' : '#23232a';
    ctx.fill(p);
    ctx.save();
    ctx.clip(p);
    for (let i = 0; i < 6; i++) line(ctx, [[x + rng.range(-r, r), y - r * 1.4], [x + rng.range(-r, r), y + r]], 'rgba(170,174,186,0.26)', rng.range(0.4, 1.1));
    ctx.restore();
    ctx.fillStyle = 'rgba(205,210,220,0.34)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y - r * 0.8, r * 0.3, r * 0.16, -0.5, 0, TAU);
    ctx.fill();
    outline(ctx, p, 0.8);
  }
}

/** Semáforo apagado, ladeado. */
export function deadLight(ctx: Ctx, w: number, h: number, rng: Rng): void {
  const [x, y] = [w / 2, h / 2 + 10];
  const foot = slab(x - 5, y - 4, 10, 6, 1.8);
  cover(ctx, foot, { tex: 'concreto' });
  outline(ctx, foot, 0.7);
  ctx.save();
  ctx.translate(x, y - 3);
  ctx.rotate(rng.range(0.03, 0.09));
  line(ctx, [[0, 0], [0, -34]], '#1c1a19', 3.2);
  line(ctx, [[0.3, 0], [0.3, -34]], '#6f6d68', 1.7);
  const p = slab(-4.6, -47, 9.2, 21, 2.8);
  ctx.fillStyle = '#4b4a3e';
  ctx.fill(p);
  fade(ctx, -4.6, -47, 5, 21, 'rgba(14,12,14,0.6)', 'rgba(14,12,14,0)', 'right', p);
  for (const [i, c] of ['#4a211d', '#54431c', '#26402c'].entries()) {
    ctx.fillStyle = '#17150f';
    ctx.beginPath();
    ctx.arc(0, -43.4 + i * 6.8, 2.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(0, -43.4 + i * 6.8, 2.2, 0, TAU);
    ctx.fill();
  }
  outline(ctx, p, 0.8);
  ctx.restore();
}

const set = (out: Float32Array, r: number, g: number, b: number, shine = 0): void => {
  out[0] = r;
  out[1] = g;
  out[2] = b;
  out[3] = shine;
};

/** Camión militar con la carga bajo lona. Mira hacia +y y mide `length` × `width`. */
export function armyTruck(length: number, width: number, seed: number, burnt = false): Mesh {
  const mesh = new Mesh();
  const [L, W] = [length / 2, width / 2];
  const cab = length * 0.26;
  const olive: Skin = (x, y, z, _nx, _ny, nz, out) => {
    const n = rough(x * 0.09 + seed, y * 0.09, z * 0.12);
    const v = 0.82 + n * 0.34;
    let [r, g, b] = burnt ? [58, 46, 40] : [92, 95, 62];
    if (burnt) { const k = Math.max(0, Math.min(1, (n - 0.44) * 5)); [r, g, b] = [r + 48 * k, g + 16 * k, b]; }
    const dust = burnt ? 0 : Math.min(0.6, Math.max(0, (14 - z) * 0.04 + n * 0.3 + (nz > 0.7 ? 0.06 : 0)));
    set(out, (r + (140 - r) * dust) * v, (g + (124 - g) * dust) * v, (b + (98 - b) * dust) * v, 0.12);
  };
  const canvas: Skin = (x, y, z, _nx, _ny, nz, out) => {
    const n = rough(x * 0.07 + seed + 4, y * 0.05, z * 0.1);
    const fold = 0.9 + 0.12 * Math.sin(y * 0.42 + n * 4) - (Math.abs(((y * 0.055 + 9) % 1) - 0.5) < 0.05 ? 0.16 : 0);
    const v = (0.84 + n * 0.3) * fold;
    const dust = Math.max(0, n * 0.4 + (nz > 0.5 ? 0.06 : -0.02));
    set(out, (104 + 40 * dust) * v, (102 + 26 * dust) * v, (72 + 26 * dust) * v);
  };
  const glass: Skin = (x, y, z, _a, _b, _c, out) => {
    const d = grain(x * 0.3, y * 0.3, z * 0.3) * 0.4;
    set(out, 30 + 90 * d, 38 + 80 * d, 42 + 60 * d, burnt ? 0 : 0.7);
  };
  const black: Skin = (x, y, z, _a, _b, _c, out) => { const v = 32 + grain(x, y, z) * 18; set(out, v + 4, v + 2, v); };
  const hub: Skin = (x, y, z, _a, _b, _c, out) => { const v = 0.7 + grain(x, y, z) * 0.5; set(out, 84 * v, 84 * v, 58 * v); };
  const rows = (list: readonly (readonly [y: number, low: number, top: number, wide: number])[]): [number, number, number][][] => list.map(([y, low, top, wide]) => [
    [wide, y, low], [wide + 0.2, y, (low + top) / 2], [wide - 0.6, y, top - 1.6], [wide - 2.4, y, top], [0, y, top + 0.5], [-wide + 2.4, y, top], [-wide + 0.6, y, top - 1.6], [-wide - 0.2, y, (low + top) / 2], [-wide, y, low]]);
  mesh.box(0, 0, 6, width * 0.62, length - 4, 4, black);
  for (const y of [-0.36, -0.19, 0.33]) for (const s of [-1, 1]) mesh.wheel(s * (W - 5), y * length, 8, 8, 8, black, hub);
  // Cabina: capó corto y techo.
  const hood = rows([[L - cab, 10, 27, W - 2.4], [L - cab * 0.42, 10, 26, W - 2.6], [L - cab * 0.36, 10, 21, W - 3], [L - 3, 10, 19, W - 4], [L - 1, 11, 17, W - 5]]);
  mesh.loft(hood, olive);
  mesh.face([...hood[4]].reverse(), olive);
  mesh.box(0, L - 0.4, 8, W * 1.7, 2.4, 5, olive);
  mesh.face([[-W + 5, L - cab * 0.4, 25.2], [W - 5, L - cab * 0.4, 25.2], [W - 5.4, L - cab * 0.35, 21.6], [-W + 5.4, L - cab * 0.35, 21.6]].reverse() as [number, number, number][], glass);
  for (const s of [-1, 1]) {
    const q: [number, number, number][] = [[s * (W - 2), L - cab * 0.94, 24], [s * (W - 2), L - cab * 0.5, 24], [s * (W - 2), L - cab * 0.5, 18], [s * (W - 2), L - cab * 0.94, 18]];
    mesh.face(s > 0 ? q : q.reverse(), glass);
    mesh.box(s * (W - 8), L + 0.8, 12, 4, 1.2, 3.4, (_x, _y, _z, _a, _b, _c, out) => set(out, burnt ? 40 : 190, burnt ? 36 : 184, burnt ? 34 : 160, 0.5));
  }
  // Platón y lona.
  const [b0, b1] = [-L + 2, L - cab - 3];
  mesh.box(0, (b0 + b1) / 2, 11, width - 3, b1 - b0, 9, olive);
  if (burnt) {
    for (let y = b0 + 4; y < b1; y += (b1 - b0 - 6) / 4) { mesh.box(-W + 4, y, 20, 1.4, 1.4, 14, olive); mesh.box(W - 4, y, 20, 1.4, 1.4, 14, olive); mesh.box(0, y, 33, width - 7, 1.4, 1.4, olive); }
  } else {
    const hoop = (y: number, k: number): [number, number, number][] => Array.from({ length: 11 }, (_, i): [number, number, number] => {
      const a = (i / 10) * Math.PI;
      return [Math.cos(a) * (W - 2.4), y, 20 + Math.min(1, Math.sin(a) * 1.5) * (14 + k)];
    });
    const list = Array.from({ length: 9 }, (_, i) => hoop(b0 + 1 + ((b1 - b0 - 2) * i) / 8, i % 2 ? -1.1 : 0.4));
    mesh.loft(list, canvas);
    mesh.face(list[0], (_x, _y, _z, _a, _b, _c, out) => set(out, 30, 28, 22));
    mesh.face([...list[8]].reverse(), canvas);
  }
  return mesh;
}

export { stone };
