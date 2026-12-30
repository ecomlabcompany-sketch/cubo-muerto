/**
 * Lo mismo que guardan los refugios, en versión realista: el baúl en lámina pintada con espuma, y los muebles pasados a modelos
 * realistas, con óxido y mugre. En los modelos la x va a la derecha, la y hacia la cámara y la z hacia arriba.
 */
import type { RefugeKind } from '../../config/types';
import { type Block, cornersOf, FACES } from '../blocks';
import { stuff } from '../villa/clutter';
import { grain, Mesh, rough, type Skin, type V3 } from '../villa/mesh';
import { CHEST, contents, iconRects } from './goods';

/** Los colores de cada clase, ya tostados por el sol. */
const FADED: Readonly<Record<RefugeKind, V3>> = { armas: [98, 108, 66], explosivos: [172, 62, 40], apoyo: [58, 104, 142] };
const INK: Readonly<Record<RefugeKind, V3>> = { armas: [226, 218, 194], explosivos: [240, 192, 62], apoyo: [226, 232, 234] };

const set = (out: Float32Array, r: number, g: number, b: number, shine = 0): void => {
  out[0] = r;
  out[1] = g;
  out[2] = b;
  out[3] = shine;
};

// ───────────────────────────── Materiales ─────────────────────────────

/** Lámina pintada: el esmalte se salta en las orillas y deja ver el metal. */
const enamel = (color: V3, seed: number): Skin => {
  const base = stuff(color, { rust: 0.2, dirt: 0.36, shine: 0.3, seed, size: 0.12 });
  return (x, y, z, nx, ny, nz, out) => {
    base(x, y, z, nx, ny, nz, out);
    const chip = rough(x * 0.42 + seed, y * 0.42, z * 0.42);
    if (chip > 0.735) set(out, 112 + chip * 40, 104 + chip * 30, 92 + chip * 20, 0.4);
  };
};
/** Pintura de plantilla, comida a pedacitos: donde falta se ve `under`. */
const stencil = (ink: V3, under: V3): Skin => (x, y, z, _a, _b, _c, out) => {
  const n = rough(x * 0.3 + 9, y * 0.3, z * 0.3);
  const v = 0.9 + n * 0.24;
  const worn = n > 0.75;
  const [r, g, b] = worn ? under : ink;
  const k = worn ? v : v * 1.5; // va en una cara a la sombra: así se lee
  set(out, r * k, g * k, b * k, 0.08);
};
const FOAM: Skin = (x, y, z, _a, _b, _c, out) => {
  const v = 0.84 + grain(x * 2.4, y * 2.4, z * 2.4) * 0.34;
  set(out, 58 * v, 56 * v, 60 * v);
};
const STEEL = stuff([150, 148, 140], { rust: 0.24, dirt: 0.24, shine: 0.6 });
const BRASS = stuff([172, 142, 74], { dirt: 0.3, shine: 0.6 });

/** Materiales de lo hecho con bloques: salen de su color. Lo gris es metal, lo rojizo es madera y lo demás, pintura o tela. */
const skins = new Map<string, Skin>();
function skinOf(hex: string): Skin {
  const known = skins.get(hex);
  if (known) return known;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const vivid = most === 0 ? 0 : (most - least) / most;
  const woody = vivid > 0.45 && r > g && g > b && r < 215 && g / r > 0.4 && g / r < 0.76;
  const wood: Skin = (x, y, z, _a, _b, _c, out) => {
    const v = 0.86 + Math.sin((y + z * 0.6) * 3.1 + grain(x * 0.3, y * 0.3, z * 0.3) * 5) * 0.08 + grain(x, y, z) * 0.16;
    set(out, r * v, g * v, b * v, 0.22);
  };
  const skin = woody ? wood
    : vivid >= 0.24 ? stuff([r, g, b], { dirt: 0.2, shine: 0.16, size: 0.24 })
      : most > 150 ? stuff([r * 0.8, g * 0.79, b * 0.77], { dirt: 0.3, shine: 0.16, size: 0.3 })
        : stuff([r * 1.14 + 8, g * 1.14 + 8, b * 1.14 + 8], { dirt: 0.12, shine: 0.46, size: 0.3 });
  skins.set(hex, skin);
  return skin;
}

/** Pasa a un modelo realista lo que está armado con bloques. */
export function realize(blocks: readonly Block[], mesh = new Mesh()): Mesh {
  for (const b of blocks) {
    const c = cornersOf(b);
    const middle = [0, 1, 2].map((k) => c.reduce((sum, p) => sum + p[k], 0) / 8);
    for (const [face, ...ids] of FACES) {
      const q = ids.map((i) => c[i]);
      mesh.face(q, skinOf(face === 'top' && b.top ? b.top : b.color));
      const list = b.patches?.filter((p) => p.face === face) ?? [];
      if (list.length === 0) continue;
      const out = [0, 1, 2].map((k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4 - middle[k]);
      const far = Math.hypot(...out) || 1;
      list.forEach((p, i) => {
        // Cada parche, un pelo más afuera que el anterior.
        const lift = (0.07 + i * 0.025) / far;
        const at = (u: number, v: number): V3 => [0, 1, 2].map((k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v + out[k] * lift) as unknown as V3;
        mesh.face([at(p.u, p.v), at(p.u + p.w, p.v), at(p.u + p.w, p.v + p.h), at(p.u, p.v + p.h)], skinOf(p.color));
      });
    }
  }
  return mesh;
}

// ───────────────────────────── Baúl ─────────────────────────────

/** Baúl de transporte: lámina con nervios, cantoneras, broches de mariposa y tapa abierta con espuma. */
export function steelChest(kind: RefugeKind): Mesh {
  const mesh = new Mesh();
  const { w, d, h, lid } = CHEST;
  const t = 2;
  const paint = enamel(FADED[kind], 5);
  const deep = enamel(FADED[kind].map((v) => v * 0.62) as unknown as V3, 8);
  mesh.box(0, d / 2 - t / 2, 0, w, t, h, paint);
  mesh.box(0, -d / 2 + t / 2, 0, w, t, h, paint);
  for (const s of [-1, 1]) mesh.box(s * (w / 2 - t / 2), 0, 0, t, d - t, h, paint);
  mesh.box(0, 0, 0.6, w - t * 2, d - t * 2, 7, FOAM);
  // Nervios del frente, cantoneras y filo de acero en la boca.
  for (const x of [-5.4, 5.4]) mesh.box(x, d / 2 + 0.3, 1.2, 2.2, 1.2, h - 2.6, deep);
  for (const s of [-1, 1]) for (const z of [0, h - 3.4]) mesh.box(s * (w / 2 - 1.5), d / 2 + 0.1, z, 4, 1.4, 3.4, STEEL);
  mesh.box(0, d / 2 - t / 2, h - 0.2, w + 0.4, t + 0.6, 0.9, STEEL);
  for (const s of [-1, 1]) mesh.box(s * (w / 2 - t / 2), 0, h - 0.2, t + 0.6, d - t, 0.9, STEEL);
  for (const x of [-15.4, 15.4]) {
    mesh.box(x, d / 2 + 0.7, h - 5.4, 5, 1.4, 5.4, STEEL);
    mesh.box(x, d / 2 + 1.7, h - 4, 1.4, 1.2, 3.4, BRASS);
  }
  for (const s of [-1, 1]) {
    mesh.box(s * (w / 2 + 1.5), 0, h - 5.4, 1.5, 9, 1.5, STEEL);
    for (const y of [-4, 4]) mesh.box(s * (w / 2 + 0.8), y, h - 5.4, 1.8, 1.6, 3.6, STEEL);
  }
  mesh.put(0, -d / 2 - 0.4, h - 0.4, 0, 0.24, 0, () => {
    mesh.box(0, 0, 0, w, t, lid, paint);
    mesh.box(0, t / 2 + 0.1, 1.2, w - 3.4, 0.9, lid - 2.4, FOAM);
    // El símbolo, con plantilla. En la tapa, lo de más abajo del dibujo va más abajo.
    const ink = stencil(INK[kind], [58, 56, 60]);
    const at = (u: number, v: number): V3 => [u, t / 2 + 0.72, lid / 2 + 0.2 - v];
    for (const [x, y, iw, ih] of iconRects(kind, 0, 0, 24)) mesh.face([at(x, y + ih), at(x + iw, y + ih), at(x + iw, y), at(x, y)], ink);
  });
  return realize(contents(kind), mesh);
}
