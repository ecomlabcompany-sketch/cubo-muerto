/** La base del ejército que cayó en la avenida: puesto de mando, antena, contenedores y la torre que tumbaron. */
import type { Rng } from '../../core/rng';
import type { Work } from './work';
import { CHAR, show, STEEL, stuff, WOOD } from './clutter';
import { grain, Mesh, rough, type Skin, type V3 } from './mesh';
import { bag, tent } from './army';
import { area, blood, box, bullets, cover, fade, glow, line, outline, sign, slab, soft, soot, tint } from './masonry';

type Ctx = CanvasRenderingContext2D;

/** Malla de camuflaje: retazos de tela sobre una red que se hunde entre los postes. */
function net(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng): void {
  const n = 9;
  const edge = (k: number, top: boolean): [number, number] => [x + (w * k) / n + rng.range(-3, 3), (top ? y : y + h) + (k % 2 ? 5 : -4) + rng.range(-2, 2)];
  const p = area([...Array.from({ length: n + 1 }, (_, k) => edge(k, true)), ...Array.from({ length: n + 1 }, (_, k) => edge(n - k, false))]);
  ctx.save();
  ctx.translate(-5, 8);
  tint(ctx, p, 'rgba(12,12,26,0.34)');
  ctx.restore();
  ctx.save();
  ctx.clip(p);
  tint(ctx, p, 'rgba(44,50,28,0.5)');
  for (let i = 0; i < (w * h) / 46; i++) {
    const [px, py, r] = [x + rng.range(-4, w + 4), y + rng.range(-8, h + 8), rng.range(3, 7.5)];
    ctx.fillStyle = rng.pick(['#5d6a35', '#74793f', '#4a5a2c', '#8a7d4a', '#3f4a26', '#96894f']);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) ctx.lineTo(px + Math.cos((k / 6) * 6.28) * r * rng.range(0.4, 1.2), py + Math.sin((k / 6) * 6.28) * r * rng.range(0.3, 0.8));
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(24,26,14,0.45)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let k = -h; k < w; k += 9) { ctx.moveTo(x + k, y - 8); ctx.lineTo(x + k + h, y + h + 8); ctx.moveTo(x + k + h, y - 8); ctx.lineTo(x + k, y + h + 8); }
  ctx.stroke();
  ctx.restore();
  outline(ctx, p, 0.8, 'rgba(24,26,14,0.8)');
}

/** Lona quemada: un boquete con las costillas al aire y el borde carbonizado. */
function burnHole(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng): void {
  glow(ctx, x + w / 2, y + h / 2, w * 0.82, h * 1.1, 'rgba(10,8,8,0.85)', 'rgba(10,8,8,0)');
  const pts = Array.from({ length: 18 }, (_, k): [number, number] => {
    const a = (k / 18) * Math.PI * 2;
    const d = rng.range(0.7, 1.08);
    return [x + w / 2 + Math.cos(a) * w * 0.5 * d, y + h / 2 + Math.sin(a) * h * 0.5 * d];
  });
  const p = area(pts);
  tint(ctx, p, '#1a1512');
  ctx.save();
  ctx.clip(p);
  fade(ctx, x, y + h * 0.4, w, h * 0.7, 'rgba(84,66,48,0)', 'rgba(84,66,48,0.55)');
  for (let k = x + 8; k < x + w; k += 24) {
    ctx.strokeStyle = '#4a3c32';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(k, y - 4);
    ctx.quadraticCurveTo(k + rng.range(-7, 7), y + h * 0.5, k + rng.range(-3, 3), y + h + 4);
    ctx.stroke();
  }
  line(ctx, [[x, y + h * 0.3], [x + w, y + h * 0.36]], '#4a3c32', 2);
  ctx.restore();
  outline(ctx, p, 2, 'rgba(8,6,6,0.9)');
}

/** Puesto de mando: dos carpas grandes unidas por un porche. La de la derecha ardió. */
export function comando({ ctx, w, h, rng }: Work): void {
  const half = w * 0.47;
  tent(ctx, half, h, false, rng);
  net(ctx, 10, -22, half * 0.72, h * 0.52, rng);
  ctx.save();
  ctx.translate(w - half, 0);
  tent(ctx, half, h, false, rng);
  burnHole(ctx, half * 0.34, -12, half * 0.52, h * 0.6, rng);
  soot(ctx, half * 0.7, h * 0.62, 40, 40, 0.7);
  ctx.restore();
  // Porche: dos postes, una lona tensada y el mapa regado en la entrada.
  const [px, pw, top] = [w / 2 - 34, 68, h - 47];
  for (const x of [px + 4, px + pw - 4]) line(ctx, [[x, h - 4], [x, top + 12]], '#4d3e2e', 3);
  tint(ctx, box(px + 4, top + 14, pw - 8, h - top - 18), 'rgba(12,10,12,0.72)');
  const roof = soft([[px - 5, top - 14], [px + pw + 5, top - 14], [px + pw + 8, top + 14], [px - 8, top + 14]], 4);
  cover(ctx, roof, { tex: 'lona', color: '#8a8a5c' }, [px, top]);
  fade(ctx, px - 8, top - 14, pw + 16, 28, 'rgba(255,248,222,0.2)', 'rgba(16,14,24,0.24)', 'down', roof);
  outline(ctx, roof);
  sign(ctx, w / 2 - 58, top + 8, 116, 15, 'PUESTO DE MANDO', '#3f4730', '#e9e2c8', rng, 0.02, 0.3);
  for (let l = 0; l < 2; l++) for (const [x, k] of [[px - 26, 3], [px + pw - 8, 3]] as const) for (let i = 0; i < k - l; i++) bag(ctx, x + i * 13 + l * 6, h - 9 - l * 5.6, 14, 7.4, rng, 0.06);
  bullets(ctx, w * 0.24, h - 14, 60, 9, rng);
  bullets(ctx, w * 0.8, h - 13, 44, 7, rng);
  blood(ctx, w / 2 + 8, h - 3, 8, rng);
}

/** Antena de radio: torre de celosía sobre su losa, con tirantes y un plato torcido. */
export function antena({ ctx, w, h, rng }: Work): void {
  const [x, base, tall] = [w / 2, h - 14, 108];
  const pad = slab(5, base - 14, w - 10, 26, 3.6);
  cover(ctx, pad, { tex: 'concreto' }, [3, 8]);
  outline(ctx, pad, 0.7);
  line(ctx, [[x - 34, base + 24], [x, base]], 'rgba(14,18,42,0.42)', 5);
  const wide = (t: number): number => 9 - t * 6;
  for (const s of [-1, 1]) line(ctx, [[x + s * wide(0), base], [x + s * wide(1), base - tall]], '#5c5f5a', 2.2);
  for (let k = 0; k < 11; k++) {
    const [a, b] = [k / 11, (k + 1) / 11];
    const s = k % 2 ? 1 : -1;
    line(ctx, [[x - s * wide(a), base - tall * a], [x + s * wide(b), base - tall * b]], '#7c7e76', 1.1);
    line(ctx, [[x - wide(a), base - tall * a], [x + wide(a), base - tall * a]], '#5c5f5a', 0.9);
  }
  for (const [dx, dy] of [[-32, 8], [32, 6]] as const) line(ctx, [[x, base - tall * 0.8], [x + dx, base + dy]], 'rgba(40,40,38,0.75)', 0.7);
  for (const [dx, t] of [[-1, 0.98], [1, 0.9]] as const) line(ctx, [[x, base - tall * t], [x + dx * 12, base - tall * t - 3]], '#3c3e3a', 1.6);
  line(ctx, [[x, base - tall], [x, base - tall - 16]], '#8f2a22', 1.8);
  // Plato.
  const dish = new Path2D();
  dish.ellipse(x + 11, base - tall * 0.6, 11, 13, -0.4, 0, 7);
  cover(ctx, dish, { tex: 'revoque', color: '#c9cbc2' });
  fade(ctx, x, base - tall * 0.6 - 13, 22, 26, 'rgba(16,16,30,0.42)', 'rgba(16,16,30,0)', 'right');
  outline(ctx, dish, 0.9);
  line(ctx, [[x + 11, base - tall * 0.6], [x + 20, base - tall * 0.6 - 4]], '#3c3e3a', 1.2);
  // Caja de radios, abierta y con cables sueltos.
  const crate = slab(x - 24, base - 13, 15, 17, 2);
  cover(ctx, crate, { tex: 'revoque', color: '#6d7050' });
  tint(ctx, slab(x - 22, base - 10, 11, 9, 1.4), '#171513');
  outline(ctx, crate, 0.8);
  for (let i = 0; i < 4; i++) line(ctx, [[x - 18, base - 4], [x - 26 + rng.range(-6, 22), base + rng.range(6, 12)]], rng.pick(['#8f2a22', '#22282c', '#c99a2c']), 0.9);
}

const PAINTS: Readonly<Record<string, V3>> = { verde: [92, 98, 62], blanco: [204, 200, 186], azul: [64, 96, 128], naranja: [176, 92, 44], rojo: [140, 54, 44] };

/** Le marca a un material los nervios de la lámina de un contenedor. */
export const ribbed = (steel: Skin): Skin => (x, y, z, nx, ny, nz, out) => {
  steel(x, y, z, nx, ny, nz, out);
  const wave = Math.sin((Math.abs(nx) > 0.6 || nz > 0.6 ? y : x) * 0.92);
  const k = 1 + wave * 0.15;
  out[0] *= k; out[1] *= k; out[2] *= k;
};

/** Contenedor de acero, con las puertas del extremo abiertas a la fuerza. */
export function contenedor({ ctx, w, h, o, n }: Work): void {
  const long = w >= h;
  const L = (long ? w : h) - 16;
  const W = Math.min(long ? h : w, 74) - 14;
  const paint = PAINTS[o.color ?? 'verde'] ?? PAINTS.verde;
  const wall = ribbed(stuff(paint, { rust: 0.4, dirt: 0.4, shine: 0.16, seed: n + 2, size: 0.1 }));
  const frame = stuff([paint[0] * 0.7, paint[1] * 0.7, paint[2] * 0.7], { rust: 0.5, dirt: 0.3 });
  const mesh = new Mesh();
  mesh.box(0, 0, 2, W, L, 38, wall);
  for (const s of [-1, 1]) for (const e of [-1, 1]) mesh.box((s * W) / 2, (e * L) / 2, 1, 3.4, 3.4, 41, frame);
  for (const s of [-1, 1]) for (const z of [1, 38.6]) mesh.box((s * W) / 2, 0, z, 3, L, 2.6, frame);
  for (const e of [-1, 1]) for (const z of [1, 38.6]) mesh.box(0, (e * L) / 2, z, W, 3, 2.6, frame);
  // Extremo abierto: lo negro de adentro y las dos hojas.
  const dark: Skin = (x, y, z, _a, _b, _c, out) => { const v = 16 + grain(x, y, z) * 12; out[0] = v + 4; out[1] = v + 1; out[2] = v; out[3] = 0; };
  mesh.box(0, L / 2 + 0.6, 4, W - 6, 1, 33, dark);
  mesh.put(-W / 2, L / 2 + 1, 3, 0.55, 0, 0, () => mesh.box(-1, W / 4, 0, 2.4, W / 2 - 2, 35, wall));
  mesh.put(W / 2, L / 2 + 1, 3, -0.2, 0, 0, () => mesh.box(1, W / 4, 0, 2.4, W / 2 - 2, 35, wall));
  show(ctx, w, h, mesh, (long ? -Math.PI / 2 : 0) + ((Number(o.giro ?? 0) + ((n % 3) - 1) * 2) / 360) * Math.PI * 2, 1, 1.1);
}

/** Torre de vigilancia tumbada: patas, plataforma reventada y el techo doblado. */
export function torrecaida({ ctx, w, h, rng }: Work): void {
  const mesh = new Mesh();
  const zinc: Skin = (x, y, z, _nx, _ny, _nz, out) => {
    const r = Math.max(0, Math.min(1, (rough(x * 0.08, y * 0.08, z * 0.1) - 0.5) * 5));
    const v = 0.84 + Math.sin(x * 1.1) * 0.12 + grain(x * 0.4, y * 0.4, z) * 0.12;
    out[0] = (150 - 30 * r) * v; out[1] = (156 - 82 * r) * v; out[2] = (158 - 112 * r) * v; out[3] = 0.2 * (1 - r);
  };
  for (const [x, z] of [[-19, 2], [19, 2], [-19, 27], [17, 24]] as const) mesh.put(x, -10, z, rng.range(-0.05, 0.05), rng.range(-0.05, 0.03), 0, () => mesh.box(0, 0, 0, 5, 84, 5, WOOD));
  for (const [y, a] of [[-42, 0.7], [-16, -0.7]] as const) mesh.put(0, y, 28, a, 0, 0, () => mesh.box(0, 0, 0, 48, 3.6, 2, WOOD));
  for (let i = 0; i < 6; i++) mesh.put(-22 + i * 9, 33, 1, rng.range(-0.1, 0.1), 1.3 + rng.range(-0.1, 0.2), 0, () => mesh.box(0, 14, 0, 8, 34, 2, WOOD));
  mesh.put(4, 54, 6, 0.24, -0.34, 0.1, () => mesh.box(0, 0, 0, 56, 30, 1.8, zinc));
  mesh.put(-14, 60, 2, -0.5, 0.2, 0, () => mesh.box(0, 0, 0, 32, 20, 1.6, zinc));
  mesh.put(-27, 6, 1, 0.9, 0, 0, () => mesh.box(0, 0, 0, 44, 5, 2.4, WOOD));
  mesh.put(26, -28, 1, -0.4, 0, 0, () => mesh.box(0, 0, 0, 3, 30, 3, STEEL));
  show(ctx, w, h, mesh, (w >= h ? -Math.PI / 2 : 0) + 0.12, 0.9);
  for (let i = 0; i < 9; i++) {
    const [x, y] = [w * rng.range(0.3, 0.78), h * rng.range(0.66, 0.98)];
    fade(ctx, x - 3, y + 5, 14, 4, 'rgba(12,11,20,0.36)', 'rgba(12,11,20,0)');
    bag(ctx, x, y, 13.4, 7.2, rng, rng.range(0, 0.2));
  }
}

/** Pedazos de lata quemada: lo que voló de un vehículo o de una nave. */
export function restos({ ctx, w, h, n, rng }: Work): void {
  const mesh = new Mesh();
  const olive = stuff([88, 92, 60], { rust: 0.5, dirt: 0.4, seed: n });
  for (let i = 0; i < 4; i++) {
    const [a, b, k] = [rng.range(9, 24), rng.range(6, 15), rng.range(-0.9, 0.9)];
    mesh.put(rng.range(-8, 8), rng.range(-7, 7), rng.range(0, 5), rng.range(0, 6), k, rng.range(-0.7, 0.7), () => mesh.box(0, 0, 0, a, b, 1.5, i % 2 ? CHAR : olive));
  }
  mesh.put(rng.range(-6, 6), rng.range(-6, 6), 0, rng.range(0, 3), 0, 0, () => mesh.drum(0, -9, 3, 3.4, 18, CHAR, true));
  show(ctx, w, h, mesh, 0, 0.8);
}
