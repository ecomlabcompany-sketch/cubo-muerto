/**
 * Modelos en 3D convertidos en dibujo: triángulos con profundidad, sol duro desde arriba a la derecha y un color que se
 * decide punto por punto. Cada modelo se dibuja una sola vez por dirección y queda guardado como cualquier otro dibujo.
 */
import { TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import { makeCanvas, type Sprite } from '../../core/screen';
import { LIFT } from '../blocks';

export type V3 = readonly [x: number, y: number, z: number];
/** Color de un punto: recibe su lugar en el modelo y su normal, y escribe rojo, verde, azul (0 a 255) y brillo (0 a 1). */
export interface Skin {
  (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float32Array): void;
  /** Lo mismo, leyendo el punto y su normal de `SPOT`. Solo lo traen los materiales que cubren muchos píxeles. */
  quick?: (out: Float32Array) => void;
}
/**
 * Punto y normal que se están coloreando, para los materiales con `quick`. Un número con decimales que pasa de una función a otra se
 * convierte en un objeto, y con seis por píxel la carga de una ciudad botaba miles de megas.
 */
export const SPOT = new Float64Array(6);

/** Hacia dónde está el sol, y hacia dónde queda quien mira. */
const SUN = unit([0.56, -0.46, 0.78]);
const EYE = unit([0, 0.62, 0.78]);
const HALF = unit([SUN[0] + EYE[0], SUN[1] + EYE[1], SUN[2] + EYE[2]]);

function unit([x, y, z]: V3): V3 {
  const d = Math.hypot(x, y, z) || 1;
  return [x / d, y / d, z / d];
}
const cross = (a: V3, b: V3, c: V3): V3 => {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};

/** Cubo de azar de 32 por lado, que se repite: de él sale todo el ruido de los modelos. */
const DICE = ((): Float32Array => {
  const rng = new Rng(90210);
  return Float32Array.from({ length: 32768 }, () => rng.next());
})();

/** Entrada (0 a 2) y salida (3) de `stir`. */
export const NOISE = new Float64Array(4);
/** Ruido suave en el espacio, de 0 a 1: lee el punto de `NOISE` y allí mismo deja la respuesta. */
export function stir(): void {
  const x = NOISE[0];
  const y = NOISE[1];
  const z = NOISE[2];
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  let u = x - x0;
  let v = y - y0;
  let w = z - z0;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const xa = x0 & 31;
  const xb = (x0 + 1) & 31;
  const ya = (y0 & 31) << 5;
  const yb = ((y0 + 1) & 31) << 5;
  const za = (z0 & 31) << 10;
  const zb = ((z0 + 1) & 31) << 10;
  const a = DICE[xa | ya | za];
  const b = DICE[xa | yb | za];
  const c = DICE[xa | ya | zb];
  const d = DICE[xa | yb | zb];
  const e = a + (DICE[xb | ya | za] - a) * u;
  const f = b + (DICE[xb | yb | za] - b) * u;
  const g = c + (DICE[xb | ya | zb] - c) * u;
  const h = d + (DICE[xb | yb | zb] - d) * u;
  const low = e + (f - e) * v;
  NOISE[3] = low + (g + (h - g) * v - low) * w;
}

/** Ruido suave en el espacio, de 0 a 1. */
export function grain(x: number, y: number, z: number): number {
  NOISE[0] = x;
  NOISE[1] = y;
  NOISE[2] = z;
  stir();
  return NOISE[3];
}

/** Tres capas de ruido: manchas con el borde roto. */
export const rough = (x: number, y: number, z: number): number => grain(x, y, z) * 0.55 + grain(x * 2.7 + 5, y * 2.7, z * 2.7) * 0.29 + grain(x * 7.1, y * 7.1 + 9, z * 7.1) * 0.16;

/** Entrada (0 a 2: el punto; 3: lo menos que importa) y salida (4) de `roughen`. */
export const ROUGH = new Float64Array(5);
/** Lo mismo que `rough` cuando pasa de lo que importa; si no llega, 0. Cada capa vale 1 como mucho: apenas se sabe que no alcanza, deja de sumar. */
export function roughen(): void {
  const x = ROUGH[0];
  const y = ROUGH[1];
  const z = ROUGH[2];
  ROUGH[4] = 0;
  NOISE[0] = x;
  NOISE[1] = y;
  NOISE[2] = z;
  stir();
  let sum = NOISE[3] * 0.55;
  if (sum + 0.29 + 0.16 <= ROUGH[3]) return;
  NOISE[0] = x * 2.7 + 5;
  NOISE[1] = y * 2.7;
  NOISE[2] = z * 2.7;
  stir();
  sum += NOISE[3] * 0.29;
  if (sum + 0.16 <= ROUGH[3]) return;
  NOISE[0] = x * 7.1;
  NOISE[1] = y * 7.1 + 9;
  NOISE[2] = z * 7.1;
  stir();
  ROUGH[4] = sum + NOISE[3] * 0.16;
}

/** Números de cada triángulo. */
const TRI = 18;
/** Memoria de modelos que ya no se usan. */
const spare: Float64Array[] = [];

/** Cuánto se suavizan las aristas de una caja: qué parte de su medida más corta, hasta cuántas unidades, y desde cuántas vale la pena. */
const BEVEL = { part: 0.26, most: 2.8, least: 0.4 };

export class Mesh {
  /** Cuántos triángulos lleva. */
  count = 0;
  /**
   * Los números de los triángulos, seguidos: de cada uno, sus tres puntos y sus tres normales. Un auto tiene miles, y como objetos sueltos
   * llenaban la memoria de los hilos que pintan.
   */
  points = spare.pop() ?? new Float64Array(TRI * 2700); // lo que tiene un auto
  readonly skins: Skin[] = [];
  /** De cada triángulo: su material y si es parte de una arista suave, cuyas normales dan la vuelta con ella. */
  readonly skinAt: number[] = [];
  readonly round: boolean[] = [];

  /** Lugar donde cae lo que se agregue: se corre, se gira y se inclina antes de guardarlo. */
  private place: ((p: V3) => V3) | null = null;

  /** Pone lo que agregue `build` en (x, y, z), con giro y dos inclinaciones, en radianes. */
  put(x: number, y: number, z: number, turn: number, pitch: number, roll: number, build: () => void): void {
    const [ct, st, cp, sp, cr, sr] = [Math.cos(turn), Math.sin(turn), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    const before = this.place;
    this.place = ([a, b, c]) => {
      const [a1, c1] = [a * cr + c * sr, -a * sr + c * cr];
      const [b2, c2] = [b * cp - c1 * sp, b * sp + c1 * cp];
      const p: V3 = [x + a1 * ct - b2 * st, y + a1 * st + b2 * ct, z + c2];
      return before ? before(p) : p;
    };
    build();
    this.place = before;
  }

  /** Entrega su memoria al siguiente modelo. Este ya no se puede dibujar. */
  release(): void {
    spare.push(this.points);
    this.points = new Float64Array(0);
    this.count = 0;
  }

  private add(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3, skin: number, round = false): void {
    const from = this.count * TRI;
    if (from === this.points.length) {
      const more = new Float64Array(this.points.length * 2);
      more.set(this.points);
      this.points = more;
    }
    this.note(from, a);
    this.note(from + 3, b);
    this.note(from + 6, c);
    this.note(from + 9, na);
    this.note(from + 12, nb);
    this.note(from + 15, nc);
    this.skinAt.push(skin);
    this.round.push(round);
    this.count++;
  }

  private note(at: number, v: V3): void {
    const { points } = this;
    points[at] = v[0];
    points[at + 1] = v[1];
    points[at + 2] = v[2];
  }

  /** El mismo modelo con cada punto y cada normal cambiados de lugar. */
  relaid(point: (p: V3) => V3, normal: (n: V3) => V3): Mesh {
    const mesh = new Mesh();
    mesh.skins.push(...this.skins);
    const at = (i: number): V3 => [this.points[i], this.points[i + 1], this.points[i + 2]];
    for (let t = 0; t < this.count; t++) {
      const f = t * TRI;
      mesh.add(point(at(f)), point(at(f + 3)), point(at(f + 6)), normal(at(f + 9)), normal(at(f + 12)), normal(at(f + 15)), this.skinAt[t], this.round[t]);
    }
    return mesh;
  }

  /** Agranda el modelo entero, con sus materiales. */
  grow(k: number): this {
    for (let t = 0; t < this.count; t++) for (let i = 0; i < 9; i++) this.points[t * TRI + i] *= k;
    this.skins.forEach((skin, i) => { this.skins[i] = (x, y, z, nx, ny, nz, out) => skin(x / k, y / k, z / k, nx, ny, nz, out); });
    return this;
  }

  private skinOf(skin: Skin): number {
    const i = this.skins.indexOf(skin);
    return i >= 0 ? i : this.skins.push(skin) - 1;
  }

  /** Cara plana. Los puntos van en orden, y su normal apunta hacia fuera si giran en contra del reloj vistos desde fuera. */
  face(list: readonly V3[], skin: Skin): void {
    const points = this.place ? list.map(this.place) : list;
    const n = unit(cross(points[0], points[1], points[2]));
    const s = this.skinOf(skin);
    for (let i = 1; i + 1 < points.length; i++) this.add(points[0], points[i], points[i + 1], n, n, n, s);
  }

  /** Caja de aristas suaves, girada `turn` radianes sobre su centro. */
  box(x: number, y: number, z: number, w: number, d: number, h: number, skin: Skin, turn = 0): void {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (u: number, v: number, k: number): V3 => [x + u * c - v * s, y + u * s + v * c, z + k];
    const bend = Math.min(BEVEL.most, BEVEL.part * Math.min(w, d));
    if (bend >= BEVEL.least) {
      // Planta con las cuatro esquinas en curva: cada punto, con la dirección hacia fuera.
      const n = bend > 1.4 ? 3 : 2;
      const plan = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([su, sv], corner) => Array.from({ length: n + 1 }, (_, i) => {
        const a = (corner + i / n) * (Math.PI / 2);
        const [nu, nv] = [Math.cos(a), Math.sin(a)];
        return [su * (w / 2 - bend) + nu * bend, sv * (d / 2 - bend) + nv * bend, nu, nv] as const;
      }));
      // Sube recta y se cierra en curva hacia la cara de arriba.
      const lip = Math.min(bend, BEVEL.part * h);
      const turns = lip > 0.8 ? [0, 0.5, 1] : [0, 1];
      const rings = [{ k: 0, a: 0 }, ...turns.map((t) => ({ k: h - lip + lip * Math.sin(t * (Math.PI / 2)), a: t * (Math.PI / 2) }))].map(({ k, a }) => {
        const inset = lip * (1 - Math.cos(a));
        return plan.map(([u, v, nu, nv]) => ({ p: at(u - nu * inset, v - nv * inset, k), n: [(nu * c - nv * s) * Math.cos(a), (nu * s + nv * c) * Math.cos(a), Math.sin(a)] as V3 }));
      });
      this.shell(rings, skin);
      return;
    }
    const [r, f] = [w / 2, d / 2];
    const p = [at(-r, -f, 0), at(r, -f, 0), at(r, f, 0), at(-r, f, 0), at(-r, -f, h), at(r, -f, h), at(r, f, h), at(-r, f, h)];
    this.face([p[4], p[5], p[6], p[7]], skin);
    this.face([p[1], p[2], p[6], p[5]], skin);
    this.face([p[2], p[3], p[7], p[6]], skin);
    this.face([p[3], p[0], p[4], p[7]], skin);
    this.face([p[0], p[1], p[5], p[4]], skin);
  }

  /** Superficie entre anillos cerrados de puntos, cada uno con su normal. El último se tapa. */
  private shell(rings: readonly (readonly { p: V3; n: V3 }[])[], skin: Skin): void {
    const { place } = this;
    const zero = place?.([0, 0, 0]);
    const points = rings.map((r) => r.map(({ p, n }) => {
      if (!place || !zero) return { p, n };
      const [a, b, c] = place(n);
      return { p: place(p), n: [a - zero[0], b - zero[1], c - zero[2]] as V3 };
    }));
    const s = this.skinOf(skin);
    for (let i = 0; i + 1 < points.length; i++) {
      const [low, high] = [points[i], points[i + 1]];
      for (let j = 0; j < low.length; j++) {
        const [a, b, c, d] = [low[j], low[(j + 1) % low.length], high[(j + 1) % low.length], high[j]];
        this.add(a.p, b.p, c.p, a.n, b.n, c.n, s, true);
        this.add(a.p, c.p, d.p, a.n, c.n, d.n, s, true);
      }
    }
    const lid = points[points.length - 1];
    for (let j = 1; j + 1 < lid.length; j++) this.add(lid[0].p, lid[j].p, lid[j + 1].p, lid[0].n, lid[j].n, lid[j + 1].n, s, true);
  }

  /** Superficie continua entre secciones: cada una es una línea de puntos, todas con el mismo número. Se ve redondeada. */
  loft(list: readonly (readonly V3[])[], skin: Skin): void {
    const { place } = this;
    const rows = place ? list.map((r) => r.map(place)) : list;
    const [n, m] = [rows.length, rows[0].length];
    const s = this.skinOf(skin);
    const sum = rows.map((r) => r.map((): [number, number, number] => [0, 0, 0]));
    const add = (i: number, j: number, v: V3): void => {
      const t = sum[i][j];
      [t[0], t[1], t[2]] = [t[0] + v[0], t[1] + v[1], t[2] + v[2]];
    };
    for (let i = 0; i + 1 < n; i++) {
      for (let j = 0; j + 1 < m; j++) {
        const v = cross(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
        const w = cross(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]);
        const q: V3 = [v[0] + w[0], v[1] + w[1], v[2] + w[2]];
        add(i, j, q); add(i + 1, j, q); add(i, j + 1, q); add(i + 1, j + 1, q);
      }
    }
    const normal = sum.map((r) => r.map((v) => unit(v)));
    for (let i = 0; i + 1 < n; i++) {
      for (let j = 0; j + 1 < m; j++) {
        this.add(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], normal[i][j], normal[i + 1][j], normal[i + 1][j + 1], s);
        this.add(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1], normal[i][j], normal[i + 1][j + 1], normal[i][j + 1], s);
      }
    }
  }

  /** Rueda: cilindro acostado a lo ancho. */
  wheel(x: number, y: number, z: number, r: number, wide: number, rubber: Skin, rim: Skin, turn = 0): void {
    const n = 18;
    const side = Math.sign(x) || 1;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (u: number, a: number, k: number): V3 => {
      const v = Math.cos(a) * k;
      return [x + u * c - v * s, y + u * s + v * c, z + Math.sin(a) * k];
    };
    const out = (side * wide) / 2;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
      const tread = [at(-wide / 2, a, r), at(-wide / 2, b, r), at(wide / 2, b, r), at(wide / 2, a, r)];
      this.face(tread, rubber);
      const ring = (k0: number, k1: number, u: number, skin: Skin): void => {
        const q = [at(u, a, k0), at(u, a, k1), at(u, b, k1), at(u, b, k0)];
        this.face(side > 0 ? q : q.reverse(), skin);
      };
      ring(r * 0.62, r, out, rubber);
      ring(0, r * 0.62, out * 0.9, rim);
    }
  }

  /** Cilindro de pie, o tumbado a lo largo si `lying`. */
  drum(x: number, y: number, z: number, r: number, h: number, skin: Skin, lying = false): void {
    const n = 16;
    const at = (a: number, k: number, t: number): V3 => (lying ? [x + Math.cos(a) * k, y + t, z + Math.sin(a) * k] : [x + Math.cos(a) * k, y + Math.sin(a) * k, z + t]);
    const rows: V3[][] = [[], []];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      rows[0].push(at(a, r, 0));
      rows[1].push(at(a, r, h));
    }
    this.loft(lying ? [rows[1], rows[0]] : rows.map((r2) => [...r2].reverse()), skin);
    const cap = Array.from({ length: n }, (_, i) => at((i / n) * TAU, r, h));
    this.face(lying ? cap.reverse() : cap, skin);
    if (lying) this.face(Array.from({ length: n }, (_, i) => at((i / n) * TAU, r, 0)), skin);
  }
}

interface MeshLook {
  /** Grosor del contorno, en unidades. */
  line?: number;
  /** Cuánto se redondean las puntas de su silueta, en unidades. Borra lo que sea más delgado que el doble. */
  melt?: number;
}

/** Para cada punto, el cuadrado de lo lejos que está del más cercano que valga 0. Primero por columnas y luego por renglones. */
function farness(solid: (i: number) => boolean, w: number, h: number): Float64Array {
  const far = new Float64Array(w * h);
  const longest = Math.max(w, h);
  const [line, at, limit] = [new Float64Array(longest), new Int32Array(longest), new Float64Array(longest + 1)];
  const pass = (start: number, step: number, n: number): void => {
    for (let i = 0; i < n; i++) line[i] = far[start + i * step];
    // La envolvente de las parábolas que nacen en cada punto.
    let k = 0;
    at[0] = 0;
    limit[0] = -Infinity;
    limit[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s = 0;
      while ((s = (line[q] + q * q - line[at[k]] - at[k] * at[k]) / (2 * q - 2 * at[k])) <= limit[k]) k--;
      at[++k] = q;
      limit[k] = s;
      limit[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (limit[k + 1] < q) k++;
      far[start + q * step] = (q - at[k]) ** 2 + line[at[k]];
    }
  };
  for (let i = 0; i < far.length; i++) far[i] = solid(i) ? 1e9 : 0;
  for (let x = 0; x < w; x++) pass(x, w, h);
  for (let y = 0; y < h; y++) pass(y * w, 1, w);
  return far;
}

/** Redondea las puntas de una silueta: se queda con los puntos que caben en un círculo de radio `r` metido en ella. */
function melted(which: Int32Array, w: number, h: number, r: number): void {
  const deep = farness((i) => which[i] >= 0, w, h);
  const out = farness((i) => deep[i] < r * r, w, h);
  for (let i = 0; i < which.length; i++) if (out[i] > r * r) which[i] = -1;
}

interface Tally { near: Float32Array; which: Int32Array; wa: Float32Array; wb: Float32Array }
const tallyOf = (n: number): Tally => ({ near: new Float32Array(n), which: new Int32Array(n), wa: new Float32Array(n), wb: new Float32Array(n) });
/** Los píxeles que ocupa un auto, de sobra. */
const ROOM = 64_000;
/** Cuentas de cada píxel. Se reutilizan de un auto a otro: pedirlas nuevas para cada uno llenaba la memoria de sobras. Lo más grande pide las suyas. */
let bench: Tally | null = null;
function benchOf(pixels: number): Tally {
  bench ??= tallyOf(ROOM);
  const { near, which, wa, wb } = pixels > ROOM ? tallyOf(pixels) : bench;
  return { near: near.fill(-Infinity, 0, pixels).subarray(0, pixels), which: which.fill(-1, 0, pixels).subarray(0, pixels), wa, wb };
}

/** Zona que ocupa en pantalla, en unidades, con el modelo girado. */
function boundsOf(mesh: Mesh, c: number, s: number): [left: number, top: number, right: number, bottom: number] {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  const { points } = mesh;
  for (let id = 0; id < mesh.count; id++) {
    for (let i = id * TRI; i < id * TRI + 9; i += 3) {
      const x = points[i] * c - points[i + 1] * s;
      const y = points[i] * s + points[i + 1] * c - points[i + 2] * LIFT;
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      if (y > b) b = y;
    }
  }
  return [l, t, r, b];
}

/**
 * Dibuja el modelo mirando hacia `angle` (0 es a la derecha; el modelo mira hacia +y). Primero reparte qué triángulo se ve en
 * cada píxel y después colorea cada uno una sola vez.
 */
export function renderMesh(mesh: Mesh, angle: number, scale: number, look: MeshLook = {}): Sprite {
  const turn = angle - Math.PI / 2;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const lineW = look.line ?? 1;
  const [l0, t0, r0, b0] = boundsOf(mesh, c, s);
  const pad = lineW + 1;
  const [left, top] = [l0 - pad, t0 - pad];
  const [w, h] = [r0 - l0 + pad * 2, b0 - t0 + pad * 2];
  // Se dibuja más grande y se reduce: bordes suaves.
  const over = w * h * scale * scale > 90000 ? 1.35 : 1.6;
  const k = scale * over;
  const [W, H] = [Math.ceil(w * k), Math.ceil(h * k)];
  const { near, which, wa, wb } = benchOf(W * H);
  const { points: flat, skinAt, round, count } = mesh;
  /** Lugar de un punto en el dibujo, y qué tan cerca queda de quien mira. */
  const across = (i: number): number => (flat[i] * c - flat[i + 1] * s - left) * k;
  const down = (i: number): number => (flat[i] * s + flat[i + 1] * c - flat[i + 2] * LIFT - top) * k;
  const depth = (i: number): number => (flat[i] * s + flat[i + 1] * c) * LIFT + flat[i + 2];
  const spread = (id: number): void => {
    const q = id * TRI;
    const ax = across(q);
    const ay = down(q);
    const ad = depth(q);
    const bx = across(q + 3);
    const by = down(q + 3);
    const bd = depth(q + 3);
    const cx = across(q + 6);
    const cy = down(q + 6);
    const cd = depth(q + 6);
    const whole = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(whole) < 1e-6) return;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    const bStep = (cy - ay) / whole;
    const gStep = -(by - ay) / whole;
    for (let y = y0; y <= y1; y++) {
      const fy = y + 0.5 - ay;
      let b = ((x0 + 0.5 - ax) * (cy - ay) - (cx - ax) * fy) / whole;
      let g = ((bx - ax) * fy - (x0 + 0.5 - ax) * (by - ay)) / whole;
      for (let x = x0, i = y * W + x0; x <= x1; x++, i++, b += bStep, g += gStep) {
        const a = 1 - b - g;
        if (a < -0.001 || b < -0.001 || g < -0.001) continue;
        const d = ad * a + bd * b + cd * g;
        if (d <= near[i]) continue;
        near[i] = d;
        which[i] = id;
        wa[i] = a;
        wb[i] = b;
      }
    }
  };
  for (let id = 0; id < count; id++) spread(id);

  if (look.melt) melted(which, W, H, look.melt * k);

  // En una arista suave, la normal llega a mirar hacia el otro lado aunque la cara se vea: decide la cara y no la normal.
  const pointAt = (i: number): V3 => [flat[i], flat[i + 1], flat[i + 2]];
  const hidden = round.map((soft, id) => {
    if (!soft) return false;
    const q = id * TRI;
    const g = cross(pointAt(q), pointAt(q + 3), pointAt(q + 6));
    const out = g[0] * (flat[q + 9] + flat[q + 12] + flat[q + 15]) + g[1] * (flat[q + 10] + flat[q + 13] + flat[q + 16]) + g[2] * (flat[q + 11] + flat[q + 14] + flat[q + 17]);
    return ((g[0] * s + g[1] * c) * EYE[1] + g[2] * EYE[2]) * Math.sign(out) < 0;
  });
  const [big, bctx] = makeCanvas(W, H);
  const image = bctx.createImageData(W, H);
  const { data } = image;
  const out = new Float32Array(4);
  for (let i = 0; i < which.length; i++) {
    const id = which[i];
    if (id < 0) continue;
    const f = id * TRI;
    const a = wa[i];
    const b = wb[i];
    const g = 1 - a - b;
    const x = flat[f] * a + flat[f + 3] * b + flat[f + 6] * g;
    const y = flat[f + 1] * a + flat[f + 4] * b + flat[f + 7] * g;
    const z = flat[f + 2] * a + flat[f + 5] * b + flat[f + 8] * g;
    let nx = flat[f + 9] * a + flat[f + 12] * b + flat[f + 15] * g;
    let ny = flat[f + 10] * a + flat[f + 13] * b + flat[f + 16] * g;
    let nz = flat[f + 11] * a + flat[f + 14] * b + flat[f + 17] * g;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    out[3] = 0;
    const skin = mesh.skins[skinAt[id]];
    if (skin.quick) {
      SPOT[0] = x;
      SPOT[1] = y;
      SPOT[2] = z;
      SPOT[3] = nx;
      SPOT[4] = ny;
      SPOT[5] = nz;
      skin.quick(out);
    } else skin(x, y, z, nx, ny, nz, out);
    // Al mundo: la luz no gira con el modelo.
    let ux = nx * c - ny * s;
    let uy = nx * s + ny * c;
    if (round[id] ? hidden[id] : uy * EYE[1] + nz * EYE[2] < -0.02) {
      ux = -ux;
      uy = -uy;
      nz = -nz;
    }
    const sun = Math.max(0, ux * SUN[0] + uy * SUN[1] + nz * SUN[2]);
    const sky = 0.36 + 0.14 * nz + 0.05 * uy;
    const low = 0.72 + 0.28 * Math.min(1, z / 9);
    const light = (sky + sun * 0.7) * low;
    const glare = out[3] === 0 ? 0 : ux * HALF[0] + uy * HALF[1] + nz * HALF[2];
    const shine = glare > 0 ? out[3] * Math.pow(glare, 26) * 235 : 0;
    const at = i * 4;
    data[at] = out[0] * light * 1.02 + shine;
    data[at + 1] = out[1] * light + shine * 0.97;
    data[at + 2] = out[2] * light * 0.97 + (1 - sun) * 5 + shine * 0.9;
    data[at + 3] = 255;
  }
  bctx.putImageData(image, 0, 0);

  const [canvas, ctx] = makeCanvas(Math.ceil(w * scale), Math.ceil(h * scale));
  if (lineW > 0) {
    // Contorno: la silueta, corrida en todas las direcciones por debajo.
    const [ink, ictx] = makeCanvas(W, H);
    ictx.drawImage(big, 0, 0);
    ictx.globalCompositeOperation = 'source-in';
    ictx.fillStyle = '#171110';
    ictx.fillRect(0, 0, W, H);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.drawImage(ink, Math.cos(a) * lineW * scale, Math.sin(a) * lineW * scale, W / over, H / over);
    }
    ink.width = 0; // ya se copió: sin esto, su memoria queda ocupada un buen rato
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(big, 0, 0, W / over, H / over);
  big.width = 0;
  return { image: canvas, w: canvas.width / scale, h: canvas.height / scale, ax: -left, ay: -top };
}

/**
 * Sombra del modelo en el suelo, maciza. Dibuja en unidades, con el modelo parado en (0, 0). Los triángulos quedan sin cerrar:
 * al rellenar se cierran solos, y hacerlo uno por uno tarda más que todo lo demás.
 */
export function meshShadow(ctx: CanvasRenderingContext2D, mesh: Mesh, angle: number): void {
  const turn = angle - Math.PI / 2;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  ctx.beginPath();
  const { points: p } = mesh;
  for (let i = 0; i < mesh.count * TRI; i += TRI) {
    const ax = p[i] * c - p[i + 1] * s - p[i + 2] * 0.9;
    const ay = p[i] * s + p[i + 1] * c + p[i + 2] * 0.56;
    const bx = p[i + 3] * c - p[i + 4] * s - p[i + 5] * 0.9;
    const by = p[i + 3] * s + p[i + 4] * c + p[i + 5] * 0.56;
    const dx = p[i + 6] * c - p[i + 7] * s - p[i + 8] * 0.9;
    const dy = p[i + 6] * s + p[i + 7] * c + p[i + 8] * 0.56;
    ctx.moveTo(ax, ay);
    // Todos giran para el mismo lado: si no, dos encimados se borrarían entre sí.
    if ((bx - ax) * (dy - ay) - (dx - ax) * (by - ay) > 0) {
      ctx.lineTo(bx, by);
      ctx.lineTo(dx, dy);
    } else {
      ctx.lineTo(dx, dy);
      ctx.lineTo(bx, by);
    }
  }
  ctx.fill();
}
