/** Lo que va pintado o tirado en el suelo y no estorba: canchas, papeles, pétalos, sangre, hollín y puestos de parqueo. */
import { CELL } from '../../config/balance';
import { BONE, INK } from '../../config/palette';
import { TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import type { GameMap } from '../../world/map';
import { infoOf, type Piece } from '../../world/pieces';
import { mix } from '../color';
import { pill } from '../shapes';
import { cancha, escalera, umbral } from './apartments';
import { combate, frenada, hollin } from './clutter';
import { paper } from './colors';
import { compras } from './market';
import { aspa, helipuerto, surco } from './park';

export interface FlatSpot {
  p: Piece;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Cuánto puede salirse de su lugar. */
  reach: number;
}

type FlatPainter = (ctx: CanvasRenderingContext2D, w: number, h: number, o: Readonly<Record<string, string>>, rng: Rng) => void;

/**
 * Semilla de una pieza: sale de su nombre, sus medidas y sus datos, nunca de su lugar. El dato `semilla` la deja fija: así se le
 * cambia el color o el letrero sin que se muevan los adornos.
 */
export function seedOf(p: Piece): number {
  if (p.o.semilla !== undefined) return Number(p.o.semilla) | 0;
  const text = `${p.kind}|${p.w}x${p.h}|${Object.keys(p.o).sort().map((k) => `${k}=${p.o[k]}`).join('|')}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash;
}

/** Azar propio de una pieza. */
export const rngOf = (p: Piece): Rng => new Rng(seedOf(p));

/** Todo lo que se pinta en el suelo de un mapa, en el orden de su archivo. */
export function flatsOf(map: GameMap): FlatSpot[] {
  return map.pieces.filter((p) => p.kind in FLATS).map((p) => ({
    p, x: p.cx * CELL, y: p.cy * CELL, w: p.w * CELL, h: p.h * CELL, reach: infoOf(p.kind).flat ? 60 : 120,
  }));
}

export function paintFlat(ctx: CanvasRenderingContext2D, { p, w, h }: FlatSpot): void {
  if (p.o.giro) {
    ctx.translate(w / 2, h / 2);
    ctx.rotate((Number(p.o.giro) / 360) * TAU);
    ctx.translate(-w / 2, -h / 2);
  }
  FLATS[p.kind](ctx, w, h, p.o, rngOf(p));
}

/** Cae más cerca del centro que de las orillas. */
const spread = (rng: Rng, size: number): number => size * (0.5 + (rng.next() + rng.next() + rng.next() - 1.5) / 2.4);

/** Hoja suelta: un periódico, un volante o una bolsa. */
function sheet(ctx: CanvasRenderingContext2D, x: number, y: number, rng: Rng, size = rng.range(5, 9)): void {
  const w = size;
  const h = w * rng.range(1.1, 1.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rng.range(0, TAU));
  ctx.fillStyle = 'rgba(10,10,12,0.3)';
  pill(ctx, -w / 2 - 1, -h / 2 + 1.2, w, h, 1.3);
  ctx.fillStyle = rng.pick([BONE, '#e6dcc0', '#d9c68c', '#c9d6d8']);
  pill(ctx, -w / 2, -h / 2, w, h, 1.3);
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.34;
  for (let i = 1; i < 4; i++) ctx.fillRect(-w / 2 + 1, -h / 2 + (i * h) / 4.2, w * rng.range(0.4, 0.75), 0.8);
  ctx.restore();
}

const papeles: FlatPainter = (ctx, w, h, o, rng) => {
  const n = Number(o.cuantos ?? Math.round((w * h) / 900));
  for (let i = 0; i < n; i++) sheet(ctx, spread(rng, w), spread(rng, h), rng, rng.range(5, 10));
};

/** Puestos de parqueo: rayas gastadas. */
const puestos: FlatPainter = (ctx, w, h, o, rng) => {
  const step = Number(o.paso ?? 2) * CELL;
  ctx.fillStyle = BONE;
  for (let x = Number(o.corre ?? 0) * CELL; x <= w + 1; x += step) {
    if (rng.chance(0.14)) continue;
    ctx.globalAlpha = rng.range(0.3, 0.56);
    ctx.fillRect(x - 1.6, rng.range(2, 9), 3.2, h * rng.range(0.6, 0.86));
  }
  ctx.globalAlpha = 1;
};

/** Pétalos que soltó un guayacán, más tupidos cerca del tronco. */
const guayacan: FlatPainter = (ctx, w, h, o, rng) => {
  const color = paper(o.color, 'amarillo');
  const colors = [color, mix(color, '#fff4d0', 0.45), mix(color, '#8a5208', 0.2)];
  const [cx, cy, r] = [w / 2 - 10, h / 2 + 12, Math.max(w, 46) * 1.15];
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.9);
  g.addColorStop(0, `${colors[0]}38`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r * 0.9, cy - r * 0.9, r * 1.8, r * 1.8);
  for (let i = w > 40 ? 170 : 84; i > 0; i--) {
    const a = rng.range(0, TAU);
    const d = r * rng.next() ** 0.62;
    const [x, y] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.78];
    ctx.fillStyle = 'rgba(30,20,6,0.22)';
    ctx.fillRect(x - 2.2, y - 0.4, 3.4, 2.2);
    ctx.fillStyle = rng.pick(colors);
    ctx.beginPath();
    ctx.ellipse(x, y, rng.range(1.5, 2.7), rng.range(0.9, 1.6), rng.range(0, 3), 0, TAU);
    ctx.fill();
  }
};

const FLATS: Readonly<Record<string, FlatPainter>> = {
  papeles, puestos, guayacan, escalera, cancha, umbral, compras, aspa, surco, helipuerto, combate, frenada, hollin,
};
