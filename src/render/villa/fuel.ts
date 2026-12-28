/** Gasolinera: la tienda, el tótem de precios y lo que estalla, que son los surtidores y el tanque. */
import type { CarKind } from '../../world/map';
import type { Wear } from '../city/vehicles';
import { blockText } from '../font';
import { NORMAL_RISE, type Work } from './work';
import { flatRoof } from './commerce';
import { CHAR, STEEL, stuff } from './clutter';
import { grain, Mesh, rough, type Skin, type V3 } from './mesh';
import { scrawl } from './murals';
import { box, bullets, cover, fade, gate, grime, line, nip, outline, pane, shutter, slab, soot, tint, under } from './masonry';
import { fillOf } from './textures';

const RED: V3 = [190, 46, 34];
const CREAM: V3 = [226, 218, 196];

const cache = new Map<string, Mesh>();

/** Surtidor o tanque. Con `wear` 1 está golpeado y con 2, quemado. */
export function gasMesh(kind: CarKind, wear: Wear): Mesh {
  const key = `${kind}${wear}`;
  let mesh = cache.get(key);
  if (!mesh) cache.set(key, (mesh = kind === 'tanque' ? tank(wear) : pump(wear)));
  return mesh;
}

function pump(wear: Wear): Mesh {
  const mesh = new Mesh();
  const burnt = wear === 2;
  const paint = (c: V3, seed: number): Skin => (burnt ? CHAR : stuff(c, { rust: wear ? 0.7 : 0.3, dirt: wear ? 0.6 : 0.3, shine: 0.3, seed }));
  const [red, cream, dark] = [paint(RED, 3), paint(CREAM, 7), burnt ? CHAR : stuff([34, 36, 40], { shine: 0.5 })];
  mesh.box(0, 0, 0, 27, 17, 3, stuff([176, 168, 150], { dirt: 0.5 }));
  mesh.put(0, 0, 3, 0, wear ? 0.07 : 0, burnt ? 0.16 : 0, () => {
    mesh.box(0, 0, 0, 16, 11, burnt ? 20 : 27, red);
    if (burnt) return;
    mesh.box(0, 0.6, 10, 13, 11, 13, cream);
    mesh.box(0, 6.2, 15, 9.4, 0.8, 5.6, dark);
    mesh.box(0, 6.2, 11, 7, 0.8, 2, stuff([214, 172, 52], { shine: 0.3 }));
    mesh.box(0, 0, 27, 18, 12.6, 6, stuff([232, 178, 44], { rust: wear ? 0.5 : 0.2, dirt: 0.24, shine: 0.3 }));
    for (const s of [-1, 1]) {
      mesh.box(s * 9, 2, 9, 1.6, 4, 9, dark);
      mesh.box(s * 10.6, 3.6, 3, 1.4, 1.4, 14, dark);
      mesh.box(s * 9.6, 4.6, 3, 3.4, 1.4, 1.4, dark);
    }
  });
  return mesh;
}

function tank(wear: Wear): Mesh {
  const mesh = new Mesh();
  const burnt = wear === 2;
  const skin: Skin = burnt ? CHAR : (x, y, z, _nx, _ny, nz, out) => {
    const n = rough(x * 0.07 + 2, y * 0.07, z * 0.09);
    const v = 0.84 + n * 0.3;
    // Franja roja, y sobre ella el óxido que baja de las soldaduras.
    const band = z > 14 && z < 25 && nz < 0.6;
    const k = Math.max(0, Math.min(1, (n - (wear ? 0.5 : 0.62)) * 7));
    const [r, g, b] = band ? RED : CREAM;
    out[0] = (r + (116 - r) * k) * v; out[1] = (g + (62 - g) * k) * v; out[2] = (b + (36 - b) * k) * v; out[3] = 0.22 * (1 - k);
    if (Math.abs(z - 25.6) < 0.7 || Math.abs(z - 13.4) < 0.7) { out[0] *= 0.55; out[1] *= 0.55; out[2] *= 0.55; }
  };
  const pad: Skin = (x, y, z, _a, _b, _c, out) => { const v = 148 + grain(x * 0.4, y * 0.4, z) * 40; out[0] = v; out[1] = v * 0.95; out[2] = v * 0.86; out[3] = 0; };
  mesh.box(0, 0, 0, 62, 60, 3.4, pad);
  mesh.drum(0, 0, 3.4, 26, burnt ? 24 : 34, skin);
  if (burnt) return mesh;
  mesh.drum(0, 0, 37.4, 22, 1.6, skin);
  mesh.drum(-9, 4, 39, 4.4, 4, STEEL);
  mesh.drum(9, -6, 39, 2.4, 8, STEEL);
  for (const s of [-1, 1]) mesh.box(13 + s * 3.4, 25.4, 3, 1.2, 1.2, 40, STEEL);
  for (let k = 0; k < 7; k++) mesh.box(13, 25.6, 7 + k * 5.4, 6.8, 1, 1.1, STEEL);
  mesh.box(-22, 26, 3, 3, 12, 3, STEEL);
  mesh.box(-22, 26, 3, 3, 3, 14, STEEL);
  return mesh;
}

/** Tienda de la gasolinera: friso rojo con el nombre, vidrios rotos y la gota pintada en el techo. */
export function gasolinera({ ctx, w, h, o, rng }: Work): void {
  const tall = 60;
  const back = tall - NORMAL_RISE;
  const depth = h - 2 - back;
  const top = h - 2 - tall;
  flatRoof(ctx, 1, top - depth, w - 2, depth, rng, { kind: 'vidrio', floor: { tex: 'losa', color: '#ece6da' }, wall: { tex: 'revoque', color: '#c8463a' }, keep: [w * 0.5, top - depth * 0.46, 66] });
  // La gota de la marca, gastada.
  const [lx, ly] = [w * 0.5, top - depth * 0.46];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(lx, ly, 39, 33, 0, 0, 7);
  ctx.fillStyle = '#c43c30';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#f0e8d4';
  ctx.beginPath();
  ctx.moveTo(lx, ly - 23);
  ctx.quadraticCurveTo(lx + 20, ly + 2, lx + 12, ly + 13);
  ctx.quadraticCurveTo(lx, ly + 25, lx - 12, ly + 13);
  ctx.quadraticCurveTo(lx - 20, ly + 2, lx, ly - 23);
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = fillOf(ctx, 'escamas', [10, 50], 0.8);
  ctx.fillRect(lx - 40, ly - 34, 80, 68);
  ctx.restore();
  // Frente.
  const face = box(1, top, w - 2, tall);
  cover(ctx, face, { tex: 'revoque', color: '#e9e0cb' }, [7, 7]);
  const frieze = box(1, top, w - 2, 20);
  cover(ctx, frieze, { tex: 'revoque', color: '#c23a2f' }, [3, 3]);
  ctx.fillStyle = 'rgba(242,232,206,0.85)';
  ctx.fillRect(1, top + 15.4, w - 2, 2);
  blockText(ctx, o.letrero ?? 'LA GOTA', w * 0.3, top + 13, 13, { align: 'center', color: '#f6ecd2' });
  blockText(ctx, 'TIENDA 24 HORAS', w * 0.72, top + 12, 9.4, { align: 'center', color: '#f6ecd2' });
  under(ctx, 1, top + 20, w - 2, 9, 0.6);
  const base = h - 2;
  for (let i = 0; i < 6; i++) pane(ctx, 12 + i * 24, base - 31, 22, 24, rng, { state: rng.chance(0.72) ? 'rota' : 'tablas', frame: '#8d8f8a', sill: false });
  gate(ctx, 162, base - 31, 24, 31, '#5d7a86', rng, true);
  shutter(ctx, 198, base - 32, 52, 32, '#8c9490', rng, 0.3);
  pane(ctx, 262, base - 30, 36, 14, rng, { state: 'rota', bars: '#33302e', frame: '#8d8f8a' });
  scrawl(ctx, 280, base - 4, 7.6, rng, 'SIN GASOLINA', '#2a2422');
  soot(ctx, 228, base - 32, 30, 34, 0.8);
  grime(ctx, 1, top + 20, w - 2, tall - 20, rng, 0.9);
  bullets(ctx, w * 0.3, top + 40, 90, 13, rng);
  bullets(ctx, w * 0.84, top + 12, 50, 7, rng);
  line(ctx, [[w - 1.8, top], [w - 1.8, base]], 'rgba(255,242,214,0.3)', 1);
  outline(ctx, frieze, 0.7);
  outline(ctx, face);
  nip(ctx, 1, top - depth, w - 2, depth + tall);
}

/** Tótem con los precios, torcido. */
export function totem({ ctx, w, h, o, rng }: Work): void {
  const [x, base] = [w / 2, h - 6];
  line(ctx, [[x - 26, base + 18], [x, base]], 'rgba(14,18,42,0.42)', 5);
  ctx.save();
  ctx.translate(x, base);
  ctx.rotate(0.05);
  for (const s of [-1, 1]) cover(ctx, box(s * 8 - 1.8, -42, 3.6, 42), { tex: 'revoque', color: '#7d8280' });
  const p = slab(-16, -92, 32, 52, 4);
  cover(ctx, p, { tex: 'revoque', color: '#ece4d0' }, [4, 4]);
  cover(ctx, slab(-16, -92, 32, 15, [4, 4, 0, 0]), { tex: 'revoque', color: '#c23a2f' });
  blockText(ctx, o.nombre ?? 'GOTA', 0, -81, 8, { align: 'center', color: '#f6ecd2' });
  for (let i = 0; i < 3; i++) {
    tint(ctx, slab(-13, -74 + i * 11, 26, 8.6, 1.8), '#1c1a1b');
    if (i !== 1) blockText(ctx, ['9.850', '', '8.400'][i], 0, -67.6 + i * 11, 6, { align: 'center', color: '#d8913a' });
  }
  fade(ctx, -16, -92, 10, 52, 'rgba(18,16,40,0.34)', 'rgba(18,16,40,0)', 'right', p);
  bullets(ctx, 3, -58, 22, 5, rng);
  outline(ctx, p);
  ctx.restore();
  const foot = slab(x - 13, base - 3, 26, 8, 2);
  cover(ctx, foot, { tex: 'concreto' });
  outline(ctx, foot, 0.7);
}
