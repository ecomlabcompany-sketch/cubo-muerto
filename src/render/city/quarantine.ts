/** Piezas de la cuarentena y mobiliario de la calle: muro, retenes, carpas, contenedores, árboles y semáforos. */
import { BONE, INK, RED } from '../../config/palette';
import { TAU } from '../../core/math';
import { mix } from '../color';
import { blockText } from '../font';
import { gable } from './buildings';
import { inset, pill, smooth } from '../shapes';
import { box, corner, corrugated, cross, disc, drum, fibers, hazard, type Job, tone } from './paint';

const CONCRETE = tone('#a5a29a');
const OLIVE = tone('#6f7c4a');
const TEAL = '#2f9c95';

/** Alambre de púas: un clip estirado en espiral. */
function wire(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.round(d / 7);
  for (const [width, color] of [[2.4, 'rgba(20,16,14,0.8)'], [1, '#d3d8dc']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      ctx.moveTo(x + 4.6, y);
      ctx.ellipse(x, y, 4.6, 5.2, 0, 0, TAU);
    }
    ctx.stroke();
  }
}

/** Muro de cuarentena: placas de concreto con franja de peligro y alambre encima. */
export function muro({ ctx, w, h, rise, look, rng }: Job): void {
  const wide = w >= h;
  // Van unas junto a otras: si se redondean mucho, el muro parece roto.
  const r = 4.6;
  box(ctx, 0.5, 0.5, 0, w - 1, h - 1, rise, CONCRETE, 1.5, r);
  const top = -rise;
  fibers(ctx, 2, top + 2, w - 4, h - 4, rng, r - 1);
  corrugated(ctx, 0.5, h - 0.5 - rise, w - 1, rise, r);
  hazard(ctx, 1.4, h - 0.5 - rise + 1.2, w - 2.8, 4.4);
  if (wide) wire(ctx, 4, top + h / 2, w - 4, top + h / 2);
  else wire(ctx, w / 2, top + 4, w / 2, top + h - 6);
  if (!wide || w < 90 || look % 3 !== 0) return;
  // Aviso pegado.
  ctx.fillStyle = INK;
  pill(ctx, w / 2 - 28, h - rise + 5.6, 56, 11.4, 2.6);
  ctx.fillStyle = '#ffcf4a';
  pill(ctx, w / 2 - 27, h - rise + 6.6, 54, 9.4, 1.8);
  blockText(ctx, look % 2 === 0 ? 'NO PASAR' : 'CUARENTENA', w / 2, h - rise + 14.4, 6, { align: 'center', color: INK, maxWidth: 50 });
}

/** Barrera de tránsito: una goma de borrar por casilla, con franjas naranjas. */
export function barrera({ ctx, w, h, rise }: Job): void {
  const wide = w >= h;
  const n = Math.round((wide ? w : h) / 35);
  for (let i = 0; i < n; i++) {
    const [x, y, bw, bd] = wide ? [i * 35 + 1.4, 10, 32.2, 15] : [10, i * 35 + 1.4, 15, 32.2];
    box(ctx, x, y, 0, bw, bd, rise, tone('#e9e3d4'));
    hazard(ctx, x + 1, y + bd - rise + 1.6, bw - 2, rise - 3, '#ea7a26', BONE, wide ? 12 : 9, 3.2);
    hazard(ctx, x + 4, y - rise + 4, bw - 8, bd - 8, '#ea7a26', BONE, 12, 2);
  }
}

/** Sacos de arena apilados, como bolsitas de té. */
export function sacos({ ctx, w, h, rng }: Job): void {
  const wide = w >= h;
  const length = wide ? w : h;
  const bag = (x: number, y: number, z: number): void => {
    const shade = rng.range(-0.06, 0.1);
    const t = tone(mix('#bda470', shade > 0 ? '#ffffff' : '#000000', Math.abs(shade)));
    box(ctx, x, y, z, 16.6, 10.6, 6, t, 1.2, 4.8);
    ctx.fillStyle = 'rgba(70,50,20,0.35)';
    pill(ctx, x + 12.4, y - z - 5, 1, 9, 0.5);
  };
  for (const [z, inset] of [[0, 0], [6, 1], [12, 0]]) {
    const rows = wide ? 2 : Math.floor(length / 11.4);
    const cols = wide ? Math.floor(length / 17.5) : 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // La fila de en medio va corrida y la de arriba, a medias.
        if (z === 12 && (wide ? r === 1 : c === 1)) continue;
        const x = (wide ? 0.4 : 0.6) + c * 17.3 + (inset && wide ? 6 : 0);
        const y = (wide ? 6 : 1) + r * (wide ? 11 : 11.4) + (inset && !wide ? 4 : 0) + (z === 12 && wide ? 5 : 0);
        if ((wide ? x + 16 : y + 10) > length) continue;
        bag(x + (z === 12 && !wide ? 8 : 0), y, z);
      }
    }
  }
}

/** Carpa. Sobre el patio es militar; sobre la plaza, médica. */
export function carpa(job: Job): void {
  const { ctx, w, h, look } = job;
  const medical = look % 2 === 0;
  const cloth = medical ? '#ece8dc' : '#7a8850';
  const wall = 11;
  const peak = 17;
  const t = tone(cloth);
  ctx.fillStyle = t.front;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (w >= h) ctx.roundRect(3, h - 2 - wall, w - 6, wall, [0, 0, 4, 4]);
  else smooth(ctx, [3, h - 2, 3, h - wall, w / 2, h - wall - peak, w - 3, h - wall, w - 3, h - 2], [4, 0, 0, 0, 4]);
  ctx.fill();
  ctx.stroke();
  // Entrada abierta, con la cortina recogida.
  const door = (x: number, dw: number, dh: number): void => {
    ctx.fillStyle = '#2a2622';
    ctx.beginPath();
    smooth(ctx, [x - dw / 2, h - 2, x, h - 2 - dh, x + dw / 2, h - 2], [0, 3.6, 0]);
    ctx.fill();
  };
  if (w >= h) door(w * 0.24, 22, wall);
  else door(w / 2, 34, wall + 9);
  const { ridge } = gable(job, wall, peak, mix(cloth, '#ffffff', 0.22), mix(cloth, '#1c120c', 0.13), 1.5);
  const accent = medical ? TEAL : '#4d5a30';
  ctx.fillStyle = accent;
  if (w >= h) {
    ctx.fillRect(2.5, h - wall - 7, w - 5, 4);
    if (medical) cross(ctx, w / 2, (ridge + h - wall) / 2 - 1, Math.min(38, (h - wall - ridge) * 0.6), accent);
    else for (const x of [w * 0.32, w * 0.68]) ctx.fillRect(x, ridge, 3, h - wall - ridge);
    ctx.fillStyle = 'rgba(30,20,12,0.28)';
    for (const x of [w * 0.2, w * 0.8]) ctx.fillRect(x, -wall, 1.1, h);
  } else if (medical) for (const x of [w * 0.26, w * 0.74]) cross(ctx, x, h / 2 - wall - peak / 2, 26, accent);
  // Vientos: hilos con alfileres.
  ctx.strokeStyle = 'rgba(24,18,14,0.75)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const x of [2, w - 2]) {
    ctx.moveTo(x, h - wall);
    ctx.lineTo(x + (x < w / 2 ? -6 : 6), h + 4);
  }
  ctx.stroke();
  for (const x of [-4, w + 4]) disc(ctx, x, h + 4, 2, '#e0453a');
}

/** Contenedor de carga: caja metálica acanalada. */
export function contenedor({ ctx, w, h, rise, look }: Job): void {
  const t = tone(['#b4482f', '#3a6a94', '#5c8648', '#c98a2e', '#8a8f94'][look % 5]);
  box(ctx, 1.2, 1.2, 0, w - 2.4, h - 2.4, rise, t);
  const top = -rise;
  const wide = w >= h;
  ctx.fillStyle = 'rgba(18,12,10,0.2)';
  if (wide) for (let x = 7; x < w - 5; x += 7) ctx.fillRect(x, top + 4, 2.6, h - 7);
  else for (let y = 7; y < h - 5; y += 7) ctx.fillRect(4, top + y, w - 8, 2.6);
  ctx.fillStyle = 'rgba(18,12,10,0.24)';
  const r = corner(w - 2.4, h - 2.4);
  for (let x = 5; x < w - 4; x += 5) ctx.fillRect(x, h - 1.2 - rise + 2, 1.7, rise - 3 - inset(r, Math.min(x - 1.2, w - 2.9 - x)));
  if (wide) {
    ctx.fillStyle = t.light;
    pill(ctx, w * 0.1, h - rise + 3, 34, 8.6, 2);
    blockText(ctx, `Q-${10 + (look % 89)}`, w * 0.1 + 17, h - rise + 10.4, 6, { align: 'center', color: INK, maxWidth: 30 });
    return;
  }
  // De frente se ven las puertas y sus barras.
  ctx.fillStyle = INK;
  ctx.fillRect(w / 2 - 0.7, h - rise, 1.4, rise - 2);
  ctx.fillStyle = '#d3d8dc';
  for (const x of [w * 0.28, w * 0.4, w * 0.6, w * 0.72]) ctx.fillRect(x, h - rise + 2, 1.3, rise - 5);
}

/** Torre de vigilancia hecha con palitos de paleta. */
export function torre({ ctx, w, h }: Job): void {
  const deck = 26;
  const wood = tone('#d8b27a');
  ctx.strokeStyle = INK;
  for (const [x, y] of [[8, 14], [w - 8, 14], [8, h - 5], [w - 8, h - 5]]) {
    ctx.fillStyle = wood.front;
    ctx.beginPath();
    ctx.roundRect(x - 3, y - deck, 6, deck, 2);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  for (const [width, color] of [[4.6, INK], [2.6, wood.top]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(9, h - 7);
    ctx.lineTo(w - 9, h - deck);
    ctx.moveTo(w - 9, h - 7);
    ctx.lineTo(9, h - deck);
    ctx.stroke();
  }
  box(ctx, 2, 4, deck, w - 4, h - 7, 4, wood);
  ctx.fillStyle = 'rgba(70,40,14,0.4)';
  for (let x = 12; x < w - 6; x += 10) ctx.fillRect(x, 5 - deck - 4, 1.2, h - 9);
  // Baranda y reflector.
  for (const [x, y, bw, bd] of [[3, 5, w - 6, 5], [3, 5, 5, h - 10], [w - 8, 5, 5, h - 10], [3, h - 9, w - 6, 5]]) box(ctx, x, y, deck + 4, bw, bd, 7, OLIVE, 1.2);
  box(ctx, w / 2 - 9, h / 2 - 8, deck + 4, 18, 15, 9, tone('#3b4048'), 1.3);
  disc(ctx, w / 2, h / 2 - deck - 6, 6.4, INK);
  disc(ctx, w / 2, h / 2 - deck - 6, 5, '#fff3c4');
}

/** Contenedor de basura. */
export function basura({ ctx, w, h, rise, look }: Job): void {
  const t = tone(look % 2 === 0 ? '#4f8a58' : '#4f7396');
  const edge = 3;
  box(ctx, edge, edge + 2, 0, w - edge * 2, h - edge * 2 - 2, rise, t);
  const top = edge + 2 - rise;
  ctx.fillStyle = mix(t.top, '#1c120c', 0.2);
  if (w >= h) {
    pill(ctx, edge + 3, top + 4, w / 2 - edge - 5, h - edge * 2 - 10, 2.8);
    pill(ctx, w / 2 + 2, top + 4, w / 2 - edge - 5, h - edge * 2 - 10, 2.8);
  } else {
    pill(ctx, edge + 3, top + 4, w - edge * 2 - 6, h / 2 - 8, 2.8);
    pill(ctx, edge + 3, top + h / 2, w - edge * 2 - 6, h / 2 - 10, 2.8);
  }
  for (const [x, y, color] of [[w * 0.3, h * 0.34, '#e6dcc0'], [w * 0.62, h * 0.42, '#33363c'], [w * 0.46, h * 0.56, '#c8402f']] as const) {
    box(ctx, x - 5, y - 4, rise, 11, 8, 4, tone(color), 1.1, 3.6);
  }
}

/** Árbol de papel arrugado, en su maceta si está sobre la acera. */
export function arbol({ ctx, w, h, look, rng }: Job, potted: boolean): void {
  const big = w > 40;
  const r = big ? 34 : 19;
  const lift = big ? 34 : 24;
  const [cx, cy] = [w / 2, h / 2 + (big ? 8 : 3)];
  const leaves = [['#4c7a3a', '#659a4a', '#86ba5e'], ['#5a7f34', '#7ba046', '#9fc05c'], ['#3f7348', '#569059', '#7ab377']][look % 3];
  if (potted) drum(ctx, cx, cy, 0, 12, 7, tone('#b5633f'));
  ctx.fillStyle = '#6b4a2b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  const trunk = big ? 9 : 6;
  ctx.beginPath();
  ctx.roundRect(cx - trunk / 2, cy - lift, trunk, lift - (potted ? 6 : 0), 2.4);
  ctx.fill();
  ctx.stroke();
  /** Bola de papel: contorno irregular, de lomos suaves. */
  const ball = (x: number, y: number, radius: number, color: string, outlined: boolean): void => {
    const n = big ? 13 : 10;
    const turn = rng.range(0, TAU);
    const edge: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU;
      const k = radius * rng.range(0.86, 1.06);
      edge.push(x + Math.cos(a) * k, y + Math.sin(a) * k * 0.94);
    }
    ctx.beginPath();
    smooth(ctx, edge, radius);
    ctx.lineJoin = 'round';
    if (outlined) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
  };
  const top = cy - lift - r * 0.35;
  ball(cx, top, r, leaves[0], true);
  ball(cx + r * 0.1, top - r * 0.13, r * 0.78, leaves[1], false);
  ball(cx + r * 0.22, top - r * 0.27, r * 0.46, leaves[2], false);
  // Dobleces del papel.
  ctx.lineWidth = 1;
  for (let i = 0; i < (big ? 13 : 7); i++) {
    const a = rng.range(0, TAU);
    const d = r * rng.range(0.1, 0.62);
    const [x, y] = [cx + Math.cos(a) * d, top + Math.sin(a) * d * 0.9];
    ctx.strokeStyle = rng.chance(0.5) ? 'rgba(20,40,12,0.32)' : 'rgba(236,255,190,0.3)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(-9, 9), y + rng.range(-8, 8));
    ctx.stroke();
  }
}

/** Monumento de la plaza: el cubo muerto, en madera, sobre su pedestal. */
export function monumento({ ctx, w, h, rng }: Job): void {
  const stone = tone('#b9b2a3');
  box(ctx, 5, 7, 0, w - 10, h - 11, 7, stone, 1.8);
  box(ctx, 17, 19, 7, w - 34, h - 35, 7, tone('#cbc4b4'), 1.6);
  const size = 48;
  const [x, y, z] = [(w - size) / 2, h / 2 - 16, 14];
  box(ctx, x, y, z, size, 32, size, tone('#efe3c6'), 2.2);
  const face = y + 32 - z - size;
  ctx.fillStyle = 'rgba(120,80,34,0.12)';
  for (let i = 0; i < 9; i++) ctx.fillRect(x + 1, face + rng.range(1, size - 2), size - 2, rng.range(0.6, 1.6));
  // Cara: marco, ojos en equis y boca recta, como en la portada.
  const [cx, cy] = [x + size / 2, face + size / 2];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.roundRect(cx - 15, cy - 14, 30, 28, 5);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const ex of [-6, 6]) {
    ctx.moveTo(cx + ex - 3.4, cy - 6.4);
    ctx.lineTo(cx + ex + 3.4, cy + 0.4);
    ctx.moveTo(cx + ex + 3.4, cy - 6.4);
    ctx.lineTo(cx + ex - 3.4, cy + 0.4);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = INK;
  pill(ctx, cx - 7, cy + 5, 14, 3, 1.2);
  // Pintura roja que escurre desde arriba.
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(x + 5, y - z - size + 5);
  ctx.quadraticCurveTo(x + 5, y - z - size + 1.2, x + 8.4, y - z - size + 1.2);
  ctx.lineTo(x + 25.4, y - z - size + 1.2);
  ctx.quadraticCurveTo(x + 28.8, y - z - size + 1.2, x + 28.8, y - z - size + 5);
  ctx.lineTo(x + 28.8, y - z - size + 34);
  ctx.lineTo(x + 5, y - z - size + 34);
  let px = x + 5;
  for (const [pw, drop] of [[5, 40], [4.4, 47], [5.4, 36], [4, 52], [5, 42]]) {
    ctx.lineTo(px, y - z - size + drop);
    ctx.arc(px + pw / 2, y - z - size + drop, pw / 2, Math.PI, 0, true);
    px += pw;
    ctx.lineTo(px, y - z - size + 34);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a6a45';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 17, h - 12.6, 34, 6.4, 1.8);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Dónde queda la luz ámbar de un semáforo, desde la esquina de su casilla. */
export const AMBER = { x: 17.5, y: -20.4 };

/** Semáforo de juguete con base de madera. La ciudad está evacuada: todos parpadean en ámbar. */
export function semaforo({ ctx, w, h }: Job): void {
  const cx = w / 2;
  box(ctx, cx - 10, h / 2 - 3, 0, 20, 15, 5, tone('#d8b27a'));
  const foot = h / 2 + 3;
  ctx.fillStyle = INK;
  ctx.fillRect(cx - 2.6, foot - 31, 5.2, 28);
  ctx.fillStyle = '#6d747c';
  ctx.fillRect(cx - 1.4, foot - 31, 2.8, 27);
  ctx.beginPath();
  ctx.roundRect(cx - 7, foot - 53, 14, 25, 4.6);
  ctx.fillStyle = '#f0b429';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  for (const [dy, color] of [[-7.4, '#5c1f18'], [0, '#ffb52e'], [7.4, '#1f4a24']] as const) {
    disc(ctx, cx, foot - 40.4 + dy, 3.5, INK);
    disc(ctx, cx, foot - 40.4 + dy, 2.7, color);
  }
}
