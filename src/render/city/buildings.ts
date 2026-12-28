/** Edificios de la ciudad: cajas de cartón pintadas, con ventanas de papel y letreros. */
import { BONE, INK, RED } from '../../config/palette';
import { mix } from '../color';
import { blockText, blockTextWidth } from '../font';
import { pill, smooth } from '../shapes';
import { box, corner, corrugated, cross, fibers, hazard, type Job, pane, panes, tape, tone, type Tone } from './paint';
import { flatRoof, helipad } from './roofs';

const WALLS = ['#b8654a', '#5f938d', '#d8c398', '#7390ae', '#cb9b46', '#c99c6b', '#a09c92', '#a8707e'];
const AWNINGS = [['#c8402f', BONE], ['#3d78b8', BONE], ['#4f8f56', '#f0dfae'], ['#e08a2c', BONE], ['#7a5aa6', '#efe2f2']];
const SMALL_SIGNS = ['PAN', 'CAFÉ', 'JUGOS', 'ROPA', 'FLORES', 'LIBROS'];
const BIG_SIGNS = ['TEATRO', 'HOTEL', 'BANCO'];

/** Puerta de cartón con su manija. */
function door(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  const r = Math.min(3, w * 0.26);
  ctx.fillStyle = INK;
  pill(ctx, x - 1, y - 1, w + 2, h + 1, [r + 0.7, r + 0.7, 0, 0]);
  ctx.fillStyle = color;
  pill(ctx, x, y, w, h, [r, r, 0, 0]);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  pill(ctx, x + w - 1.6, y + r * 0.6, 1.6, h - r * 0.6, [0.8, 0.8, 0, 0]);
  ctx.fillStyle = '#f0c04a';
  pill(ctx, x + 1.6, y + h * 0.5, 1.6, 1.8, 0.7);
}

/** Letrero de pie en la orilla del techo, con dos palitos que lo sostienen. */
export function sign(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, height: number, board: string, ink: string, maxWidth: number): void {
  const w = Math.min(maxWidth, blockTextWidth(text, height) + 16);
  const h = height + 9;
  ctx.fillStyle = INK;
  for (const side of [-1, 1]) ctx.fillRect(x + side * w * 0.34 - 1.4, y - 2, 2.8, 6);
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h, w, h, 4);
  ctx.fillStyle = board;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  pill(ctx, x - w / 2 + 3.4, y - h + 1.2, w - 6.8, 1.1, 0.55);
  blockText(ctx, text, x, y - 4.4, height, { align: 'center', color: ink, maxWidth: w - 10 });
}

/** Cuerpo de caja: paredes, canto corrugado y techo. */
function shell(job: Job, t: Tone, roof?: { items?: boolean; inset?: string }): void {
  const { ctx, w, h, rise } = job;
  box(ctx, 0.8, 0.8, 0, w - 1.6, h - 1.6, rise, t);
  corrugated(ctx, 0.8, h - 0.8 - rise, w - 1.6, rise, corner(w - 1.6, h - 1.6));
  flatRoof(job, t, roof);
}

export function edificio(job: Job): void {
  const { ctx, w, h, rise, rng, look } = job;
  const t = tone(WALLS[look % WALLS.length]);
  shell(job, t);
  const y = h - 0.8 - rise;
  const middle = w / 2;
  const size = { w: 9.5, h: 7.6, pitch: 17.5 };
  panes(ctx, 2, y + 3.6, w - 4, size, rng);
  panes(ctx, 2, y + 15.4, w - 4, size, rng, (cx) => Math.abs(cx - middle) < 13);
  door(ctx, middle - 6, y + rise - 13.4, 12, 13, t.dark);
  // Cinta amarilla de clausura en algunas puertas.
  if (look % 2 === 0) hazard(ctx, middle - 10, y + rise - 9, 20, 3, '#f2c230', INK, 6);
}

export function tienda(job: Job): void {
  const { ctx, w, h, rise, rng, look } = job;
  const t = tone(WALLS[(look + 3) % WALLS.length]);
  shell(job, t);
  const y = h - 0.8 - rise;
  // Vitrina y puerta.
  const doorAt = look % 2 === 0 ? w - 22 : 9;
  const glassAt = look % 2 === 0 ? 7 : 27;
  pane(ctx, glassAt, y + rise - 10.6, w - 35, 8, rng.chance(0.4) ? 'lit' : 'dark');
  door(ctx, doorAt, y + rise - 12, 12, 11.6, '#6b4a2f');
  // Toldo de rayas con la orilla ondulada.
  const [a, b] = AWNINGS[look % AWNINGS.length];
  const [left, width, drop] = [3, w - 6, 9];
  const n = Math.round(width / 11);
  const step = width / n;
  const round = 2.6;
  const awning = (): void => {
    ctx.beginPath();
    ctx.moveTo(left, y + 1.6 + round);
    ctx.quadraticCurveTo(left, y + 1.6, left + round, y + 1.6);
    ctx.lineTo(left + width - round, y + 1.6);
    ctx.quadraticCurveTo(left + width, y + 1.6, left + width, y + 1.6 + round);
    ctx.lineTo(left + width, y + drop);
    for (let i = n; i > 0; i--) ctx.arc(left + (i - 0.5) * step, y + drop, step / 2, 0, Math.PI);
    ctx.closePath();
  };
  awning();
  ctx.fillStyle = b;
  ctx.fill();
  ctx.fillStyle = a;
  for (let i = 0; i < n; i += 2) {
    ctx.beginPath();
    ctx.roundRect(left + i * step, y + 1.6, step, drop - 1.6, [i === 0 ? round * 0.8 : 0, i === n - 1 ? round * 0.8 : 0, 0, 0]);
    ctx.arc(left + (i + 0.5) * step, y + drop, step / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.rect(left, y + drop - 1, width, 1);
  for (let i = 0; i < n; i++) {
    ctx.moveTo(left + (i + 1) * step, y + drop);
    ctx.arc(left + (i + 0.5) * step, y + drop, step / 2, 0, Math.PI);
  }
  ctx.fill();
  awning();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  const big = w > 230;
  const text = big ? BIG_SIGNS[look % BIG_SIGNS.length] : SMALL_SIGNS[look % SMALL_SIGNS.length];
  sign(ctx, w / 2, y + 0.6, text, big ? 17 : 12, look % 3 === 1 ? INK : BONE, look % 3 === 1 ? '#ffcf4a' : a, w - 14);
}

export function hospital(job: Job): void {
  const { ctx, w, h, rise, rng } = job;
  const t = tone('#e9e4d6');
  shell(job, t, { items: false, inset: '#d9d3c2' });
  const teal = '#2f9c95';
  helipad(ctx, w * 0.24, -rise + h * 0.5, Math.min(62, h * 0.33));
  cross(ctx, w * 0.56, -rise + h * 0.42, 62, teal);
  // Cajas de medicinas como equipos del techo.
  for (const [x, y, bw, bd] of [[w * 0.74, h * 0.18, 46, 26], [w * 0.74, h * 0.48, 30, 34], [w * 0.88, h * 0.3, 32, 52]]) {
    box(ctx, x, y, rise, bw, bd, 10, tone('#f1ede2'));
    ctx.fillStyle = teal;
    ctx.fillRect(x + 2, y - rise - 10 + bd * 0.36, bw - 4, 5);
  }
  const y = h - 0.8 - rise;
  ctx.fillStyle = teal;
  ctx.fillRect(1.6, y + 1.4, w - 3.2, 3);
  const size = { w: 10, h: 7, pitch: 18 };
  const free = (cx: number): boolean => Math.abs(cx - w / 2) < 30;
  panes(ctx, 2, y + 6.4, w - 4, size, rng);
  panes(ctx, 2, y + 17.4, w - 4, size, rng, free);
  pane(ctx, w / 2 - 22, y + rise - 13, 44, 12, 'lit');
  sign(ctx, w / 2, y + 0.6, 'HOSPITAL', 19, '#f6f2e6', teal, w - 40);
}

export function comisaria(job: Job): void {
  const { ctx, w, h, rise, rng } = job;
  const t = tone('#456a9c');
  shell(job, t, { items: false, inset: '#587cab' });
  const top = -rise;
  // Franja de mando, luces de sirena y antena grande.
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(5, top + h * 0.3, w - 10, 7);
  for (const [x, color] of [[w * 0.12, '#e0342b'], [w * 0.12 + 16, '#4aa3ff']] as const) box(ctx, x, h * 0.62, rise, 13, 9, 6, tone(color), 1.2);
  box(ctx, w * 0.62, h * 0.52, rise, 56, 40, 12, tone('#3b4048'));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.62 + 28, h * 0.6 + top - 12);
  ctx.lineTo(w * 0.62 + 28, h * 0.6 + top - 50);
  for (const k of [22, 34, 46]) {
    ctx.moveTo(w * 0.62 + 28 - (52 - k) * 0.4, h * 0.6 + top - 12 - k + 8);
    ctx.lineTo(w * 0.62 + 28 + (52 - k) * 0.4, h * 0.6 + top - 12 - k + 8);
  }
  ctx.stroke();
  const y = h - 0.8 - rise;
  panes(ctx, 2, y + 9, w - 4, { w: 11, h: 8, pitch: 20 }, rng, (cx) => Math.abs(cx - w / 2) < 20);
  door(ctx, w / 2 - 12, y + rise - 14, 11.4, 13.6, '#223a5c');
  door(ctx, w / 2 + 0.6, y + rise - 14, 11.4, 13.6, '#223a5c');
  sign(ctx, w / 2, y + 0.6, 'POLICÍA', 17, '#e8edf2', '#23457a', w - 40);
}

export function mercado(job: Job): void {
  const { ctx, w, h, rise, rng } = job;
  const t = tone('#d9c79f');
  shell(job, t, { items: false, inset: '#c9b487' });
  const top = -rise;
  // Techo de listones de colores, como un juego de palitos.
  const colors = ['#c8402f', '#ecdfc0'];
  const slats = Math.round((w - 40) / 26);
  const step = (w - 40) / slats;
  for (let i = 0; i < slats; i++) box(ctx, 20 + i * step, 16, rise, step - 1.6, h - 58, 4, tone(colors[i % 2]), 1.1);
  for (let i = 0; i < 4; i++) box(ctx, 34 + i * ((w - 90) / 3), h - 36, rise, 24, 15, 7, tone('#8d8a84'), 1.2);
  fibers(ctx, 6, top + 6, w - 12, 10, rng);
  const y = h - 0.8 - rise;
  for (let x = 12; x < w - 40; x += 40) pane(ctx, x, y + rise - 13.4, 32, 11, rng.chance(0.3) ? 'lit' : rng.chance(0.3) ? 'boarded' : 'dark');
  sign(ctx, w / 2, y + 1, 'MERCADO', 22, RED, BONE, w - 60);
}

export function taller(job: Job): void {
  const { ctx, w, h, rise, rng } = job;
  const t = tone('#8a8f94');
  shell(job, t, { items: false, inset: '#9aa0a5' });
  const top = -rise;
  // Techo de cartón corrugado a la vista.
  ctx.fillStyle = 'rgba(20,24,28,0.16)';
  for (let x = 12; x < w - 10; x += 8) ctx.fillRect(x, top + 8, 2.4, h - 16);
  tape(ctx, 6, top + h * 0.34, w - 12, 9);
  // Llantas amontonadas: son botones negros.
  for (const [x, y, z] of [[w - 34, h * 0.4, 0], [w - 34, h * 0.4, 6], [w - 58, h * 0.52, 0]]) {
    ctx.fillStyle = INK;
    for (const [r, color] of [[13, INK], [11.6, '#33363c'], [5.4, INK], [4.4, '#9aa0a5']] as const) {
      ctx.beginPath();
      ctx.arc(x, y - rise - 5 - z, r, 0, 7);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  const y = h - 0.8 - rise;
  const doors = Math.floor((w - 24) / 82);
  for (let i = 0; i < doors; i++) {
    const x = 14 + i * ((w - 24) / doors);
    ctx.fillStyle = INK;
    pill(ctx, x - 1.4, y + 5.6, 64.8, rise - 5.6, [4.4, 4.4, 0, 0]);
    ctx.fillStyle = i === 1 ? '#16181b' : '#c9ced3';
    pill(ctx, x, y + 7, 62, rise - 7, [3.4, 3.4, 0, 0]);
    if (i !== 1) {
      ctx.fillStyle = 'rgba(30,34,40,0.34)';
      for (let k = 0; k < 4; k++) ctx.fillRect(x, y + 10 + k * 4, 62, 1);
    }
    hazard(ctx, x, y + rise - 3.4, 62, 3);
  }
  sign(ctx, w * 0.36, y + 0.6, 'TALLER', 17, '#2c3036', '#ffcf4a', w - 60);
  fibers(ctx, 8, top + 8, w - 16, h - 16, rng);
}

/** Techo de dos aguas con el caballete a lo largo del lado mayor. Lo comparten las casas y las carpas. */
export function gable({ ctx, w, h }: Job, wall: number, peak: number, sunny: string, shady: string, inset = 0): { ridge: number } {
  const [l, r] = [inset, w - inset];
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  /** `round`: cuánto se redondea cada punta. Las del caballete van rectas: ahí se unen las dos caras. */
  const face = (color: string, round: readonly number[], ...points: number[]): void => {
    ctx.beginPath();
    smooth(ctx, points, round);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  };
  if (w >= h) {
    const ridge = h / 2 - wall - peak;
    face(sunny, [6.5, 6.5, 0, 0], l, -wall, r, -wall, r - 1, ridge, l + 1, ridge);
    face(shady, [0, 0, 6.5, 6.5], l + 1, ridge, r - 1, ridge, r, h - wall + 1, l, h - wall + 1);
    return { ridge };
  }
  const ridge = w / 2;
  face(shady, [6.5, 0, 0, 5], l, -wall, ridge, -wall - peak, ridge, h - wall - peak, l, h - wall + 1);
  face(sunny, [6.5, 0, 0, 5], r, -wall, ridge, -wall - peak, ridge, h - wall - peak, r, h - wall + 1);
  return { ridge };
}

const ROOFS = ['#b5523a', '#4f7396', '#5d8a56', '#c08a3a'];

export function casa(job: Job): void {
  const { ctx, w, h, rng, look } = job;
  const wall = 15;
  const peak = 13;
  const t = tone(['#e3cfa2', '#c9d3cf', '#d9b48c', '#cfc3d8'][look % 4]);
  const roof = ROOFS[(look >> 2) % ROOFS.length];
  // Cuerpo, un poco metido bajo el alero.
  ctx.fillStyle = t.front;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (w >= h) ctx.roundRect(5, 4 - wall, w - 10, h - 6 + wall, 5);
  else smooth(ctx, [5, h - 2, 5, h - wall, w / 2, h - wall - peak, w - 5, h - wall, w - 5, h - 2], [5, 0, 0, 0, 5]);
  ctx.fill();
  ctx.stroke();
  corrugated(ctx, 5, h - 2 - wall, w - 10, wall, 5);
  const { ridge } = gable(job, wall, peak, mix(roof, '#fff0d0', 0.16), mix(roof, '#1c120c', 0.2));
  // Corrugado del techo, en el sentido en que corre el agua.
  ctx.save();
  ctx.globalAlpha = 0.17;
  ctx.fillStyle = INK;
  if (w >= h) for (let x = 6; x < w - 4; x += 7) ctx.fillRect(x, -wall + 1, 2, h - 1);
  else for (let y = 4; y < h - 2; y += 7) for (const [x0, x1, s] of [[1, w / 2, -1], [w / 2, w - 1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x0, y - wall + (s < 0 ? 0 : -peak));
    ctx.lineTo(x1, y - wall + (s < 0 ? -peak : 0));
    ctx.lineTo(x1, y - wall + (s < 0 ? -peak : 0) + 2);
    ctx.lineTo(x0, y - wall + (s < 0 ? 0 : -peak) + 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,244,214,0.5)';
  if (w >= h) pill(ctx, 2, ridge - 0.8, w - 4, 1.8, 0.9);
  else pill(ctx, ridge - 0.9, -wall - peak + 1, 1.8, h - 2, 0.9);
  // Chimenea de corcho.
  box(ctx, w * 0.72, h * 0.26, wall + 3, 13, 11, 12, tone('#b98a5c'), 1.3);
  ctx.fillStyle = '#3a281a';
  pill(ctx, w * 0.72 + 3.4, h * 0.26 - wall - 12, 6.2, 5, 1.8);
  const y = h - 2 - wall;
  const doorAt = w * (look % 2 === 0 ? 0.3 : 0.62);
  door(ctx, doorAt, y + 3, 11, wall - 3, ['#8f3b2c', '#2f5d86', '#4a6b3c'][look % 3]);
  for (const x of [w * 0.12, w * 0.5, w * 0.8]) if (Math.abs(x + 5 - doorAt - 5) > 13) pane(ctx, x, y + 4, 11, 7, rng.chance(0.2) ? 'lit' : rng.chance(0.34) ? 'boarded' : 'dark');
}
