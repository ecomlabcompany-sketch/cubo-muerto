/**
 * Murales y grafitis de la ladera: pintura en aerosol sobre muro, con sus degradados, sus líneas negras y todo lo que les pasó
 * encima después: sol, mugre, pañete caído y balas. Cada mural llena el rectángulo que le toquen.
 */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { mix } from '../color';
import { blockText } from '../font';
import { area, box, bullets, glow, line } from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;
type P = readonly [x: number, y: number];

export type MuralId = 'colibri' | 'jaguar' | 'ojo' | 'letras' | 'guacamaya' | 'barrio' | 'puno' | 'calavera' | 'serpiente' | 'condor';

const INK = '#16120f';

/** Pluma: hoja larga que nace en un punto. */
function feather(ctx: Ctx, x: number, y: number, angle: number, length: number, width: number, from: string, to: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -width * 0.16);
  ctx.quadraticCurveTo(length * 0.55, -width * 0.72, length, 0);
  ctx.quadraticCurveTo(length * 0.6, width * 0.5, 0, width * 0.2);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, length, 0);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.5, width * 0.07);
  ctx.stroke();
  line(ctx, [[length * 0.08, 0], [length * 0.86, -width * 0.04]], 'rgba(255,255,255,0.3)', Math.max(0.35, width * 0.05));
  ctx.restore();
}

/** Fondo de triángulos, como papel doblado, entre dos colores. */
function facets(ctx: Ctx, w: number, h: number, a: string, b: string, rng: Rng, size = 20): void {
  const [cols, rows] = [Math.ceil(w / size) + 1, Math.ceil(h / size) + 1];
  const at = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i): P => [((i % (cols + 1)) - 0.4 + rng.range(-0.3, 0.3)) * size, (Math.floor(i / (cols + 1)) - 0.4 + rng.range(-0.3, 0.3)) * size]);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [p, q, r, s] = [at[j * (cols + 1) + i], at[j * (cols + 1) + i + 1], at[(j + 1) * (cols + 1) + i + 1], at[(j + 1) * (cols + 1) + i]];
      for (const t of rng.chance(0.5) ? [[p, q, r], [p, r, s]] : [[p, q, s], [q, r, s]]) {
        ctx.fillStyle = mix(mix(a, b, Math.min(1, Math.max(0, p[0] / w + rng.range(-0.18, 0.18)))), rng.chance(0.5) ? '#0e1418' : '#f2e6c8', rng.range(0, 0.2));
        ctx.fill(area(t));
      }
    }
  }
}

function eye(ctx: Ctx, x: number, y: number, r: number, iris: string): void {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.25, 0, TAU);
  ctx.fill();
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.beginPath();
  ctx.arc(x + r * 0.34, y - r * 0.36, r * 0.26, 0, TAU);
  ctx.fill();
}

function colibri(ctx: Ctx, w: number, h: number, rng: Rng): void {
  facets(ctx, w, h, '#1f4a55', '#7a2f4e', rng, h * 0.36);
  const u = h / 100;
  const [x, y] = [w * 0.46, h * 0.52];
  glow(ctx, x, y, h * 0.8, h * 0.62, 'rgba(240,200,120,0.5)', 'rgba(240,200,120,0)');
  // Orquídea a la que se acerca.
  const [fx, fy] = [Math.min(w - 24 * u, x + 92 * u), h * 0.36];
  for (let i = 0; i < 6; i++) feather(ctx, fx, fy, (i / 6) * TAU + 0.4, 27 * u, 24 * u, '#5d2350', i % 2 ? '#d98bb0' : '#b8547f');
  ctx.fillStyle = '#e8b83f';
  ctx.beginPath();
  ctx.arc(fx, fy, 6 * u, 0, TAU);
  ctx.fill();
  // Cola, ala de atrás, cuerpo y ala de adelante.
  for (let i = 0; i < 5; i++) feather(ctx, x - 26 * u, y + 20 * u, 2.5 + i * 0.13, (56 - i * 3) * u, 11 * u, '#1c5a4c', i % 2 ? '#2f9a86' : '#3a6fb0');
  for (let i = 0; i < 9; i++) feather(ctx, x + 2 * u, y - 8 * u, -2.15 + i * 0.11, (74 - Math.abs(i - 3) * 5) * u, 13 * u, '#17404a', mix('#2f86a8', '#7d4fa0', i / 8));
  const body = new Path2D();
  body.moveTo(x + 36 * u, y - 17 * u);
  body.bezierCurveTo(x + 26 * u, y - 30 * u, x + 8 * u, y - 24 * u, x - 4 * u, y - 8 * u);
  body.bezierCurveTo(x - 18 * u, y + 8 * u, x - 28 * u, y + 16 * u, x - 36 * u, y + 27 * u);
  body.bezierCurveTo(x - 14 * u, y + 28 * u, x + 12 * u, y + 20 * u, x + 22 * u, y + 2 * u);
  body.bezierCurveTo(x + 28 * u, y - 6 * u, x + 38 * u, y - 6 * u, x + 36 * u, y - 17 * u);
  const g = ctx.createLinearGradient(x - 30 * u, y + 20 * u, x + 34 * u, y - 24 * u);
  g.addColorStop(0, '#d9d2b0');
  g.addColorStop(0.45, '#3da07f');
  g.addColorStop(1, '#1f6f6a');
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = '#c23b5a';
  ctx.beginPath();
  ctx.ellipse(x + 23 * u, y - 5 * u, 12 * u, 9 * u, 0.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,30,28,0.5)';
  ctx.lineWidth = 0.9 * u;
  for (let i = 0; i < 26; i++) {
    const [px, py] = [x + rng.range(-28, 24) * u, y + rng.range(-20, 24) * u];
    ctx.beginPath();
    ctx.arc(px, py, 3.4 * u, 0.2, 1.8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7 * u;
  ctx.stroke(body);
  line(ctx, [[x + 35 * u, y - 16 * u], [x + 74 * u, y - 24 * u]], INK, 2.6 * u);
  eye(ctx, x + 25 * u, y - 19 * u, 3 * u, '#e8c04a');
  for (let i = 0; i < 10; i++) feather(ctx, x - 1 * u, y - 5 * u, -2.75 + i * 0.12, (86 - Math.abs(i - 4) * 5) * u, 15 * u, '#1c5a4c', mix('#46b08c', '#3a6fb0', i / 9));
  for (let i = 0; i < 7; i++) feather(ctx, x + 1 * u, y - 4 * u, -2.66 + i * 0.13, 44 * u, 12 * u, '#c9b04a', '#5fae7a');
}

function jaguar(ctx: Ctx, w: number, h: number, rng: Rng): void {
  ctx.fillStyle = '#1a211c';
  ctx.fillRect(0, 0, w, h);
  const u = h / 100;
  const cx = w / 2;
  for (let i = 0; i < Math.round(w / (9 * u)); i++) {
    const px = rng.range(0, w);
    if (Math.abs(px - cx) < 40 * u) continue;
    feather(ctx, px, rng.range(0, h), rng.range(0, TAU), rng.range(20, 44) * u, rng.range(9, 17) * u, '#1d3a2a', rng.pick(['#3f7a4c', '#2f5f58', '#7a8a3c', '#b0503a']));
  }
  glow(ctx, cx, h * 0.5, 70 * u, 58 * u, 'rgba(220,120,40,0.55)', 'rgba(220,120,40,0)');
  const half = (s: number): void => {
    ctx.save();
    ctx.translate(cx, h * 0.5);
    ctx.scale(s * u, u);
    // Oreja, mejilla y frente. El contorno queda abierto en el eje: allí se junta con la otra mitad.
    const rim = (pts: readonly P[], width = 1.8): void => line(ctx, pts, INK, width);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#c07f2c';
    const edge: P[] = [[-0.4, -40], [14, -41], [22, -38], [27, -50], [39, -47], [41, -34], [36, -24], [43, -8], [44, 8], [37, 24], [28, 40], [16, 49], [-0.4, 51]];
    const jaw: P[] = [[-0.4, 16], [12, 15], [21, 20], [20, 34], [11, 43], [-0.4, 44]];
    const nose: P[] = [[-0.4, 3], [8, 1.6], [9, 6], [3, 11], [-0.4, 12]];
    const head = area(edge);
    ctx.fill(head);
    ctx.save();
    ctx.clip(head);
    ctx.fillStyle = 'rgba(243,206,128,0.8)';
    ctx.fill(area([[0, -40], [13, -40], [9, -16], [8, 4], [0, 6]]));
    ctx.fillStyle = '#ecd9b0';
    ctx.fill(area([[0, 8], [15, 4], [30, 14], [32, 30], [18, 48], [0, 52]]));
    ctx.fillStyle = 'rgba(60,30,12,0.42)';
    ctx.fill(area([[30, -26], [46, -20], [46, 40], [26, 46], [38, 14]]));
    ctx.fillStyle = INK;
    // Rosetas.
    for (const [px, py, r] of [[7, -32, 3.4], [16, -30, 3], [25, -28, 3.4], [32, -20, 3.2], [37, -6, 3.6], [36, 7, 3.2], [31, 19, 2.6], [22, -20, 2.6], [12, -22, 2.4], [39, 18, 2.6]]) {
      ctx.beginPath();
      ctx.arc(px, py, r, 0.4, 5.2);
      ctx.arc(px, py, r * 0.46, 5.2, 0.4, true);
      ctx.fill();
    }
    ctx.restore();
    rim(edge);
    ctx.fillStyle = '#5a2f1c';
    ctx.fill(area([[29, -45], [37, -43], [37, -36], [30, -36]]));
    // Ojo furioso.
    ctx.fillStyle = INK;
    ctx.fill(area([[7, -8], [14, -15], [28, -17], [33, -11], [24, -3], [12, -3]]));
    ctx.fillStyle = '#e6d04a';
    ctx.fill(area([[12, -8], [17, -12.4], [26, -13], [28, -10], [22, -5.4], [15, -5]]));
    ctx.fillStyle = '#7fae3c';
    ctx.beginPath();
    ctx.arc(20.6, -8.8, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(20.6, -8.8, 1.3, 3.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(22, -10.6, 1, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(5, -15);
    ctx.lineTo(17, -21);
    ctx.lineTo(32, -20);
    ctx.stroke();
    // Hocico abierto.
    ctx.fillStyle = '#5c1418';
    ctx.fill(area(jaw));
    ctx.fillStyle = '#b8434a';
    ctx.fill(area([[0, 30], [8, 31], [10, 38], [0, 43]]));
    ctx.fillStyle = '#f4ecd2';
    ctx.fill(area([[10, 15.4], [16.4, 17], [13, 30]]));
    ctx.fill(area([[9, 42.6], [14.6, 39.4], [12.2, 31]]));
    for (const k of [1, 4, 7]) ctx.fill(area([[k, 16], [k + 2.4, 15.8], [k + 1.2, 19.4]]));
    rim(jaw, 1.5);
    ctx.fillStyle = '#c56a66';
    ctx.fill(area(nose));
    rim(nose, 1.5);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = '#f0e6cc';
    for (const [a, b, c] of [[14, 9, 2], [15, 12, 8], [15, 14, 14]]) {
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(34, b - 2, 52, b + c - 6);
      ctx.stroke();
    }
    ctx.restore();
  };
  half(-1);
  half(1);
}

function ojo(ctx: Ctx, w: number, h: number, rng: Rng): void {
  facets(ctx, w, h, '#b4502e', '#2b5560', rng, h * 0.34);
  const u = h / 100;
  const [x, y] = [w / 2, h * 0.52];
  const lids = new Path2D();
  const r = Math.min(w * 0.46, 92 * u);
  lids.moveTo(x - r, y + 4 * u);
  lids.bezierCurveTo(x - r * 0.5, y - 46 * u, x + r * 0.5, y - 46 * u, x + r, y - 2 * u);
  lids.bezierCurveTo(x + r * 0.5, y + 42 * u, x - r * 0.5, y + 42 * u, x - r, y + 4 * u);
  ctx.fillStyle = '#efe3c8';
  ctx.fill(lids);
  ctx.save();
  ctx.clip(lids);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    line(ctx, [[x + Math.cos(a) * 9 * u, y + Math.sin(a) * 9 * u], [x + Math.cos(a) * 34 * u, y + Math.sin(a) * 34 * u]], mix('#1f6b6e', '#e0a03c', rng.next()), 3.4 * u);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(x, y, 34 * u, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 17 * u, 0, TAU);
  ctx.fill();
  // En la pupila se refleja la ladera encendida.
  ctx.fillStyle = '#d2562c';
  ctx.fill(area([[x - 14 * u, y + 7 * u], [x - 6 * u, y - 5 * u], [x, y + 1 * u], [x + 7 * u, y - 8 * u], [x + 14 * u, y + 7 * u]]));
  ctx.fillStyle = '#f7e9c4';
  ctx.beginPath();
  ctx.arc(x + 11 * u, y - 14 * u, 6 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,16,20,0.4)';
  ctx.fillRect(0, 0, w, y - 24 * u);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4 * u;
  ctx.stroke(lids);
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const px = x - r * 0.84 + r * 1.68 * t;
    const py = y - Math.sin(t * Math.PI) * 33 * u;
    line(ctx, [[px, py], [px + (t - 0.5) * 34 * u, py - (10 + Math.sin(t * Math.PI) * 9) * u]], INK, 2.4 * u);
  }
}

/** Letras gordas de grafiti: relieve, contorno doble, brillo y chorreones. */
function letras(ctx: Ctx, w: number, h: number, rng: Rng, text = 'LA LOMA RESISTE'): void {
  facets(ctx, w, h, '#33445c', '#6b3348', rng, h * 0.4);
  for (let i = 0; i < 7; i++) glow(ctx, rng.range(0, w), rng.range(0, h), h * 0.5, h * 0.36, `rgba(${rng.pick(['230,120,60', '80,190,180', '220,190,80'])},0.34)`, 'rgba(0,0,0,0)');
  const size = Math.min(h * 0.62, (w * 1.5) / text.length);
  const y = h / 2 + size * 0.36;
  const put = (dx: number, dy: number, color: string): void => { blockText(ctx, text, w / 2 + dx, y + dy, size, { align: 'center', color, maxWidth: w * 0.93 }); };
  for (let k = 7; k > 0; k--) put(-k * size * 0.026, k * size * 0.028, INK);
  for (let a = 0; a < 12; a++) put(Math.cos((a / 12) * TAU) * size * 0.075, Math.sin((a / 12) * TAU) * size * 0.075, '#f3e8cc');
  for (let a = 0; a < 12; a++) put(Math.cos((a / 12) * TAU) * size * 0.04, Math.sin((a / 12) * TAU) * size * 0.04, INK);
  put(0, 0, '#d8602e');
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y - size * 0.44, w, size * 0.6);
  ctx.clip();
  put(0, 0, '#e8a83a');
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y - size * 0.8, w, size * 0.2);
  ctx.clip();
  put(0, 0, '#f6dc8c');
  ctx.restore();
  for (let i = 0; i < w / 12; i++) {
    const px = rng.range(w * 0.06, w * 0.94);
    line(ctx, [[px, y], [px, y + rng.range(3, h * 0.24)]], 'rgba(22,18,15,0.7)', rng.range(0.5, 1.2));
  }
}

function guacamaya(ctx: Ctx, w: number, h: number, rng: Rng): void {
  facets(ctx, w, h, '#2f5f4a', '#c2872f', rng, h * 0.36);
  const u = h / 100;
  const [x, y] = [w * 0.5, h * 0.54];
  for (let i = 0; i < 12; i++) feather(ctx, x - 24 * u, y + 34 * u, 2.2 + i * 0.13, (78 - i * 2) * u, 16 * u, ['#8f2420', '#c08a2a', '#234f8a'][i % 3], ['#d2442e', '#efc64a', '#3f82c4'][i % 3]);
  const head = new Path2D();
  head.moveTo(x + 26 * u, y - 30 * u);
  head.bezierCurveTo(x + 6 * u, y - 52 * u, x - 34 * u, y - 44 * u, x - 40 * u, y - 8 * u);
  head.bezierCurveTo(x - 44 * u, y + 22 * u, x - 34 * u, y + 40 * u, x - 20 * u, y + 52 * u);
  head.lineTo(x + 22 * u, y + 52 * u);
  head.bezierCurveTo(x + 22 * u, y + 30 * u, x + 30 * u, y + 6 * u, x + 26 * u, y - 30 * u);
  ctx.fillStyle = '#c2352a';
  ctx.fill(head);
  ctx.save();
  ctx.clip(head);
  for (let i = 0; i < 60; i++) feather(ctx, x + rng.range(-44, 20) * u, y + rng.range(-40, 40) * u, 1.7 + rng.range(-0.3, 0.3), 16 * u, 9 * u, '#8f2420', rng.pick(['#d2442e', '#de6a3a', '#b8302a']));
  ctx.fillStyle = '#f2e8d4';
  ctx.beginPath();
  ctx.ellipse(x + 12 * u, y - 14 * u, 18 * u, 15 * u, 0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,30,28,0.8)';
  ctx.lineWidth = 0.9 * u;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + 16 * u, y - 18 * u, (9 + i * 2.6) * u, 1.6, 3.6); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2 * u;
  ctx.stroke(head);
  const beak = new Path2D();
  beak.moveTo(x + 22 * u, y - 31 * u);
  beak.bezierCurveTo(x + 58 * u, y - 36 * u, x + 66 * u, y + 2 * u, x + 48 * u, y + 22 * u);
  beak.bezierCurveTo(x + 48 * u, y + 4 * u, x + 38 * u, y - 4 * u, x + 26 * u, y - 4 * u);
  beak.closePath();
  const g = ctx.createLinearGradient(0, y - 34 * u, 0, y + 20 * u);
  g.addColorStop(0, '#efe6d0');
  g.addColorStop(1, '#4a423c');
  ctx.fillStyle = g;
  ctx.fill(beak);
  ctx.stroke(beak);
  ctx.fillStyle = '#25201d';
  const low = area([[x + 26 * u, y - 3 * u], [x + 40 * u, y + 4 * u], [x + 36 * u, y + 18 * u], [x + 25 * u, y + 13 * u]]);
  ctx.fill(low);
  ctx.stroke(low);
  eye(ctx, x + 12 * u, y - 20 * u, 4.2 * u, '#efc64a');
}

function barrio(ctx: Ctx, w: number, h: number, rng: Rng): void {
  const u = h / 100;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#23485a');
  sky.addColorStop(0.7, '#d98a4a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const cx = w * 0.62;
  for (let i = 0; i < 18; i++) {
    const a = Math.PI + (i / 18) * Math.PI;
    ctx.fillStyle = i % 2 ? 'rgba(244,206,120,0.5)' : 'rgba(214,96,52,0.4)';
    ctx.fill(area([[cx, h * 0.6], [cx + Math.cos(a) * w, h * 0.6 + Math.sin(a) * w], [cx + Math.cos(a + 0.175) * w, h * 0.6 + Math.sin(a + 0.175) * w]]));
  }
  ctx.fillStyle = '#f3d98a';
  ctx.beginPath();
  ctx.arc(cx, h * 0.58, 26 * u, 0, TAU);
  ctx.fill();
  for (let row = 0; row < 5; row++) {
    const base = h * (0.62 + row * 0.1);
    for (let x = -rng.range(0, 14) * u; x < w;) {
      const bw = rng.range(13, 24) * u;
      const bh = rng.range(18, 32) * u;
      const lift = Math.sin((x / w) * Math.PI) * (20 - row * 4) * u;
      const p = box(x, base - bh - lift, bw, bh + 40 * u);
      ctx.fillStyle = rng.pick(['#b5533a', '#3f7f7a', '#d9a441', '#6b4a72', '#4a6ea0', '#c97a86', '#e0cfa4']);
      ctx.fill(p);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2 * u;
      ctx.stroke(p);
      ctx.fillStyle = rng.chance(0.4) ? '#f3d98a' : '#22282c';
      for (const [k, v] of [[0.18, 0.2], [0.56, 0.2], [0.18, 0.56]]) ctx.fillRect(x + bw * k, base - bh - lift + bh * v, bw * 0.22, bh * 0.2);
      x += bw;
    }
  }
}

function puno(ctx: Ctx, w: number, h: number, rng: Rng): void {
  facets(ctx, w, h, '#7a1f22', '#1f2a30', rng, h * 0.34);
  const u = h / 100;
  const x = w / 2;
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI + (i / 15) * Math.PI;
    ctx.fillStyle = i % 2 ? 'rgba(236,190,90,0.7)' : 'rgba(0,0,0,0)';
    ctx.fill(area([[x, h * 0.46], [x + Math.cos(a) * w, h * 0.46 + Math.sin(a) * w], [x + Math.cos(a + 0.2) * w, h * 0.46 + Math.sin(a + 0.2) * w]]));
  }
  ctx.save();
  ctx.translate(x, h * 0.5);
  ctx.scale(u, u);
  const skin = '#8a5434';
  const part = (pts: readonly P[], c = skin): void => {
    const p = area(pts);
    ctx.fillStyle = c;
    ctx.fill(p);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke(p);
  };
  part([[-17, 14], [17, 14], [20, 62], [-20, 62]]);
  part([[-26, -20], [24, -22], [27, 8], [18, 20], [-18, 20], [-27, 6]]);
  for (let i = 0; i < 4; i++) part([[-26 + i * 12.6, -34 - (i % 3) * 1.6], [-14.6 + i * 12.6, -35 - (i % 3) * 1.6], [-14 + i * 12.6, -8], [-26 + i * 12.6, -8]], mix(skin, '#f0c08a', i * 0.08));
  part([[-28, -6], [2, -8], [8, 0], [4, 9], [-22, 10]], mix(skin, '#f0c08a', 0.14));
  ctx.fillStyle = 'rgba(20,10,8,0.3)';
  ctx.fill(area([[-26, -34], [-19, -34], [-20, 60], [-20, 62], [-27, 6]]));
  part([[-21, 34], [21, 34], [21.6, 46], [-21.6, 46]], '#c9402e');
  ctx.restore();
}

function calavera(ctx: Ctx, w: number, h: number, rng: Rng): void {
  ctx.fillStyle = '#23262a';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) glow(ctx, rng.range(0, w), rng.range(0, h), h * 0.5, h * 0.4, `rgba(${rng.pick(['150,40,34', '60,90,100', '170,120,40'])},0.42)`, 'rgba(0,0,0,0)');
  const u = h / 100;
  ctx.save();
  ctx.translate(w / 2, h * 0.52);
  ctx.scale(u, u);
  const bone = '#e2d8c0';
  const skull = new Path2D();
  skull.moveTo(-31, -10);
  skull.bezierCurveTo(-34, -46, 34, -46, 31, -10);
  skull.bezierCurveTo(31, 4, 25, 10, 21, 14);
  skull.lineTo(19, 32);
  skull.lineTo(-19, 32);
  skull.lineTo(-21, 14);
  skull.bezierCurveTo(-25, 10, -31, 4, -31, -10);
  ctx.fillStyle = bone;
  ctx.fill(skull);
  ctx.save();
  ctx.clip(skull);
  ctx.fillStyle = 'rgba(90,64,44,0.5)';
  ctx.fill(area([[-34, -40], [-20, -40], [-22, 34], [-34, 34]]));
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke(skull);
  ctx.fillStyle = INK;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 13, -4, 8.6, 9.4, s * 0.2, 0, TAU);
    ctx.fill();
    glow(ctx, s * 13, -3, 6, 6, 'rgba(224,60,40,0.95)', 'rgba(224,60,40,0)');
  }
  ctx.fillStyle = INK;
  ctx.fill(area([[0, 5], [5, 15], [0, 13], [-5, 15]]));
  for (let k = -15; k <= 15; k += 6) line(ctx, [[k, 21], [k, 33]], INK, 1.5);
  line(ctx, [[-19, 26], [19, 26]], INK, 1.7);
  // Sombrero de ala ancha.
  ctx.fillStyle = '#c9a24a';
  const brim = new Path2D();
  brim.ellipse(0, -26, 50, 10, -0.06, 0, TAU);
  ctx.fill(brim);
  ctx.stroke(brim);
  const dome = area([[-24, -28], [-20, -46], [-4, -49], [6, -45], [20, -47], [25, -29]]);
  ctx.fillStyle = '#dcbb66';
  ctx.fill(dome);
  ctx.stroke(dome);
  ctx.fillStyle = INK;
  ctx.fill(area([[-24.6, -30], [25, -32], [25, -27], [-25, -26]]));
  ctx.restore();
}

/** Serpiente que baja en curvas: hecha para las escaleras largas. */
function serpiente(ctx: Ctx, w: number, h: number, rng: Rng): void {
  const back = ctx.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of [[0, '#23585c'], [0.35, '#8a4a3a'], [0.7, '#2f6a50'], [1, '#33446a']] as const) back.addColorStop(k, c);
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, w, h);
  const thick = w * 0.24;
  const turns = h / (w * 1.5);
  const at = (t: number): P => [w / 2 + Math.sin(t * turns * TAU) * w * 0.28, t * h];
  const pts = Array.from({ length: Math.round(h / 3) }, (_, i) => at(0.04 + (i / Math.round(h / 3)) * 0.94));
  for (const [width, c] of [[thick * 1.16, INK], [thick, '#c9a02e']] as const) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    line(ctx, pts, c, width);
  }
  pts.forEach(([x, y], i) => {
    if (i % 5 !== 0 || i < 4) return;
    ctx.save();
    ctx.translate(x, y);
    const [nx, ny] = pts[Math.min(pts.length - 1, i + 1)];
    ctx.rotate(Math.atan2(ny - y, nx - x));
    ctx.fillStyle = i % 10 === 0 ? '#a83a2c' : '#1f4a48';
    ctx.fill(area([[-5.4, 0], [0, -thick * 0.4], [5.4, 0], [0, thick * 0.4]]));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.7;
    ctx.stroke(area([[-5.4, 0], [0, -thick * 0.4], [5.4, 0], [0, thick * 0.4]]));
    ctx.restore();
  });
  const [hx, hy] = pts[pts.length - 1];
  ctx.fillStyle = '#d8b23c';
  ctx.beginPath();
  ctx.ellipse(hx, hy, thick * 0.72, thick * 0.86, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (const s of [-1, 1]) eye(ctx, hx + s * thick * 0.34, hy + thick * 0.1, thick * 0.13, '#b8302a');
  for (let i = 0; i < (w * h) / 900; i++) {
    const [px, py] = [rng.range(3, w - 3), rng.range(3, h - 3)];
    if (pts.some(([x, y]) => Math.hypot(x - px, y - py) < thick * 0.8)) continue;
    feather(ctx, px, py, rng.range(0, TAU), rng.range(9, 16), rng.range(4, 7), '#1c3a30', rng.pick(['#4f8a5a', '#8aa04a', '#3f7f7a']));
  }
}

function condor(ctx: Ctx, w: number, h: number, rng: Rng): void {
  facets(ctx, w, h, '#c07a34', '#2c4a5e', rng, h * 0.38);
  const u = Math.min(h / 100, w / 230);
  const [x, y] = [w / 2, h * 0.44];
  glow(ctx, x, y, 90 * u, 60 * u, 'rgba(248,214,140,0.75)', 'rgba(248,214,140,0)');
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, 1);
    for (let i = 0; i < 9; i++) feather(ctx, (52 + i * 3) * u, (-12 + i * 1.2) * u, -0.42 + i * 0.17, (54 - i * 3) * u, 12 * u, '#14161a', '#39404a');
    for (let i = 0; i < 9; i++) feather(ctx, (8 + i * 7) * u, (-10 + i * 0.4) * u, 0.5 + i * 0.05, (40 - i) * u, 13 * u, '#1b1e24', i < 6 ? '#e6e0d0' : '#4a525c');
    ctx.fillStyle = '#22262c';
    ctx.fill(area([[0, -14 * u], [60 * u, -20 * u], [74 * u, -10 * u], [40 * u, -2 * u], [0, 8 * u]]));
    ctx.restore();
  }
  for (let i = 0; i < 7; i++) feather(ctx, x, y + 14 * u, 1.1 + i * 0.16, 40 * u, 12 * u, '#14161a', '#39404a');
  ctx.fillStyle = '#1e2126';
  ctx.beginPath();
  ctx.ellipse(x, y + 4 * u, 12 * u, 24 * u, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#efe8d8';
  ctx.beginPath();
  ctx.ellipse(x, y - 18 * u, 10 * u, 5.4 * u, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#9c4a40';
  ctx.beginPath();
  ctx.ellipse(x + 2 * u, y - 27 * u, 6 * u, 7.4 * u, 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.fillStyle = '#e6d9b4';
  ctx.fill(area([[x + 6 * u, y - 31 * u], [x + 16 * u, y - 28 * u], [x + 13 * u, y - 22 * u], [x + 7 * u, y - 25 * u]]));
  eye(ctx, x + 4 * u, y - 29 * u, 1.5 * u, '#e6c04a');
}

const MURALS: Readonly<Record<MuralId, (ctx: Ctx, w: number, h: number, rng: Rng, text?: string) => void>> = {
  colibri, jaguar, ojo, letras, guacamaya, barrio, puno, calavera, serpiente, condor,
};

/** Pinta un mural en un rectángulo y lo envejece. `wear` va de 0, recién hecho, a 1. */
export function mural(ctx: Ctx, id: MuralId, x: number, y: number, w: number, h: number, rng: Rng, look: { text?: string; wear?: number; shots?: boolean } = {}): void {
  const { wear = 0.6, shots = true } = look;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  MURALS[id](ctx, w, h, rng, look.text);
  // El sol se comió el color y el muro se nota por debajo.
  ctx.fillStyle = `rgba(150,136,116,${(0.12 + wear * 0.2).toFixed(2)})`;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'revoque', [rng.range(0, 128), rng.range(0, 128)]);
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)]);
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  // Desconchados grandes y pocos: si fueran parejos parecerían un estampado.
  ctx.globalAlpha = Math.min(1, 0.4 + wear);
  for (let i = Math.round((w * h) / 9000 + 1); i > 0; i--) {
    const [px, py, r] = [rng.range(0, w), rng.chance(0.6) ? h * rng.range(0.7, 1.05) : h * rng.range(-0.05, 0.5), rng.range(16, 40) * (0.6 + wear * 0.7)];
    ctx.save();
    ctx.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      ctx.lineTo(px + Math.cos(a) * r * rng.range(0.7, 1.25), py + Math.sin(a) * r * rng.range(0.5, 0.9));
    }
    ctx.clip();
    ctx.fillStyle = fillOf(ctx, 'escamas', [px + rng.range(0, 128), py + rng.range(0, 128)], rng.range(0.55, 0.9));
    ctx.fillRect(px - r * 1.4, py - r * 1.4, r * 2.8, r * 2.8);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (shots) for (let i = Math.round(w / 90) + 1; i > 0; i--) bullets(ctx, rng.range(0.15, 0.85) * w, rng.range(0.2, 0.8) * h, rng.range(14, 34), 4 + rng.int(6), rng);
  ctx.restore();
}

const WORDS = ['AYUDA', 'NO HAY AGUA', 'S.O.S.', 'NO PASAR', 'INFECTADOS', 'VACÍO', 'EVACUADO', 'SIN SALIDA', 'RESISTE', 'AQUÍ NO', 'CORRAN'] as const;
const SPRAY = ['#b23a2c', '#1d1b1d', '#d8d2c0', '#2f5f7a', '#c98a2a'] as const;

/** Pinta rápida en aerosol, con su niebla y sus chorreones. */
export function scrawl(ctx: Ctx, x: number, y: number, size: number, rng: Rng, text: string = rng.pick(WORDS), color: string = rng.pick(SPRAY)): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rng.range(-0.07, 0.05));
  const w = text.length * size * 0.62;
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 5; i++) blockText(ctx, text, rng.range(-1, 1), rng.range(-1, 1), size, { align: 'center', color });
  ctx.globalAlpha = 0.88;
  blockText(ctx, text, 0, 0, size, { align: 'center', color });
  for (let i = 0; i < text.length * 0.7; i++) {
    const px = rng.range(-w / 2, w / 2);
    line(ctx, [[px, -1], [px, rng.range(2, size * 0.8)]], color, rng.range(0.35, 0.8));
  }
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = color;
  for (let i = 0; i < 24; i++) ctx.fillRect(rng.range(-w * 0.6, w * 0.6), rng.range(-size * 1.3, size * 0.4), 0.5, 0.5);
  ctx.restore();
}

/** Equis de registro: la marca del ejército en cada casa revisada. */
export function searched(ctx: Ctx, x: number, y: number, r: number, rng: Rng): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rng.range(-0.08, 0.08));
  ctx.globalAlpha = 0.85;
  for (const s of [-1, 1]) line(ctx, [[-r * s, -r], [r * s, r]], '#cf6a2a', r * 0.2);
  blockText(ctx, String(rng.int(9)), r * 0.72, r * 0.18, r * 0.5, { align: 'center', color: '#cf6a2a' });
  blockText(ctx, '0', 0, r * 1.02, r * 0.5, { align: 'center', color: '#cf6a2a' });
  ctx.restore();
}
