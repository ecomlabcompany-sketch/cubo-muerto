/** Lo que está suelto en Cuarentena y Villa Guayacán no tiene igual: contenedores cerrados, el bus urbano y el monumento de la plaza. */
import { LIFT } from '../blocks';
import type { Job } from '../city/paint';
import { LOOKS } from '../city/structures';
import { mix } from '../color';
import { blockText } from '../font';
import { busMesh, STEEL, stuff } from '../villa/clutter';
import { weed } from '../villa/litter';
import { area, blood, bullets, cover, fade, fracture, line, type Matter, outline, slab, tint, under } from '../villa/masonry';
import { Mesh, renderMesh, type Skin, type V3 } from '../villa/mesh';
import { ribbed } from '../villa/outpost';
import { fillOf } from '../villa/textures';
import { renderAt } from '../villa/work';
import { type Ctx, graffiti } from './fronts';

// ───────────────────────────── Contenedores ─────────────────────────────

/** Los mismos cinco colores de siempre, en el mismo orden, comidos por el sol y la sal. */
const PAINTS: readonly V3[] = [[142, 60, 44], [62, 96, 128], [92, 116, 74], [178, 122, 50], [132, 136, 138]];
/** Lo que les escribieron. */
const TAGS = ['RESISTAN', 'NO ENTRAR', 'VACÍO', 'CUARENTENA', 'INFECTADOS'] as const;

/** Contenedor de `length` × `width`, cerrado y con las puertas hacia +y. `tall` es su alto en el modelo. */
function containerMesh(length: number, width: number, tall: number, paint: V3, seed: number): Mesh {
  const mesh = new Mesh();
  const steel = ribbed(stuff(paint, { rust: 0.42, dirt: 0.36, shine: 0.16, seed: seed + 2, size: 0.1 }));
  const frame = stuff([paint[0] * 0.68, paint[1] * 0.68, paint[2] * 0.68], { rust: 0.5, dirt: 0.3, seed });
  const [W, L] = [width / 2, length / 2];
  mesh.box(0, 0, 1.4, width - 2, length - 2, tall - 2.4, steel);
  for (const s of [-1, 1]) for (const e of [-1, 1]) mesh.box(s * (W - 1.6), e * (L - 1.6), 0, 3.4, 3.4, tall, frame);
  for (const s of [-1, 1]) for (const z of [0.4, tall - 2.6]) mesh.box(s * (W - 1.3), 0, z, 2.8, length - 5, 2.6, frame);
  for (const e of [-1, 1]) for (const z of [0.4, tall - 2.6]) mesh.box(0, e * (L - 1.3), z, width - 5, 2.8, 2.6, frame);
  // Puertas: la junta, las cuatro barras y sus manijas.
  const dark: Skin = (_x, _y, _z, _a, _b, _c, out) => { out[0] = 24; out[1] = 21; out[2] = 20; out[3] = 0; };
  mesh.box(0, L - 0.6, 2.4, 0.9, 1.4, tall - 5, dark);
  for (const u of [-0.32, -0.13, 0.13, 0.32]) {
    mesh.box(u * width, L + 0.2, 2.2, 1.3, 1.4, tall - 4.4, STEEL);
    mesh.box(u * width + (u < 0 ? 2.4 : -2.4), L + 0.6, tall * 0.42, 4.4, 1.2, 1.3, STEEL);
  }
  return mesh;
}

export function contenedor({ ctx, w, h, rise, look, rng }: Job): void {
  const long = w >= h;
  const mesh = containerMesh((long ? w : h) - 5, (long ? h : w) - 6, rise / LIFT, PAINTS[look % PAINTS.length], look);
  renderAt(ctx, w / 2, h / 2, (scale) => renderMesh(mesh, long ? 0 : Math.PI / 2, scale, { line: 1, melt: 1 }));
  if (!long) return;
  // Su número de siempre, con plantilla, y a veces lo que le escribieron.
  ctx.globalAlpha = 0.82;
  const id = look % LOOKS.contenedor!;
  blockText(ctx, `Q-${10 + id}`, w * 0.1 + 15, h - 7.4, 7.2, { align: 'center', color: '#e6dcc4', maxWidth: 30 });
  ctx.globalAlpha = 1;
  if (id % 3 !== 1) graffiti(ctx, w * 0.62, h - 7, 7.4, rng, TAGS[Math.floor(id / 3) % TAGS.length]);
  else bullets(ctx, w * 0.62, h - 10, 34, 6, rng);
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
