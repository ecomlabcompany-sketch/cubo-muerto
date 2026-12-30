/** El mercado: el galpón de ladrillo y zinc, los puestos de lona, los que quedaron en el piso y la fruta regada. */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { mix } from '../color';
import { NORMAL_RISE, type Work } from './work';
import { arch, ledge } from './square';
import { RUBBER, show, STEEL, stuff, WOOD } from './clutter';
import { Mesh, type V3 } from './mesh';
import { scrawl } from './murals';
import {
  area, blood, box, bullets, cover, fade, fracture, grime, line, type Matter, nip, outline, sign, slab, soft, soot, tint, under,
} from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;

const BRICK: Matter = { tex: 'ladrillo' };
const CANVAS = ['#4a8fb0', '#c65a3e', '#4f9a6a', '#d8a63a', '#b8506a', '#e0d6bc', '#3f7f86'] as const;
const FRUIT = {
  frutas: ['#d8742c', '#c8452f', '#e0b23a', '#7a9a3a', '#b8c24a', '#a83a3a'],
  verduras: ['#5f8a3a', '#7aa04a', '#c8452f', '#c9b07a', '#8a5a7a'],
} as const;

/** Faldón de zinc con láminas traslúcidas, otras arrancadas y su óxido. */
export function slope(ctx: Ctx, x: number, y: number, w: number, d: number, shade: string, rng: Rng): void {
  const p = box(x, y, w, d);
  cover(ctx, p, { tex: 'zinc', color: '#e6eef0' }, [rng.range(0, 90), rng.range(0, 90)]);
  ctx.save();
  ctx.clip(p);
  for (let k = x + 40; k < x + w - 20; k += 92) {
    tint(ctx, box(k, y, 13, d), 'rgba(164,206,186,0.62)');
    if (rng.chance(0.4)) tint(ctx, box(k, y + d * rng.range(0.1, 0.6), 13, d * 0.28), '#171516');
  }
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'oxido', [rng.range(0, 128), rng.range(0, 128)], 1.15);
  ctx.fillRect(x, y, w, d);
  ctx.globalAlpha = 1;
  for (let k = 0; k < 3; k++) {
    // Boquete: láminas que faltan y las correas de madera.
    const [hx, hy, hw, hh] = [x + w * rng.range(0.06, 0.9), y + d * rng.range(0.1, 0.6), rng.range(18, 34), rng.range(18, 34)];
    tint(ctx, box(hx, hy, hw, hh), '#15120f');
    for (let j = hy + 5; j < hy + hh; j += 10) line(ctx, [[hx, j], [hx + hw, j]], '#6b4d34', 2);
    outline(ctx, box(hx, hy, hw, hh), 0.7);
  }
  tint(ctx, p, shade);
  ctx.restore();
  outline(ctx, p);
}

/** Galpón de la plaza de mercado, con su linterna de vidrio en la cumbrera. */
export function galpon({ ctx, w, h, o, rng }: Work): void {
  const tall = 84;
  const back = tall - NORMAL_RISE;
  const depth = h - 2 - back;
  const top = h - 2 - tall;
  const ridge = top - depth * 0.52;
  slope(ctx, 1, top - depth, w - 2, depth * 0.48, 'rgba(255,244,214,0.06)', rng);
  slope(ctx, 1, ridge, w - 2, depth * 0.52, 'rgba(14,16,40,0.16)', rng);
  // Linterna: su techo, su sombra y la fila de vidrios.
  const [lx, lw, ly] = [w * 0.08, w * 0.84, ridge - 26];
  tint(ctx, area([[lx, ly + 10], [lx - 20, ly + 30], [lx - 20, ly + 68], [lx + lw - 20, ly + 68], [lx + lw, ly + 46], [lx + lw, ly + 10]]), 'rgba(14,18,42,0.42)');
  slope(ctx, lx, ly, lw, 28, 'rgba(255,244,214,0.1)', rng);
  const strip = box(lx, ly + 28, lw, 17);
  tint(ctx, strip, '#1b2226');
  for (let k = lx + 2; k < lx + lw - 12; k += 15.4) {
    if (rng.chance(0.34)) continue;
    ctx.fillStyle = rng.chance(0.5) ? '#6f97a6' : '#8fb4bf';
    const sheet = slab(k, ly + 30.4, 13, 11.6, 1.5);
    ctx.fill(sheet);
    fade(ctx, k, ly + 30.4, 13, 11.6, 'rgba(240,250,250,0.42)', 'rgba(240,250,250,0)', 'down', sheet);
  }
  for (let k = lx; k <= lx + lw; k += 15.4) line(ctx, [[k, ly + 28], [k, ly + 45]], '#4f6a62', 1.6);
  outline(ctx, strip);
  soot(ctx, w * 0.76, ridge + 34, 54, 60, 0.7);

  // Fachada: pilas de ladrillo, portales y el friso pintado.
  const face = box(1, top, w - 2, tall);
  cover(ctx, face, BRICK, [7, 3]);
  tint(ctx, face, 'rgba(18,16,40,0.1)');
  const frieze = box(1, top + 5, w - 2, 19);
  cover(ctx, frieze, { tex: 'revoque', color: '#3f8f8a' }, [9, 5]);
  ctx.save();
  ctx.clip(frieze);
  ctx.fillStyle = fillOf(ctx, 'escamas', [30, 70], 0.9);
  ctx.fillRect(0, top, w, 30);
  ctx.restore();
  ledge(ctx, 0, top, w, 5);
  ledge(ctx, 0, top + 24, w, 3.4);
  const bays = Math.round(w / 78);
  const step = (w - 8) / bays;
  const goods = ['FRUTAS', 'CARNES', 'GRANOS', '', 'QUESOS', 'PESCADO', 'VERDURAS', 'HIERBAS', 'COMIDAS'];
  for (let b = 0; b < bays; b++) {
    const cx = 4 + (b + 0.5) * step;
    const main = b === Math.floor(bays / 2);
    const [aw, ah] = main ? [step * 0.8, 50] : [step * 0.68, 43];
    const frame = arch(cx - aw / 2 - 4, h - 2, aw + 8, ah + 4);
    cover(ctx, frame, { tex: 'revoque', color: '#e6d6b0' }, [b * 7, 2]);
    outline(ctx, frame, 0.6);
    const p = arch(cx - aw / 2, h - 2, aw, ah);
    tint(ctx, p, '#14100f');
    ctx.save();
    ctx.clip(p);
    fade(ctx, cx - aw / 2, h - 18, aw, 16, 'rgba(120,98,70,0)', 'rgba(120,98,70,0.5)');
    // Reja de lanzas: cerrada, a medio abrir o en el piso.
    const roll = main ? 0.7 : rng.next();
    if (roll < 0.62) {
      const until = roll < 0.4 ? aw : aw * 0.5;
      for (let k = 2; k < until; k += 4.2) line(ctx, [[cx - aw / 2 + k, h - 2 - ah], [cx - aw / 2 + k, h - 2]], '#3f4a48', 1.2);
      for (const v of [0.3, 0.62]) line(ctx, [[cx - aw / 2, h - 2 - ah * v], [cx - aw / 2 + until, h - 2 - ah * v]], '#3f4a48', 1.4);
    }
    under(ctx, cx - aw / 2, h - 2 - ah, aw, 14, 0.7);
    ctx.restore();
    outline(ctx, p, 0.8);
    const name = goods[b % goods.length];
    if (name && !main) sign(ctx, cx - 27, top + 8, 54, 12.5, name, '#efe0b8', '#6a2a22', rng, 0, 0.5);
    if (rng.chance(0.3)) scrawl(ctx, cx + step * 0.36, h - 8, 7, rng, rng.pick(['AYUDA', 'VACÍO', 'S.O.S.']));
  }
  sign(ctx, w / 2 - 104, top + 2, 208, 23, o.letrero ?? 'PLAZA DE MERCADO', '#8f2f2a', '#f6e8c4', rng, 0, 0.42);
  grime(ctx, 1, top, w - 2, tall, rng, 0.9);
  for (let i = 0; i < 5; i++) bullets(ctx, w * rng.range(0.06, 0.94), top + tall * rng.range(0.4, 0.8), rng.range(20, 46), 8, rng);
  fracture(ctx, w * 0.2, top + 26, 50, rng);
  blood(ctx, w / 2 + 14, h - 5, 9, rng);
  line(ctx, [[w - 1.8, top], [w - 1.8, h - 2]], 'rgba(255,242,214,0.3)', 1);
  outline(ctx, face);
  nip(ctx, 1, top - depth, w - 2, depth + tall);
}

/** Guacal de madera con lo que quedó adentro. */
function crate(ctx: Ctx, x: number, y: number, w: number, h: number, colors: readonly string[], rng: Rng): void {
  const top = slab(x, y, w, h * 0.62, [1.6, 1.6, 0, 0]);
  tint(ctx, top, '#2a1f16');
  for (let i = 0; i < w * 0.9; i++) {
    const c = rng.chance(0.3) ? mix(colors[rng.int(colors.length)], '#2a1f16', 0.5) : colors[i % 2];
    const [px, py] = [x + rng.range(2, w - 2), y + rng.range(1.4, h * 0.56)];
    ctx.fillStyle = mix(c, '#17110f', 0.4);
    ctx.beginPath(); ctx.ellipse(px - 0.4, py + 0.6, 2.1, 1.9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(px, py, 1.9, 1.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,230,0.4)';
    ctx.fillRect(px + 0.3, py - 1.1, 0.8, 0.7);
  }
  const front = slab(x, y + h * 0.62, w, h * 0.38, [0, 0, 1.6, 1.6]);
  cover(ctx, front, { tex: 'madera', size: 0.5 }, [x * 3, y]);
  tint(ctx, front, 'rgba(18,16,36,0.2)');
  line(ctx, [[x, y + h * 0.8], [x + w, y + h * 0.8]], 'rgba(20,14,10,0.6)', 0.8);
  outline(ctx, front, 0.6);
  outline(ctx, top, 0.6);
}

/** Lona tensada sobre cuatro palos, vencida por la lluvia. */
function canopy(ctx: Ctx, x: number, y: number, w: number, d: number, color: string, striped: boolean, rng: Rng): void {
  const sag = rng.range(3, 6);
  const p = new Path2D();
  p.moveTo(x + 3.4, y + 0.1);
  p.quadraticCurveTo(x + w / 2, y + sag * 0.6, x + w - 3.4, y - 0.9);
  p.quadraticCurveTo(x + w, y - 1, x + w - 0.4, y + 2.4);
  p.quadraticCurveTo(x + w - 2, y + d / 2, x + w + 1, y + d);
  p.quadraticCurveTo(x + w / 2, y + d + sag, x - 1, y + d + 1);
  p.quadraticCurveTo(x + 2, y + d / 2, x + 0.4, y + 3.4);
  p.quadraticCurveTo(x, y, x + 3.4, y + 0.1);
  p.closePath();
  cover(ctx, p, { tex: 'lona', color }, [x, y]);
  ctx.save();
  ctx.clip(p);
  if (striped) for (let k = x; k < x + w; k += 15) tint(ctx, box(k, y - 4, 7.5, d + 14), 'rgba(242,234,212,0.76)');
  // Pliegues: la lona cuelga entre los palos.
  fade(ctx, x, y - 2, w, d * 0.5, 'rgba(255,250,228,0.24)', 'rgba(255,250,228,0)');
  fade(ctx, x, y + d * 0.44, w, d * 0.6, 'rgba(20,18,44,0)', 'rgba(20,18,44,0.34)');
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = 'rgba(24,20,40,0.2)';
    ctx.lineWidth = rng.range(1, 2.4);
    ctx.beginPath();
    const k = x + w * rng.range(0.1, 0.9);
    ctx.moveTo(k, y - 2);
    ctx.quadraticCurveTo(k + rng.range(-9, 9), y + d / 2, k + rng.range(-5, 5), y + d + 6);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 0.7);
  ctx.fillRect(x - 4, y - 6, w + 8, d + 16);
  ctx.globalCompositeOperation = 'source-over';
  if (rng.chance(0.6)) {
    const [tx, ty] = [x + w * rng.range(0.2, 0.7), y + d * rng.range(0.2, 0.6)];
    tint(ctx, area([[tx, ty], [tx + 11, ty + 2], [tx + 15, ty + 10], [tx + 6, ty + 8], [tx + 1, ty + 6]]), '#1b1512');
  }
  ctx.restore();
  // Faldón del frente.
  const flap = new Path2D();
  flap.moveTo(x - 1, y + d + 1);
  flap.quadraticCurveTo(x + w / 2, y + d + sag, x + w + 1, y + d);
  flap.lineTo(x + w + 0.7, y + d + 4.6);
  flap.quadraticCurveTo(x + w + 0.6, y + d + 7, x + w - 2.4, y + d + 7.1);
  flap.quadraticCurveTo(x + w / 2, y + d + sag + 8, x + 2.4, y + d + 8.1);
  flap.quadraticCurveTo(x - 0.6, y + d + 8, x - 0.7, y + d + 5.6);
  flap.closePath();
  cover(ctx, flap, { tex: 'lona', color: mix(color, '#17110f', 0.28) }, [y, x]);
  outline(ctx, flap, 0.7);
  outline(ctx, p, 0.9);
}

/** Puesto de lona. `vende` cambia lo que hay en la mesa; `n`, la lona. */
export function puesto({ ctx, w, h, o, n, rng }: Work): void {
  const base = h - 5;
  const lift = 36;
  fade(ctx, -6, base - 6, w - 4, 16, 'rgba(14,18,42,0.4)', 'rgba(14,18,42,0)');
  // Mesa y guacales.
  const table = slab(5, base - 15, w - 10, 15, 2);
  cover(ctx, table, { tex: 'madera' }, [n * 13, 4]);
  tint(ctx, table, 'rgba(18,16,36,0.34)');
  outline(ctx, table, 0.7);
  if (o.vende === 'ropa') {
    for (let k = 9; k < w - 12; k += 7) {
      const c = rng.pick(['#3f6f9a', '#b9483e', '#d9cfb8', '#5a7a4c', '#c9942e', '#7a4a78', '#2f3b48']);
      const p = soft([[k, base - 30], [k + 6.4, base - 30], [k + 7, base - 12 + rng.range(-3, 3)], [k - 0.6, base - 13]], [0.8, 0.8, 1.6, 1.6]);
      cover(ctx, p, { tex: 'lona', color: c }, [k, 2]);
      fade(ctx, k, base - 30, 3, 18, 'rgba(18,16,36,0.4)', 'rgba(18,16,36,0)', 'right', p);
      outline(ctx, p, 0.5);
    }
  } else {
    const kinds = o.vende === 'pan' ? [['#c9954e', '#a8703a']] : [FRUIT.frutas.slice(0, 2), FRUIT.verduras.slice(0, 2), FRUIT.frutas.slice(2, 4), FRUIT.verduras.slice(2, 4)];
    const cw = 19;
    for (let i = 0; 7 + i * cw < w - 20; i++) if (!rng.chance(0.18)) crate(ctx, 7 + i * cw, base - 27, cw - 2, 15, kinds[(i + n) % kinds.length], rng);
  }
  for (const x of [6, w - 6]) {
    line(ctx, [[x, base], [x, base - lift]], '#4d3826', 3);
    line(ctx, [[x + 0.8, base], [x + 0.8, base - lift]], '#8a6a48', 1);
  }
  canopy(ctx, 1, base - lift - 34, w - 2, 36, CANVAS[n % CANVAS.length], n % 3 !== 1, rng);
  if (rng.chance(0.5)) bullets(ctx, w * 0.6, base - lift - 14, 34, 6, rng);
}

/** Puesto tumbado: palos rotos, la lona en el piso y los guacales volcados. */
export function desarmado({ ctx, w, h, n, rng }: Work): void {
  const p = soft([[w * 0.08, h * 0.24], [w * 0.5, h * 0.12], [w * 0.86, h * 0.26], [w * 0.95, h * 0.62], [w * 0.62, h * 0.78], [w * 0.3, h * 0.7], [w * 0.04, h * 0.6]], 8);
  ctx.save();
  ctx.translate(-4, 5);
  tint(ctx, p, 'rgba(14,18,42,0.4)');
  ctx.restore();
  const color = CANVAS[(n + 2) % CANVAS.length];
  cover(ctx, p, { tex: 'lona', color }, [n * 9, 5]);
  ctx.save();
  ctx.clip(p);
  if (n % 2) for (let k = 0; k < w; k += 15) tint(ctx, area([[k, 0], [k + 7, 0], [k + 13, h], [k + 6, h]]), 'rgba(242,234,212,0.72)');
  for (let i = 0; i < 9; i++) {
    const [a, b] = [w * rng.range(0.05, 0.95), h * rng.range(0.1, 0.8)];
    line(ctx, [[a, b], [a + rng.range(-24, 24), b + rng.range(6, 20)]], 'rgba(20,18,44,0.24)', rng.range(1.6, 4));
    line(ctx, [[a + 3, b], [a + rng.range(-14, 28), b + rng.range(6, 18)]], 'rgba(255,250,228,0.2)', rng.range(1, 2.4));
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 0.7);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  outline(ctx, p, 0.9);
  const mesh = new Mesh();
  for (let i = 0; i < 5; i++) mesh.put(rng.range(-0.36, 0.36) * w, rng.range(-0.26, 0.3) * h, rng.range(2, 9), rng.range(-1, 1), rng.range(-0.24, 0.24), 0, () => mesh.box(0, 0, 0, 4, rng.range(34, 62), 3.4, WOOD));
  for (let i = 0; i < 3; i++) mesh.put(rng.range(-0.32, 0.36) * w, rng.range(-0.1, 0.34) * h, 3, rng.range(0, 6), rng.range(-0.8, 0.8), 0, () => {
    mesh.box(0, 0, 0, 20, 13, 1.6, WOOD);
    for (const s of [-1, 1]) { mesh.box(0, s * 6, 0, 20, 1.4, 9, WOOD); mesh.box(s * 9.6, 0, 0, 1.4, 13, 9, WOOD); }
  });
  show(ctx, w, h, mesh, 0, 0.8);
  for (let i = 0; i < 22; i++) {
    const [x, y] = [w * rng.range(0.02, 0.98), h * rng.range(0.6, 1.06)];
    ctx.fillStyle = FRUIT.frutas[rng.int(6)];
    ctx.beginPath(); ctx.ellipse(x, y, 2.3, 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,230,0.36)';
    ctx.fillRect(x + 0.3, y - 1.2, 0.9, 0.8);
  }
}

/** Carreta de madera con dos ruedas y la carga a medio caer. */
export function carreta({ ctx, w, h, n, rng }: Work): void {
  const mesh = new Mesh();
  const paint: V3 = ([[62, 118, 130], [168, 70, 50], [94, 128, 70]] as V3[])[n % 3];
  mesh.put(0, 0, 0, Math.PI / 2, -0.06, 0, () => {
    mesh.box(0, 0, 10, 26, 48, 2.6, WOOD);
    for (const s of [-1, 1]) { mesh.box(s * 13, 0, 11, 1.6, 48, 8, stuff(paint, { dirt: 0.5 })); mesh.wheel(s * 15, -4, 10, 10, 3, RUBBER, STEEL); mesh.box(s * 9, 34, 11, 2, 26, 2, WOOD); }
    mesh.box(0, -24, 11, 26, 1.6, 8, stuff(paint, { dirt: 0.5 }));
    for (let i = 0; i < 7; i++) mesh.put(rng.range(-8, 8), rng.range(-17, 14), 13 + (i % 2) * 5, rng.range(0, 3), 0, 0, () => mesh.drum(0, 0, 0, 4.6, 5.4, stuff(([[120, 146, 62], [196, 110, 44], [206, 168, 62]] as V3[])[(i + n) % 3], { dirt: 0.2, shine: 0.2 })));
  });
  show(ctx, w, h, mesh, 0, 0.8);
}

/** Lo que se cayó al correr: fruta pisada, tablas y hojas. */
export function compras(ctx: Ctx, w: number, h: number, _o: Readonly<Record<string, string>>, rng: Rng): void {
  const m = (w * h) / 1225;
  // En tres o cuatro montones, no regado parejo.
  const heaps = Array.from({ length: 3 + rng.int(2) }, () => [rng.range(0.12, 0.88) * w, rng.range(0.24, 0.76) * h] as const);
  const near = (r: number): [number, number] => {
    const [hx, hy] = heaps[rng.int(heaps.length)];
    const [a, d] = [rng.range(0, TAU), r * rng.next() ** 1.4];
    return [Math.max(3, Math.min(w - 3, hx + Math.cos(a) * d * 1.4)), Math.max(3, Math.min(h - 3, hy + Math.sin(a) * d))];
  };
  for (let i = 0; i < m * 0.9; i++) {
    const [[x, y], c] = [near(26), rng.pick(FRUIT.frutas)];
    ctx.fillStyle = mix(c, '#3a261a', 0.35);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    for (let k = 0; k < 9; k++) ctx.lineTo(x + Math.cos((k / 9) * TAU) * rng.range(3, 7), y + Math.sin((k / 9) * TAU) * rng.range(2, 4.4));
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < m * 2.6; i++) {
    const [[x, y], c, r] = [near(24), mix(rng.pick(rng.chance(0.6) ? FRUIT.frutas : FRUIT.verduras), '#5a4632', rng.range(0, 0.5)), rng.range(1.7, 2.8)];
    ctx.fillStyle = 'rgba(14,18,42,0.4)';
    ctx.beginPath(); ctx.ellipse(x - 1.1, y + 1.1, r, r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.88, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,230,0.4)';
    ctx.fillRect(x + 0.2, y - r * 0.6, r * 0.4, r * 0.34);
  }
  for (let i = 0; i < m * 0.45; i++) {
    ctx.save();
    ctx.translate(...near(30));
    ctx.rotate(rng.range(0, TAU));
    const p = slab(-rng.range(5, 11), -1.4, rng.range(12, 20), 2.8, 0.9);
    cover(ctx, p, { tex: 'madera' }, [i * 11, 3]);
    outline(ctx, p, 0.5);
    ctx.restore();
  }
}
