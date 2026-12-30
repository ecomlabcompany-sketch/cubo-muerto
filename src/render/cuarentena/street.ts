/**
 * Lo que está suelto en Cuarentena y Villa Guayacán no tiene igual: contenedores cerrados, barreras en columna, la basura, el bus urbano y
 * el monumento de la plaza.
 */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import type { Job } from '../city/paint';
import { LOOKS } from '../city/structures';
import { mix } from '../color';
import { blockText } from '../font';
import { trash } from '../villa/army';
import { busMesh } from '../villa/clutter';
import { weed } from '../villa/litter';
import { area, blood, box, bullets, cover, fade, fracture, line, type Matter, outline, slab, soft, tint, under } from '../villa/masonry';
import { renderMesh } from '../villa/mesh';
import { fillOf } from '../villa/textures';
import { renderAt } from '../villa/work';
import { type Ctx, graffiti } from './fronts';

// ───────────────────────────── Contenedores ─────────────────────────────

/** Los mismos cinco colores de siempre, en el mismo orden, comidos por el sol y la sal: el de la lámina y el de su armazón. */
const PAINTS = [['#b5553f', '#5e2a21'], ['#5c8ab2', '#2b445c'], ['#84a468', '#40522f'], ['#dc9e4b', '#7a5023'], ['#b3b7b4', '#5c6162']] as const;
/** Lo que les escribieron. */
const TAGS = ['RESISTAN', 'NO ENTRAR', 'VACÍO', 'CUARENTENA', 'INFECTADOS'] as const;

/** Nervios de la lámina: un surco oscuro y su lomo al sol, de lado a lado o de arriba abajo. */
function ribs(ctx: Ctx, x: number, y: number, w: number, h: number, across: boolean): void {
  const n = Math.round((across ? h : w) / 6.8);
  const step = (across ? h : w) / n;
  for (const [color, at, wide] of [['rgba(18,12,16,0.13)', 0, 3.6], ['rgba(18,12,16,0.2)', 0.7, 2.1], ['rgba(255,246,226,0.17)', 3.9, 2.2]] as const) {
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      if (across) ctx.fillRect(x, y + i * step + at, w, wide);
      else ctx.fillRect(x + i * step + at, y, wide, h);
    }
  }
}

/** Óxido a manchas sobre una lámina. */
function rusted(ctx: Ctx, p: Path2D, force: number, rng: Rng): void {
  ctx.globalAlpha = force;
  ctx.fillStyle = fillOf(ctx, 'oxido', [rng.range(0, 128), rng.range(0, 128)], rng.range(0.7, 1.05));
  ctx.fill(p);
  ctx.globalAlpha = 1;
}

/** Contenedor de acero cerrado: tapa y costado acanalados, armazón, óxido y, si está a lo largo, sus puertas con las cuatro barras. */
export function contenedor({ ctx, w, h, rise, look, rng }: Job): void {
  const long = w >= h;
  const [paint, frame] = PAINTS[look % PAINTS.length];
  const [x, wide, base, depth] = [2.6, w - 5.2, h - 3, h - 6];
  const [top, y] = [base - rise - depth, base - rise];

  const face = slab(x, y, wide, rise, [0, 0, 1.6, 1.6]);
  cover(ctx, face, { tex: 'revoque', color: mix(frame, paint, 0.22) }, [look * 7, 11]);
  ribs(ctx, x + 3, y, wide - 6, rise, false);
  rusted(ctx, face, 0.62, rng);
  tint(ctx, face, 'rgba(14,10,20,0.3)');
  if (!long) {
    // Puertas: la junta, las cuatro barras y sus manijas.
    const cx = w / 2;
    line(ctx, [[cx, y + 2], [cx, base - 1.6]], '#120e0e', 1.3);
    for (const u of [-0.32, -0.13, 0.13, 0.32]) {
      line(ctx, [[cx + u * wide + 0.8, y + 2.4], [cx + u * wide + 0.8, base - 2]], 'rgba(10,8,12,0.6)', 1.6);
      line(ctx, [[cx + u * wide, y + 2.4], [cx + u * wide, base - 2]], '#8d9290', 1.2);
      line(ctx, [[cx + u * wide, y + rise * 0.56], [cx + u * wide + (u < 0 ? 5 : -5), y + rise * 0.56]], '#a3a8a4', 1.4);
    }
  }
  // Armazón: largueros y parales.
  for (const [ry, rh] of [[y, 2.2], [base - 2.6, 2.6]]) { tint(ctx, box(x, ry, wide, rh), frame); line(ctx, [[x, ry + 0.4], [x + wide, ry + 0.4]], 'rgba(255,240,214,0.22)', 0.7); }
  for (const px of [x, x + wide - 3.4]) { tint(ctx, box(px, y, 3.4, rise), frame); line(ctx, [[px + 3, y], [px + 3, base]], 'rgba(255,240,214,0.16)', 0.6); }
  under(ctx, x, y, wide, 6, 0.5);
  outline(ctx, face, 1);

  const lid = slab(x, top, wide, depth, 1.8);
  cover(ctx, lid, { tex: 'revoque', color: paint }, [look * 13, 37]);
  ribs(ctx, x + 3.4, top + 3.4, wide - 6.8, depth - 6.8, !long);
  rusted(ctx, lid, 0.8, rng);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = fillOf(ctx, 'nubes', [rng.range(0, 128), rng.range(0, 128)], 0.8);
  ctx.fill(lid);
  ctx.restore();
  fade(ctx, x, top, wide, depth, 'rgba(255,246,224,0.14)', 'rgba(16,12,24,0.14)', 'down', lid);
  const rim = slab(x + 1.4, top + 1.4, wide - 2.8, depth - 2.8, 1.2);
  outline(ctx, rim, 2.6, mix(frame, paint, 0.45));
  outline(ctx, slab(x + 2.8, top + 2.8, wide - 5.6, depth - 5.6, 0.8), 0.6, 'rgba(16,10,14,0.55)');
  for (const px of [x, x + wide - 4.6]) for (const py of [top, y - 4.6]) { const lug = slab(px, py, 4.6, 4.6, 0.9); tint(ctx, lug, frame); outline(ctx, lug, 0.5); }
  outline(ctx, lid, 1);
  line(ctx, [[x + 1.6, y + 0.5], [x + wide - 1.6, y + 0.5]], 'rgba(255,240,214,0.3)', 0.8);
  if (!long) return;

  // Su número de siempre, con plantilla, y a veces lo que le escribieron.
  const id = look % LOOKS.contenedor!;
  ctx.globalAlpha = 0.86;
  blockText(ctx, `Q-${10 + id}`, w * 0.1 + 15, base - 4.6, 7.4, { align: 'center', color: '#e6dcc4', maxWidth: 30 });
  ctx.globalAlpha = 1;
  if (id % 3 !== 1) graffiti(ctx, w * 0.62, base - 4.4, 7.4, rng, TAGS[Math.floor(id / 3) % TAGS.length]);
  else bullets(ctx, w * 0.62, base - 7.4, 34, 6, rng);
}

// ───────────────────────────── Barreras y basura ─────────────────────────────

/** Perfil de una barrera de concreto: medio ancho y altura del lomo, del quiebre y del pie. */
const WEDGE = [[3.6, 14], [6, 5.4], [10, 1.4], [10, 0]] as const;

/** Barreras de concreto en columna, una pegada a la otra: se les ve el lomo y los dos costados, y a la última, además, la punta. */
export function barreras({ ctx, w, h, rng }: Job): void {
  const cx = w / 2;
  const [[ridge, tall]] = WEDGE;
  for (let y = 0; y + 1 < h; y += 35) {
    const [from, to] = [y + 1, y + 34];
    const chips = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], 0.45);
    for (const side of [-1, 1]) {
      const flank = area([...WEDGE.map(([half, up]) => [cx + side * half, from - up] as const), ...WEDGE.map(([half, up]) => [cx + side * half, to - up] as const).reverse()]);
      cover(ctx, flank, { tex: 'concreto' }, [side * 30, y]);
      ctx.globalAlpha = 0.72;
      for (let k = from + 1; k < to - 6; k += 11.4) {
        const edge = (at: number): (readonly [number, number])[] => WEDGE.map(([half, up]) => [cx + side * half, Math.min(to, at + (tall - up) * 0.6) - up] as const);
        tint(ctx, area([...edge(k), ...edge(k + 5.6).reverse()]), '#b0552e');
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = chips;
      ctx.fill(flank);
      // El sol viene de la derecha.
      tint(ctx, flank, side < 0 ? 'rgba(18,14,26,0.42)' : 'rgba(18,14,24,0.1)');
      const [, [knee, bend]] = WEDGE;
      line(ctx, [[cx + side * knee, from - bend], [cx + side * knee, to - bend]], side < 0 ? 'rgba(12,9,14,0.4)' : 'rgba(255,246,226,0.4)', 0.8);
      outline(ctx, flank);
    }
    const top = slab(cx - ridge, from - tall, ridge * 2, to - from, 1.6);
    cover(ctx, top, { tex: 'concreto' }, [11, y * 1.7]);
    tint(ctx, top, 'rgba(255,244,220,0.2)');
    outline(ctx, top);
    if (rng.chance(0.45)) bullets(ctx, cx + 5.8, from + rng.range(4, 18), 2.4, 2, rng);
    const tip = area([...WEDGE.map(([half, up]) => [cx - half, to - up] as const), ...WEDGE.map(([half, up]) => [cx + half, to - up] as const).reverse()]);
    cover(ctx, tip, { tex: 'concreto' }, [40, y]);
    ctx.globalAlpha = 0.72;
    tint(ctx, area([[cx - 1.4, to - tall + 1.6], [cx + 3, to - tall + 1.6], [cx - 0.4, to - 5.6], [cx - 5.4, to - 5.6]]), '#b0552e');
    ctx.globalAlpha = 1;
    ctx.fillStyle = chips;
    ctx.fill(tip);
    tint(ctx, tip, 'rgba(18,14,24,0.26)');
    fade(ctx, cx - 10, to - 5, 20, 5, 'rgba(18,14,20,0)', 'rgba(18,14,20,0.4)', 'down', tip);
    outline(ctx, tip);
  }
}

/** Los dos colores de siempre, ya opacos: el de la lámina y el de sus refuerzos. */
const BINS = [['#64855a', '#2f4230'], ['#5d7f9c', '#2a3b4b']] as const;

/** Contenedor de basura del aseo, lleno hasta el borde: una tapa cerrada, la otra echada hacia atrás y las bolsas que ya no cupieron. */
export function basura({ ctx, w, h, rise, look, rng }: Job): void {
  const long = w >= h;
  const [paint, frame] = BINS[look % BINS.length];
  const [x, wide, base, depth] = [2.4, w - 4.8, h - 2.6, h - 6];
  const [top, y] = [base - rise - depth, base - rise];
  ctx.fillStyle = '#16120f';
  for (const wx of [x + 5.4, x + wide - 5.4]) { ctx.beginPath(); ctx.ellipse(wx, base + 0.5, 2.8, 2.5, 0, 0, TAU); ctx.fill(); }

  // Costado: lámina con refuerzos, abollada y oxidada desde abajo.
  const face = soft([[x, y], [x + wide, y], [x + wide - 1.8, base], [x + 1.8, base]], [0, 0, 1.8, 1.8]);
  cover(ctx, face, { tex: 'revoque', color: mix(frame, paint, 0.6) }, [look * 9, 5]);
  const n = long ? 5 : 3;
  for (let i = 1; i < n; i++) {
    const k = x + (wide * i) / n;
    line(ctx, [[k + 0.9, y + 2], [k + 0.9, base - 1]], 'rgba(10,8,12,0.4)', 1.8);
    line(ctx, [[k, y + 2], [k, base - 1]], mix(paint, '#ffffff', 0.12), 1.2);
  }
  rusted(ctx, face, 0.78, rng);
  tint(ctx, face, 'rgba(14,10,20,0.26)');
  fade(ctx, x, base - 6, wide, 6, 'rgba(26,16,12,0)', 'rgba(26,16,12,0.5)', 'down', face);
  ctx.globalAlpha = 0.84;
  blockText(ctx, 'ASEO', long ? x + wide * 0.3 : w / 2, base - 4.2, 7, { align: 'center', color: '#e6dcc4' });
  ctx.globalAlpha = 1;
  if (long) graffiti(ctx, x + wide * 0.72, base - 4, 7, rng, look % 4 < 2 ? 'PESTE' : 'RATAS', '#c4513c');
  outline(ctx, face, 1);
  for (const px of [x - 1.4, x + wide - 1.8]) { const sleeve = slab(px, y + 2.6, 3.2, 6, 0.8); tint(ctx, sleeve, frame); outline(ctx, sleeve, 0.6); }

  // Boca: el fondo oscuro y, en cada mitad, una tapa.
  const mouth = slab(x, top, wide, depth, 2);
  tint(ctx, mouth, '#14100f');
  tint(ctx, box(x + 1.4, top + 1.4, wide - 2.8, 4.4), mix(frame, '#000000', 0.25));
  const [hw, hh] = long ? [wide / 2 - 1.6, depth - 2.8] : [wide - 2.8, depth / 2 - 1.6];
  const spots = [[x + 1.4, top + 1.4], long ? [x + wide / 2 + 0.2, top + 1.4] : [x + 1.4, top + depth / 2 + 0.2]] as const;
  const open = (look >> 1) % 2;
  outline(ctx, slab(x + 0.9, top + 0.9, wide - 1.8, depth - 1.8, 1.6), 2, paint);
  spots.forEach(([hx, hy], i) => {
    if (i === open) {
      const back = long ? slab(hx - 0.8, top - 5, hw + 1.6, 6, 1.6) : slab(x - 3, hy, 4.6, hh, 1.6);
      cover(ctx, back, { tex: 'revoque', color: '#3d4346' });
      if (long) line(ctx, [[hx, top - 4.3], [hx + hw, top - 4.3]], 'rgba(255,246,226,0.4)', 0.8);
      outline(ctx, back, 0.8);
      ctx.save();
      ctx.translate(hx, hy);
      trash(ctx, hw, hh, rng, 11);
      ctx.restore();
      return;
    }
    const lid = slab(hx - 0.6, hy - 0.6, hw + 1.2, hh + 1.2, 1.8);
    cover(ctx, lid, { tex: 'revoque', color: '#4a5154' }, [look * 5, 20]);
    for (const k of [0.25, 0.5, 0.75]) {
      const ridge = (d: number): readonly (readonly [number, number])[] => (long ? [[hx + hw * k + d, hy + 2], [hx + hw * k + d, hy + hh - 3]] : [[hx + 2, hy + hh * k + d], [hx + hw - 3, hy + hh * k + d]]);
      line(ctx, ridge(1), 'rgba(8,8,12,0.42)', 1.4);
      line(ctx, ridge(0), 'rgba(232,236,232,0.26)', 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 0.8);
    ctx.fill(lid);
    ctx.restore();
    fade(ctx, hx, hy, hw, hh, 'rgba(255,246,226,0.18)', 'rgba(14,10,20,0.16)', 'down', lid);
    outline(ctx, lid, 0.9);
    line(ctx, [[hx + hw * 0.36, hy + hh - 1], [hx + hw * 0.64, hy + hh - 1]], '#1a1816', 1.6);
  });
  outline(ctx, mouth, 1);
}

/** Bus urbano abandonado en la avenida: vidrios rotos, óxido y las llantas bajas. */
export function bus({ ctx, w, h, look }: Job): void {
  const long = w >= h;
  // Más bajo que los de Villa Guayacán, para que suba lo mismo que subía el de juguete.
  const mesh = busMesh((long ? w : h) - 8, 54, false, undefined, look % 97, 11);
  renderAt(ctx, w / 2, h / 2, (scale) => renderMesh(mesh, long ? 0 : Math.PI / 2, scale));
}

// ───────────────────────────── Monumento ─────────────────────────────

const STONE: Matter = { tex: 'concreto', color: '#e6dcc6' };
const BRONZE = '#7a6a4c';

/** Bloque de obra: su cara de arriba al sol y la del frente a media sombra. (x, y) es la esquina de atrás de su base y `z`, a qué altura está. */
function plinth(ctx: Ctx, x: number, y: number, z: number, w: number, d: number, tall: number, m: Matter, r = 2.6): void {
  const top = y - z - tall;
  const body = slab(x, top, w, d + tall, r);
  cover(ctx, body, m, [x, y]);
  tint(ctx, body, 'rgba(18,14,30,0.36)');
  outline(ctx, body, 0.9);
  const lid = slab(x, top, w, d, r);
  cover(ctx, lid, m, [y, x]);
  tint(ctx, lid, 'rgba(255,244,216,0.16)');
  outline(ctx, lid, 0.7);
  line(ctx, [[x + 1, top + d + 0.6], [x + w - 1, top + d + 0.6]], 'rgba(255,246,222,0.4)', 0.9);
}

/** Monumento de la plaza: el cubo muerto, en bronce, sobre dos gradas de piedra. Alguien le echó pintura y otros le dejaron velas. */
export function monumento({ ctx, w, h, rng }: Job): void {
  plinth(ctx, 5, 7, 0, w - 10, h - 11, 7, STONE);
  plinth(ctx, 17, 19, 7, w - 34, h - 35, 7, STONE);
  for (let i = 0; i < 3; i++) weed(ctx, 9 + rng.range(0, w - 18), h - 4, rng);
  fracture(ctx, w * 0.2, 6, 30, rng);
  fracture(ctx, w * 0.8, h - 26, 20, rng);
  // Sombra del cubo sobre las gradas.
  const size = 48;
  const [x, y, z, deep] = [(w - size) / 2, h / 2 - 16, 14, 32];
  tint(ctx, area([[x, y - z], [x - 13, y - z + 10], [x - 13, y - z + deep + 10], [x + size - 13, y - z + deep + 10], [x + size, y - z + deep], [x + size, y - z]]), 'rgba(14,18,42,0.42)');
  const [top, face] = [y - z - size, y + deep - z - size];

  // Bronce: más claro arriba, verdoso donde escurre la lluvia.
  const metal: Matter = { tex: 'revoque', color: BRONZE };
  const front = slab(x, face, size, size, [0, 0, 2.4, 2.4]);
  cover(ctx, front, metal, [12, 30]);
  tint(ctx, front, 'rgba(20,16,34,0.2)');
  for (let i = 0; i < 26; i++) {
    const px = x + rng.range(1, size - 4);
    fade(ctx, px, face, rng.range(1, 3.6), size * rng.range(0.3, 0.96), `rgba(112,156,134,${rng.range(0.16, 0.42).toFixed(2)})`, 'rgba(112,156,134,0)');
  }
  fade(ctx, x, face, size * 0.4, size, 'rgba(16,12,22,0.4)', 'rgba(16,12,22,0)', 'right', front);
  const lid = slab(x, top, size, deep, [2.4, 2.4, 0, 0]);
  cover(ctx, lid, { tex: 'revoque', color: mix(BRONZE, '#fff0cc', 0.24) }, [40, 9]);
  ctx.fillStyle = 'rgba(112,156,134,0.3)';
  ctx.fill(slab(x + 4, top + 5, 21, 15, 7));
  // Pintura roja que le echaron desde arriba: el charco y lo que escurrió por la cara.
  const red = '#a5271d';
  tint(ctx, slab(x + 6, top + 9, 25, deep - 9, [7, 5, 0, 0]), red);
  let px = x + 6;
  for (const [pw, drop] of [[5, 24], [4.4, 34], [5.4, 19], [4.2, 40], [6, 27]] as const) {
    tint(ctx, slab(px, face - 0.6, pw + 0.3, drop, [0, 0, pw / 2, pw / 2]), red);
    line(ctx, [[px + pw * 0.72, face + 1], [px + pw * 0.72, face + drop - 4]], 'rgba(255,190,170,0.24)', 0.8);
    px += pw;
  }
  outline(ctx, front, 1);
  outline(ctx, lid, 0.9);
  line(ctx, [[x + 1, face + 0.4], [x + size - 1, face + 0.4]], 'rgba(255,240,200,0.5)', 1);
  line(ctx, [[x + size - 0.9, face + 1], [x + size - 0.9, face + size - 2]], 'rgba(255,240,200,0.3)', 0.9);

  // La cara, calada en el metal: marco, ojos en equis y boca recta. Cada hueco lleva su filo de luz abajo a la derecha.
  const [cx, cy] = [x + size / 2, face + size / 2];
  const carved = (color: string, off: number): void => {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.roundRect(cx - 15 + off, cy - 14 + off, 30, 28, 4);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const ex of [-6, 6]) {
      ctx.moveTo(cx + ex - 3.4 + off, cy - 6.4 + off);
      ctx.lineTo(cx + ex + 3.4 + off, cy + 0.4 + off);
      ctx.moveTo(cx + ex + 3.4 + off, cy - 6.4 + off);
      ctx.lineTo(cx + ex - 3.4 + off, cy + 0.4 + off);
    }
    ctx.moveTo(cx - 5.4 + off, cy + 6.6 + off);
    ctx.lineTo(cx + 5.4 + off, cy + 6.6 + off);
    ctx.stroke();
    ctx.lineCap = 'butt';
  };
  carved('rgba(255,236,190,0.42)', 1);
  carved('#1b1512', 0);
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = fillOf(ctx, 'manchas', [14, 60], 0.7);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fill(front);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  bullets(ctx, cx + 13, face + 9, 16, 4, rng);
  // Placa, velas apagadas y flores secas.
  const plate = slab(w / 2 - 17, h - 13.4, 34, 6.4, 1.2);
  under(ctx, w / 2 - 17, h - 7, 34, 2.4, 0.5);
  cover(ctx, plate, { tex: 'revoque', color: '#b08c43' }, [3, 3]);
  for (const k of [0, 1.9, 3.6]) line(ctx, [[w / 2 - 12 + k, h - 11.6 + k], [w / 2 + 12 - k, h - 11.6 + k]], 'rgba(40,28,14,0.6)', 0.6);
  outline(ctx, plate, 0.7);
  for (const [u, tall] of [[9.6, 5], [13.4, 3.4], [w - 14.6, 4.4], [w - 10.6, 6], [w - 18.4, 2.8]] as const) {
    const foot = h - 14;
    tint(ctx, slab(u - 2.6, foot - 0.6, 5.2, 2, 1), 'rgba(236,228,206,0.7)');
    tint(ctx, slab(u - 1.2, foot - tall, 2.4, tall + 0.6, 0.7), '#ece4cf');
    line(ctx, [[u, foot - tall], [u, foot - tall - 1.4]], '#1d1714', 0.5);
  }
  for (let i = 0; i < 9; i++) line(ctx, [[22 + i * 1.5, h - 14.4], [19 + i * 1.9 + rng.range(-1, 1), h - 18.4 - rng.range(0, 2)]], i % 3 ? '#6b5a34' : '#8f4a3a', 0.8);
  blood(ctx, w * 0.64, h - 2, 5, rng);
}
