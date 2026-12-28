/**
 * Obra de la ciudad realista: muros con su material, mugre, balazos, hollín, ventanas, puertas, cortinas metálicas y techos.
 * La luz es la de siempre, arriba a la derecha, pero dura: lo de arriba al sol y las fachadas a media sombra.
 */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import { mix } from '../color';
import { blockText } from '../font';
import { pill, smooth } from '../shapes';
import { fillOf, type TextureId } from './textures';

type Ctx = CanvasRenderingContext2D;
type P = readonly [x: number, y: number];

/** Contorno fino: separa cada volumen sin parecer dibujo animado. */
const LINE = 'rgba(22,16,13,0.88)';

/** De qué está hecha una superficie. Con `color`, el material la tiñe; sin él, trae el suyo. */
export interface Matter { tex: TextureId; color?: string; size?: number; turn?: boolean }

export function area(points: readonly P[], path = new Path2D()): Path2D {
  points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  return path;
}
export const box = (x: number, y: number, w: number, h: number): Path2D => {
  const p = new Path2D();
  p.rect(x, y, w, h);
  return p;
};

/** Rectángulo de puntas suaves. `r`: todas iguales, o arriba a la izquierda, arriba a la derecha, abajo a la derecha y abajo a la izquierda. */
export const slab = (x: number, y: number, w: number, h: number, r: number | number[] = Math.min(1.6, 0.22 * Math.min(w, h))): Path2D => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
};
/** Polígono de puntas suaves: todas iguales o cada una por su cuenta. */
export const soft = (points: readonly P[], r: number | readonly number[]): Path2D => {
  const p = new Path2D();
  smooth(p, points.flat(), r);
  return p;
};

/**
 * Redondea por fuera una construcción ya pintada: borra sus puntas y les devuelve el contorno. `which`: solo algunas, en el mismo orden
 * que en `slab`. No sirve donde haya algo detrás, porque también lo borra.
 */
export function nip(ctx: Ctx, x: number, y: number, w: number, h: number, r = 4, which: readonly (0 | 1)[] = [1, 1, 1, 1]): void {
  [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]].forEach(([cx, cy, sx, sy], i) => {
    if (!which[i]) return;
    const curve = (): void => {
      ctx.lineTo(cx + sx * r, cy);
      ctx.arcTo(cx, cy, cx, cy + sy * r, r);
    };
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(cx - sx * 3, cy - sy * 3);
    ctx.lineTo(cx + sx * r, cy - sy * 3);
    curve();
    ctx.lineTo(cx - sx * 3, cy + sy * r);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(cx + sx * r, cy);
    curve();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  });
}

/** Llena una forma con un material. */
export function cover(ctx: Ctx, path: Path2D, m: Matter, at: P = [0, 0]): void {
  if (!m.color) {
    ctx.fillStyle = fillOf(ctx, m.tex, at, m.size, m.turn);
    ctx.fill(path);
    return;
  }
  ctx.fillStyle = m.color;
  ctx.fill(path);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, m.tex, at, m.size, m.turn);
  ctx.fill(path);
  ctx.restore();
}

/** Oscurece o aclara una forma. */
export function tint(ctx: Ctx, path: Path2D, color: string): void {
  ctx.fillStyle = color;
  ctx.fill(path);
}

export function outline(ctx: Ctx, path: Path2D, width = 0.9, color = LINE): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke(path);
}

/** Degradado recto que se apaga: para sombras de alero, zócalos sucios y brillos. Con `shape`, llena esa forma. */
export function fade(ctx: Ctx, x: number, y: number, w: number, h: number, from: string, to: string, dir: 'down' | 'up' | 'left' | 'right' = 'down', shape?: Path2D): void {
  const g = dir === 'down' ? ctx.createLinearGradient(0, y, 0, y + h) : dir === 'up' ? ctx.createLinearGradient(0, y + h, 0, y)
    : dir === 'right' ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(x + w, 0, x, 0);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  ctx.fillStyle = g;
  if (shape) ctx.fill(shape);
  else ctx.fillRect(x, y, w, h);
}

export function glow(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, clear: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, color);
  g.addColorStop(1, clear);
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

export const line = (ctx: Ctx, points: readonly P[], color: string, width: number): void => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
};

// ───────────────────────────── Desgaste ─────────────────────────────

/** Mugre de una pared: nubes, chorreones desde arriba y zócalo salpicado. */
export function grime(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng, force = 1): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = Math.min(1, 0.85 * force);
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)]);
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  for (let i = Math.round((w / 9) * force); i > 0; i--) {
    const [dx, dw, dh] = [x + rng.range(0, w), rng.range(0.7, 3), h * rng.range(0.16, 0.7)];
    fade(ctx, dx, y, dw, dh, `rgba(30,22,16,${rng.range(0.08, 0.26).toFixed(2)})`, 'rgba(30,22,16,0)');
  }
  fade(ctx, x, y + h - Math.min(13, h * 0.3), w, Math.min(13, h * 0.3), 'rgba(44,32,22,0.42)', 'rgba(44,32,22,0)', 'up');
  ctx.restore();
}

/** Sombra de lo que sobresale arriba: alero, balcón o losa. */
export const under = (ctx: Ctx, x: number, y: number, w: number, depth = 6, force = 0.5): void => fade(ctx, x, y, w, depth, `rgba(12,9,12,${force})`, 'rgba(12,9,12,0)');

/** Ráfaga: agujeros en fila irregular, con el borde picado. */
export function bullets(ctx: Ctx, x: number, y: number, spread: number, count: number, rng: Rng): void {
  const slope = rng.range(-0.35, 0.35);
  for (let i = 0; i < count; i++) {
    const px = x + (i / Math.max(1, count - 1) - 0.5) * spread + rng.range(-1.6, 1.6);
    const py = y + (px - x) * slope + rng.range(-2.6, 2.6);
    const r = rng.range(0.7, 1.25);
    ctx.fillStyle = 'rgba(176,166,152,0.75)';
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU;
      ctx.lineTo(px + Math.cos(a) * r * rng.range(1.3, 2.5), py + Math.sin(a) * r * rng.range(1.2, 2.2));
    }
    ctx.fill();
    ctx.fillStyle = '#15100e';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
  }
}

/** Hollín que sube desde un hueco por donde salió fuego. */
export function soot(ctx: Ctx, x: number, y: number, w: number, h: number, force = 0.85): void {
  for (const [k, a] of [[1.5, 0.45], [1.05, 0.7], [0.7, 0.8]] as const) glow(ctx, x, y - h * 0.3 * k, w * k, h * k, `rgba(10,8,8,${(a * force).toFixed(2)})`, 'rgba(10,8,8,0)');
}

/** Grieta quebrada que baja. */
export function fracture(ctx: Ctx, x: number, y: number, length: number, rng: Rng, color = 'rgba(24,16,12,0.6)'): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let [px, py] = [x, y];
  for (let d = 0; d < length; d += 4) {
    px += rng.range(-3, 3);
    py += rng.range(2, 5);
    ctx.lineTo(px, py);
    if (rng.chance(0.24)) {
      ctx.lineTo(px + rng.range(-6, 6), py + rng.range(1, 5));
      ctx.moveTo(px, py);
    }
  }
  ctx.stroke();
}

/** Sangre seca, casi parda: una mancha y sus salpicaduras. */
export function blood(ctx: Ctx, x: number, y: number, r: number, rng: Rng): void {
  ctx.fillStyle = `rgba(${74 + rng.int(18)},20,16,${rng.range(0.5, 0.72).toFixed(2)})`;
  ctx.beginPath();
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * TAU;
    const d = r * rng.range(0.6, 1.12);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8);
  }
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = rng.range(0, TAU);
    const d = r * rng.range(1, 2.3);
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, rng.range(0.4, 1.7), rng.range(0.4, 1.1), a, 0, TAU);
    ctx.fill();
  }
}

// ───────────────────────────── Vanos ─────────────────────────────

export type PaneState = 'sana' | 'rota' | 'tablas' | 'quemada' | 'cortina';

/** Ventana de lámina con su alféizar. `bars` le pone reja. */
export function pane(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng, look: { frame?: string; bars?: string | null; state?: PaneState; sill?: boolean } = {}): void {
  const { frame = '#8f8c84', state = rng.chance(0.42) ? 'rota' : 'sana', sill = true } = look;
  const r = Math.min(1.7, h * 0.18);
  if (state === 'quemada') soot(ctx, x + w / 2, y + h * 0.3, w * 0.95, h * 1.5);
  ctx.fillStyle = 'rgba(14,10,10,0.55)';
  pill(ctx, x - 0.9, y - 1.3, w + 1.8, h + 1.6, r + 0.8);
  ctx.fillStyle = state === 'quemada' ? '#1b1614' : frame;
  pill(ctx, x - 0.4, y - 0.6, w + 0.8, h + 0.9, r + 0.4);
  const [gx, gy, gw, gh] = [x + 0.8, y + 0.6, w - 1.6, h - 1.3];
  const glass = slab(gx, gy, gw, gh, r);
  ctx.fillStyle = state === 'rota' || state === 'quemada' ? '#100d0e' : '#26323a';
  ctx.fill(glass);
  if (state === 'sana' || state === 'cortina') {
    fade(ctx, gx, gy, gw, gh, 'rgba(132,156,166,0.55)', 'rgba(60,76,86,0.05)', 'down', glass);
    ctx.save();
    if (state === 'cortina') {
      ctx.fillStyle = 'rgba(176,164,142,0.72)';
      pill(ctx, gx, gy, gw * rng.range(0.4, 0.9), gh, [r, 0, 0, r]);
    }
    ctx.fillStyle = 'rgba(220,234,238,0.24)';
    ctx.beginPath();
    ctx.moveTo(gx + gw * 0.55, gy);
    ctx.lineTo(gx + gw * 0.8, gy);
    ctx.lineTo(gx + gw * 0.4, gy + gh);
    ctx.lineTo(gx + gw * 0.15, gy + gh);
    ctx.fill();
    ctx.restore();
  }
  if (state === 'rota') {
    // Astillas que quedan en el marco.
    ctx.fillStyle = 'rgba(134,160,170,0.72)';
    for (let i = 0; i < 5; i++) {
      const side = rng.int(4);
      const t = rng.range(0.05, 0.8);
      const s = rng.range(0.16, 0.42);
      ctx.beginPath();
      if (side === 0) { ctx.moveTo(gx + gw * t, gy); ctx.lineTo(gx + gw * Math.min(1, t + 0.3), gy); ctx.lineTo(gx + gw * (t + 0.1), gy + gh * s); }
      else if (side === 1) { ctx.moveTo(gx + gw * t, gy + gh); ctx.lineTo(gx + gw * Math.min(1, t + 0.34), gy + gh); ctx.lineTo(gx + gw * (t + 0.14), gy + gh * (1 - s)); }
      else if (side === 2) { ctx.moveTo(gx, gy + gh * t); ctx.lineTo(gx, gy + gh * Math.min(1, t + 0.4)); ctx.lineTo(gx + gw * s, gy + gh * (t + 0.12)); }
      else { ctx.moveTo(gx + gw, gy + gh * t); ctx.lineTo(gx + gw, gy + gh * Math.min(1, t + 0.4)); ctx.lineTo(gx + gw * (1 - s), gy + gh * (t + 0.16)); }
      ctx.fill();
    }
  }
  if (state !== 'quemada') {
    ctx.fillStyle = frame;
    ctx.fillRect(gx + gw / 2 - 0.35, gy, 0.7, gh);
  }
  if (state === 'tablas') {
    for (const v of [0.12, 0.42, 0.72]) {
      ctx.save();
      ctx.translate(x + w / 2, y + h * (v + 0.1));
      ctx.rotate(rng.range(-0.16, 0.16));
      const p = slab(-w / 2 - 1.6, -1.5, w + 3.2, 3, 0.9);
      cover(ctx, p, { tex: 'madera' }, [rng.range(0, 90), rng.range(0, 90)]);
      outline(ctx, p, 0.5);
      ctx.restore();
    }
  }
  if (look.bars) {
    ctx.strokeStyle = look.bars;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let bx = x + 1.6; bx < x + w - 0.6; bx += 2.1) { ctx.moveTo(bx, y - 0.4); ctx.lineTo(bx, y + h + 0.4); }
    for (const v of [0.06, 0.5, 0.94]) { ctx.moveTo(x - 0.4, y + h * v); ctx.lineTo(x + w + 0.4, y + h * v); }
    ctx.stroke();
  }
  if (sill) {
    ctx.fillStyle = '#a49b8c';
    pill(ctx, x - 1.2, y + h + 0.2, w + 2.4, 1.5, 0.6);
    ctx.fillStyle = 'rgba(14,10,10,0.42)';
    ctx.fillRect(x - 1.2, y + h + 1.7, w + 2.4, 1.1);
  }
}

/** Puerta metálica de una o dos hojas, abollada. */
export function gate(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, rng: Rng, open = false): void {
  const r = Math.min(2, w * 0.16);
  ctx.fillStyle = 'rgba(12,9,9,0.7)';
  pill(ctx, x - 0.9, y - 1.1, w + 1.8, h + 1.1, [r + 0.7, r + 0.7, 0, 0]);
  if (open) {
    ctx.fillStyle = '#0d0a0a';
    pill(ctx, x, y, w, h, [r, r, 0, 0]);
    const leaf = soft([[x, y], [x + w * 0.34, y + 1.4], [x + w * 0.34, y + h + 1.6], [x, y + h]], [r, 0.8, 0.8, 0]);
    cover(ctx, leaf, { tex: 'revoque', color });
    outline(ctx, leaf, 0.6);
    return;
  }
  const p = slab(x, y, w, h, [r, r, 0, 0]);
  cover(ctx, p, { tex: 'revoque', color }, [rng.range(0, 90), rng.range(0, 90)]);
  const leaves = w > 13 ? 2 : 1;
  for (let i = 0; i < leaves; i++) {
    const lx = x + (i * w) / leaves;
    const lw = w / leaves;
    for (const [v, k] of [[0.08, 0.34], [0.5, 0.42]] as const) {
      ctx.strokeStyle = 'rgba(10,8,8,0.42)';
      ctx.lineWidth = 0.55;
      ctx.stroke(slab(lx + lw * 0.16, y + h * v, lw * 0.68, h * k, 0.9));
      ctx.strokeStyle = 'rgba(255,244,220,0.2)';
      ctx.stroke(slab(lx + lw * 0.16 + 0.5, y + h * v + 0.5, lw * 0.68, h * k, 0.9));
    }
    if (i > 0) line(ctx, [[lx, y], [lx, y + h]], 'rgba(10,8,8,0.8)', 0.7);
  }
  ctx.fillStyle = '#c9bd97';
  pill(ctx, x + w * (leaves > 1 ? 0.56 : 0.78), y + h * 0.52, 0.9, 2, 0.45);
  fade(ctx, x, y, w, 4, 'rgba(10,8,8,0.5)', 'rgba(10,8,8,0)', 'down', p);
  fade(ctx, x, y + h - 5, w, 5, 'rgba(60,34,20,0.5)', 'rgba(60,34,20,0)', 'up');
}

/** Cortina metálica de un local: cerrada, a medio subir o reventada. */
export function shutter(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, rng: Rng, up = 0): void {
  ctx.fillStyle = 'rgba(12,9,9,0.75)';
  pill(ctx, x - 1, y - 1.4, w + 2, h + 1.4, [1.8, 1.8, 0, 0]);
  ctx.fillStyle = '#0e0b0b';
  ctx.fillRect(x, y, w, h);
  const shown = h * (1 - up);
  const p = box(x, y, w, shown);
  cover(ctx, p, { tex: 'revoque', color }, [rng.range(0, 90), rng.range(0, 90)]);
  ctx.fillStyle = 'rgba(10,8,8,0.34)';
  for (let k = y + 1.6; k < y + shown; k += 1.9) ctx.fillRect(x, k, w, 0.7);
  ctx.fillStyle = 'rgba(255,250,235,0.14)';
  for (let k = y + 0.7; k < y + shown; k += 1.9) ctx.fillRect(x, k, w, 0.5);
  ctx.save();
  ctx.clip(p);
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'oxido', [rng.range(0, 128), rng.range(0, 128)]);
  ctx.fillRect(x, y + shown * 0.45, w, shown * 0.55);
  ctx.restore();
  ctx.fillStyle = '#5c5850';
  pill(ctx, x - 0.6, y - 2.8, w + 1.2, 2.6, 1.2);
  ctx.fillStyle = 'rgba(255,250,235,0.22)';
  pill(ctx, x + 0.2, y - 2.7, w - 0.4, 0.7, 0.35);
  if (up > 0) {
    ctx.fillStyle = '#6d6860';
    ctx.fillRect(x, y + shown - 1, w, 1.4);
  }
}

/** Letrero pintado sobre lata o tabla, con la pintura cansada. */
export function sign(ctx: Ctx, x: number, y: number, w: number, h: number, text: string, back: string, ink: string, rng: Rng, tilt = 0, wear = 0.72): void {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(tilt);
  const p = slab(-w / 2, -h / 2, w, h, Math.min(2.6, h * 0.24));
  ctx.save();
  ctx.translate(-1.3, 1.7);
  tint(ctx, p, 'rgba(10,8,8,0.45)');
  ctx.restore();
  cover(ctx, p, { tex: 'revoque', color: back }, [rng.range(0, 90), rng.range(0, 90)]);
  blockText(ctx, text, 0, h * 0.29, h * 0.66, { align: 'center', color: ink, maxWidth: w - 4 });
  ctx.save();
  ctx.clip(p);
  ctx.globalAlpha = wear;
  ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], 0.6);
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  outline(ctx, p, 0.7);
  ctx.restore();
}

// ───────────────────────────── Techos ─────────────────────────────

/** Techo de lámina con óxido, traslapos y lo que le ponen encima para que no se vuele. */
export function tin(ctx: Ctx, path: Path2D, [x, y, w, h]: readonly [number, number, number, number], rng: Rng, look: { color?: string; rust?: number; load?: boolean; size?: number } = {}): void {
  const at: P = [rng.range(0, 128), rng.range(0, 128)];
  cover(ctx, path, { tex: 'zinc', color: look.color, size: look.size }, at);
  ctx.save();
  ctx.clip(path);
  ctx.globalAlpha = look.rust ?? rng.range(0.35, 0.95);
  ctx.fillStyle = fillOf(ctx, 'oxido', [rng.range(0, 128), rng.range(0, 128)], rng.range(0.7, 1.1));
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.globalAlpha = 1;
  // Una lámina remendada de otro tono.
  if (rng.chance(0.5)) {
    const [px, pw] = [x + rng.range(0, w * 0.7), rng.range(12, 22)];
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(206,204,196,0.3)' : 'rgba(40,34,30,0.26)';
    ctx.fillRect(px, y, pw, h);
  }
  fade(ctx, x, y, w, h, 'rgba(255,244,222,0.16)', 'rgba(16,12,16,0.2)');
  ctx.restore();
  if (look.load !== false) {
    for (let i = Math.round(w / 34); i > 0; i--) {
      const [px, py] = [x + rng.range(5, w - 5), y + rng.range(5, Math.max(6, h - 4))];
      if (rng.chance(0.3)) tire(ctx, px, py, rng.range(4, 5.2));
      else stone(ctx, px, py, rng.range(1.6, 3), rng);
    }
  }
}

/** Pedazo de muro: bloque quebrado, con su cara al sol y su canto a la sombra. */
export function chunk(ctx: Ctx, x: number, y: number, r: number, rng: Rng, color: string): void {
  const turn = rng.range(0, TAU);
  const n = 4 + rng.int(2);
  const pts = Array.from({ length: n }, (_, k): P => {
    const a = turn + (k / n) * TAU + rng.range(-0.3, 0.3);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72];
  });
  const low = r * 0.55;
  const bend = r * 0.34;
  ctx.fillStyle = 'rgba(12,10,14,0.45)';
  ctx.fill(soft(pts.map(([a, b]): P => [a - low * 0.9, b + low * 1.1]), bend));
  ctx.fillStyle = mix(color, '#17110f', 0.52);
  for (let d = low; d > 0; d -= 0.8) ctx.fill(soft(pts.map(([a, b]): P => [a, b + d]), bend));
  const top = soft(pts, bend);
  ctx.fillStyle = mix(color, rng.chance(0.5) ? '#fff0d4' : '#241c16', rng.range(0, 0.2));
  ctx.fill(top);
  outline(ctx, top, 0.45, 'rgba(22,16,13,0.6)');
}

export function stone(ctx: Ctx, x: number, y: number, r: number, rng: Rng, color = '#8f8577'): void {
  ctx.fillStyle = 'rgba(12,9,10,0.42)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.6, y + r * 0.5, r * 1.1, r * 0.66, 0, 0, TAU);
  ctx.fill();
  const pts = Array.from({ length: 7 }, (_, k): P => {
    const a = (k / 7) * TAU;
    const d = r * rng.range(0.8, 1.14);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.78 - r * 0.2];
  });
  ctx.fillStyle = mix(color, '#241c16', rng.range(0, 0.4));
  ctx.fill(soft(pts, r));
  ctx.fillStyle = 'rgba(255,246,226,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.24, y - r * 0.5, r * 0.5, r * 0.3, 0, 0, TAU);
  ctx.fill();
}

/** Llanta tirada, vista desde arriba. */
export function tire(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = 'rgba(12,9,10,0.45)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y + r * 0.32, r * 1.08, r * 0.84, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#211f20';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.8, 0, 0, TAU);
  ctx.ellipse(x, y, r * 0.48, r * 0.38, 0, 0, TAU, true);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,146,140,0.4)';
  ctx.lineWidth = r * 0.12;
  ctx.beginPath();
  ctx.ellipse(x, y - r * 0.04, r * 0.76, r * 0.6, 0, -2.4, 0.5);
  ctx.stroke();
}

/** Tanque de agua plástico, negro o azul, con su tapa. */
export function cistern(ctx: Ctx, x: number, y: number, r: number, tall: number, color: string): void {
  const squash = 0.62;
  ctx.fillStyle = 'rgba(12,9,10,0.42)';
  ctx.beginPath();
  ctx.ellipse(x - tall * 0.4, y + tall * 0.24, r * 1.2, r * squash * 1.1, -0.4, 0, TAU);
  ctx.fill();
  const body = new Path2D();
  body.moveTo(x - r, y - tall);
  body.lineTo(x - r * 0.9, y);
  body.ellipse(x, y, r * 0.9, r * 0.9 * squash, 0, Math.PI, 0, true);
  body.lineTo(x + r, y - tall);
  body.closePath();
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, mix(color, '#000000', 0.5));
  g.addColorStop(0.62, color);
  g.addColorStop(0.82, mix(color, '#ffffff', 0.34));
  g.addColorStop(1, mix(color, '#000000', 0.2));
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 0.7;
  for (const k of [0.3, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(x, y - tall * k, r * 0.95, r * 0.95 * squash, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  outline(ctx, body, 0.7);
  const lid = new Path2D();
  lid.ellipse(x, y - tall, r, r * squash, 0, 0, TAU);
  ctx.fillStyle = mix(color, '#ffffff', 0.16);
  ctx.fill(lid);
  outline(ctx, lid, 0.7);
  ctx.fillStyle = mix(color, '#000000', 0.3);
  ctx.beginPath();
  ctx.ellipse(x, y - tall - 1.4, r * 0.42, r * 0.42 * squash, 0, 0, TAU);
  ctx.fill();
}

/** Varillas de una columna sin terminar: la casa espera otro piso. */
export function rebar(ctx: Ctx, x: number, y: number, tall: number, rng: Rng): void {
  const stub = slab(x - 2, y - 3.4, 4, 3.6, 0.9);
  ctx.fillStyle = '#99907f';
  ctx.fill(stub);
  outline(ctx, stub, 0.5);
  for (const dx of [-1.4, -0.4, 0.6, 1.5]) line(ctx, [[x + dx, y - 3], [x + dx + rng.range(-0.6, 0.6), y - 3 - tall * rng.range(0.7, 1)]], rng.chance(0.5) ? '#6e4029' : '#4d3327', 0.6);
}
