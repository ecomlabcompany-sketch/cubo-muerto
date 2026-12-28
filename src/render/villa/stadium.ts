/** Estadio de barrio en concreto: graderías desteñidas, torres de escaleras y un tablero sin luz. */
import type { Rng } from '../../core/rng';
import { mix } from '../color';
import { blockText } from '../font';
import { pill } from '../shapes';
import { paper } from './colors';
import { NORMAL_RISE, type Work } from './work';
import { scrawl } from './murals';
import {
  area, blood, box, bullets, cover, fade, fracture, grime, line, type Matter, nip, outline, shutter, sign, slab, soft, soot, tint,
} from './masonry';

type Ctx = CanvasRenderingContext2D;
const BARE: Matter = { tex: 'concreto' };
const dusty = (name: string): string => mix(paper(name, 'azul'), '#8f8672', 0.46);

/** Silla de plástico: el espaldar y el asiento, o solo los tornillos si la arrancaron. */
function seat(ctx: Ctx, x: number, y: number, color: string, rng: Rng): void {
  if (rng.chance(0.13)) {
    ctx.fillStyle = 'rgba(40,32,26,0.6)';
    ctx.fillRect(x + 1, y + 5, 1, 1);
    ctx.fillRect(x + 4.4, y + 5, 1, 1);
    return;
  }
  const c = rng.chance(0.14) ? mix(color, '#d8d0bc', 0.4) : color;
  ctx.fillStyle = 'rgba(14,11,16,0.4)';
  pill(ctx, x - 0.8, y + 3, 6.6, 5, 1.4);
  ctx.fillStyle = mix(c, '#17110f', 0.36);
  pill(ctx, x, y, 6.2, 4, [1.5, 1.5, 0, 0]);
  ctx.fillStyle = c;
  pill(ctx, x, y + 3, 6.2, 3.8, [0.5, 0.5, 1.4, 1.4]);
  ctx.fillStyle = 'rgba(255,248,228,0.24)';
  ctx.fillRect(x + 0.6, y + 3, 5, 0.8);
}

export function gradas({ ctx, w, h, o, rng }: Work): void {
  const side = o.lado ?? 'n';
  const colors = (o.colores ?? 'azul+blanco').split('+').map(dusty);
  if (side === 'n' || side === 's') {
    const north = side === 'n';
    const rows = Math.max(4, Math.floor(h / 17));
    const [tread, riser] = [(h - 4) / rows, north ? (NORMAL_RISE + 4) / rows : Math.min(8.6, 78 / rows)];
    const n = Math.floor((w - 14) / 8.8);
    const block = Math.max(8, Math.round(n / 6));
    for (let i = 0; i < rows; i++) {
      const z = (north ? rows - i : i + 1) * riser + 3;
      const y = 2 + i * tread - z;
      const top = box(1.4, y, w - 2.8, tread + 1);
      cover(ctx, top, BARE, [i * 17, i * 31]);
      tint(ctx, top, 'rgba(255,242,214,0.08)');
      fade(ctx, 1.4, y, w - 2.8, 4, 'rgba(14,11,18,0.42)', 'rgba(14,11,18,0)');
      for (let k = 0; k < n; k++) {
        const x = 7 + k * 8.8;
        if (k % block === block - 1) {
          // Pasillo con sus peldaños.
          ctx.fillStyle = 'rgba(255,244,218,0.2)';
          ctx.fillRect(x - 1, y + 1, 8, tread - 1);
          ctx.fillStyle = 'rgba(14,11,16,0.4)';
          ctx.fillRect(x - 1, y + tread * 0.5, 8, 1.4);
          continue;
        }
        seat(ctx, x, y + (north ? 3 : tread - 10), colors[Math.floor(k / block) % colors.length], rng);
      }
      const face = box(1.4, y + tread, w - 2.8, i === rows - 1 ? z : riser + 1);
      cover(ctx, face, BARE, [i * 9, 60]);
      tint(ctx, face, 'rgba(18,14,26,0.36)');
      line(ctx, [[1.4, y + tread], [w - 1.4, y + tread]], 'rgba(255,244,220,0.34)', 0.8);
    }
    if (!north) street(ctx, w, h, rows * riser + 3, colors[0], o, rng);
    // Bocas de los túneles, telas de las barras y un sector que ardió.
    const rise = (y: number): number => 2 + y * (h - 4) - (north ? (1 - y) * rows + 0.5 : y * rows + 0.5) * riser;
    for (let x = 150; x < w - 90; x += 260) tunnel(ctx, x + rng.range(-20, 20), rise(0.52), 34, 19, rng);
    if (w > 500) {
      for (const [u, text, back, ink] of BANNERS) if (!(o.tablero && Math.abs(u - 0.5) < 0.2)) banner(ctx, w * u, rise(0.8), 118, 15, text, back, ink, rng);
      soot(ctx, w * 0.9, rise(0.42), 44, 36, 0.8);
      soot(ctx, w * 0.94, rise(0.5), 30, 26, 0.8);
    }
    if (o.luces) for (const x of [24, w - 24]) floodlight(ctx, x, rise(0.34), rng);
    for (let i = 0; i < w / 130; i++) blood(ctx, rng.range(0.1, 0.9) * w, rng.range(0.1, 0.6) * h - 20, rng.range(4, 8), rng);
    for (let i = 0; i < w / 160; i++) fracture(ctx, rng.range(0.1, 0.9) * w, -20 + rng.range(0, 20), h * 0.6, rng);
    const edge = box(1.4, north ? 2 - rows * riser - 3 : 2 - riser - 3, w - 2.8, h - 4 + (north ? rows * riser - riser : riser - rows * riser) + 1);
    outline(ctx, edge);
    if (o.tablero) board(ctx, w / 2, h * 0.44, north ? 24 : 10, Math.min(210, w * 0.34), o.tablero, o.marcador ?? '2 2', rng);
    return;
  }
  const west = side === 'o';
  const cols = Math.max(4, Math.floor(w / 17));
  const [tread, riser] = [(w - 3) / cols, Math.min(8, 72 / cols)];
  for (let i = 0; i < cols; i++) {
    const z = (west ? cols - i : i + 1) * riser + 3;
    const back = Math.max(0, z - NORMAL_RISE);
    const x = 1.4 + i * tread;
    const top = box(x, 1.4 + back - z, tread, h - 3 - back);
    cover(ctx, top, BARE, [i * 21, 4]);
    fade(ctx, x, 1.4 + back - z, tread, h - 3 - back, west ? 'rgba(14,11,18,0)' : 'rgba(14,11,18,0.42)', west ? 'rgba(14,11,18,0.42)' : 'rgba(14,11,18,0)', 'right');
    const n = Math.floor((h - back - 10) / 8.8);
    for (let k = 0; k < n; k++) {
      if (k % 9 === 8) continue;
      seat(ctx, x + tread / 2 - 3, 5 + back - z + k * 8.8, colors[Math.floor(k / 9) % colors.length], rng);
    }
    const face = box(x, h - 1.6 - z, tread, z);
    cover(ctx, face, BARE, [i * 13, 9]);
    tint(ctx, face, 'rgba(18,14,26,0.34)');
    outline(ctx, top, 0.5);
    outline(ctx, face, 0.7);
  }
  // Baranda contra la cancha y unas telas dobladas sobre las sillas.
  const inner = west ? w - 5 : 5;
  line(ctx, [[inner, -riser], [inner, h - 8]], 'rgba(226,218,196,0.5)', 2);
  for (const v of [0.3, 0.68]) {
    const p = soft([[w * 0.2, h * v - 26], [w * 0.82, h * v - 30], [w * 0.8, h * v + 18], [w * 0.22, h * v + 24]], 4);
    cover(ctx, p, { tex: 'lona', color: colors[v > 0.5 ? 1 : 0] ?? colors[0] }, [v * 90, 3]);
    fade(ctx, w * 0.2, h * v - 30, w * 0.3, 54, 'rgba(14,11,18,0.34)', 'rgba(14,11,18,0)', 'right', p);
    outline(ctx, p, 0.7);
  }
  for (let i = 0; i < h / 200; i++) blood(ctx, w * rng.range(0.2, 0.8), h * rng.range(0.1, 0.9), rng.range(4, 7), rng);
  grime(ctx, 1.4, h - 40, w - 3, 38, rng, 0.8);
}

const BANNERS = [[0.2, 'SIEMPRE VILLA', '#8d2f2a', '#efe3c4'], [0.42, 'BARRA DEL SUR', '#2c4a66', '#efe3c4'], [0.66, 'VAMOS LA COMETA', '#b98a2c', '#241c16']] as const;

/** Boca de un túnel de acceso en plena tribuna: marco de concreto y negro adentro. */
function tunnel(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng): void {
  const frame = slab(x - 3, y - 4, w + 6, h + 5, [3.4, 3.4, 0, 0]);
  cover(ctx, frame, BARE, [x, y]);
  outline(ctx, frame, 0.7);
  tint(ctx, slab(x, y, w, h, [2.4, 2.4, 0, 0]), '#0f0d0e');
  fade(ctx, x, y + h - 7, w, 7, 'rgba(120,108,90,0.5)', 'rgba(120,108,90,0)', 'up');
  if (rng.chance(0.5)) blood(ctx, x + w * rng.range(0.2, 0.8), y + h, 5, rng);
}

/** Tela de una barra, amarrada sobre las sillas y descosida por una punta. */
function banner(ctx: Ctx, x: number, y: number, w: number, h: number, text: string, back: string, ink: string, rng: Rng): void {
  const sag = rng.range(1, 4);
  const p = soft([[x - w / 2, y], [x, y + sag], [x + w / 2, y - 1], [x + w / 2 - 2, y + h], [x + w * 0.2, y + h + sag], [x - w / 2 + 3, y + h + rng.range(0, 5)]], 2.4);
  ctx.save();
  ctx.translate(-2, 3);
  tint(ctx, p, 'rgba(12,10,18,0.4)');
  ctx.restore();
  cover(ctx, p, { tex: 'lona', color: back }, [x, y]);
  blockText(ctx, text, x, y + h * 0.76 + sag * 0.5, h * 0.62, { align: 'center', color: ink, maxWidth: w - 10 });
  bullets(ctx, x + w * 0.2, y + h * 0.5, 30, 4, rng);
  outline(ctx, p, 0.7);
}

/** Torre de luz detrás de la tribuna, con varios reflectores fundidos. */
function floodlight(ctx: Ctx, x: number, base: number, rng: Rng): void {
  for (const d of [-3.4, 3.4]) line(ctx, [[x + d, base], [x + d * 0.6, base - 62]], '#4a4641', 2);
  for (let k = 0; k < 6; k++) line(ctx, [[x - 3.2 + k * 0.2, base - 4 - k * 9], [x + 3.2 - k * 0.2, base - 11 - k * 9]], '#6a655c', 0.9);
  const p = slab(x - 20, base - 84, 40, 25, 3.6);
  ctx.fillStyle = '#35322f';
  ctx.fill(p);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    const on = rng.chance(0.5);
    ctx.fillStyle = on ? '#d9d2b6' : '#131112';
    ctx.beginPath();
    ctx.ellipse(x - 14.7 + i * 9.8, base - 77.6 + j * 11.8, 3.9, 4.4, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,146,134,0.6)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  outline(ctx, p);
}

/** Fachada hacia la calle: pórticos, cortinas y el nombre. */
function street(ctx: Ctx, w: number, h: number, tall: number, color: string, o: Readonly<Record<string, string>>, rng: Rng): void {
  const y = h - 2 - tall;
  const face = box(1.4, y, w - 2.8, tall);
  cover(ctx, face, BARE, [30, 30]);
  tint(ctx, face, 'rgba(18,14,26,0.2)');
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = color;
  ctx.fillRect(1.4, y + 9, w - 2.8, 10);
  ctx.globalAlpha = 1;
  for (let x = 12; x < w - 30; x += 46) {
    if (rng.chance(0.3)) tint(ctx, box(x + 8, h - 28, 30, 26), '#120f0f');
    else shutter(ctx, x + 8, h - 27, 30, 25, rng.pick(['#6b777c', '#7c7568', '#70806c']), rng, rng.chance(0.2) ? 0.5 : 0);
    const col = box(x - 3, y + 20, 8, tall - 20);
    cover(ctx, col, BARE, [x, 2]);
    fade(ctx, x - 3, y + 20, 5, tall - 20, 'rgba(14,11,18,0.5)', 'rgba(14,11,18,0)', 'right');
    outline(ctx, col, 0.6);
    if (rng.chance(0.26)) scrawl(ctx, x + 23, h - 8, 8, rng);
  }
  if (o.letrero) sign(ctx, w / 2 - 130, y + 22, 260, 19, o.letrero, '#2c3a44', '#ddd6c4', rng);
  grime(ctx, 1.4, y, w - 2.8, tall, rng);
  for (let i = 0; i < w / 150; i++) bullets(ctx, rng.range(0.1, 0.9) * w, y + tall * rng.range(0.3, 0.7), 40, 8, rng);
  outline(ctx, face);
}

/** Tablero electrónico apagado: quedan unas pocas lámparas y un panel roto. */
function board(ctx: Ctx, x: number, y: number, z: number, w: number, names: string, score: string, rng: Rng): void {
  const h = w * 0.36;
  const top = y - z - h;
  for (const dx of [-w * 0.34, w * 0.34]) {
    line(ctx, [[x + dx - 14, y - z + 24], [x + dx, y - z + 6]], 'rgba(12,10,18,0.44)', 4);
    line(ctx, [[x + dx, y - z + 8], [x + dx, top + h - 4]], '#3b3632', 5);
  }
  const p = slab(x - w / 2, top, w, h, 4);
  ctx.fillStyle = '#191817';
  ctx.fill(p);
  const [a, b] = names.split('-');
  const [m, n] = score.split(' ');
  blockText(ctx, a, x - w * 0.29, top + h * 0.26, h * 0.17, { align: 'center', color: '#8c8576', maxWidth: w * 0.34 });
  blockText(ctx, b ?? '', x + w * 0.29, top + h * 0.26, h * 0.17, { align: 'center', color: '#8c8576', maxWidth: w * 0.34 });
  blockText(ctx, m, x - w * 0.29, top + h * 0.82, h * 0.42, { align: 'center', color: '#7a5a24' });
  blockText(ctx, n ?? '', x + w * 0.29, top + h * 0.82, h * 0.42, { align: 'center', color: '#5c4620' });
  blockText(ctx, '90', x, top + h * 0.66, h * 0.22, { align: 'center', color: '#6b2c22' });
  ctx.save();
  ctx.clip(p);
  // Retícula de lámparas quemadas y un boquete.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  for (let k = x - w / 2; k < x + w / 2; k += 2) ctx.fillRect(k, top, 0.7, h);
  for (let k = top; k < top + h; k += 2) ctx.fillRect(x - w / 2, k, w, 0.7);
  const [hx, hy] = [x + w * 0.31, top + h * 0.62];
  tint(ctx, area([[hx - 15, hy - 11], [hx + 3, hy - 15], [hx + 19, hy - 4], [hx + 15, hy + 13], [hx - 4, hy + 10], [hx - 19, hy + 5]]), '#070606');
  for (let i = 0; i < 6; i++) line(ctx, [[hx, hy], [hx + rng.range(-34, 34), hy + rng.range(-24, 24)]], 'rgba(150,150,146,0.5)', 0.6);
  ctx.restore();
  bullets(ctx, x - w * 0.2, top + h * 0.5, w * 0.36, 9, rng);
  soot(ctx, hx, top + 4, 20, 26, 0.8);
  ctx.strokeStyle = '#5a554c';
  ctx.lineWidth = 3;
  ctx.stroke(p);
  outline(ctx, slab(x - w / 2 - 1.6, top - 1.6, w + 3.2, h + 3.2, 5.4), 0.9);
}

/** Torre de escaleras de concreto, con celosías y una pancarta vieja. */
export function pilon({ ctx, w, h, o, rng }: Work): void {
  const tall = Math.min(Number(o.alto ?? 100), h * 0.7 + NORMAL_RISE);
  const back = Math.max(0, tall - NORMAL_RISE);
  const [x, bw, base] = [2, w - 4, h - 2];
  const depth = base - back - 2;
  const y = base - tall;
  const top = box(x, y - depth, bw, depth);
  cover(ctx, top, BARE, [4, 4]);
  tint(ctx, top, 'rgba(255,242,214,0.12)');
  fade(ctx, x, y - depth + 5, bw, 9, 'rgba(14,11,18,0.5)', 'rgba(14,11,18,0)');
  outline(ctx, top);
  if (depth > 40) {
    // Cuarto de máquinas y la baranda de tubo.
    const [rx, ry] = [x + bw * 0.24, y - depth * 0.4];
    const cap = slab(rx, ry - 26, bw * 0.4, 20, [2.6, 2.6, 0, 0]);
    const wall = slab(rx, ry - 6, bw * 0.4, 14, [0, 0, 2, 2]);
    tint(ctx, soft([[rx, ry - 4], [rx - 12, ry + 6], [rx - 12, ry + 18], [rx + bw * 0.4 - 12, ry + 18], [rx + bw * 0.4, ry + 8]], 2), 'rgba(12,10,18,0.42)');
    cover(ctx, cap, { tex: 'zinc' }, [7, 7]);
    outline(ctx, cap, 0.7);
    cover(ctx, wall, BARE, [1, 1]);
    tint(ctx, wall, 'rgba(18,14,26,0.4)');
    outline(ctx, wall, 0.7);
  }
  const face = box(x, y, bw, tall);
  cover(ctx, face, BARE, [17, 60]);
  tint(ctx, face, 'rgba(18,14,26,0.2)');
  for (let f = 0; f * 22 + 18 < tall; f++) {
    const fy = y + 9 + f * 22;
    for (const [fx, fw] of [[x + 7, bw * 0.36], [x + bw * 0.58, bw * 0.34]] as const) {
      const p = box(fx, fy, fw, 13);
      tint(ctx, p, '#171313');
      for (let k = fx + 1; k < fx + fw - 1; k += 4) cover(ctx, box(k, fy, 1.8, 13), BARE, [k, f]);
      outline(ctx, p, 0.6);
    }
    line(ctx, [[x, fy + 17], [x + bw, fy + 17]], 'rgba(14,11,16,0.5)', 1.2);
  }
  if (o.letrero) sign(ctx, x + 6, y + 6, bw - 12, 17, o.letrero, '#c99a22', '#1d1a18', rng, 0, 0.4);
  const drop = o.letrero ? 28 : 12;
  const cloth = soft([[x + bw * 0.36, y + drop], [x + bw * 0.64, y + drop], [x + bw * 0.63, y + tall * 0.66], [x + bw * 0.52, y + tall * 0.76], [x + bw * 0.48, y + tall * 0.64], [x + bw * 0.38, y + tall * 0.72]], [1, 1, 3, 3, 2, 3]);
  cover(ctx, cloth, { tex: 'lona', color: dusty(o.color ?? 'azul') });
  fade(ctx, x + bw * 0.36, y + drop, bw * 0.12, tall * 0.44, 'rgba(14,11,18,0.4)', 'rgba(14,11,18,0)', 'right');
  outline(ctx, cloth, 0.7);
  grime(ctx, x, y, bw, tall, rng, 1.1);
  bullets(ctx, x + bw * 0.5, y + tall * 0.5, bw * 0.6, 9, rng);
  if (!o.letrero && rng.chance(0.6)) scrawl(ctx, x + bw / 2, base - 6, 10, rng);
  outline(ctx, face);
  nip(ctx, x, y - depth, bw, depth + tall);
}
