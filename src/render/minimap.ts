/** Minimapa: el mapa entero en una esquina, con los refugios, las cajas de armas, los enemigos, los agentes y los jugadores. */
import { CELL } from '../config/balance';
import { BONE, INK, ORANGE, PLAYER_COLORS, RED } from '../config/palette';
import type { RefugeKind } from '../config/types';
import { clamp, DIR_X, DIR_Y, TAU } from '../core/math';
import { makeCanvas } from '../core/screen';
import type { World } from '../modes/world';
import { Floor, type GameMap, Tile } from '../world/map';
import type { View } from './ground';
import { pill } from './shapes';
import { LOOKS } from './squads';

const GROUND: Readonly<Record<Floor, string>> = {
  [Floor.Street]: '#41454d', [Floor.Crossing]: '#5b6069', [Floor.Walk]: '#8d8370', [Floor.Plaza]: '#a98a5e', [Floor.Yard]: '#74726d', [Floor.Grass]: '#557d42',
  [Floor.Pitch]: '#69a851', [Floor.Cobble]: '#80735f',
};
/** Superficie que ocupa en pantalla el plano de Cuarentena, en unidades. Uno más grande se reduce hasta caber en lo mismo. */
const ROOM = 116 * 80;
const BUILT = '#d9c49b';
const GATE = '#c99a22';
/** Píxeles por casilla del plano. Con tres se ve nítido hasta en 4K. */
const DETAIL = 3;

const plans = new WeakMap<GameMap, HTMLCanvasElement>();
/** Plano de un mapa, sin nadie encima. Se pinta una vez, punto por punto: con un rectángulo por casilla eran más de dieciocho mil. */
function planOf(map: GameMap): HTMLCanvasElement {
  const ready = plans.get(map);
  if (ready) return ready;
  const [canvas, ctx] = makeCanvas(map.cols * DETAIL, map.rows * DETAIL);
  const image = ctx.createImageData(canvas.width, canvas.height);
  const dots = new Uint32Array(image.data.buffer);
  const inks = new Map<string, number>();
  const inkOf = (color: string): number => {
    let ink = inks.get(color);
    if (ink === undefined) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      inks.set(color, (ink = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0));
    }
    return ink;
  };
  map.tiles.forEach((tile, i) => {
    if (tile === Tile.Outside) return;
    const ink = inkOf(tile === Tile.Wall ? BUILT : tile === Tile.Gate ? GATE : GROUND[map.floors[i] as Floor]);
    const at = Math.floor(i / map.cols) * DETAIL * canvas.width + (i % map.cols) * DETAIL;
    for (let y = 0; y < DETAIL; y++) dots.fill(ink, at + y * canvas.width, at + y * canvas.width + DETAIL);
  });
  ctx.putImageData(image, 0, 0);
  plans.set(map, canvas);
  return canvas;
}

/** Insignia de cada refugio, por cuadritos: pistola, bomba y paracaídas. Se distinguen por la forma y por el color. */
const BADGES: Readonly<Record<RefugeKind, { color: string; rows: readonly string[] }>> = {
  armas: { color: '#5f8f3a', rows: ['.........', 'XXXXXXXX.', 'XXXXXXXXX', 'XXXXXXX..', 'XXX.X....', 'XXXXX....', 'XX.......', 'XX.......', '.........'] },
  explosivos: { color: '#d8432f', rows: ['......X.X', '.....X.X.', '....X...X', '..XXXX...', '.XXXXXX..', 'XX.XXXXX.', 'XXXXXXXX.', '.XXXXXX..', '..XXXX...'] },
  apoyo: { color: '#2f86c9', rows: ['..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'X.XX.XX.X', '.X..X..X.', '..X.X.X..', '...XXX...', '...XXX...', '...XXX...'] },
};
/** Lado de una insignia, en unidades de pantalla. */
const BADGE = 10.4;
const badges = new Map<RefugeKind, HTMLCanvasElement>();
/** Se pinta una vez, con cada cuadrito en píxeles enteros: así no asoman rendijas entre ellos. */
function badgeOf(kind: RefugeKind): HTMLCanvasElement {
  const ready = badges.get(kind);
  if (ready) return ready;
  const [u, { color, rows }] = [6, BADGES[kind]];
  const [canvas, ctx] = makeCanvas(15 * u, 15 * u);
  ctx.fillStyle = INK;
  pill(ctx, 0, 0, 15 * u, 15 * u, 3.6 * u);
  ctx.fillStyle = color;
  pill(ctx, u, u, 13 * u, 13 * u, 2.7 * u);
  ctx.fillStyle = '#ffffff';
  rows.forEach((row, y) => [...row].forEach((dot, x) => { if (dot === 'X') ctx.fillRect((x + 3) * u, (y + 3) * u, u, u); }));
  badges.set(kind, canvas);
  return canvas;
}

export class MiniMap {
  /** Tamaño en unidades de pantalla: una por casilla, o menos si el mapa es más grande. */
  readonly w: number;
  readonly h: number;
  /** Plano del mapa, sin nadie encima. */
  readonly plan: HTMLCanvasElement;
  private readonly unit: number;
  private time = 0;

  constructor(map: GameMap) {
    this.unit = Math.min(1, Math.sqrt(ROOM / (map.cols * map.rows)));
    this.w = map.cols * this.unit;
    this.h = map.rows * this.unit;
    this.plan = planOf(map);
  }

  /** Lo dibuja con su esquina en (x, y). `views` son los encuadres de la cámara, para marcar qué se está viendo. */
  draw(ctx: CanvasRenderingContext2D, world: World, x: number, y: number, size: number, views: readonly View[], dt: number): void {
    this.time += dt;
    const k = this.unit / CELL;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = INK;
    ctx.fillRect(-2.6, -2.6, this.w + 5.2, this.h + 5.2);
    ctx.fillStyle = BONE;
    ctx.fillRect(-1.6, -1.6, this.w + 3.2, this.h + 3.2);
    ctx.drawImage(this.plan, 0, 0, this.w, this.h);
    ctx.beginPath();
    ctx.rect(0, 0, this.w, this.h);
    ctx.clip();

    // Cada insignia, sobre su refugio; junto a la orilla del mapa se corre lo justo para verse entera.
    for (const r of world.map.refuges) {
      const at = (middle: number, room: number): number => clamp(middle * k - BADGE / 2, 0, room - BADGE);
      ctx.drawImage(badgeOf(r.kind), at((r.left + r.right) / 2, this.w), at((r.top + r.bottom) / 2, this.h), BADGE, BADGE);
    }
    for (const c of world.crates) {
      if (!c.active) continue;
      ctx.fillStyle = INK;
      ctx.fillRect(c.x * k - 1.9, c.y * k - 1.9, 3.8, 3.8);
      ctx.fillStyle = ORANGE;
      ctx.fillRect(c.x * k - 1.2, c.y * k - 1.2, 2.4, 2.4);
    }
    const { enemies } = world;
    ctx.fillStyle = RED;
    for (let i = 0; i < enemies.count; i++) {
      const e = enemies.items[i];
      if (!e.dead && e.kind === 'zombie') ctx.fillRect(e.x * k - 0.8, e.y * k - 0.8, 1.6, 1.6);
    }
    for (let i = 0; i < enemies.count; i++) {
      const e = enemies.items[i];
      if (e.dead || e.kind === 'zombie') continue;
      const r = 2 + 0.5 * Math.sin(this.time * 9);
      dot(ctx, e.x * k, e.y * k, r + 0.6, INK);
      dot(ctx, e.x * k, e.y * k, r, e.kind === 'devil' ? '#ff5a3c' : '#ffa53a');
    }

    for (const a of world.agents) {
      if (!a.alive) continue;
      dot(ctx, a.x * k, a.y * k, 1.7, INK);
      dot(ctx, a.x * k, a.y * k, 1.1, world.players.length > 1 ? PLAYER_COLORS[a.owner] : LOOKS[a.squad].name);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 0.6;
    for (const v of views) ctx.strokeRect(v.x * k, v.y * k, v.w * k, v.h * k);
    for (const p of world.players) {
      if (!p.alive) continue;
      const [px, py] = [p.x * k, p.y * k];
      // Punta hacia donde mira, para orientarse de un vistazo.
      const [dx, dy] = [DIR_X[p.dir], DIR_Y[p.dir]];
      ctx.beginPath();
      ctx.moveTo(px + dx * 4.4, py + dy * 4.4);
      ctx.lineTo(px - dy * 2.4 - dx * 1.6, py + dx * 2.4 - dy * 1.6);
      ctx.lineTo(px + dy * 2.4 - dx * 1.6, py - dx * 2.4 - dy * 1.6);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = PLAYER_COLORS[p.index];
      ctx.fill();
    }
    ctx.restore();
  }
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}
