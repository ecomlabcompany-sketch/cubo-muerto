/** Arte de los menús: fondo de cartón, logo de cubos y calavera cúbica. */
import { BONE, INK, KRAFT, RED } from '../config/palette';
import { TAU } from '../core/math';
import { Rng } from '../core/rng';
import { makeCanvas, type Screen, VIEW_H, VIEW_W } from '../core/screen';
import { alpha, shade } from '../render/color';
import { letterShape } from '../render/font';

let backdrop: { key: string; image: HTMLCanvasElement } | null = null;

/** Tapa de una caja de cartón vista de cerca, con sellos rojos muy tenues. Llena la pantalla; el origen está en la caja de los menús. */
export function paintBackdrop(ctx: CanvasRenderingContext2D, screen: Screen): void {
  const { scale, w, h, left, top } = screen;
  const key = `${w}x${h}@${scale}`;
  if (backdrop?.key !== key) {
    const [image, c] = makeCanvas(screen.canvas.width, screen.canvas.height);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    drawCardboard(c, w, h, left, top);
    backdrop = { key, image };
  }
  ctx.drawImage(backdrop.image, -left, -top, w, h);
}

/** Sellos: x, y, tamaño y giro. Los cinco primeros van en la caja de los menús; los demás solo asoman si sobra espacio alrededor. */
const STAMPS: readonly (readonly [x: number, y: number, size: number, turn: number])[] = [
  [92, 392, 74, -0.2], [560, 96, 66, 0.24], [330, 306, 104, -0.08], [604, 402, 52, 0.4], [28, 120, 50, 0.3],
  [-96, 250, 92, 0.16], [-160, 70, 54, -0.3], [-150, 420, 58, 0.1], [748, 250, 96, -0.18], [800, 90, 56, 0.22], [796, 420, 62, -0.32],
  [-290, 210, 84, -0.14], [-380, 390, 60, 0.26], [930, 230, 88, 0.12], [1020, 60, 58, -0.24],
  [150, -110, 84, 0.18], [470, -170, 66, -0.22], [500, 600, 88, -0.12], [170, 660, 62, 0.28],
];

function drawCardboard(c: CanvasRenderingContext2D, w: number, h: number, left: number, top: number): void {
  const rng = new Rng(91);
  c.fillStyle = KRAFT.top;
  c.fillRect(0, 0, w, h);
  // La misma cantidad de fibras por superficie, sea cual sea el tamaño.
  const fibers = Math.round((5200 * w * h) / (VIEW_W * VIEW_H));
  for (let i = 0; i < fibers; i++) {
    c.fillStyle = rng.chance(0.5) ? 'rgba(255,238,205,0.13)' : 'rgba(80,46,18,0.12)';
    c.fillRect(rng.range(-10, w), rng.range(0, h), rng.range(2, 16), rng.range(0.4, 0.9));
  }
  // Ondas interiores del cartón, apenas visibles.
  c.fillStyle = 'rgba(70,40,14,0.045)';
  for (let x = 0; x < w; x += 9) c.fillRect(x, 0, 4, h);

  // Calaveras en tinta roja casi borrada.
  c.fillStyle = alpha(RED, 0.085);
  for (const [x, y, s, a] of STAMPS) {
    c.save();
    c.translate(left + x, top + y);
    c.rotate(a);
    cubeSkull(c, s);
    c.restore();
  }

  // Cinta de embalar en la orilla superior e inferior.
  for (const y of [-6, h - 12]) {
    c.fillStyle = 'rgba(236,212,160,0.62)';
    c.fillRect(0, y, w, 18);
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.fillRect(0, y + 2, w, 1.2);
    c.fillStyle = 'rgba(90,54,20,0.2)';
    c.fillRect(0, y + 17, w, 1.4);
  }
  // La luz se estira con la pantalla: las orillas oscuras quedan siempre en las orillas.
  c.scale(w / VIEW_W, h / VIEW_H);
  const light = c.createRadialGradient(VIEW_W * 0.48, VIEW_H * 0.36, 90, VIEW_W / 2, VIEW_H / 2, 430);
  light.addColorStop(0, 'rgba(255,232,186,0.24)');
  light.addColorStop(0.5, 'rgba(90,50,20,0)');
  light.addColorStop(1, 'rgba(36,18,6,0.62)');
  c.fillStyle = light;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
}

/** Silueta de calavera cuadrada con ojos en equis, centrada en el origen. Usa el color actual. */
export function cubeSkull(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 10;
  c.beginPath();
  c.roundRect(-5 * u, -5.4 * u, 10 * u, 7.6 * u, 0.9 * u);
  c.rect(-3.1 * u, 2.2 * u, 6.2 * u, 2.9 * u);
  // Los huecos se recortan con el sentido contrario del trazo.
  const hole = (x: number, y: number, w: number, h: number): void => {
    c.moveTo(x * u, y * u);
    c.lineTo(x * u, (y + h) * u);
    c.lineTo((x + w) * u, (y + h) * u);
    c.lineTo((x + w) * u, y * u);
    c.closePath();
  };
  for (const cx of [-2.4, 2.4]) {
    const r = 1.35;
    const t = 0.52;
    const p: [number, number][] = [
      [0, -t], [r - t, -r], [r, -r + t], [t, 0], [r, r - t], [r - t, r], [0, t], [-r + t, r], [-r, r - t], [-t, 0], [-r, -r + t], [-r + t, -r],
    ];
    p.reverse().forEach(([x, y], i) => {
      if (i === 0) c.moveTo((cx + x) * u, (-1.7 + y) * u);
      else c.lineTo((cx + x) * u, (-1.7 + y) * u);
    });
    c.closePath();
  }
  hole(-0.45, 0.1, 0.9, 1.1);
  for (const x of [-1.95, -0.3, 1.35]) hole(x, 3.2, 0.6, 1.9);
  c.fill('nonzero');
}

/** Mancha de pintura roja con goterones, para el logo. */
function splatter(c: CanvasRenderingContext2D, rng: Rng, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const k = r * rng.range(0.6, 1.15);
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * 0.8);
  }
  c.closePath();
  c.fill();
  for (let i = 0; i < 6; i++) {
    const a = rng.next() * TAU;
    const d = r * rng.range(1.2, 2.3);
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * rng.range(0.08, 0.24), 0, TAU);
    c.fill();
  }
}

/** Logo: cada letra es un cubo de juguete; las dos «O» son caras con ojos en equis. */
export function drawLogo(ctx: CanvasRenderingContext2D, cx: number, y: number, size: number, time: number): void {
  const rows = ['CUBO', 'MUERTO'];
  const gap = size * 0.07;
  rows.forEach((word, row) => {
    const width = word.length * size + (word.length - 1) * gap;
    [...word].forEach((char, i) => {
      const seed = row * 10 + i;
      const rng = new Rng(seed * 97 + 5);
      const x = cx - width / 2 + i * (size + gap) + size / 2;
      const sway = Math.sin(time * 1.1 + seed * 1.7) * 0.012;
      ctx.save();
      ctx.translate(x, y + row * size * 1.36 + size + rng.range(-2, 2));
      ctx.rotate(rng.range(-0.055, 0.055) + sway);
      letterCube(ctx, char, size, seed, rng);
      ctx.restore();
    });
  });
}

function letterCube(ctx: CanvasRenderingContext2D, char: string, s: number, seed: number, rng: Rng): void {
  const depth = s * 0.3;
  const wood = seed % 3 === 0 ? '#f3e8cf' : seed % 3 === 1 ? '#e9dab8' : '#f0e2c2';
  // El origen está en el centro de la base de la cara frontal.
  ctx.fillStyle = 'rgba(40,20,6,0.42)';
  ctx.beginPath();
  ctx.moveTo(-s / 2 - depth * 0.7, depth * 0.55);
  ctx.lineTo(s / 2 - depth * 0.7, depth * 0.55);
  ctx.lineTo(s / 2, 0);
  ctx.lineTo(-s / 2, -s * 0.6);
  ctx.lineTo(-s / 2 - depth * 0.7, -s * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = s * 0.075;
  ctx.beginPath();
  ctx.rect(-s / 2, -s - depth, s, s + depth);
  ctx.stroke();
  ctx.fillStyle = shade(wood, 1.12);
  ctx.fillRect(-s / 2, -s - depth, s, depth);
  ctx.fillStyle = shade(wood, 0.93);
  ctx.fillRect(-s / 2, -s, s, s);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-s / 2, -s - depth, s, s + depth);
  ctx.clip();
  // Veta y marco.
  ctx.fillStyle = 'rgba(120,80,34,0.10)';
  for (let i = 0; i < 7; i++) ctx.fillRect(-s / 2, -s + rng.range(0, s), s, rng.range(0.5, 1.4));
  ctx.strokeStyle = 'rgba(27,23,20,0.28)';
  ctx.lineWidth = s * 0.028;
  ctx.strokeRect(-s * 0.42, -s * 0.92, s * 0.84, s * 0.84);

  const face = (offset: number, color: string): void => {
    ctx.save();
    ctx.translate(offset, -s / 2 + offset);
    ctx.fillStyle = ctx.strokeStyle = color;
    if (char === 'O') deadFace(ctx, s * 0.62);
    else {
      const g = letterShape(char)!;
      const k = (s * 0.66) / 10;
      ctx.scale(k, k);
      ctx.translate(-g.width / 2, -5);
      ctx.fill(g.path);
    }
    ctx.restore();
  };
  face(-s * 0.028, 'rgba(255,255,255,0.55)');
  face(0, seed === 0 || seed === 12 ? RED : INK);

  // Pintura roja: chorrea desde arriba en unos cubos y salpica en otros.
  ctx.fillStyle = '#b3141b';
  if (seed % 2 === 0) {
    const from = rng.range(-0.46, -0.1) * s;
    ctx.beginPath();
    ctx.moveTo(from, -s - depth);
    let x = from;
    for (let i = 0; i < 4; i++) {
      const w = s * rng.range(0.07, 0.13);
      const drop = -s + s * rng.range(0.08, 0.62);
      ctx.lineTo(x, drop);
      ctx.arc(x + w / 2, drop, w / 2, Math.PI, 0, true);
      x += w;
      ctx.lineTo(x, -s + s * 0.05);
      x += s * 0.035;
      ctx.lineTo(x, -s + s * 0.05);
    }
    ctx.lineTo(x, -s - depth);
    ctx.closePath();
    ctx.fill();
  } else splatter(ctx, rng, rng.range(-0.36, 0.36) * s, rng.range(-0.86, -0.2) * s, s * rng.range(0.1, 0.17));
  ctx.restore();

  ctx.strokeStyle = 'rgba(27,23,20,0.8)';
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s);
  ctx.lineTo(s / 2, -s);
  ctx.stroke();
}

/** Una «O» que también es una cara muerta: marco cuadrado, ojos en equis y boca recta. */
function deadFace(ctx: CanvasRenderingContext2D, size: number): void {
  const u = size / 10;
  ctx.lineWidth = u * 1.9;
  ctx.lineJoin = 'miter';
  ctx.strokeRect(-4.4 * u, -4.4 * u, 8.8 * u, 8.8 * u);
  ctx.lineWidth = u * 0.95;
  for (const x of [-1.75, 1.75]) {
    ctx.beginPath();
    ctx.moveTo((x - 0.95) * u, -1.9 * u);
    ctx.lineTo((x + 0.95) * u, 0);
    ctx.moveTo((x + 0.95) * u, -1.9 * u);
    ctx.lineTo((x - 0.95) * u, 0);
    ctx.stroke();
  }
  ctx.fillRect(-2 * u, 1.4 * u, 4 * u, 0.9 * u);
}

/** Pedazo de tapete de corte, para exhibir figuras encima. */
export function matPatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = '#33756a', step = 17.5): void {
  ctx.save();
  ctx.fillStyle = 'rgba(40,20,6,0.4)';
  ctx.fillRect(x - 4, y + 4, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(226,244,214,0.16)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = step; i < w; i += step) {
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i, y + h);
  }
  for (let i = step; i < h; i += step) {
    ctx.moveTo(x, y + i);
    ctx.lineTo(x + w, y + i);
  }
  ctx.stroke();
  const g = ctx.createRadialGradient(x + w / 2, y + h * 0.45, Math.min(w, h) * 0.2, x + w / 2, y + h / 2, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(255,220,160,0.16)');
  g.addColorStop(1, 'rgba(6,8,12,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = alpha(BONE, 0.7);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
}
