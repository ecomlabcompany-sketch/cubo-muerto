/** Rejilla viva de la partida: muros del mapa más los barriles, barricadas y torretas colocados. */
import { BARREL, boomOf, CELL, TURRET } from '../config/balance';
import type { Turret } from '../entities/entities';
import { type CarKind, type CarSpot, type GameMap, Tile } from './map';

export type ObstacleKind = 'barrel' | 'barricade' | 'turret' | 'car';
/** Número de cada clase de obstáculo en `Terrain.marks`. */
export const MARK: Readonly<Record<ObstacleKind, number>> = { barrel: 1, barricade: 2, turret: 3, car: 4 };

export interface Car {
  kind: CarKind;
  /** Hacia dónde mira, en octavos de vuelta. */
  dir: number;
  /** Ya estalló: queda el chasis, que estorba pero no vuelve a explotar. */
  wreck: boolean;
  /** Color y carrocería, si el mapa los dice. */
  look?: number;
}

export interface Obstacle {
  kind: ObstacleKind;
  cell: number;
  cx: number;
  cy: number;
  x: number;
  y: number;
  health: number;
  /** Vida con la que se colocó, para saber cuánto daño lleva. */
  maxHealth: number;
  /** Segundos para estallar (barriles y autos); -1 si no está encendido. */
  fuse: number;
  /** Jugador que lo colocó, o -1 si venía con el mapa. */
  owner: number;
  /** Dueño de su explosión: el jugador que lo detonó o, si fue un enemigo, quien lo colocó. */
  culprit: number;
  flash: number;
  /** Momento en que se colocó, para la animación de caída. */
  born: number;
  /** Mecanismo que apunta y dispara; null si no es una torreta. */
  turret: Turret | null;
  /** null si no es un auto. */
  car: Car | null;
  /** Todas las casillas que ocupa. Solo los autos ocupan más de una. */
  cells: readonly number[];
}

export class Terrain {
  readonly cols: number;
  readonly rows: number;
  readonly tiles: Uint8Array;
  readonly grid: (Obstacle | null)[];
  /** Qué clase de obstáculo hay en cada casilla, en números, para los campos de flujo: 0 si no hay ninguno. Ver MARK. */
  readonly marks: Uint8Array;
  readonly obstacles: Obstacle[] = [];
  /** Los obstáculos que son torretas, para no buscarlas entre los demás. */
  readonly turrets: Obstacle[] = [];
  /** Sube con cada cambio: avisa a los campos de flujo que deben recalcularse. */
  version = 0;

  constructor(readonly map: GameMap) {
    this.cols = map.cols;
    this.rows = map.rows;
    // Las puertas de los refugios cambian durante la partida: esa copia es solo de esta.
    this.tiles = map.refuges.length > 0 ? map.tiles.slice() : map.tiles;
    this.grid = new Array<Obstacle | null>(map.tiles.length).fill(null);
    this.marks = new Uint8Array(map.tiles.length);
  }

  cellIndex(x: number, y: number): number {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return -1;
    return cy * this.cols + cx;
  }

  /** Centro de una casilla, en unidades de mundo. */
  centerOf(cell: number): { x: number; y: number } {
    return { x: ((cell % this.cols) + 0.5) * CELL, y: (Math.floor(cell / this.cols) + 0.5) * CELL };
  }

  tile(cx: number, cy: number): Tile {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return Tile.Outside;
    return this.tiles[cy * this.cols + cx];
  }

  /** Cambia unas casillas entre muro y suelo, al cerrarse o abrirse una puerta. Los caminos se avisan aparte: ver `renewWays` en flow.ts. */
  setTiles(cells: readonly number[], tile: Tile): void {
    for (const cell of cells) this.tiles[cell] = tile;
    this.version++;
  }

  /** Muro del mapa o exterior: detiene balas y explosiones. */
  isWall(cx: number, cy: number): boolean {
    const t = this.tile(cx, cy);
    return t === Tile.Wall || t === Tile.Outside;
  }

  obstacleAt(cx: number, cy: number): Obstacle | null {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return null;
    return this.grid[cy * this.cols + cx];
  }

  add(
    kind: ObstacleKind, cx: number, cy: number, health: number, owner: number, born: number, turret: Turret | null = null,
  ): Obstacle {
    const cell = cy * this.cols + cx;
    const obstacle: Obstacle = {
      kind, cell, cx, cy,
      x: (cx + 0.5) * CELL, y: (cy + 0.5) * CELL,
      health, maxHealth: health, fuse: -1, owner, culprit: owner, flash: 0, born, turret, car: null, cells: [cell],
    };
    if (turret) this.turrets.push(obstacle);
    this.put(obstacle);
    return obstacle;
  }

  /** Estaciona un auto del mapa, o instala un surtidor o un tanque. Su centro queda en medio de las casillas que ocupa. */
  park({ kind, dir, cells: spots, look }: CarSpot): void {
    const cells = spots.map((s) => s.cy * this.cols + s.cx);
    const [back] = spots;
    const wreck = kind === 'quemado';
    const { health } = boomOf(kind);
    this.put({
      kind: 'car', cell: cells[0], cx: back.cx, cy: back.cy,
      x: spots.reduce((sum, s) => sum + s.x, 0) / spots.length, y: spots.reduce((sum, s) => sum + s.y, 0) / spots.length,
      health: wreck ? 0 : health, maxHealth: health, fuse: -1, owner: -1, culprit: -1, flash: 0, born: -10,
      turret: null, car: { kind, dir, wreck, look }, cells,
    });
  }

  private put(o: Obstacle): void {
    for (const cell of o.cells) {
      this.grid[cell] = o;
      this.marks[cell] = MARK[o.kind];
    }
    this.obstacles.push(o);
    this.version++;
  }

  remove(o: Obstacle): void {
    if (this.grid[o.cell] !== o) return;
    for (const cell of o.cells) {
      this.grid[cell] = null;
      this.marks[cell] = 0;
    }
    takeOut(this.obstacles, o);
    if (o.turret) takeOut(this.turrets, o);
    this.version++;
  }
}

/** Quita un elemento poniendo el último en su lugar. */
function takeOut(list: Obstacle[], o: Obstacle): void {
  list[list.indexOf(o)] = list[list.length - 1];
  list.pop();
}

export interface Body {
  x: number;
  y: number;
}

/** Primero los lados y después las esquinas: evita tropezar en las juntas entre casillas. */
const AROUND = [
  [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1],
] as const;

/**
 * Saca un cuerpo circular de los muros y obstáculos que toque.
 * `gates`: las entradas también bloquean (para los jugadores).
 * Los autos son parte del escenario: frenan a todo el que camina, aunque se juegue sin choques.
 */
export function resolveTerrain(t: Terrain, b: Body, r: number, gates: boolean, obstacles: boolean): void {
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (const [ox, oy] of AROUND) {
      const cx = Math.floor(b.x / CELL) + ox;
      const cy = Math.floor(b.y / CELL) + oy;
      const tile = t.tile(cx, cy);
      if (tile === Tile.Wall || tile === Tile.Outside || (gates && tile === Tile.Gate)) {
        moved = pushFromCell(b, r, cx, cy) || moved;
        continue;
      }
      const o = t.obstacleAt(cx, cy);
      if (!o || !(obstacles || (gates && o.car))) continue;
      moved = (o.kind === 'barricade' || o.car
        ? pushFromCell(b, r, cx, cy)
        : pushFromCircle(b, r, o.x, o.y, o.turret ? TURRET.radius : BARREL.radius)) || moved;
    }
    if (!moved) return;
  }
}

function pushFromCell(b: Body, r: number, cx: number, cy: number): boolean {
  const left = cx * CELL;
  const top = cy * CELL;
  const nx = b.x < left ? left : b.x > left + CELL ? left + CELL : b.x;
  const ny = b.y < top ? top : b.y > top + CELL ? top + CELL : b.y;
  const dx = b.x - nx;
  const dy = b.y - ny;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    b.x = nx + (dx / d) * r;
    b.y = ny + (dy / d) * r;
    return true;
  }
  // El centro quedó dentro: sale por el lado más cercano.
  const toLeft = b.x - left;
  const toRight = left + CELL - b.x;
  const toTop = b.y - top;
  const toBottom = top + CELL - b.y;
  const min = Math.min(toLeft, toRight, toTop, toBottom);
  if (min === toLeft) b.x = left - r;
  else if (min === toRight) b.x = left + CELL + r;
  else if (min === toTop) b.y = top - r;
  else b.y = top + CELL + r;
  return true;
}

export function pushFromCircle(b: Body, r: number, ox: number, oy: number, or: number): boolean {
  const dx = b.x - ox;
  const dy = b.y - oy;
  const min = r + or;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return false;
  const d = Math.sqrt(d2);
  if (d < 1e-6) {
    b.y = oy + min;
    return true;
  }
  b.x = ox + (dx / d) * min;
  b.y = oy + (dy / d) * min;
  return true;
}

/** ¿Cabe aquí un cuerpo circular sin tocar nada sólido? */
export function isFree(t: Terrain, x: number, y: number, r: number, gates: boolean, obstacles: boolean): boolean {
  const x0 = Math.floor((x - r) / CELL);
  const x1 = Math.floor((x + r) / CELL);
  const y0 = Math.floor((y - r) / CELL);
  const y1 = Math.floor((y + r) / CELL);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const tile = t.tile(cx, cy);
      const solid = tile === Tile.Wall || tile === Tile.Outside || (gates && tile === Tile.Gate)
        || (obstacles && t.obstacleAt(cx, cy) !== null) || (gates && t.obstacleAt(cx, cy)?.car != null);
      if (!solid) continue;
      const nx = Math.max(cx * CELL, Math.min(x, (cx + 1) * CELL));
      const ny = Math.max(cy * CELL, Math.min(y, (cy + 1) * CELL));
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return false;
    }
  }
  return true;
}

export interface GridHit {
  /** Distancia recorrida hasta chocar, o el máximo si no chocó. */
  distance: number;
  blocked: boolean;
  obstacle: Obstacle | null;
}

const hit: GridHit = { distance: 0, blocked: false, obstacle: null };

/** De quién son las barricadas que un disparo atraviesa: de nadie, de todos o, en Duelo, de quien tenga ese número. */
export const NOBODY = -3;
export const EVERYONE = -2;

/**
 * Recorre la rejilla en línea recta hasta el primer muro del mapa o, si se pide, la primera barricada o auto,
 * o el primer obstáculo de cualquier tipo. `open` dice de quién son las barricadas que no lo detienen.
 * El resultado se reutiliza en la siguiente llamada: hay que leerlo enseguida.
 */
export function castGrid(
  t: Terrain, x: number, y: number, dx: number, dy: number, max: number, stops: 'walls' | 'barricades' | 'all', open = NOBODY,
): Readonly<GridHit> {
  let cx = Math.floor(x / CELL);
  let cy = Math.floor(y / CELL);
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const stepX = dx === 0 ? Infinity : CELL / Math.abs(dx);
  const stepY = dy === 0 ? Infinity : CELL / Math.abs(dy);
  let nextX = dx === 0 ? Infinity : (dx > 0 ? (cx + 1) * CELL - x : x - cx * CELL) / Math.abs(dx);
  let nextY = dy === 0 ? Infinity : (dy > 0 ? (cy + 1) * CELL - y : y - cy * CELL) / Math.abs(dy);
  let travelled = 0;
  hit.obstacle = null;
  // Ningún rayo cruza más casillas que el perímetro del mapa.
  for (let guard = (t.cols + t.rows) * 2 + 4; guard > 0; guard--) {
    if (t.isWall(cx, cy)) {
      hit.distance = Math.min(travelled, max);
      hit.blocked = travelled <= max;
      return hit;
    }
    if (stops !== 'walls' && travelled > 0) {
      const o = t.obstacleAt(cx, cy);
      if (o && (stops === 'all' || (o.kind === 'barricade' && open !== EVERYONE && o.owner !== open) || o.car)) {
        hit.distance = Math.min(travelled, max);
        hit.blocked = travelled <= max;
        hit.obstacle = hit.blocked ? o : null;
        return hit;
      }
    }
    if (nextX < nextY) {
      travelled = nextX;
      nextX += stepX;
      cx += sx;
    } else {
      travelled = nextY;
      nextY += stepY;
      cy += sy;
    }
    if (travelled > max) break;
  }
  hit.distance = max;
  hit.blocked = false;
  return hit;
}

/** ¿Hay línea recta sin muros del mapa entre dos puntos? */
export function hasSight(t: Terrain, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return true;
  return !castGrid(t, x0, y0, dx / d, dy / d, d, 'walls').blocked;
}

/** Primer obstáculo colocado que se encuentra al ir en línea recta de un punto a otro. */
export function firstObstacle(t: Terrain, x0: number, y0: number, x1: number, y1: number): Obstacle | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  return d < 1e-6 ? null : castGrid(t, x0, y0, dx / d, dy / d, d, 'all').obstacle;
}

/** ¿Puede un cuerpo de radio r caminar en línea recta entre dos puntos? */
export function hasClearWalk(t: Terrain, x0: number, y0: number, x1: number, y1: number, r: number): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return true;
  const steps = Math.ceil(d / (CELL * 0.4));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    if (!isFree(t, x0 + dx * k, y0 + dy * k, r, false, true)) return false;
  }
  return true;
}
