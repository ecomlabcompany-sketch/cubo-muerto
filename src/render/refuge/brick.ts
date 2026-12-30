/**
 * Refugios de las dos ciudades realistas: un almacén que alguien reforzó. Ladrillo pañetado y pintado del color de lo que guarda, láminas soldadas en
 * las ventanas, puerta de acero y trincheras de sacos.
 */
import type { RefugeKind } from '../../config/types';
import { Rng } from '../../core/rng';
import { bag, razor } from '../villa/army';
import { flatRoof, painted } from '../villa/commerce';
import { blood, box, bullets, cover, fade, fracture, grime, line, nip, outline, sign, slab, soft, tint, under } from '../villa/masonry';
import { meshShadow, renderMesh } from '../villa/mesh';
import { ledge } from '../villa/square';
import { fillOf } from '../villa/textures';
import { renderAt } from '../villa/work';
import { furniture, iconRects, NAMES, stores } from './goods';
import { ENTRY, LOW, type Painter, type Room, TALL, WALL } from './room';
import { realize, steelChest } from './steel';

type Ctx = CanvasRenderingContext2D;

/** Pintura de fachada, con la que se escribe y se dibuja sobre ella. */
const COLORS: Readonly<Record<RefugeKind, { wall: string; deep: string; ink: string }>> = {
  armas: { wall: '#7d8a55', deep: '#3f4a2c', ink: '#ece4c8' }, explosivos: { wall: '#b8543a', deep: '#5e2317', ink: '#f2c74e' }, apoyo: { wall: '#4d7ea3', deep: '#1f3d55', ink: '#e8eef0' },
};
const DARK = '12,10,20';

// ───────────────────────────── Piezas ─────────────────────────────

/** Pared cortada: ladrillo entre dos capas de pañete. */
function cut(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const p = box(x, y, w, h);
  cover(ctx, p, { tex: 'concreto' }, [x, y]);
  cover(ctx, w >= h ? box(x, y + 2.6, w, h - 5.2) : box(x + 2.6, y, w - 5.2, h), { tex: 'ladrillo', turn: h > w }, [x + 3, y + 1]);
  tint(ctx, p, 'rgba(255,240,208,0.12)');
  outline(ctx, p, 1);
}
/** Cara de una pared cortada que da a la cámara: ladrillo a la sombra. */
function face(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const p = box(x, y, w, h);
  cover(ctx, p, { tex: 'ladrillo' }, [x, y]);
  tint(ctx, p, 'rgba(18,14,30,0.32)');
  outline(ctx, p, 1);
}

/** Lámina de acero soldada sobre una ventana, con su tranca y sus tornillos. */
function plate(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  tint(ctx, slab(x - 1.4, y - 0.6, w + 2.8, h + 2.6, 1.8), 'rgba(12,9,12,0.5)');
  const p = slab(x, y, w, h, 1.4);
  cover(ctx, p, { tex: 'revoque', color: '#868b8b' }, [x, 3]);
  ctx.fillStyle = fillOf(ctx, 'oxido', [x, 10], 0.6);
  ctx.fill(p);
  outline(ctx, p, 0.8);
  line(ctx, [[x + 0.8, y + h * 0.52], [x + w - 0.8, y + h * 0.52]], '#3f4344', 2.2);
  line(ctx, [[x + 0.8, y + h * 0.52 - 0.8], [x + w - 0.8, y + h * 0.52 - 0.8]], 'rgba(214,214,202,0.5)', 0.6);
  ctx.fillStyle = '#d0ccc0';
  ctx.beginPath();
  for (const u of [2, w - 2]) for (const v of [2, h - 2]) { ctx.moveTo(x + u + 0.8, y + v); ctx.arc(x + u, y + v, 0.8, 0, 7); }
  ctx.fill();
}

/** Franjas de peligro, gastadas. */
function stripes(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng, pitch = 9): void {
  const p = box(x, y, w, h);
  cover(ctx, p, { tex: 'revoque', color: '#d3a02c' }, [rng.range(0, 90), 4]);
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = '#1f1b1a';
  ctx.lineWidth = pitch * 0.36;
  ctx.beginPath();
  for (let k = x - h; k < x + w + h; k += pitch) { ctx.moveTo(k, y + h + 1); ctx.lineTo(k + h + 2, y - 1); }
  ctx.stroke();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], 0.5);
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Lámina de acero con óxido, para las hojas de la puerta. */
function steel(ctx: Ctx, x: number, y: number, w: number, h: number, light = false): void {
  const p = box(x, y, w, h);
  cover(ctx, p, { tex: 'revoque', color: light ? '#b3b8b6' : '#7d8483' }, [x, y]);
  ctx.save();
  ctx.globalAlpha = light ? 0.4 : 0.8;
  ctx.fillStyle = fillOf(ctx, 'oxido', [x * 1.7, 30], 0.8);
  ctx.fill(p);
  ctx.restore();
  outline(ctx, p, 1);
}

// ───────────────────────────── Adentro ─────────────────────────────

function floor(ctx: Ctx, { kind, w, h, door, wide }: Room): void {
  const rng = new Rng(97);
  const p = box(WALL / 2, WALL / 2, w - WALL, h - WALL);
  p.rect(door, h - WALL, wide, WALL);
  cover(ctx, p, { tex: 'losa', color: '#a59a88' }, [12, 40]);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [20, 60], 1.6);
  ctx.fill(p);
  ctx.restore();
  tint(ctx, p, 'rgba(18,16,30,0.16)');
  for (let i = 0; i < 5; i++) fracture(ctx, rng.range(44, w - 44), rng.range(44, h - 90), rng.range(14, 34), rng, 'rgba(20,16,14,0.4)');
  const g = ctx.createRadialGradient(w / 2, h * 0.52, 10, w / 2, h * 0.52, 150);
  g.addColorStop(0, 'rgba(255,230,176,0.34)');
  g.addColorStop(1, 'rgba(255,230,176,0)');
  ctx.fillStyle = g;
  ctx.fillRect(WALL, WALL, w - WALL * 2, h - WALL * 2);
  fade(ctx, WALL, WALL, w - WALL * 2, 24, `rgba(${DARK},0.5)`, `rgba(${DARK},0)`);
  fade(ctx, w - WALL - 24, WALL, 24, h - WALL * 2, `rgba(${DARK},0.46)`, `rgba(${DARK},0)`, 'left');
  // Riel de la puerta.
  tint(ctx, box(door, h - WALL, wide, WALL), 'rgba(40,40,44,0.62)');
  for (const k of [3.4, 8.4]) {
    line(ctx, [[door, h - k], [door + wide, h - k]], 'rgba(10,8,10,0.8)', 1.8);
    line(ctx, [[door, h - k - 1.1], [door + wide, h - k - 1.1]], 'rgba(196,190,176,0.5)', 0.6);
  }
  ctx.save();
  ctx.translate(0, WALL);
  ctx.fillStyle = 'rgba(8,8,16,0.4)';
  meshShadow(ctx, realize(furniture(kind, w)), Math.PI / 2);
  ctx.translate(w / 2, WALL - 1);
  meshShadow(ctx, steelChest(kind), Math.PI / 2);
  ctx.restore();
}

function back(ctx: Ctx, { kind, w, h }: Room): void {
  const rng = new Rng(53);
  // Cara de adentro de la pared del fondo: de dos tonos, como en un colegio viejo.
  const wall = box(0, WALL - TALL, w, TALL);
  cover(ctx, wall, { tex: 'revoque', color: '#cdc4ab' }, [5, 9]);
  cover(ctx, box(0, WALL - TALL * 0.5, w, TALL * 0.5), { tex: 'revoque', color: COLORS[kind].wall }, [40, 9]);
  tint(ctx, wall, 'rgba(18,14,30,0.26)');
  grime(ctx, 0, WALL - TALL, w, TALL, rng, 1.1);
  for (const x of [w / 2 - 53, w / 2 + 31]) plate(ctx, x, WALL - TALL + 4, 22, 13);
  renderAt(ctx, 0, WALL, (s) => renderMesh(realize([...furniture(kind, w), ...stores(kind, w)]), Math.PI / 2, s));
  const pile = (x: number, y: number, n: number): void => {
    for (let l = 0; l < 2; l++) for (let r = 0; r < n - l; r++) bag(ctx, x + rng.range(-0.6, 0.6), y + r * 9.6 - l, 17.4, 8.6, rng, l ? 0 : 0.12);
  };
  pile(WALL + 1, 58, 9);
  pile(w - WALL - 18.4, 110, 10);
  cut(ctx, 0, -TALL, w, WALL);
  for (const x of [0, w - WALL]) {
    face(ctx, x, h - WALL - TALL, WALL, TALL - LOW);
    cut(ctx, x, -TALL, WALL, h - WALL);
  }
}

function front(ctx: Ctx, { w, h, door, wide }: Room): void {
  const rng = new Rng(29);
  for (const [a, b] of [[WALL + 1, door - 3], [door + wide + 3, w - WALL - 1]]) {
    for (let l = 0; l < 2; l++) for (let x = a + l * 8; x + 17 <= b; x += 17.4) bag(ctx, x, h - WALL - 14 - l * 5.4, 17, 8.4, rng, l ? 0 : 0.12);
  }
  for (const [a, b] of [[0, door], [door + wide, w]]) {
    face(ctx, a, h - LOW, b - a, LOW);
    grime(ctx, a, h - LOW, b - a, LOW, rng, 0.8);
    cut(ctx, a, h - WALL - LOW, b - a, WALL);
  }
}

function stump(ctx: Ctx, { door, wide, h }: Room, side: 0 | 1): void {
  const rng = new Rng(7 + side);
  const lw = wide / 2;
  const [x, top] = [door + side * lw, h - LOW - 11];
  steel(ctx, x, top, lw, 6.4, true);
  line(ctx, [[x + 0.8, top + 3.2], [x + lw - 0.8, top + 3.2]], 'rgba(30,30,34,0.6)', 1.6);
  steel(ctx, x, top + 6.4, lw, LOW + 0.4);
  stripes(ctx, x + 0.6, top + 7.2, lw - 1.2, LOW - 1.4, rng);
}

// ───────────────────────────── Afuera ─────────────────────────────

function shell(ctx: Ctx, { kind, w, h, door, wide }: Room): void {
  const rng = new Rng(907);
  const { wall, deep, ink } = COLORS[kind];
  const y = h - TALL;
  const [mx, my, r] = [w / 2, h * 0.44 - TALL, 66];
  flatRoof(ctx, 0, -TALL, w, h, rng, { floor: { tex: 'concreto' }, wall: { tex: 'revoque', color: wall }, kind: 'oficina', keep: [mx, my, r + 34] });
  // Símbolo enorme pintado en la azotea: se reconoce desde lejos.
  const seal = new Path2D();
  seal.arc(mx, my, r, 0, 7);
  cover(ctx, seal, { tex: 'revoque', color: wall }, [30, 12]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(mx, my, r - 6, 0, 7);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.beginPath();
  for (const [rx, ry, rw, rh] of iconRects(kind, mx, my, 92)) ctx.rect(rx - 0.08, ry - 0.08, rw + 0.16, rh + 0.16);
  ctx.fill();
  ctx.save();
  ctx.clip(seal);
  ctx.fillStyle = fillOf(ctx, 'escamas', [44, 90], 0.42);
  ctx.globalAlpha = 0.5;
  ctx.fillRect(mx - r, my - r, r * 2, r * 2);
  ctx.globalAlpha = 0.7;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [12, 50], 1.2);
  ctx.fillRect(mx - r, my - r, r * 2, r * 2);
  ctx.restore();
  for (let i = 0; i < 4; i++) fracture(ctx, mx + rng.range(-50, 50), my + rng.range(-50, 20), rng.range(20, 44), rng, 'rgba(20,16,14,0.34)');
  // Trincheras y alambre en las esquinas de la azotea.
  for (const x of [9, w - 44]) for (let l = 0; l < 2; l++) for (let i = 0; i < 2 - l; i++) bag(ctx, x + i * 17.4 + l * 8.6, y - 15 - l * 5.4, 17, 8.4, rng, l ? 0 : 0.12);
  razor(ctx, 6, -TALL + 4, w - 6, -TALL + 4, 4.4);

  // Fachada pintada del color del refugio, con el zócalo oscuro.
  painted(ctx, 0, y, w, TALL, wall, rng, 1);
  const base = box(0, h - 9, w, 9);
  cover(ctx, base, { tex: 'revoque', color: deep }, [10, 70]);
  tint(ctx, base, 'rgba(18,14,30,0.14)');
  under(ctx, 0, y, w, 6, 0.55);
  grime(ctx, 0, y, w, TALL, rng, 1.2);
  for (const x of [13, 50, w - 72, w - 35]) plate(ctx, x, y + 5.4, 22, 12);
  bullets(ctx, 43, y + 20, 34, 6, rng);
  bullets(ctx, w - 46, y + 17, 42, 7, rng);
  blood(ctx, door + wide + 22, h - 9, 4.4, rng);
  ledge(ctx, -1, y - 3.6, w + 2, 4.6);

  // Vano de la puerta: queda transparente, para que se vean sus hojas y quien pase, con la penumbra de adentro.
  const frame = soft([[door - 6, h], [door - 6, h - ENTRY - 4.6], [door + wide + 6, h - ENTRY - 4.6], [door + wide + 6, h]], [0, 1.6, 1.6, 0]);
  cover(ctx, frame, { tex: 'revoque', color: '#6b7170' }, [3, 40]);
  ctx.fillStyle = fillOf(ctx, 'oxido', [50, 10], 0.7);
  ctx.fill(frame);
  outline(ctx, frame, 1);
  stripes(ctx, door - 4.6, h - ENTRY - 3.6, wide + 9.2, 3, rng, 7);
  ctx.clearRect(door, h - ENTRY, wide, ENTRY + 2);
  fade(ctx, door, h - ENTRY, wide, ENTRY * 0.62, `rgba(${DARK},0.82)`, `rgba(${DARK},0)`);
  tint(ctx, box(door, h - ENTRY, wide, ENTRY), `rgba(${DARK},0.16)`);
  outline(ctx, box(door, h - ENTRY, wide, ENTRY), 1);
  for (const [a, dir] of [[door - 25, -1], [door + wide + 8, 1]]) {
    for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) bag(ctx, a + dir * (i * 17.4 + l * 8.6), h - 9 - l * 5.6, 17, 8.4, rng, (2 - l) * 0.1);
  }
  const long = kind === 'armas' ? 78 : 134;
  for (const x of [w / 2 - long * 0.36, w / 2 + long * 0.36]) line(ctx, [[x, y - 5], [x, y + 1]], '#3b3a3a', 2.4);
  sign(ctx, w / 2 - long / 2, y - 21, long, 18, NAMES[kind], deep, ink, rng, -0.008, 0.5);
  outline(ctx, box(0, y, w, TALL), 1);
  nip(ctx, 0, -TALL, w, h + TALL, 3.4);
}

function leaf(ctx: Ctx, { door, wide, h }: Room, side: 0 | 1): void {
  const rng = new Rng(17 + side);
  const lw = wide / 2;
  const [x, y, tall] = [door + side * lw, h - ENTRY - 3, ENTRY + 0.4];
  steel(ctx, x, y, lw, tall);
  for (const u of [lw * 0.34, lw * 0.67]) {
    line(ctx, [[x + u, y + 1], [x + u, y + tall - 1]], 'rgba(16,14,18,0.6)', 1.1);
    line(ctx, [[x + u + 0.9, y + 1], [x + u + 0.9, y + tall - 1]], 'rgba(220,216,204,0.3)', 0.6);
  }
  stripes(ctx, x + 0.6, y + 11.4, lw - 1.2, 5, rng);
  ctx.fillStyle = '#c4c0b2';
  ctx.beginPath();
  for (const u of [3, lw - 3]) for (const v of [7, 19.6]) { ctx.moveTo(x + u + 0.8, y + v); ctx.arc(x + u, y + v, 0.8, 0, 7); }
  ctx.fill();
  const grip = slab(side === 0 ? x + lw - 6.4 : x + 3.4, y + 17.6, 3, 5, 0.8);
  tint(ctx, grip, '#2a2a2c');
  fade(ctx, x, y + tall - 6, lw, 6, 'rgba(60,34,20,0.5)', 'rgba(60,34,20,0)', 'up');
  outline(ctx, box(x, y, lw, tall), 1);
}

export const BRICK: Painter = { floor, back, front, stump, shell, leaf };
