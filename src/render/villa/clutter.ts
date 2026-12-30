/** Vehículos grandes y enseres de las escenas, modelados en 3D: bus, tanqueta, motos, barricadas, camillas, cajas y muebles. */
import { TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import { renderAt, type Work } from './work';
import { armyTruck, razor } from './army';
import { grain, Mesh, meshShadow, renderMesh, rough, type Skin, type V3 } from './mesh';
import { blood, bullets, chunk, cover, fade, glow, line, outline, sign, slab, soft, stone, tint, tire } from './masonry';
import { shards, shells } from './litter';

type Ctx = CanvasRenderingContext2D;

const set = (out: Float32Array, r: number, g: number, b: number, shine = 0): void => {
  out[0] = r;
  out[1] = g;
  out[2] = b;
  out[3] = shine;
};

/** Material parejo con mugre, óxido y brillo a gusto. */
export function stuff([r, g, b]: V3, look: { rust?: number; dirt?: number; shine?: number; seed?: number; size?: number } = {}): Skin {
  const { rust = 0, dirt = 0.4, shine = 0, seed = 3, size = 0.16 } = look;
  return (x, y, z, _nx, _ny, nz, out) => {
    const n = rough(x * size + seed, y * size, z * size);
    const v = 0.82 + n * 0.36;
    const k = Math.max(0, Math.min(1, (n - (0.72 - rust * 0.34)) * 9)) * (rust > 0 ? 1 : 0);
    const d = Math.max(0, Math.min(0.6, dirt * (n * 0.8 + (nz > 0.6 ? 0.08 : 0) + Math.max(0, 6 - z) * 0.04)));
    const [cr, cg, cb] = [r + (112 - r) * k, g + (62 - g) * k, b + (38 - b) * k];
    set(out, (cr + (140 - cr) * d) * v, (cg + (122 - cg) * d) * v, (cb + (96 - cb) * d) * v, shine * (1 - d) * (1 - k));
  };
}
/** Lata quemada: tizne, óxido que asoma por vetas y algo de ceniza arriba. */
export const CHAR: Skin = (x, y, z, _nx, _ny, nz, out) => {
  const n = rough(x * 0.085 + 3, y * 0.075, z * 0.12);
  const fine = grain(x * 0.6, y * 0.6, z * 0.6);
  const rust = Math.max(0, Math.min(1, (n - 0.36) * 2.9)) * (0.55 + fine * 0.5);
  const ash = Math.max(0, Math.min(0.5, (rough(x * 0.13, y * 0.13 + 40, z * 0.13) - 0.58) * 4)) * Math.max(0, nz);
  const v = 0.72 + fine * 0.5;
  const [r, g, b] = [48 + 50 * rust, 42 + 20 * rust, 39 + 4 * rust];
  set(out, (r + (128 - r) * ash) * v, (g + (122 - g) * ash) * v, (b + (114 - b) * ash) * v);
};
export const WOOD: Skin = (x, y, z, _a, _b, _c, out) => {
  const v = 0.78 + 0.16 * Math.sin((y + z) * 2.3 + grain(x * 0.12, y * 0.4, z * 0.4) * 7) * 0.4 + grain(x * 0.4, y * 0.9, z * 0.9) * 0.3;
  set(out, 138 * v, 106 * v, 72 * v);
};
export const RUBBER = stuff([38, 36, 36], { dirt: 0.36 });
export const STEEL = stuff([120, 122, 120], { rust: 0.4, dirt: 0.3, shine: 0.5 });
const CLOTH = (c: V3, seed = 1): Skin => stuff(c, { dirt: 0.5, seed, size: 0.09 });

/** Dibuja un modelo con su sombra, centrado en la pieza. */
export function show(ctx: Ctx, w: number, h: number, mesh: Mesh, turn = 0, line_ = 0.9, melt = 0): void {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = 'rgba(12,11,20,0.44)';
  meshShadow(ctx, mesh, Math.PI / 2 + turn);
  ctx.restore();
  renderAt(ctx, w / 2, h / 2, (scale) => renderMesh(mesh, Math.PI / 2 + turn, scale, { line: line_, melt }));
}

/** Bus urbano. `estado=quemado`; `giro` en grados lo deja atravesado. Mira hacia la derecha. */
export function autobus({ ctx, w, h, o, n }: Work): void {
  const long = w >= h;
  const mesh = busMesh((long ? w : h) - 10, 48, o.estado === 'quemado', o.color, n);
  show(ctx, w, h, mesh, (long ? -Math.PI / 2 : 0) + (Number(o.giro ?? 0) / 360) * TAU, 1);
}

/** `low`: cuánto se le quita de alto, que sale de las ventanas y de los costados. */
export function busMesh(length: number, width: number, burnt: boolean, color: string | undefined, seed: number, low = 0): Mesh {
  const mesh = new Mesh();
  const [sill, eave] = [19 - low * 0.42, 34 - low];
  const [L, W] = [length / 2, width / 2];
  const paint: V3 = color === 'azul' ? [62, 88, 112] : color === 'verde' ? [84, 104, 78] : [146, 62, 44];
  const pillars = Math.round(length / 21);
  const skin: Skin = (x, y, z, nx, ny, nz, out) => {
    const nn = rough(x * 0.07 + seed, y * 0.07, z * 0.09);
    const side = Math.abs(nx) > 0.6;
    const ends = Math.abs(ny) > 0.6;
    const band = z > sill && z < eave;
    const slot = ((y + L) / length) * pillars;
    const post = Math.abs((slot % 1) - 0.5) > 0.43;
    if ((side && band && !post && Math.abs(y) < L - 3) || (ends && z > sill - 1 && z < eave + 1 && Math.abs(x) < W - 6 && Math.abs(x) > 0.6)) {
      const out_ = burnt || grain(Math.floor(slot) * 7.3 + (x > 0 ? 40 : 0), seed, 2) > 0.52;
      if (out_) { set(out, 15, 12, 12); return; }
      const d = nn * 0.6;
      set(out, 44 + 90 * d, 56 + 70 * d, 62 + 44 * d, 0.7);
      return;
    }
    if (burnt) { CHAR(x, y, z, nx, ny, nz, out); return; }
    let [r, g, b] = nz > 0.6 ? [170, 166, 152] : z > eave || (z > sill - 2.6 && z < sill - 0.4) ? [178, 172, 156] : [paint[0], paint[1], paint[2]];
    if (side && z < 6) [r, g, b] = [52, 50, 48];
    if (ends && ny > 0 && z > 7 && z < 11 && Math.abs(x) > W - 11) { set(out, 196, 188, 160, 0.7); return; }
    if (ends && ny < 0 && z > 8 && z < 13 && Math.abs(x) > W - 8) { set(out, 130, 28, 22, 0.5); return; }
    if (side && x > 0 && Math.abs(Math.abs(y - L * 0.72) - 8) < 0.5 && z < eave) { set(out, 26, 24, 24); return; }
    const v = 0.82 + nn * 0.34;
    const rust = Math.max(0, Math.min(1, (nn - 0.6 + (z < 9 ? 0.05 : 0)) * 12));
    const dust = Math.max(0.05, Math.min(0.6, nn * 0.44 + (12 - z) * 0.03 + (nz > 0.6 ? 0.08 : 0)));
    [r, g, b] = [r + (112 - r) * rust, g + (62 - g) * rust, b + (38 - b) * rust];
    set(out, (r + (144 - r) * dust) * v, (g + (128 - g) * dust) * v, (b + (102 - b) * dust) * v, 0.25 * (1 - dust));
  };
  const rows: V3[][] = [];
  for (const [y, k] of [[-L, 5], [-L + 1, 2.8], [-L + 2.8, 1], [-L + 6, 0], [0, 0], [L - 6, 0], [L - 2.8, 1.1], [L - 1, 3], [L, 5.4]] as const) {
    const [a, top] = [W - k, 39 - low - k * 0.7 - (burnt && Math.abs(y) < 5 ? 3 : 0)];
    rows.push([[a, y, 5], [a + 0.2, y, sill - 1], [a - 0.3, y, eave], [a - 3, y, top - 1], [a - 8, y, top], [0, y, top + 0.6], [-a + 8, y, top], [-a + 3, y, top - 1], [-a + 0.3, y, eave], [-a - 0.2, y, sill - 1], [-a, y, 5]]);
  }
  mesh.loft(rows, skin);
  mesh.face([...rows[rows.length - 1]].reverse(), skin);
  mesh.face(rows[0], skin);
  for (const y of [-0.3, 0.31]) for (const s of [-1, 1]) mesh.wheel(s * (W - 3), y * length, burnt ? 5 : 8, burnt ? 5.4 : 8, 7, burnt ? CHAR : RUBBER, burnt ? CHAR : STEEL);
  if (!burnt) for (const y of [-0.24, 0.12]) mesh.box(0, y * length, 39.4 - low, 17, 13, 3.2, stuff([142, 138, 128], { rust: 0.3 }));
  return mesh;
}

/** Tanqueta de cuatro ejes con torreta. `estado=quemada` la deja en los huesos. */
export function tanqueta({ ctx, w, h, o, n }: Work): void {
  const long = w >= h;
  const mesh = new Mesh();
  const burnt = o.estado === 'quemada';
  const olive = burnt ? CHAR : stuff([96, 98, 66], { dirt: 0.62, rust: 0.16, seed: n, size: 0.08 });
  const dark = burnt ? CHAR : stuff([48, 48, 40], { dirt: 0.4 });
  const L = ((long ? w : h) - 12) / 2;
  const plate = (pts: V3[]): void => { mesh.face(pts, olive); mesh.face(pts.map(([x, y, z]): V3 => [-x, y, z]).reverse(), olive); };
  // Casco de planchas inclinadas.
  plate(([[21, -L, 14], [24, -L + 8, 14], [24, L - 14, 14], [19, L, 12], [15, L, 7], [18, -L, 7]] as V3[]).reverse());
  plate(([[24, -L + 8, 14], [18, -L + 10, 27], [18, L - 22, 27], [24, L - 14, 14]] as V3[]).reverse());
  plate([[21, -L, 14], [16, -L + 6, 27], [18, -L + 10, 27], [24, -L + 8, 14]]);
  mesh.face([[-18, -L + 10, 27], [-16, -L + 6, 27], [16, -L + 6, 27], [18, -L + 10, 27], [18, L - 22, 27], [-18, L - 22, 27]], olive);
  mesh.face([[-18, L - 22, 27], [18, L - 22, 27], [24, L - 14, 14], [19, L, 12], [-19, L, 12], [-24, L - 14, 14]], olive);
  mesh.face([[-19, L, 12], [19, L, 12], [15, L, 7], [-15, L, 7]], dark);
  mesh.face([[-16, -L + 6, 27], [-21, -L, 14], [21, -L, 14], [16, -L + 6, 27]], olive);
  for (const k of [-0.68, -0.24, 0.2, 0.62]) for (const s of [-1, 1]) mesh.wheel(s * 21, k * L, burnt ? 5.6 : 8.4, burnt ? 6 : 8.4, 8, burnt ? CHAR : RUBBER, burnt ? CHAR : stuff([84, 84, 58]));
  for (const s of [-1, 1]) mesh.box(s * 9, L - 17, 23, 8, 3, 4, dark);
  mesh.put(0, -6, 27, Number(o.torreta ?? 0.5), 0, 0, () => {
    mesh.drum(0, 0, 0, 13, 8, olive);
    mesh.box(0, 1, 7.4, 13, 13, 3.4, olive);
    mesh.drum(0, 11, 4.4, 1.9, 27, dark, true);
    mesh.box(5, -4, 10, 6, 6, 2, dark);
  });
  mesh.box(-10, -L + 16, 27, 10, 13, 5, burnt ? CHAR : stuff([110, 100, 74]));
  mesh.box(11, -L + 14, 27, 9, 9, 7, burnt ? CHAR : stuff([86, 90, 60]));
  show(ctx, w, h, mesh, (long ? -Math.PI / 2 : 0) + (Number(o.giro ?? 0) / 360) * TAU, 1, 1.8);
}

function bikeMesh(paint: V3, burnt: boolean): Mesh {
  const mesh = new Mesh();
  const body = burnt ? CHAR : stuff(paint, { dirt: 0.5, shine: 0.5, rust: 0.2 });
  const dark = burnt ? CHAR : stuff([44, 42, 42], { dirt: 0.3 });
  for (const y of [-10.5, 10.5]) mesh.wheel(0.01, y, 5.4, 5.4, 2.8, burnt ? CHAR : RUBBER, STEEL);
  mesh.box(0, 0, 4.6, 5, 9, 6, dark);
  mesh.box(0, 3.4, 11, 5.4, 8, 4, body);
  mesh.box(0, -5.4, 11.4, 5.4, 12, 2.4, dark);
  mesh.box(0, -12, 11, 4, 5, 2, body);
  mesh.box(0, 9.4, 10, 2, 2, 8, STEEL);
  mesh.box(0, 8.4, 17.4, 15, 1.8, 1.6, dark);
  mesh.box(0, 11.4, 13.6, 4.4, 2.4, 4, burnt ? CHAR : stuff([186, 182, 160], { shine: 0.7 }));
  return mesh;
}

/** Moto parada o caída. */
export function moto({ ctx, w, h, o, n, rng }: Work): void {
  const paints: V3[] = [[120, 40, 34], [44, 58, 84], [58, 58, 58], [138, 122, 60]];
  const mesh = bikeMesh(paints[n % 4], o.estado === 'quemada');
  if (o.caida || n % 3 === 0) {
    const fallen = new Mesh();
    for (const s of mesh.skins) fallen.skins.push(s);
    // Volcada sobre su costado.
    const lay = ([x, y, z]: V3): V3 => [z - 8, y, 4 - x];
    for (const t of mesh.tris) fallen.tris.push({ ...t, a: lay(t.a), b: lay(t.b), c: lay(t.c), na: lay2(t.na), nb: lay2(t.nb), nc: lay2(t.nc) });
    show(ctx, w, h, fallen, rng.range(0, TAU), 0.8);
    return;
  }
  show(ctx, w, h, mesh, o.giro ? (Number(o.giro) / 360) * TAU : rng.range(-0.5, 0.5) + (n % 2 ? Math.PI / 2 : 0), 0.8);
}
const lay2 = ([x, y, z]: V3): V3 => [z, y, -x];

// ───────────────────────────── Muebles y barricadas ─────────────────────────────

function mattress(mesh: Mesh, c: V3, seed: number): void {
  mesh.box(0, 0, 0, 26, 50, 6.4, (x, y, z, nx, ny, nz, out) => {
    const n = rough(x * 0.1 + seed, y * 0.1, z * 0.1);
    const stripe = Math.abs((x * 0.16 + y * 0.16 + 40) % 1 - 0.5) < 0.12 ? 0.8 : 1;
    const stain = Math.max(0, (n - 0.56) * 4);
    const v = (0.8 + n * 0.3) * stripe;
    set(out, (c[0] - 60 * stain) * v, (c[1] - 74 * stain) * v, (c[2] - 82 * stain) * v);
    void nx; void ny; void nz;
  });
}
function fridge(mesh: Mesh, seed: number): void {
  const skin = stuff([176, 174, 164], { rust: 0.34, dirt: 0.46, shine: 0.3, seed });
  mesh.box(0, 0, 0, 20, 19, 40, skin);
  mesh.box(0, 10, 27, 16.4, 1.2, 0.8, stuff([60, 58, 56]));
  mesh.box(-7, 10.4, 16, 1.2, 1.4, 8, STEEL);
  mesh.box(-7, 10.4, 30, 1.2, 1.4, 6, STEEL);
}
function couch(mesh: Mesh, c: V3, seed: number): void {
  const skin = CLOTH(c, seed);
  mesh.box(0, 0, 2, 50, 20, 9, skin);
  mesh.box(0, -9, 2, 50, 6, 20, skin);
  for (const s of [-1, 1]) mesh.box(s * 24, 0, 2, 6, 22, 14, skin);
  mesh.box(-10, 2, 11, 19, 14, 3, CLOTH([c[0] * 1.08, c[1] * 1.08, c[2] * 1.08], seed + 4));
  mesh.box(11, 2, 11, 19, 14, 2.4, CLOTH([c[0] * 1.05, c[1] * 1.05, c[2] * 1.05], seed + 9));
}
function table(mesh: Mesh): void {
  mesh.box(0, 0, 13, 44, 22, 2.2, WOOD);
  for (const x of [-19, 19]) for (const y of [-8, 8]) mesh.box(x, y, 0, 2.4, 2.4, 13, WOOD);
}
function chair(mesh: Mesh, c: V3): void {
  const skin = stuff(c, { dirt: 0.5 });
  mesh.box(0, 0, 8, 12, 12, 1.8, skin);
  mesh.box(0, -5.6, 9, 12, 1.6, 12, skin);
  for (const x of [-5, 5]) for (const y of [-5, 5]) mesh.box(x, y, 0, 1.4, 1.4, 8, skin);
}
function drumOf(mesh: Mesh, c: V3, lying = false): void {
  const skin = stuff(c, { rust: 0.6, dirt: 0.4, shine: 0.2, seed: c[0] });
  if (lying) mesh.drum(0, -10, 7, 7, 20, skin, true);
  else {
    mesh.drum(0, 0, 0, 7, 19, skin);
    mesh.drum(0, 0, 6, 7.3, 0.8, skin);
    mesh.drum(0, 0, 12.4, 7.3, 0.8, skin);
  }
}

/**
 * Barricada de vecinos: lo que había en las casas, amontonado de lado a lado. Se orienta según su lado más largo.
 */
export function barricada({ ctx, w, h, n, rng }: Work): void {
  const long = w >= h;
  const [len, deep] = long ? [w, h] : [h, w];
  const mesh = new Mesh();
  const fabrics: V3[] = [[118, 74, 58], [92, 98, 84], [84, 92, 108], [132, 112, 82]];
  const at = (u: number, v: number): [number, number] => (long ? [(u - 0.5) * len, v * deep] : [v * deep, (u - 0.5) * len]);
  const face = long ? 0 : Math.PI / 2;
  const count = Math.max(2, Math.round(len / 34));
  for (let i = 0; i < count; i++) {
    const [x, y] = at((i + 0.5) / count, rng.range(-0.1, 0.12));
    const turn = face + rng.range(-0.3, 0.3);
    const kind = (i + n) % 5;
    if (kind === 0) mesh.put(x, y, 1, turn + Math.PI / 2, 0, -1.24, () => mattress(mesh, [172, 162, 142], i + n));
    else if (kind === 1) mesh.put(x, y, 8, turn, 0, Math.PI / 2 + rng.range(-0.1, 0.1), () => mesh.put(-10, 0, -20, 0, 0, 0, () => fridge(mesh, i)));
    else if (kind === 2) mesh.put(x, y, 0, turn + (rng.chance(0.5) ? Math.PI : 0), rng.range(-0.1, 0.1), 0, () => couch(mesh, fabrics[(i + n) % 4], i));
    else if (kind === 3) mesh.put(x, y, 20, turn, 1.3, 0, () => mesh.put(0, 0, -14, 0, 0, 0, () => table(mesh)));
    else for (const [dx, dy, c] of [[-9, 0, [54, 82, 104]], [8, 3, [122, 60, 40]], [0, -11, [92, 96, 88]]] as [number, number, V3][]) mesh.put(x + dx, y + dy, 0, 0, 0, 0, () => drumOf(mesh, c));
  }
  // Encima y en los huecos: sillas, tablas y llantas.
  for (let i = 0; i < count * 2; i++) {
    const [x, y] = at(rng.next(), rng.range(-0.3, 0.32));
    if (rng.chance(0.34)) mesh.put(x, y, rng.range(8, 17), rng.range(0, TAU), rng.range(0.4, 1.5), rng.range(-0.6, 0.6), () => chair(mesh, rng.chance(0.5) ? [150, 146, 134] : [112, 82, 56]));
    else if (rng.chance(0.6)) mesh.put(x, y, rng.range(4, 18), rng.range(-0.5, 0.5) + face, 0, rng.range(-0.5, 0.5), () => mesh.box(0, 0, 0, rng.range(30, 54), 4.4, 1.6, WOOD));
    else mesh.put(x, y, rng.range(2, 12), rng.range(0, TAU), rng.range(0, 0.7), 0, () => { mesh.drum(0, 0, 0, 8, 5, RUBBER); mesh.drum(0, 0, 5, 3.6, 0.3, stuff([16, 15, 15], { dirt: 0 })); });
  }
  show(ctx, w, h, mesh);
}

const single = (build: (mesh: Mesh, work: Work) => void, line_ = 0.8) => (work: Work): void => {
  const mesh = new Mesh();
  build(mesh, work);
  show(work.ctx, work.w, work.h, mesh, (Number(work.o.giro ?? 0) / 360) * TAU, line_);
};

export const colchon = single((m, { n, w, h }) => { m.put(0, 0, 0, (w > h ? Math.PI / 2 : 0) + ((n % 5) - 2) * 0.08, 0, 0, () => mattress(m, n % 2 ? [172, 162, 142] : [138, 146, 152], n)); });
export const sofa = single((m, { n }) => { m.put(0, 0, 0, ((n % 5) - 2) * 0.12 + (n % 2 ? Math.PI : 0), 0, 0, () => couch(m, ([[118, 74, 58], [92, 98, 84], [84, 92, 108]] as V3[])[n % 3], n)); });
export const nevera = single((m, { n }) => { if (n % 2) m.put(0, 12, 9, 0.2, 0, Math.PI / 2, () => m.put(-9, 0, -20, 0, 0, 0, () => fridge(m, n))); else fridge(m, n); });
export const mesa = single((m) => table(m));
export const silla = single((m, { n }) => { m.put(0, 0, n % 3 === 1 ? 5 : 0, n * 1.7, n % 3 === 1 ? 1.45 : 0, 0, () => chair(m, n % 2 ? [150, 146, 134] : [112, 82, 56])); });
export const bidones = single((m, { w, n }) => {
  const c: V3[] = [[54, 82, 104], [122, 60, 40], [92, 96, 88], [140, 118, 60]];
  const k = w > 40 ? 4 : 2;
  for (let i = 0; i < k; i++) m.put((i - (k - 1) / 2) * 15.4, (i % 2) * 6 - 4, 0, 0, 0, 0, () => drumOf(m, c[(i + n) % 4], (i + n) % 5 === 3));
});
export const cajas = single((m, { w, h, rng }) => {
  for (let i = 0; i < Math.max(2, Math.round((w * h) / 620)); i++) {
    const s = rng.range(12, 19);
    m.put(rng.range(-0.3, 0.3) * w, rng.range(-0.3, 0.3) * h, rng.chance(0.3) ? 11 : 0, rng.range(0, 1.4), 0, 0, () => m.box(0, 0, 0, s, s * 0.8, s * 0.62, stuff([148, 118, 80], { dirt: 0.34, seed: i })));
  }
});
export const suministros = single((m, { w, h, rng }) => {
  const olive = stuff([90, 94, 62], { dirt: 0.5 });
  for (let x = -w / 2 + 13; x < w / 2 - 8; x += 23) {
    for (let y = -h / 2 + 12; y < h / 2 - 6; y += 19) {
      const levels = 1 + rng.int(2);
      for (let k = 0; k < levels; k++) m.put(x + rng.range(-1, 1), y + rng.range(-1, 1), k * 10.6, rng.range(-0.07, 0.07), 0, 0, () => {
        m.box(0, 0, 0, 21, 16, 10, (k + x) % 3 > 1 ? WOOD : olive);
        for (const s of [-6, 6]) m.box(s, 0, 0.2, 1.8, 16.6, 10.2, stuff([60, 58, 46]));
      });
    }
  }
});
export const planta = single((m) => {
  const yellow = stuff([146, 124, 52], { rust: 0.4, dirt: 0.5, shine: 0.2 });
  m.box(0, 0, 3, 48, 21, 19, yellow);
  m.box(0, 10.8, 7, 30, 0.8, 11, stuff([40, 38, 36]));
  m.box(-17, 0, 22, 5, 5, 7, stuff([50, 48, 46]));
  for (const x of [-18, 18]) m.wheel(x * 0.01 + (x > 0 ? 25 : -25), 4, 4, 4.4, 3, RUBBER, STEEL);
});
export const camilla = single((m, { n }) => { m.put(0, 0, 0, ((n % 5) - 2) * 0.1 + Math.PI / 2, 0, 0, () => {
  for (const x of [-7, 7]) for (const y of [-20, 20]) { m.box(x, y, 0, 1.6, 1.6, 9, STEEL); }
  m.box(0, 0, 9, 17, 48, 1.8, STEEL);
  m.box(0, 0, 10.8, 15, 45, 3, (x, y, z, _a, _b, _c, out) => { const k = rough(x * 0.1 + n, y * 0.1, z * 0.1); const s = Math.max(0, Math.min(1, (k - 0.6) * 8)); const v = 0.86 + k * 0.2; set(out, (164 - 74 * s) * v, (166 - 138 * s) * v, (156 - 130 * s) * v); });
  m.box(0, -18, 13.8, 13, 8, 2.4, CLOTH([186, 182, 170]));
}); });
export const catres = single((m, { w, h, rng }) => {
  for (let x = -w / 2 + 12; x < w / 2 - 6; x += 23) m.put(x, 0, 0, rng.range(-0.05, 0.05), 0, 0, () => {
    m.box(0, 0, 5, 18, h - 14, 2, CLOTH([92, 96, 66], x));
    for (const s of [-8, 8]) m.box(s, 0, 4.6, 1.4, h - 12, 1.6, WOOD);
    if (rng.chance(0.7)) m.box(0, 6, 7, 17, (h - 14) * 0.6, 2, CLOTH(rng.pick([[112, 84, 66], [88, 100, 108], [120, 112, 92]] as V3[]), x + 3));
    m.box(0, -h / 2 + 13, 7, 13, 8, 2.6, CLOTH([176, 172, 160], x));
  });
});
export const suero = single((m) => { m.box(0, 0, 0, 12, 1.4, 1, STEEL); m.box(0, 0, 0, 1.4, 10, 1, STEEL); m.box(0, 0, 0, 1.4, 1.4, 42, STEEL); m.box(0, 0, 41, 9, 1.2, 1.2, STEEL); m.box(3.6, 0, 30, 5, 2, 10, stuff([176, 190, 190], { shine: 0.6 })); });
export const foco = single((m) => {
  for (const a of [0, 2.1, 4.2]) m.box(Math.cos(a) * 6, Math.sin(a) * 6, 0, 1.6, 1.6, 26, STEEL);
  m.box(0, 0, 25, 3, 3, 12, STEEL);
  m.box(0, 2, 36, 26, 5, 10, stuff([70, 68, 62]));
  for (const x of [-7, 7]) m.box(x, 5, 37.6, 9, 1, 7, stuff([186, 184, 168], { shine: 0.9, dirt: 0.3 }));
});
export const maletas = single((m, { w, h, rng }) => {
  const c: V3[] = [[96, 60, 48], [60, 72, 88], [74, 82, 62], [120, 100, 66], [58, 54, 58], [112, 70, 74]];
  for (let i = 0; i < Math.max(1, Math.round((w * h) / 380)); i++) m.put(rng.range(-0.36, 0.36) * w, rng.range(-0.3, 0.3) * h, 0, rng.range(-0.7, 0.7), 0, rng.chance(0.4) ? 1.5 : 0, () => {
    const col = c[i % 6];
    m.box(0, 0, 0, rng.range(11, 16), rng.range(5, 7), rng.range(10, 14), CLOTH(col, i * 3));
    m.box(0, 0, 12, 5, 1.4, 3.4, stuff([44, 42, 40]));
  });
});
export const costales = single((m, { w, rng }) => {
  for (let i = 0; i < Math.round(w / 15); i++) m.put(-w / 2 + 13 + i * 13, rng.range(-3, 4), (i % 3 === 1 ? 6 : 0), rng.range(-0.4, 0.4), 0, 0, () => {
    const at = (y: number, k: number): V3[] => Array.from({ length: 13 }, (_, j): V3 => [Math.cos((j / 12) * Math.PI) * 8 * k, y, 0.4 + Math.sin((j / 12) * Math.PI) * 8 * k]);
    m.loft([at(-10, 0.5), at(-7, 0.94), at(0, 1), at(7, 0.94), at(10, 0.5)].reverse(), CLOTH([164, 146, 108], i));
  });
});
export const carrito = single((m, { n }) => { m.put(0, 0, n % 2 ? 6 : 0, n * 1.3, n % 2 ? 1.4 : 0, 0, () => {
  for (const x of [-7, 7]) for (const y of [-9, 9]) m.box(x, y, 0, 2, 3, 3, RUBBER);
  for (const x of [-8, 8]) for (let z = 7; z < 19; z += 3) m.box(x, 0, z, 0.8, 22, 0.8, STEEL);
  for (const y of [-11, 11]) for (let z = 7; z < 19; z += 3) m.box(0, y, z, 16, 0.8, 0.8, STEEL);
  m.box(0, 0, 6, 16, 22, 0.8, STEEL);
  m.box(0, 13, 19, 16, 1.4, 1.4, stuff([128, 48, 40]));
}); });
/** Arco de tubo con la malla rota. */
export function arco({ ctx, w, h, rng }: Work): void {
  const mesh = new Mesh();
  const [a, b] = [-h / 2 + 5, h / 2 - 5];
  for (const y of [a, b]) mesh.box(0, y, 0, 2.6, 2.6, 30, STEEL);
  mesh.box(0, 0, 28, 2.6, b - a, 2.6, STEEL);
  show(ctx, w, h, mesh, 0, 0.8);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = 'rgba(214,208,192,0.62)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let y = a; y <= b; y += 5) {
    if (rng.chance(0.14)) continue;
    ctx.moveTo(0, y - 24);
    ctx.quadraticCurveTo(-15, y - 14, -14, y + 1);
  }
  for (const [dx, dy] of [[-5, -20], [-10, -13], [-13, -5], [-14, 1]]) { ctx.moveTo(dx, a + dy); ctx.lineTo(dx, b + dy); }
  ctx.stroke();
  ctx.restore();
}

/** Rollos de alambre de cuchillas sobre estacas, de lado a lado. */
export function alambre({ ctx, w, h, rng }: Work): void {
  const long = w >= h;
  const [x0, y0, x1, y1] = long ? [5, h / 2 + 3, w - 5, h / 2 + 3] : [w / 2, 5, w / 2, h - 3];
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = '#0c0b14';
  if (long) ctx.fillRect(2, h / 2 + 8, w - 10, 6);
  else ctx.fillRect(w / 2 - 13, 8, 9, h - 8);
  ctx.restore();
  const steps = Math.max(1, Math.round((long ? w : h) / 40));
  for (let i = 0; i <= steps; i++) {
    const [x, y] = [x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps];
    for (const s of [-1, 1]) line(ctx, [[x + s * 5, y + 7], [x - s * 3, y - 14]], '#4a3a2e', 2);
  }
  for (const [dx, dy] of long ? [[0, 3], [5, -3], [2, -9]] : [[-4, 0], [4, 0], [0, -7]]) razor(ctx, x0 + dx, y0 + dy, x1 + dx, y1 + dy, 7);
  if (rng.chance(0.5)) {
    // Un trapo que se quedó enganchado.
    const [x, y] = [x0 + (x1 - x0) * rng.range(0.3, 0.7), y0 + (y1 - y0) * rng.range(0.3, 0.7)];
    const p = soft([[x, y - 8], [x + 9, y - 6], [x + 7, y + 1], [x + 10, y + 7], [x + 2, y + 4], [x - 1, y + 8]], 1.8);
    cover(ctx, p, { tex: 'revoque', color: '#7a3a34' });
    outline(ctx, p, 0.5);
  }
}

/** Montón de llantas y tablas que sigue ardiendo. Las llamas y el humo los pone la escena. */
export function incendio({ ctx, w, h, rng }: Work): void {
  const [cx, cy] = [w / 2, h * 0.58];
  glow(ctx, cx, cy, w / 2 + 20, h / 2 + 18, 'rgba(10,8,8,0.9)', 'rgba(12,10,10,0)');
  for (let i = 0; i < Math.round((w * h) / 170); i++) {
    const a = rng.range(0, TAU);
    const d = Math.sqrt(rng.next()) * w * 0.36;
    const [x, y] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d * (h / w) * 0.7];
    if (rng.chance(0.4)) tire(ctx, x, y, rng.range(5, 7.4));
    else if (rng.chance(0.6)) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rng.range(0, TAU));
      const p = slab(-10, -1.6, 20, 3.2, 1);
      tint(ctx, p, '#1d1715');
      for (let k = -9; k < 9; k += 3) if (rng.chance(0.4)) { ctx.fillStyle = '#d2582a'; ctx.fillRect(k, -0.6, 2, 1); }
      outline(ctx, p, 0.5);
      ctx.restore();
    } else stone(ctx, x, y, rng.range(1.6, 4), rng, '#3a322e');
  }
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rng.pick(['rgba(255,140,50,0.95)', 'rgba(220,80,30,0.9)', 'rgba(255,196,110,0.95)']);
    ctx.fillRect(cx + rng.range(-0.3, 0.3) * w, cy + rng.range(-0.24, 0.24) * h, rng.range(0.7, 1.8), rng.range(0.6, 1.2));
  }
}

/** Montón de escombro: ladrillo, concreto y varillas. */
export function escombros({ ctx, w, h, rng }: Work): void {
  const pts: [number, number][] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    pts.push([w / 2 + Math.cos(a) * w * 0.48 * rng.range(0.84, 1.04), h * 0.56 + Math.sin(a) * h * 0.4 * rng.range(0.84, 1.04)]);
  }
  const p = soft(pts, 12);
  cover(ctx, p, { tex: 'escombro', size: 0.7 });
  ctx.save();
  ctx.clip(p);
  fade(ctx, 0, h * 0.4, w, h * 0.6, 'rgba(14,11,16,0)', 'rgba(14,11,16,0.6)');
  ctx.restore();
  outline(ctx, p, 0.8);
  const list = Array.from({ length: Math.round((w * h) / 60) }, () => ({ x: w / 2 + rng.range(-0.44, 0.44) * w, y: h * 0.5 + rng.range(-0.36, 0.36) * h })).sort((a, b) => a.y - b.y);
  for (const { x, y } of list) {
    const lift = (1 - Math.hypot((x - w / 2) / w, (y - h / 2) / h) * 2) * 12;
    chunk(ctx, x, y - lift, rng.range(2, 6.6), rng, rng.pick(['#b0603f', '#a39a89', '#96523a', '#b8ac98']));
  }
  for (let i = 0; i < 4; i++) {
    const [x, y] = [w * rng.range(0.3, 0.7), h * 0.45];
    line(ctx, [[x, y], [x + rng.range(-12, 12), y - rng.range(8, 20)]], '#6e4029', 0.9);
  }
}

// ───────────────────────────── Tirado en el suelo ─────────────────────────────

/** Rastro de combate: casquillos, vidrio y sangre arrastrada. No estorba. */
export function combate(ctx: Ctx, w: number, h: number, o: Readonly<Record<string, string>>, rng: Rng): void {
  for (let i = 0; i < Math.round((w * h) / 2600); i++) shells(ctx, rng.range(0.1, 0.9) * w, rng.range(0.1, 0.9) * h, rng, 10);
  for (let i = 0; i < Math.round((w * h) / 5200); i++) shards(ctx, rng.range(0.1, 0.9) * w, rng.range(0.1, 0.9) * h, rng);
  if (o.sangre === '0') return;
  const [x0, y0, x1, y1] = [w * 0.2, h * rng.range(0.3, 0.7), w * 0.8, h * rng.range(0.3, 0.7)];
  // Arrastre: muchas pasadas cortas que se van secando, no una línea recta.
  ctx.save();
  ctx.lineCap = 'round';
  const bend = rng.range(-14, 14);
  for (let i = 0; i < 16; i++) {
    const off = rng.range(-6.5, 6.5);
    ctx.strokeStyle = `rgba(${70 + rng.int(18)},20,16,${rng.range(0.1, 0.26).toFixed(2)})`;
    ctx.lineWidth = rng.range(0.8, 3.6);
    ctx.setLineDash([rng.range(8, 34), rng.range(3, 16), rng.range(4, 22), rng.range(5, 20)]);
    ctx.lineDashOffset = rng.range(0, 60);
    ctx.beginPath();
    ctx.moveTo(x0 + rng.range(-3, 3), y0 + off);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bend + off, x1 - rng.range(0, 0.3) * (x1 - x0), y1 + off * 0.6 + (y0 - y1) * 0.1);
    ctx.stroke();
  }
  ctx.restore();
  blood(ctx, x0, y0, 12, rng);
  blood(ctx, x1, y1, 7, rng);
}

/** Quemón en el pavimento. */
export function hollin(ctx: Ctx, w: number, h: number, o: Readonly<Record<string, string>>, rng: Rng): void {
  const strong = `rgba(10,8,9,${0.5 * Number(o.fuerza ?? 1)})`;
  const [cx, cy] = [w / 2, h / 2];
  for (let i = 0; i < 9; i++) {
    const [x, y, r] = [cx + rng.range(-0.22, 0.22) * w, cy + rng.range(-0.22, 0.22) * h, Math.min(w, h) * rng.range(0.24, 0.5)];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, strong);
    g.addColorStop(1, 'rgba(10,8,9,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/** Tierra y sangre no: solo la huella de una frenada larga. */
export function frenada(ctx: Ctx, w: number, h: number, _o: Readonly<Record<string, string>>, rng: Rng): void {
  for (const k of [0.32, 0.68]) {
    // La goma se va marcando: suave al comienzo y negra donde se clavó.
    const [mid, end] = [h * (k + rng.range(-0.1, 0.1)), h * (k + rng.range(-0.24, 0.24))];
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(12,10,11,0)');
    g.addColorStop(0.35, 'rgba(12,10,11,0.3)');
    g.addColorStop(1, 'rgba(12,10,11,0.62)');
    ctx.strokeStyle = g;
    for (const [d, lw, dash] of [[0, 5, []], [-1.6, 1.4, [31, 5, 12, 9]], [1.8, 1.2, [17, 7, 40, 4]]] as const) {
      ctx.lineWidth = lw;
      ctx.setLineDash([...dash]);
      ctx.beginPath();
      ctx.moveTo(0, h * k + d);
      ctx.quadraticCurveTo(w * 0.5, mid + d, w, end + d);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}


/** Tablero de aviso sobre patas, con una bala o dos. */
export function aviso({ ctx, w, h, o, rng }: Work): void {
  const base = h - 7;
  for (const x of [w * 0.16, w * 0.84]) {
    line(ctx, [[x - 8, base + 6], [x, base]], 'rgba(12,11,20,0.44)', 2.4);
    line(ctx, [[x, base], [x, base - 26]], '#3d3630', 2.6);
  }
  sign(ctx, 2, base - 31, w - 4, 17, o.texto ?? 'RETÉN', '#b7902e', '#1d1815', rng, rng.range(-0.05, 0.05), 0.25);
  bullets(ctx, w * 0.9, base - 24, 7, 2, rng);
}

/** Camión del ejército fuera de su fila. `estado=quemado` lo deja sin lona. */
export function convoy({ ctx, w, h, o, n }: Work): void {
  const long = w >= h;
  show(ctx, w, h, armyTruck((long ? w : h) - 8, 54, n, o.estado === 'quemado'), (long ? -Math.PI / 2 : 0) + (Number(o.giro ?? 0) / 360) * TAU, 1);
}
