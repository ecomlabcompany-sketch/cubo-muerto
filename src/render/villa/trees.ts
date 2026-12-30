/** Árboles con follaje de verdad: cientos de hojas al sol, tronco y sombra entre las ramas. */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { BLOOMS } from '../../world/pieces';
import { mix } from '../color';
import type { Work } from './work';
import { area, cover, line, outline, slab } from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;
type Leaves = readonly [shade: string, mid: string, sun: string, spark: string];

export const GREENS: readonly Leaves[] = [
  ['#1d3413', '#3c6a22', '#6b9a35', '#aecb58'], ['#20381a', '#457230', '#78a047', '#b6cf74'], ['#2a3813', '#5c7024', '#95a536', '#d0d060'], ['#173319', '#32642d', '#589145', '#98c068'],
];
const BLOOM: Readonly<Record<string, Leaves>> = {
  amarillo: ['#75500a', '#d2960f', '#f7c21c', '#ffe88a'], rosa: ['#74314f', '#c25b85', '#ea92b4', '#fbd0df'], naranja: ['#74340c', '#cf6c1b', '#f29a38', '#ffcf84'],
};
const DRY: Leaves = ['#3a2c1c', '#6b5232', '#8f7146', '#b59763'];

/** Copa: una base oscura con el borde roto y, encima, hojas cada vez más claras hacia el sol. */
export function crown(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, leaves: Leaves, rng: Rng, thick = 1): void {
  const lobes = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * TAU + rng.range(-0.2, 0.2);
    const d = i % 4 === 0 ? rng.range(0.1, 0.4) : rng.range(0.52, 0.72);
    return { x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, r: rng.range(0.32, 0.46) };
  });
  const shape = new Path2D();
  for (const l of lobes) {
    const ring: [number, number][] = [];
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU;
      const d = rng.range(0.86, 1.13);
      ring.push([l.x + Math.cos(a) * rx * l.r * d, l.y + Math.sin(a) * ry * l.r * d]);
    }
    area(ring, shape);
  }
  outline(ctx, shape, 1.6, 'rgba(16,16,10,0.9)');
  ctx.fillStyle = leaves[0];
  ctx.fill(shape);
  const count = Math.round(rx * ry * 0.62 * thick);
  const list: { x: number; y: number; l: number; s: number; a: number }[] = [];
  for (let i = 0; i < count; i++) {
    const lobe = lobes[rng.int(lobes.length)];
    const a = rng.range(0, TAU);
    const d = Math.sqrt(rng.next()) * 1.06;
    const [x, y] = [lobe.x + Math.cos(a) * rx * lobe.r * d, lobe.y + Math.sin(a) * ry * lobe.r * d];
    // La luz de toda la copa y la de cada gajo.
    const light = 0.42 + ((x - cx) / rx) * 0.24 - ((y - cy) / ry) * 0.32 + (Math.cos(a) * 0.12 - Math.sin(a) * 0.2) * d + rng.range(-0.2, 0.2);
    list.push({ x, y, l: light, s: rng.range(1, 2.1), a: rng.range(0, Math.PI) });
  }
  list.sort((p, q) => p.l - q.l);
  for (const { x, y, l, s, a } of list) {
    ctx.fillStyle = l < 0.2 ? leaves[0] : l < 0.46 ? leaves[1] : l < 0.74 ? leaves[2] : leaves[3];
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.52, a, 0, TAU);
    ctx.fill();
  }
}

/** Tronco con corteza, ensanchado en el pie. */
function trunk(ctx: Ctx, x: number, y: number, w: number, tall: number, rng: Rng, color = '#6d5742'): void {
  const p = area([[x - w * 0.9, y + 1.4], [x - w * 0.5, y - 3], [x - w * 0.42, y - tall], [x + w * 0.42, y - tall], [x + w * 0.5, y - 3], [x + w * 0.95, y + 1], [x + w * 0.2, y + 2.6]]);
  cover(ctx, p, { tex: 'madera', color, turn: true, size: 0.5 }, [x, y]);
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = 'rgba(16,12,14,0.5)';
  ctx.fillRect(x - w, y - tall, w * 0.8, tall + 4);
  ctx.fillStyle = 'rgba(10,9,12,0.5)';
  ctx.fillRect(x - w, y - tall, w * 2, tall * 0.34);
  ctx.restore();
  outline(ctx, p, 0.8);
  if (rng.chance(0.5)) line(ctx, [[x, y - tall * 0.5], [x + w * 1.2, y - tall * 0.8]], mix(color, '#201812', 0.4), w * 0.26);
}

function branches(ctx: Ctx, x: number, y: number, tall: number, reach: number, rng: Rng, color = '#4f3f31'): void {
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i / 6 - 0.5) * 2.3 + rng.range(-0.12, 0.12);
    const l = tall * rng.range(0.6, 1);
    const mid: [number, number] = [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5];
    const end: [number, number] = [x + Math.cos(a) * l + rng.range(-3, 3), y + Math.sin(a) * l];
    line(ctx, [[x, y], mid, end], color, rng.range(1.1, 2.2));
    for (let k = 0; k < 3; k++) {
      const b = a + rng.range(-0.9, 0.9);
      const from = k === 0 ? mid : end;
      line(ctx, [from, [from[0] + Math.cos(b) * reach * rng.range(0.2, 0.5), from[1] + Math.sin(b) * reach * rng.range(0.2, 0.42)]], color, 0.7);
    }
  }
}

/** Variante desde la que un árbol de letra es un guayacán en flor: una por cada color de `BLOOMS`. */
export const BLOOMING = 9;

/** Cómo está un árbol de letra según su variante. */
export const stateOf = (look: number): 'flor' | 'quemado' | 'seco' | 'verde' => (look >= BLOOMING ? 'flor' : look % 6 === 5 ? 'quemado' : look % 7 === 3 ? 'seco' : 'verde');

/** Árbol de letra. Uno de cada seis está seco o chamuscado. `paved` lo pone en su cuadro de tierra, en el andén. */
export function tree(ctx: Ctx, w: number, h: number, look: number, rng: Rng, paved: boolean): void {
  const big = w > 40;
  const [cx, foot] = [w / 2, h / 2 + (big ? 20 : 11)];
  if (paved) {
    const p = slab(cx - 11, foot - 6, 22, 12, 3);
    cover(ctx, p, { tex: 'tierra' });
    ctx.fillStyle = 'rgba(16,12,14,0.32)';
    ctx.fill(slab(cx - 11, foot - 6, 22, 3, [3, 3, 0, 0]));
    outline(ctx, p, 1.6, '#8a8274');
    outline(ctx, p, 0.6);
  }
  const [r, lift] = big ? [35, 34] : [21, 25];
  const state = stateOf(look);
  if (state === 'flor') {
    trunk(ctx, cx, foot, big ? 5.4 : 3.4, lift, rng, '#75624f');
    branches(ctx, cx, foot - lift + 6, r * 0.9, r * 0.8, rng);
    crown(ctx, cx, foot - lift - r * 0.4, r, r * 0.82, BLOOM[BLOOMS[look - BLOOMING]], rng, 0.95);
    return;
  }
  const dead = state === 'quemado';
  trunk(ctx, cx, foot, big ? 6 : 3.6, lift, rng, dead ? '#4a4038' : '#6d5742');
  if (dead) {
    branches(ctx, cx, foot - lift + 4, big ? 34 : 22, r, rng, '#3b322c');
    return;
  }
  branches(ctx, cx, foot - lift + 6, r * 0.7, r * 0.6, rng);
  crown(ctx, cx + rng.range(-1.5, 1.5), foot - lift - r * 0.4, r, r * 0.84, state === 'seco' ? DRY : GREENS[look % GREENS.length], rng);
}

/** Guayacán: florece sin hojas, con las ramas a la vista. */
export function guayacan({ ctx, w, h, o, rng }: Work): void {
  const big = w > 40;
  const [cx, foot] = [w / 2, h / 2 + (big ? 22 : 11)];
  const [r, lift] = big ? [35, 34] : [21, 25];
  if (big) {
    // Matera redonda de piedra: explica por qué no se puede pegar uno al tronco.
    for (const [k, dy, c] of [[1, 3.4, 'rgba(18,14,20,0.62)'], [1, 0, ''], [0.84, 0, '']] as const) {
      const p = new Path2D();
      p.ellipse(cx, foot - 2 + dy, 31 * k, 14.4 * k, 0, 0, TAU);
      cover(ctx, p, { tex: k < 1 ? 'tierra' : 'concreto' }, [cx, foot]);
      if (c) { ctx.fillStyle = c; ctx.fill(p); }
      outline(ctx, p, 0.7);
    }
  }
  trunk(ctx, cx, foot, big ? 5.4 : 3.4, lift, rng, '#75624f');
  branches(ctx, cx, foot - lift + 6, r * 0.9, r * 0.8, rng);
  crown(ctx, cx, foot - lift - r * 0.4, r, r * 0.8, BLOOM[o.color ?? 'amarillo'] ?? BLOOM.amarillo, rng, 0.9);
}

/** Ceiba vieja: raíces anchas y una copa enorme. */
export function ceiba({ ctx, w, h, rng }: Work): void {
  const [cx, foot] = [w / 2, h - 16];
  const bed = new Path2D();
  bed.ellipse(cx, foot + 1, 47, 14, 0, 0, TAU);
  cover(ctx, bed, { tex: 'tierra' });
  outline(ctx, bed, 0.6, 'rgba(60,44,28,0.5)');
  const roots = area([
    [cx - 46, foot + 9], [cx - 32, foot - 1], [cx - 15, foot - 10], [cx - 10, foot - 42], [cx + 10, foot - 42], [cx + 15, foot - 11], [cx + 33, foot - 2], [cx + 47, foot + 8], [cx + 30, foot + 5], [cx + 20, foot + 13],
    [cx + 13, foot + 4], [cx + 3, foot + 14], [cx - 4, foot + 5], [cx - 17, foot + 13], [cx - 22, foot + 4],
  ]);
  cover(ctx, roots, { tex: 'madera', color: '#7b6a56', turn: true, size: 0.7 }, [cx, foot]);
  ctx.save();
  ctx.clip(roots);
  ctx.fillStyle = 'rgba(16,12,16,0.44)';
  ctx.fillRect(cx - 48, foot - 44, 42, 62);
  ctx.fillRect(cx - 30, foot - 44, 60, 16);
  ctx.restore();
  outline(ctx, roots, 0.9);
  crown(ctx, cx, foot - 62, 52, 40, GREENS[rng.int(GREENS.length)], rng);
}

/** Seto descuidado. */
export function seto({ ctx, w, h, rng }: Work): void {
  const step = 15;
  for (let y = h > w ? 8 : h / 2; y < h - 3; y += step) for (let x = w >= h ? 9 : w / 2; x < w - 3; x += step) crown(ctx, x, y - 6, 12.5, 11, GREENS[rng.int(4)], rng, 1.2);
}

/** Matera larga de concreto, con matas medio secas. */
export function jardinera({ ctx, w, h, rng }: Work): void {
  const [y, tall] = [6, 11];
  const front = slab(2, h - tall, w - 4, tall - 2, [0, 0, 2.8, 2.8]);
  const top = slab(2, y - tall + 2, w - 4, h - y - 2, [3.2, 3.2, 0, 0]);
  cover(ctx, top, { tex: 'tierra' });
  cover(ctx, front, { tex: 'concreto' });
  ctx.fillStyle = 'rgba(16,12,20,0.3)';
  ctx.fill(front);
  ctx.strokeStyle = fillOf(ctx, 'concreto', [3, 5]);
  ctx.lineWidth = 3.6;
  ctx.stroke(top);
  outline(ctx, top);
  outline(ctx, front);
  for (let x = 9; x < w - 6; x += rng.range(9, 14)) crown(ctx, x, h / 2 - tall + rng.range(-1, 3), 8, 7, rng.chance(0.4) ? DRY : GREENS[rng.int(4)], rng, 1.2);
}
