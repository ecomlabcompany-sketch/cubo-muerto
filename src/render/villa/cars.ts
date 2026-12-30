/** Autos con forma de verdad: carrocería continua, vidrios, óxido, abolladuras y balazos. Miran hacia +y, como los de siempre. */
import { clamp } from '../../core/math';
import { Rng } from '../../core/rng';
import type { CarKind } from '../../world/map';
import type { Wear } from '../city/vehicles';
import { grain, Mesh, NOISE, ROUGH, roughen, type Skin, SPOT, stir, type V3 } from './mesh';

type Shape = 'sedan' | 'compacto' | 'camioneta' | 'furgon';

/** Pinturas comunes en la calle, sin brillo de juguete. */
const PAINTS: readonly V3[] = [[182, 178, 168], [112, 114, 116], [112, 46, 40], [62, 78, 98], [152, 140, 114], [58, 60, 62], [80, 90, 76], [144, 146, 146]];

/** Perfil de una carrocería, de atrás hacia delante: lugar, alto de la línea de los vidrios, alto total, medio ancho abajo y medio ancho arriba. */
type Row = readonly [y: number, belt: number, top: number, wide: number, roof: number];

const PROFILES: Readonly<Record<Shape, readonly Row[]>> = {
  sedan: [
    [-32.4, 6.4, 6.8, 10.2, 9.6], [-31.6, 9.6, 10.6, 12.2, 11], [-29.5, 11.8, 12.9, 13, 12], [-20.4, 12.4, 13.5, 13.7, 12.3], [-18.4, 12.6, 14.1, 13.8, 11.9], [-10.4, 12.8, 19.6, 13.9, 10], [-7, 12.8, 20.4, 13.9, 10.3],
    [2, 12.8, 20.5, 13.9, 10.3], [5, 12.8, 20, 13.9, 10.1], [13.4, 12.4, 13.9, 13.8, 11.9], [15.4, 12.1, 13.2, 13.7, 12.4], [27, 11, 11.9, 13.2, 12], [30.6, 9.4, 10.2, 12.2, 11], [32.2, 7.6, 8, 10.8, 10], [32.8, 5, 5.4, 9.8, 9],
  ],
  compacto: [
    [-30.4, 6.6, 7, 10.8, 10.2], [-29.8, 11, 13.4, 12.6, 10.9], [-28.4, 12.6, 18, 13.2, 10], [-24, 13, 20.6, 13.6, 10.3], [-12, 13, 21.4, 13.8, 10.5], [2, 13, 21.4, 13.8, 10.4], [6, 13, 20.6, 13.8, 10.2],
    [14.4, 12.6, 14.4, 13.7, 12], [16.4, 12.1, 13.5, 13.6, 12.2], [26, 10.8, 12, 13, 11.8], [29.4, 9.4, 10.5, 12.1, 11.2], [31, 7.4, 8, 10.8, 10.2], [31.6, 5, 5.4, 9.8, 9.2],
  ],
  camioneta: [
    [-32.6, 7, 11.4, 12.6, 12.4], [-32, 10.6, 13.4, 13.2, 12.8], [-30, 11.4, 13.4, 13.6, 13], [-6.4, 11.6, 13.4, 13.8, 13], [-6, 12, 14, 13.8, 12.4], [-4.8, 12.4, 22.4, 13.9, 10.6], [-2, 12.4, 23.4, 13.9, 10.8],
    [6, 12.4, 23.3, 13.9, 10.8], [8.6, 12.4, 22.4, 13.9, 10.4], [15, 12.4, 15.4, 13.9, 12], [17, 12.2, 14.8, 13.8, 12.6], [28, 11.6, 13.8, 13.4, 12.4], [31, 10.4, 12, 12.8, 11.8], [32.6, 7.8, 8.6, 11.6, 11], [33, 5.4, 6, 10.6, 10],
  ],
  furgon: [
    [-33, 8, 12, 12.4, 12], [-32.6, 12, 24, 13.4, 12], [-31, 12.4, 27, 13.8, 12.2], [-26, 12.4, 27.8, 13.9, 12.4], [10, 12.4, 27.8, 13.9, 12.4], [15, 12.4, 27, 13.9, 12], [23, 12.2, 16.4, 13.8, 12.2], [25, 12, 15.4, 13.6, 12.2],
    [30, 11, 13.2, 13, 11.8], [32, 9, 10.4, 12, 11.2], [33, 6, 7, 10.8, 10],
  ],
};

/** Ventanas: dónde empieza y termina cada vidrio, a lo largo. */
const GLASS: Readonly<Record<Shape, { front: readonly [number, number]; back: readonly [number, number] | null; sides: readonly (readonly [number, number])[]; doors: readonly number[]; axles: readonly [number, number] }>> = {
  sedan: { front: [5.4, 12.6], back: [-17.2, -10.6], sides: [[-12.6, -3.4], [-1.9, 8.4]], doors: [-12.8, -2.6, 9.4], axles: [-19.6, 19.6] },
  compacto: { front: [6.4, 13.6], back: [-28.4, -24], sides: [[-22.4, -12.6], [-11, -1], [0.6, 9.6]], doors: [-12, 0, 10.6], axles: [-18.4, 18.2] },
  camioneta: { front: [8.9, 14.8], back: [-5.9, -4.9], sides: [[-3.6, 10.6]], doors: [-4.6, 11.4], axles: [-20, 20.4] },
  furgon: { front: [15.6, 22.6], back: null, sides: [[7, 18.6]], doors: [5.6, 19.4], axles: [-20, 20.6] },
};

const smooth = (rows: readonly Row[], n: number): Row[] => {
  const [from, to] = [rows[0][0], rows[rows.length - 1][0]];
  const out: Row[] = [];
  let k = 0;
  const ys = new Set<number>(rows.map((r) => r[0]));
  for (let i = 0; i <= n; i++) ys.add(from + ((to - from) * i) / n);
  for (const y of [...ys].sort((a, b) => a - b)) {
    while (k + 2 < rows.length && rows[k + 1][0] < y) k++;
    const [a, b] = [rows[k], rows[k + 1]];
    const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
    out.push([y, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t]);
  }
  return out;
};

const away = (a: number, b: number): number => Math.sqrt(a * a + b * b);

const set = (out: Float32Array, r: number, g: number, b: number, shine = 0): void => {
  out[0] = r;
  out[1] = g;
  out[2] = b;
  out[3] = shine;
};
const rubber: Skin = (x, y, z, _a, _b, _c, out) => {
  const v = 34 + grain(x * 1.7, y * 1.7, z * 1.7) * 22;
  set(out, v + 5, v + 3, v);
};
const rim = (spokes: number): Skin => (_x, y, z, _a, _b, _c, out) => {
  const v = 104 + grain(y * 0.8, z * 0.8, spokes) * 60;
  set(out, v, v * 0.98, v * 0.94, 0.3);
};
const burntRim: Skin = (x, y, z, _a, _b, _c, out) => {
  const v = 0.6 + grain(x, y * 0.7, z * 0.7) * 0.8;
  set(out, 92 * v, 60 * v, 42 * v);
};

interface CarLook {
  shape: Shape;
  paint: V3;
  /** Franja o techo de otro color: taxis, patrullas y ambulancias. */
  trim?: 'taxi' | 'patrulla' | 'ambulancia';
}

/** Carrocería y color que le tocan a cada variante. */
function lookOf(kind: CarKind, look: number): CarLook {
  if (kind === 'taxi') return { shape: 'compacto', paint: [204, 158, 38], trim: 'taxi' };
  if (kind === 'patrulla') return { shape: 'camioneta', paint: [196, 198, 192], trim: 'patrulla' };
  if (kind === 'ambulancia') return { shape: 'furgon', paint: [204, 202, 192], trim: 'ambulancia' };
  return { shape: (['sedan', 'compacto', 'camioneta'] as const)[Math.floor(look / PAINTS.length) % 3], paint: PAINTS[look % PAINTS.length] };
}

/** Modelos que se conservan a la vez. */
const KEPT = 3;
const cache = new Map<string, Mesh>();

/** Modelo de un auto. Con `wear` 1 está golpeado y con 2, quemado. */
export function carMesh(kind: CarKind, look: number, wear: Wear): Mesh {
  const key = `${kind}${look}:${wear}`;
  let mesh = cache.get(key);
  if (mesh) cache.delete(key);
  else mesh = build(lookOf(kind, look), look * 31 + kind.length * 7, wear);
  cache.set(key, mesh);
  // El dibujo ya queda guardado aparte: basta con tener a mano los últimos modelos.
  if (cache.size > KEPT) {
    const [oldest] = cache.keys();
    cache.get(oldest)!.release();
    cache.delete(oldest);
  }
  return mesh;
}

function build({ shape, paint, trim }: CarLook, seed: number, wear: Wear): Mesh {
  const mesh = new Mesh();
  const rng = new Rng(seed * 7919 + 17);
  const burnt = wear === 2;
  const drop = burnt ? -1.8 : 0;
  const g = GLASS[shape];
  // Golpes: puntos donde la lata se hunde.
  const dents = Array.from({ length: burnt ? 9 : wear === 1 ? 7 : 3 }, () => ({ x: rng.range(-13, 13), y: rng.range(-31, 31), z: rng.range(5, 20), r: rng.range(3.5, 8), d: rng.range(0.7, burnt ? 3 : 1.7) }));
  const push = ([x, y, z]: V3): V3 => {
    let [px, py, pz] = [x, y, z + drop];
    for (const t of dents) {
      const d = Math.hypot(x - t.x, y - t.y, z - t.z);
      if (d >= t.r) continue;
      const f = (1 - d / t.r) * t.d;
      px -= Math.sign(x) * f * (Math.abs(x) > 8 ? 0.8 : 0.1);
      pz -= f * (z > 9 ? 0.8 : 0.1);
      py -= Math.sign(y) * f * (Math.abs(y) > 28 ? 0.9 : 0);
    }
    if (burnt && z > 15) pz -= 2.4 * (1 - Math.abs(x) / 14);
    return [px, py, pz];
  };
  const rows = smooth(PROFILES[shape], 46).map(([y, belt, top, wide, roof]) => {
    const half: [number, number][] = [
      [wide - 1.1, 3], [wide - 0.2, 4.6], [wide + 0.25, 7.4], [wide, belt], [Math.max(roof, wide - (wide - roof) * 0.94), belt + (top - belt) * 0.9], [roof * 0.94, top - 0.25], [roof * 0.62, top + 0.2], [roof * 0.3, top + 0.42], [0, top + 0.5],
    ];
    const right = half.map(([x, z]): V3 => [x, y, z]);
    const left = half.slice(0, -1).reverse().map(([x, z]): V3 => [-x, y, z]);
    return [...right, ...left].map(push);
  });

  const holes = Array.from({ length: burnt ? 4 : wear === 1 ? 9 : rng.int(5) }, () => ({ x: rng.pick([-13.8, 13.8]), y: rng.range(-26, 26), z: rng.range(5, 17), top: rng.chance(0.4) }));
  const crack = { x: rng.range(-7, 7), y: (g.front[0] + g.front[1]) / 2 + rng.range(-1.6, 1.6), on: wear === 1 || rng.chance(0.2) };
  const bed: readonly [number, number] | null = shape === 'camioneta' ? [-29.8, -7] : null;
  const tilt = rng.range(0, 40);
  // Lo que se pregunta en cada píxel, en variables sueltas: aquí se va casi todo el tiempo de pintar un auto.
  const { front: [frontA, frontB], back: rearGlass, sides, doors, axles } = g;
  const [noseY, tailY] = [rows[rows.length - 1][0][1] - 3.4, rows[0][0][1] + 1.6];
  /** ¿Cae a menos de `reach` de la junta de una puerta? */
  const byDoor = (y: number, reach: number): boolean => {
    for (let i = 0; i < doors.length; i++) if (Math.abs(y - doors[i]) < reach) return true;
    return false;
  };
  const byWindow = (y: number): boolean => {
    for (let i = 0; i < sides.length; i++) if (y > sides[i][0] && y < sides[i][1]) return true;
    return false;
  };
  const byHandle = (y: number): boolean => {
    for (let i = 0; i < doors.length; i++) if (y > doors[i] - 3.6 && y < doors[i] - 1.4) return true;
    return false;
  };

  const quick = (out: Float32Array): void => {
    const x = SPOT[0];
    const y = SPOT[1];
    const z = SPOT[2] - drop;
    const nx = SPOT[3];
    const ny = SPOT[4];
    const nz = SPOT[5];
    const ax = Math.abs(x);
    NOISE[0] = x * 0.16 + tilt;
    NOISE[1] = y * 0.16;
    NOISE[2] = z * 0.2;
    stir();
    const n1 = NOISE[3];
    NOISE[0] = x * 0.7 + tilt;
    NOISE[1] = y * 0.7;
    NOISE[2] = z * 0.7;
    stir();
    const n2 = NOISE[3];
    const side = Math.abs(nx) > 0.62;
    // Vidrios y huecos.
    const roofLine = z > 12.8;
    const wind = nz > 0.2 && !side && y > frontA && y < frontB && ax < 11.4 && z > 13.4;
    const rear = rearGlass !== null && !side && y > rearGlass[0] && y < rearGlass[1] && ax < 10.6 && z > 13.6;
    const lateral = side && roofLine && z < 21 + (shape === 'furgon' ? 3 : 0) && byWindow(y);
    if (wind || rear || lateral) {
      if (burnt) { set(out, 17, 14, 13); return; }
      let v = 0.9 + n1 * 0.25;
      let [r, gg, b, sh] = [40 * v, 52 * v, 58 * v, 0.95];
      if (wear === 1 && (rear || (lateral && y < 0))) { set(out, 14, 12, 12); return; }
      if (wind && crack.on) {
        // Impacto en el parabrisas: rayos y anillos blancos.
        const [dx, dy] = [x - crack.x, (y - crack.y) * 1.6];
        const d = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx) * 2.6 + n1 * 2.4 + n2 * 0.5;
        if (d < 0.7) { set(out, 12, 10, 10); return; }
        const ray = Math.abs(((a % 1) + 1) % 1 - 0.5) < 0.03 + 0.09 / d && d < 5 + n1 * 5;
        const ring = d > 1.4 && d < 5 && Math.abs((d * 0.44 + n2 * 0.9) % 1 - 0.5) < 0.05 && n2 > 0.45;
        if (ray || ring || d < 1.2) [r, gg, b, sh] = [150, 162, 164, 0.2];
      }
      // Polvo pegado al vidrio.
      const dust = clamp(n1 * 0.55 + (wind ? 0.05 : 0), 0, 0.5);
      set(out, r + (138 - r) * dust, gg + (126 - gg) * dust, b + (104 - b) * dust, sh * (1 - dust));
      return;
    }
    // Guardafangos: el arco oscuro sobre cada rueda.
    if (ax > 9 && z < 11 && (side || z < 7)) for (let i = 0; i < 2; i++) if (away(y - axles[i], z - 4.4) < 6.4) { set(out, 20, 17, 16); return; }
    if (bed && nz > 0.6 && y > bed[0] && y < bed[1] && ax < 11.8) {
      const rib = Math.abs(((x * 0.42 + 40) % 1) - 0.5) < 0.12 ? 0.72 : 1;
      const v = (burnt ? 0.42 : 0.9) * rib * (0.7 + n2 * 0.5) * (ax > 10.6 || y > bed[1] - 1.4 || y < bed[0] + 1.2 ? 0.45 : 1);
      set(out, 84 * v, 78 * v, 70 * v);
      return;
    }
    if (burnt) {
      // Quemado: óxido vivo, ceniza y tizne.
      const v = 0.7 + n2 * 0.55;
      ROUGH[0] = x * 0.16 + tilt;
      ROUGH[1] = y * 0.13;
      ROUGH[2] = z * 0.2;
      ROUGH[3] = 0.42;
      roughen();
      const rust = clamp((ROUGH[4] - 0.42) * 5, 0, 1);
      ROUGH[0] = x * 0.2;
      ROUGH[1] = y * 0.2 + 60;
      ROUGH[2] = z * 0.2;
      ROUGH[3] = 0.6;
      if (nz > 0) roughen();
      const ash = nz > 0 ? clamp((ROUGH[4] - 0.6) * 6, 0, 0.55) * nz : 0;
      if (side && byDoor(y, 0.3)) { set(out, 12 * v, 10 * v, 10 * v); return; }
      const r = 46 + (106 - 46) * rust;
      const gg = 41 + (62 - 41) * rust;
      const b = 38 + (41 - 38) * rust;
      set(out, (r + (132 - r) * ash) * v, (gg + (127 - gg) * ash) * v, (b + (120 - b) * ash) * v);
      return;
    }
    // Luces, parrilla y defensas.
    const front = y > noseY;
    const back = y < tailY;
    if (front && z > 6.4 && z < 10.6 && ax > 7.2 && ny > 0.1) { set(out, wear === 1 && x > 0 ? 60 : 214, wear === 1 && x > 0 ? 56 : 208, wear === 1 && x > 0 ? 50 : 184, 0.9); return; }
    if (front && z > 5.6 && z < 9.6 && ax < 6.6 && ny > 0.3) { const v = Math.abs((z * 1.1) % 1 - 0.5) < 0.2 ? 26 : 52; set(out, v, v, v, 0.3); return; }
    if (back && z > 7 && z < 11.6 && ax > 7.6) { set(out, 138, 26, 20, 0.6); return; }
    if (back && z > 6 && z < 8.6 && ax < 4.2) { set(out, 196, 176, 96); return; }
    if ((front || back) && z < 6.2) { set(out, 62, 61, 59, 0.15); return; }
    if (z < 4.4) { set(out, 38, 36, 34); return; }
    let r = paint[0];
    let gg = paint[1];
    let b = paint[2];
    if (trim === 'patrulla' && ((side && z > 6 && z < 10.6) || (nz > 0.6 && y > 15 && y < 27 && ax < 8))) [r, gg, b] = [42, 92, 62];
    if (trim === 'taxi' && side && z > 9.6 && z < 11.4 && Math.floor((y + 60) / 1.8) % 2 === 0) [r, gg, b] = [30, 28, 26];
    if (trim === 'ambulancia') {
      if (side && z > 9 && z < 12) [r, gg, b] = [156, 40, 34];
      if (nz > 0.7 && z > 24 && ((ax < 1.9 && Math.abs(y + 10) < 6.4) || (ax < 6.4 && Math.abs(y + 10) < 1.9))) [r, gg, b] = [40, 128, 116];
    }
    // Juntas de puertas, capó y baúl.
    const seam = (side && z < 20 && byDoor(y, 0.2)) || (nz > 0.5 && !roofLine && ax < 11.6 && (Math.abs(y - frontB - 1.8) < 0.22 || (rearGlass && shape === 'sedan' && Math.abs(y - rearGlass[0] + 1.4) < 0.22)))
      || (nz > 0.5 && y > frontB + 2 && Math.abs(ax - 11.2) < 0.2);
    if (seam) { set(out, r * 0.24, gg * 0.24, b * 0.24); return; }
    if (side && z > 9.7 && z < 10.4 && byHandle(y)) { set(out, 40, 38, 36, 0.4); return; }
    // Balazos con el borde pelado.
    for (let i = 0; i < holes.length; i++) {
      const h = holes[i];
      if (!h.top && !(side && x * h.x > 0)) continue;
      const u = h.top ? x - h.x * 0.6 : z - h.z;
      const v = y - h.y;
      const d = Math.sqrt(u * u + v * v);
      if (d < 0.55) { set(out, 10, 8, 8); return; }
      if (d < 1.15) { set(out, 158, 152, 142); return; }
    }
    // Pintura cansada, óxido en los bordes bajos y polvo por encima de todo.
    const fade = 0.86 + n1 * 0.22 + (n2 - 0.5) * 0.08;
    r *= fade;
    gg *= fade;
    b *= fade;
    const least = 0.665 - (wear === 1 ? 0.075 : 0) - Math.max(0, 9 - z) * 0.018;
    ROUGH[0] = x * 0.2 + 9;
    ROUGH[1] = y * 0.16 + tilt;
    ROUGH[2] = z * 0.24;
    ROUGH[3] = least;
    roughen();
    let rust = (ROUGH[4] - least) * 13;
    rust = (rust < 0 ? 0 : rust > 1 ? 1 : rust) * 0.92;
    r += (112 - r) * rust;
    gg += (62 - gg) * rust;
    b += (38 - b) * rust;
    let dust = (10.5 - z) * 0.085 + n1 * 0.36 + (nz > 0.7 ? 0.1 : 0);
    dust = dust < 0.06 ? 0.06 : dust > 0.66 ? 0.66 : dust;
    out[0] = r + (146 - r) * dust;
    out[1] = gg + (130 - gg) * dust;
    out[2] = b + (104 - b) * dust;
    out[3] = 0.55 * (1 - dust) * (1 - rust);
  };
  const body: Skin = Object.assign((x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float32Array): void => {
    SPOT[0] = x;
    SPOT[1] = y;
    SPOT[2] = z;
    SPOT[3] = nx;
    SPOT[4] = ny;
    SPOT[5] = nz;
    quick(out);
  }, { quick });
  mesh.loft(rows, body);
  // Frente y cola: tapas que cierran la carrocería.
  mesh.face([...rows[rows.length - 1]].reverse(), body);
  mesh.face(rows[0], body);

  const flat = burnt ? 1 : 0;
  for (const [i, y] of g.axles.entries()) {
    for (const s of [-1, 1]) {
      const low = !burnt && wear === 1 && i === 1 && s > 0 ? 1.4 : 0;
      mesh.wheel(s * 11.8, y, (burnt ? 3 : 4.9) - low, burnt ? 3.3 : 4.9, 4.2, burnt ? burntRim : rubber, burnt ? burntRim : rim(seed), i === 1 ? rng.range(-0.3, 0.3) * (1 - flat) : 0);
    }
  }
  const dark: Skin = (_x, _y, _z, _a, _b, _c, out) => set(out, 38, 36, 35);
  if (!burnt) for (const s of [-1, 1]) if (!(wear === 1 && s < 0)) mesh.box(s * 14.9, g.front[1] - 1.6, 12.2, 2.2, 1.6, 1.8, dark);
  if (trim === 'taxi' && !burnt) mesh.box(0, -2, 22.8, 8, 3, 2.6, (x, _y, _z, _a, _b, nz, out) => (nz < 0.4 && Math.abs(x) < 3 ? set(out, 40, 38, 36) : set(out, 214, 206, 180)));
  if (burnt) {
    // El capó saltó y quedó recostado en el parabrisas.
    const h = g.front[1];
    mesh.face([[-11, h + 1, 13 + drop], [11, h + 1.8, 13 + drop], [10.4, h - 4.6, 24 + drop], [-10.6, h - 5.4, 23.4 + drop]], body);
  }
  return mesh;
}

/** Luces de emergencia: caja sobre el techo. Se dibuja aparte porque parpadea. */
export function beaconAt(kind: CarKind): V3 {
  return kind === 'ambulancia' ? [0, 14, 28] : [0, 2, 23.6];
}
