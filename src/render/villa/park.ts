/** El parque: el helicóptero de la evacuación, partido entre los árboles que quemó, y lo que ya había, el quiosco y el invernadero. */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { blockText } from '../font';
import type { Work } from './work';
import { crown, GREENS } from './trees';
import { CHAR, show, STEEL, stuff } from './clutter';
import { grain, Mesh, rough, type Skin, type V3 } from './mesh';
import { area, blood, box, bullets, cover, fade, glow, grime, line, type Matter, nip, outline, slab, soft, soot, tint } from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;
type Data = Readonly<Record<string, string>>;

const put = (out: Float32Array, r: number, g: number, b: number, shine = 0): void => { out[0] = r; out[1] = g; out[2] = b; out[3] = shine; };

/** Corte del fuselaje: de abajo a la derecha, por arriba, hasta abajo a la izquierda. */
const hoop = (y: number, wide: number, low: number, top: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => {
  const a = -0.5 + (i / 12) * (Math.PI + 1);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const mid = (low + top) / 2;
  return [Math.sign(c) * Math.abs(c) ** 0.6 * wide, y, mid + Math.sign(s) * Math.abs(s) ** 0.7 * ((top - low) / 2)];
});

/** Pintura militar que se va volviendo carbón hacia el lado por donde se partió. */
const hull = (seed: number, burnFrom: number, burnTo: number): Skin => (x, y, z, nx, ny, nz, out) => {
  const n = rough(x * 0.06 + seed, y * 0.05, z * 0.08);
  const v = 0.82 + n * 0.34;
  const seam = Math.abs(((y * 0.046 + 40) % 1) - 0.5) > 0.47 ? 0.72 : 1;
  const mud = Math.max(0, Math.min(0.8, (22 - z) * 0.03 + n * 0.4 - 0.1));
  const burn = Math.max(0, Math.min(1, (y - burnFrom) / (burnTo - burnFrom) + (n - 0.5) * 0.9));
  CHAR(x, y, z, nx, ny, nz, out);
  const [cr, cg, cb] = [out[0], out[1], out[2]];
  const [r, g, b] = [(92 + (134 - 92) * mud) * v * seam, (100 + (108 - 100) * mud) * v * seam, (66 + (74 - 66) * mud) * v * seam];
  put(out, r + (cr - r) * burn, g + (cg - g) * burn, b + (cb - b) * burn, 0.12 * (1 - burn));
};

/** El cuerpo de la nave, de panza en la tierra y recostado. Mira hacia la izquierda, a la plaza. */
export function helicoptero({ ctx, w, h, o, rng }: Work): void {
  const mesh = new Mesh();
  const paint = hull(4, -34, -88);
  const skin: Skin = (x, y, z, nx, ny, nz, out) => {
    const side = Math.abs(nx) > 0.45;
    // Cabina: vidrios cuarteados. Puerta corrediza: abierta y negra.
    const glass = (y > 46 && y < 92 && z > 27 && nz < 0.94) || (side && y > 22 && y < 42 && z > 28 && z < 45);
    const door = side && y > -34 && y < 16 && z > 13 && z < 45;
    if (door) { const v = 16 + grain(x, y, z) * 14; put(out, v + 6, v + 2, v); return; }
    if (glass && Math.abs((y - 46) % 17) > 1.6 && Math.abs(x) > 1.6) {
      // Vidrio oscuro con telarañas de impactos.
      const [u, v] = [(y + z * 0.7) * 0.11, (x - z * 0.4) * 0.13];
      const web = Math.min(Math.abs((u % 1) - 0.5), Math.abs((v % 1 + 1) % 1 - 0.5), Math.abs(((u + v) % 1 + 1) % 1 - 0.5));
      const c = rough(x * 0.1, y * 0.1, z * 0.1);
      if (web < 0.035 && c > 0.42) put(out, 168, 180, 176, 0.2);
      else put(out, 26 + 44 * c, 34 + 50 * c, 38 + 50 * c, 0.85);
      return;
    }
    paint(x, y, z, nx, ny, nz, out);
  };
  const dark = stuff([40, 40, 38], { dirt: 0.4 });
  mesh.put(0, 0, -5, 0, -0.05, 0.2, () => {
    const rings = [hoop(-92, 17, 16, 44), hoop(-78, 24, 9, 50), hoop(-46, 30, 5, 54), hoop(0, 31, 4, 55), hoop(38, 30, 5, 53), hoop(58, 27, 6, 48), hoop(76, 22, 7, 39), hoop(92, 14, 9, 29), hoop(100, 6, 12, 22)];
    mesh.loft(rings, skin);
    mesh.face([...rings[8]].reverse(), paint);
    // Boca quemada por donde se arrancó la cola, con costillas dobladas.
    mesh.face(rings[0], (_x, _y, _z, _a, _b, _c, out) => put(out, 14, 11, 10));
    for (let i = 0; i < 9; i++) { const a = -0.3 + (i / 8) * (Math.PI + 0.6); mesh.put(Math.cos(a) * 17, -93, 30 + Math.sin(a) * 14, 0, 0, 0, () => mesh.box(0, -5, 0, 2.4, 9 + (i % 3) * 6, 2, CHAR)); }
    // Motores, mástil y la única aspa que quedó pegada.
    for (const s of [-1, 1]) { mesh.box(s * 13, -14, 50, 15, 50, 12, paint); mesh.box(s * 13, -41, 52, 11, 6, 8, dark); mesh.box(s * 13, 12, 52, 10, 3, 8, dark); }
    mesh.drum(0, 2, 54, 5, 15, dark);
    mesh.box(0, 2, 68, 20, 20, 4.5, stuff([74, 76, 66], { rust: 0.4 }), 0.4);
    mesh.put(0, 2, 70, 2.5, -0.16, 0, () => mesh.box(0, 58, 0, 9, 104, 1.8, dark));
    mesh.put(0, 2, 70, -0.5, -0.5, 0, () => mesh.box(0, 22, 0, 9, 34, 1.8, dark));
    // Tren delantero partido y la puerta caída.
    mesh.wheel(27, 52, 7, 8, 6, stuff([34, 32, 32]), STEEL);
  });
  mesh.put(44, 6, 0, 0.5, 0.1, 0, () => mesh.box(0, 0, 1, 30, 44, 2, paint));
  show(ctx, w, h, mesh.grow(1.3), Math.PI / 2 + ((Number(o.giro ?? -14)) / 360) * TAU, 1.1);
  const base = h * 0.8;
  for (let i = 0; i < 3; i++) blood(ctx, w * (0.4 + i * 0.13), base + i * 5, 7 - i, rng);
}

/** La cola, que quedó atrás con el rotor torcido. */
export function cola({ ctx, w, h, o }: Work): void {
  const mesh = new Mesh();
  const paint = hull(9, 40, 74);
  const dark = stuff([40, 40, 38], { dirt: 0.4 });
  mesh.put(0, 0, 0, 0, 0.02, -0.2, () => {
    const rings = [hoop(-72, 5, 15, 26), hoop(-40, 7, 12, 27), hoop(10, 10, 8, 29), hoop(60, 14, 3, 32), hoop(76, 15, 2, 33)];
    mesh.loft(rings, paint);
    mesh.face([...rings[4]].reverse(), (_x, _y, _z, _a, _b, _c, out) => put(out, 14, 11, 10));
    for (let i = 0; i < 7; i++) { const a = -0.3 + (i / 6) * (Math.PI + 0.6); mesh.box(Math.cos(a) * 14, 79, 17 + Math.sin(a) * 14, 2.4, 9 + (i % 3) * 5, 2, CHAR); }
    // Deriva, estabilizador y rotor de cola.
    mesh.face([[1.6, -58, 24], [1.6, -84, 62], [1.6, -98, 62], [1.6, -80, 20]], paint);
    mesh.face([[-1.6, -80, 20], [-1.6, -98, 62], [-1.6, -84, 62], [-1.6, -58, 24]], paint);
    mesh.box(0, -91, 60, 4, 16, 3, paint);
    mesh.box(0, -62, 20, 58, 15, 2.4, paint);
    mesh.put(7, -90, 54, 0, 0, 0, () => { for (let i = 0; i < 4; i++) mesh.put(0, 0, 0, 0, (i / 4) * TAU + 0.5, 0, () => mesh.box(0, i === 1 ? 7 : 13, -0.8, 1.6, i === 1 ? 12 : 24, 4, dark)); mesh.box(-2, 0, -2, 5, 5, 5, dark); });
  });
  show(ctx, w, h, mesh.grow(1.2), Math.PI / 2 + ((Number(o.giro ?? 16)) / 360) * TAU, 1);
}

/** Aspa arrancada, clavada a medias en el pasto. */
export function aspa(ctx: Ctx, w: number, h: number, o: Data, rng: Rng): void {
  const bend = h * (Number(o.n ?? 1) % 2 ? 0.34 : -0.3);
  const y = h / 2;
  const blade = (dx: number, dy: number): Path2D => {
    const p = new Path2D();
    p.moveTo(6 + dx, y - 5 + dy);
    p.quadraticCurveTo(w * 0.5 + dx, y - 6 + dy, w - 6 + dx, y - 4 + bend + dy);
    p.lineTo(w - 2 + dx, y + 5 + bend + dy);
    p.quadraticCurveTo(w * 0.5 + dx, y + 6 + dy, 4 + dx, y + 6 + dy);
    p.closePath();
    return p;
  };
  glow(ctx, 14, y, 30, 18, 'rgba(60,40,24,0.8)', 'rgba(60,40,24,0)');
  tint(ctx, blade(-5, 7), 'rgba(14,18,42,0.42)');
  const p = blade(0, 0);
  cover(ctx, p, { tex: 'revoque', color: '#4b4e49' }, [3, 8]);
  ctx.save();
  ctx.clip(p);
  fade(ctx, 0, y - 8, w, 16, 'rgba(255,250,230,0.24)', 'rgba(14,14,30,0.3)');
  tint(ctx, box(w - 26, 0, 12, h + 30), '#c99a2c');
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = fillOf(ctx, 'oxido', [rng.range(0, 90), 5], 0.6);
  ctx.fillRect(0, -10, w, h + 30);
  ctx.restore();
  outline(ctx, p, 1);
  for (let i = 0; i < 5; i++) line(ctx, [[8, y + rng.range(-5, 5)], [-6, y + rng.range(-9, 9)]], '#8d8f86', 1.2);
}

/** Rastro de la caída: tierra volteada en el centro, terrones a los lados y pasto chamuscado. */
export function surco(ctx: Ctx, w: number, h: number, _o: Data, rng: Rng): void {
  const y = h / 2;
  const n = 26;
  const ragged = (k: number): Path2D => {
    const edge = (i: number, s: number): [number, number] => {
      const t = i / n;
      // Hondo donde pegó y cada vez más angosto hacia atrás; las dos puntas cierran en pico.
      const reach = Math.min(1, t * 5 + 0.34) * (1 - t) ** 0.62 * h * 0.4 * k;
      return [t * w, y + s * reach * rng.range(0.74, 1.12) + Math.sin(t * 5) * h * 0.05];
    };
    return area([...Array.from({ length: n + 1 }, (_, i) => edge(i, -1)), ...Array.from({ length: n + 1 }, (_, i) => edge(n - i, 1))]);
  };
  for (const [u, r] of [[0.04, 86], [0.2, 70], [0.5, 60], [0.82, 50]] as const) glow(ctx, w * u, y, r, r * 0.7, 'rgba(22,16,12,0.6)', 'rgba(22,16,12,0)');
  const wide = ragged(1);
  ctx.fillStyle = fillOf(ctx, 'tierra', [0, 0], 1.3);
  ctx.fill(wide);
  tint(ctx, wide, 'rgba(58,36,22,0.42)');
  const deep = ragged(0.58);
  ctx.fillStyle = fillOf(ctx, 'tierra', [40, 9], 0.9);
  ctx.fill(deep);
  tint(ctx, deep, 'rgba(34,20,14,0.66)');
  ctx.save();
  ctx.clip(wide);
  for (let i = 0; i < 16; i++) {
    const v = y + rng.range(-0.3, 0.3) * h;
    ctx.strokeStyle = rng.chance(0.5) ? 'rgba(24,14,10,0.42)' : 'rgba(206,150,98,0.3)';
    ctx.lineWidth = rng.range(1, 4);
    ctx.beginPath();
    ctx.moveTo(w * rng.range(0, 0.4), v);
    ctx.quadraticCurveTo(w * 0.6, v + rng.range(-8, 8), w * rng.range(0.6, 1), y + (v - y) * 0.6);
    ctx.stroke();
  }
  ctx.restore();
  // Terrones que saltaron.
  for (let i = 0; i < w / 4.4; i++) {
    const t = rng.next();
    const s = rng.chance(0.5) ? -1 : 1;
    const [x, v, r] = [t * w, y + s * h * (0.38 - t * 0.14) * rng.range(0.7, 1.35), rng.range(1.6, 5.4)];
    ctx.fillStyle = 'rgba(14,18,42,0.4)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.6, v + r * 0.6, r, r * 0.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rng.pick(['#6d452a', '#8a5a36', '#54341f', '#a26c42']);
    ctx.beginPath(); ctx.ellipse(x, v, r, r * 0.74, rng.range(0, 3), 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,226,180,0.24)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.2, v - r * 0.24, r * 0.5, r * 0.3, 0, 0, TAU); ctx.fill();
  }
}

/** Árbol que se llevó el helicóptero: tronco astillado y negro, con brasas, o caído de lado. */
export function tronco({ ctx, w, h, n, rng }: Work): void {
  const [x, foot] = [w / 2, h - 9];
  glow(ctx, x, foot, 40, 26, 'rgba(14,10,9,0.72)', 'rgba(14,10,9,0)');
  const tall = 30 + (n % 3) * 13;
  ctx.translate(x, foot);
  ctx.rotate(((n % 5) - 2) * 0.1);
  ctx.translate(-x, -foot);
  line(ctx, [[x - tall * 0.7, foot + tall * 0.5], [x, foot]], 'rgba(14,18,42,0.42)', 7);
  const p = area([[x - 8, foot + 3], [x - 5, foot - 6], [x - 4.6, foot - tall + 6], [x - 5.6, foot - tall - 5], [x - 1.4, foot - tall + 2], [x + 1, foot - tall - 9], [x + 3, foot - tall + 1], [x + 5, foot - tall - 3], [x + 5, foot - 6], [x + 9, foot + 2]]);
  cover(ctx, p, { tex: 'madera', color: '#4a3a30', turn: true, size: 0.6 }, [x, foot]);
  ctx.save();
  ctx.clip(p);
  fade(ctx, x - 9, foot - tall - 10, 18, tall + 14, 'rgba(10,7,7,0.82)', 'rgba(10,7,7,0.42)');
  fade(ctx, x - 9, foot - tall - 10, 9, tall + 14, 'rgba(8,6,8,0.6)', 'rgba(8,6,8,0)', 'right');
  for (let i = 0; i < 6; i++) { ctx.fillStyle = rng.pick(['#e8792c', '#c8481c', '#a83a18']); ctx.fillRect(x + rng.range(-5, 5), foot - rng.range(3, tall * 0.55), 1.2, 1); }
  ctx.restore();
  outline(ctx, p, 1);
  for (const [s, k] of [[-1, 0.5], [1, 0.72], [-1, 0.82]] as const) if (rng.chance(0.75)) {
    const y = foot - tall * k;
    line(ctx, [[x + s * 4, y], [x + s * rng.range(12, 20), y - rng.range(6, 14)]], '#241b18', rng.range(1.6, 3));
  }
  // Ramas negras y hojas quemadas alrededor.
  for (let i = 0; i < 6; i++) {
    const [a, d] = [rng.range(0, TAU), rng.range(13, 26)];
    const [bx, by] = [x + Math.cos(a) * d, foot + 4 + Math.sin(a) * d * 0.6];
    line(ctx, [[bx, by], [bx + rng.range(-12, 12), by + rng.range(-5, 5)]], '#2a201b', rng.range(1.2, 2.8));
  }
}

const IRON = '#e9e4d4';

/** Invernadero de hierro y vidrio: por los paños rotos se salen las matas. */
export function invernadero({ ctx, w, h, rng }: Work): void {
  const wall = 34;
  const peak = 30;
  const [front, back] = [h - 3, 3];
  const ridge = w / 2;
  // Lo que crece adentro se ve a través del vidrio.
  const west = area([[2, back - wall], [ridge, back - wall - peak], [ridge, front - wall - peak], [2, front - wall]]);
  const east = area([[ridge, back - wall - peak], [w - 2, back - wall], [w - 2, front - wall], [ridge, front - wall - peak]]);
  const roof = area([[2, back - wall], [ridge, back - wall - peak], [w - 2, back - wall], [w - 2, front - wall], [ridge, front - wall - peak], [2, front - wall]]);
  tint(ctx, roof, '#2c3a22');
  ctx.save();
  ctx.clip(roof);
  for (let y = back - wall; y < front - wall + 10; y += 24) for (let x = 16; x < w; x += 30) crown(ctx, x + rng.range(-7, 7), y + rng.range(-6, 6), rng.range(12, 19), rng.range(10, 15), GREENS[rng.int(GREENS.length)], rng, 0.8);
  ctx.restore();
  const [cols, rows] = [5, Math.round((front - back) / 25)];
  const panel = (left: boolean, i: number, j: number): Path2D => {
    const at = (u: number, v: number): [number, number] => {
      const x = left ? 2 + (ridge - 2) * u : ridge + (w - 2 - ridge) * u;
      const lift = left ? u : 1 - u;
      return [x, back - wall - peak * lift + (front - back) * v];
    };
    return area([at(i / cols, j / rows), at((i + 1) / cols, j / rows), at((i + 1) / cols, (j + 1) / rows), at(i / cols, (j + 1) / rows)]);
  };
  for (const left of [true, false]) for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const p = panel(left, i, j);
    const broken = rng.chance(0.3);
    if (!broken) {
      tint(ctx, p, left ? `rgba(120,160,170,${rng.range(0.42, 0.6).toFixed(2)})` : `rgba(206,232,232,${rng.range(0.42, 0.62).toFixed(2)})`);
      if (rng.chance(0.24)) tint(ctx, p, 'rgba(110,120,70,0.4)');
    } else if (rng.chance(0.6)) tint(ctx, p, 'rgba(14,16,14,0.36)');
    outline(ctx, p, 1.3, IRON);
  }
  tint(ctx, west, 'rgba(14,18,42,0.22)');
  tint(ctx, east, 'rgba(255,246,214,0.1)');
  line(ctx, [[ridge, back - wall - peak], [ridge, front - wall - peak]], '#f4efe0', 4);
  outline(ctx, roof, 1.1);
  // Frente: el hastial de vidrio y la puerta.
  const gable = area([[2, front], [2, front - wall], [ridge, front - wall - peak], [w - 2, front - wall], [w - 2, front]]);
  tint(ctx, gable, '#2a3a30');
  ctx.save();
  ctx.clip(gable);
  for (let x = 12; x < w; x += 22) crown(ctx, x, front - 12 + rng.range(-5, 4), 13, 13, GREENS[rng.int(GREENS.length)], rng, 0.8);
  for (let x = 2; x < w; x += 23.2) for (let y = front - 72; y < front; y += 18) if (rng.chance(0.62)) { tint(ctx, box(x, y, 23.2, 18), 'rgba(150,190,198,0.56)'); tint(ctx, area([[x + 11, y], [x + 17, y], [x + 8, y + 18], [x + 2, y + 18]]), 'rgba(240,250,250,0.34)'); }
  for (let x = 2; x < w; x += 23.2) line(ctx, [[x, front - 80], [x, front]], IRON, 1.7);
  for (let y = front - 72; y < front; y += 18) line(ctx, [[0, y], [w, y]], IRON, 1.7);
  ctx.restore();
  const base = slab(2, front - 9, w - 4, 9, [0, 0, 2.6, 2.6]);
  cover(ctx, base, { tex: 'ladrillo' }, [4, 4]);
  tint(ctx, base, 'rgba(18,16,40,0.14)');
  outline(ctx, base, 0.8);
  tint(ctx, box(ridge - 15, front - 33, 30, 33), '#12160f');
  for (const s of [-1, 1]) { const q = area([[ridge + s * 15, front - 33], [ridge + s * 27, front - 30], [ridge + s * 27, front + 2], [ridge + s * 15, front]]); tint(ctx, q, 'rgba(170,204,210,0.7)'); outline(ctx, q, 1.6, IRON); outline(ctx, q, 0.6); }
  blood(ctx, ridge + 4, front - 3, 7, rng);
  grime(ctx, 2, front - wall, w - 4, wall, rng, 0.4);
  outline(ctx, gable, 1.1);
  nip(ctx, 2, 0, w - 4, front, 3.4, [0, 0, 1, 1]);
}

/** Quiosco de la retreta: base de piedra, columnas de hierro y techo de teja a ocho aguas. */
export function quiosco({ ctx, w, h, rng }: Work): void {
  const [cx, cy, rx, ry] = [w / 2, h * 0.6, w * 0.47, h * 0.36];
  const ring = (kx: number, ky: number, dy: number): [number, number][] => Array.from({ length: 8 }, (_, i): [number, number] => {
    const a = ((i + 0.5) / 8) * TAU;
    return [cx + Math.cos(a) * rx * kx, cy + dy + Math.sin(a) * ry * ky];
  });
  const stoneOf: Matter = { tex: 'piedra', color: '#e6dcc6' };
  // Base con su canto y las gradas.
  const low = ring(1, 1, 10);
  const top = ring(1, 1, -5);
  cover(ctx, area(low), stoneOf, [3, 3]);
  tint(ctx, area(low), 'rgba(18,16,40,0.42)');
  outline(ctx, area(low));
  cover(ctx, area(top), stoneOf, [9, 9]);
  outline(ctx, area(top));
  for (let i = 0; i < 3; i++) { const s = slab(cx - 24 - i * 3, cy + ry * 0.92 + i * 5, 48 + i * 6, 6, 1.8); cover(ctx, s, stoneOf, [i, i]); tint(ctx, s, `rgba(18,16,40,${0.1 + i * 0.08})`); outline(ctx, s, 0.7); }
  glow(ctx, cx, cy - 6, rx * 0.86, ry * 0.8, 'rgba(14,16,40,0.6)', 'rgba(14,16,40,0.1)');
  blood(ctx, cx + 14, cy + 8, 9, rng);
  const lift = 52;
  for (const [i, [x, y]] of ring(0.86, 0.84, -7).entries()) {
    if (i === 6) continue;
    const post = slab(x - 2.4, y - lift, 4.8, lift, 1.4);
    cover(ctx, post, { tex: 'revoque', color: '#4f7a6a' }, [i, 2]);
    fade(ctx, x - 2.4, y - lift, 3, lift, 'rgba(14,16,40,0.5)', 'rgba(14,16,40,0)', 'right');
    outline(ctx, post, 0.7);
  }
  // Baranda de hierro del frente.
  const rail = ring(0.86, 0.84, -7);
  for (const [a, b] of [[0, 1], [2, 3]] as const) {
    const [[x0, y0], [x1, y1]] = [rail[a], rail[b]];
    for (let k = 0; k <= 8; k++) line(ctx, [[x0 + ((x1 - x0) * k) / 8, y0 + ((y1 - y0) * k) / 8 - 13], [x0 + ((x1 - x0) * k) / 8, y0 + ((y1 - y0) * k) / 8]], '#3f5f54', 1);
    line(ctx, [[x0, y0 - 13], [x1, y1 - 13]], '#3f5f54', 1.8);
  }
  // Techo.
  const eave = ring(1.02, 1.02, -7 - lift);
  const tip: [number, number] = [cx, cy - 7 - lift - ry * 0.98];
  for (let i = 0; i < 8; i++) {
    const [a, b] = [eave[i], eave[(i + 1) % 8]];
    const f = area([a, b, tip]);
    cover(ctx, f, { tex: 'teja' }, [i * 17, i * 5]);
    // El sol entra por arriba a la derecha.
    const m = Math.atan2((a[1] + b[1]) / 2 - (cy - 7 - lift), (a[0] + b[0]) / 2 - cx);
    const lit = Math.cos(m + 0.9);
    tint(ctx, f, lit > 0 ? `rgba(255,236,196,${(lit * 0.26).toFixed(2)})` : `rgba(14,16,40,${(-lit * 0.44).toFixed(2)})`);
    outline(ctx, f, 1.6, '#6b3d2a');
  }
  const whole = area(eave);
  ctx.save();
  ctx.clip(whole);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [20, 60], 1);
  ctx.fillRect(0, -90, w, h + 90);
  ctx.restore();
  const [hx, hy] = [cx - rx * 0.36, cy - lift - 12];
  const hole = soft([[hx - 17, hy - 6], [hx + 2, hy - 13], [hx + 17, hy - 1], [hx + 8, hy + 12], [hx - 12, hy + 9]], 4);
  tint(ctx, hole, '#1b1411');
  for (const k of [-10, 0, 10]) line(ctx, [[hx + k, hy - 9], [hx + k - 3, hy + 9]], '#5a4231', 2.2);
  outline(ctx, hole, 0.9);
  bullets(ctx, cx + rx * 0.4, cy - lift + 2, 40, 9, rng);
  const front = [eave[0], eave[1], eave[2], eave[3]];
  line(ctx, [eave[7], ...front], '#e4d8bc', 4.4);
  line(ctx, [eave[7], ...front].map(([x, y]) => [x, y + 2.6] as [number, number]), 'rgba(30,22,18,0.7)', 1.2);
  line(ctx, [[tip[0], tip[1]], [tip[0], tip[1] - 17]], '#3f5f54', 3);
  ctx.fillStyle = '#c9a03c';
  ctx.beginPath(); ctx.arc(tip[0], tip[1] - 19, 3.6, 0, TAU); ctx.fill();
  outline(ctx, whole, 1);
}

/** Helipuerto improvisado: cal en el piso, bengalas gastadas y las cuatro lámparas que nadie apagó. */
export function helipuerto(ctx: Ctx, w: number, h: number, _o: Data, rng: Rng): void {
  const [cx, cy, r] = [w / 2, h / 2, Math.min(w, h * 1.18) * 0.44];
  ctx.save();
  ctx.globalAlpha = 0.86;
  ctx.strokeStyle = '#f4eedd';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.86, 0, 0, TAU);
  ctx.stroke();
  blockText(ctx, 'H', cx, cy + r * 0.42, r * 1.16, { align: 'center', color: '#f4eedd' });
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'piedra', [0, 0], 1.35);
  for (let i = 0; i < 70; i++) {
    // La cal, borrada por las pisadas.
    const [a, d] = [rng.range(0, TAU), rng.next() < 0.6 ? r * rng.range(0.93, 1.08) : r * rng.range(0, 0.6)];
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.86, rng.range(1.4, 5), rng.range(1, 3), rng.range(0, 3), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  for (const [u, v] of [[-1, -0.86], [1, -0.86], [1, 0.86], [-1, 0.86]] as const) {
    const [x, y] = [cx + u * r * 0.96, cy + v * r * 0.86];
    glow(ctx, x, y, 17, 14, 'rgba(255,96,40,0.5)', 'rgba(255,96,40,0)');
    soot(ctx, x, y + 3, 9, 7, 0.6);
    line(ctx, [[x - 6, y + 2], [x + 6, y - 2]], '#a83026', 2.6);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x + 5, y - 3.4, 2.6, 2.6);
  }
  for (let i = 0; i < 5; i++) line(ctx, [[cx + rng.range(-r, r), cy + rng.range(-r, r) * 0.8], [cx + rng.range(-r, r), cy + rng.range(-r, r) * 0.8]], 'rgba(60,20,16,0.1)', 3);
}
