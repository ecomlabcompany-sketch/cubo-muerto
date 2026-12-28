/**
 * Refugios durante la partida: sus puertas y lo que cambia por estar bajo techo. Una puerta cerrada es un muro más, así que nada la rompe
 * ni la atraviesa: ni balas, ni explosiones, ni el fuego del diablo, ni el preso gigante.
 */
import { BODIES, CELL, GRENADE, PLAYER, REFUGE } from '../config/balance';
import { clamp } from '../core/math';
import type { Agent, Command, Player } from '../entities/entities';
import type { World } from '../modes/world';
import { cellInFront } from '../weapons/fire';
import { type FlowCosts, FlowField, renewWays } from '../world/flow';
import { Tile } from '../world/map';
import { DOOR, type Refuge, refugeAt } from '../world/refuges';

export interface Shelter {
  readonly plan: Refuge;
  /** Casillas de su puerta. */
  readonly doorway: readonly number[];
  /** ¿Se puede pasar? Mientras se cierra, todavía. */
  open: boolean;
  /** Segundos para que quede sellada, o -1 si no se está cerrando. */
  sealIn: number;
  /** La cierra alguien desde adentro: hacia ese lado saca del marco a los suyos. */
  fromInside: boolean;
  /** Cuánto está corrida, de 0 a 1: solo para dibujarla. */
  swing: number;
  /** Camino hasta el frente de su puerta para los enemigos y para los equipos de apoyo. Se calculan solo si alguien los pide. */
  readonly lair: FlowField;
  readonly path: FlowField;
}

/** Los refugios de la partida, con las puertas cerradas. Va antes que cualquier otro camino: así todos salen con ellas puestas. */
export function createShelters({ map, terrain }: Pick<World, 'map' | 'terrain'>, costs: { zombie: FlowCosts; escort: FlowCosts }): Shelter[] {
  const doorways = map.refuges.map(({ door }) => Array.from({ length: DOOR }, (_, i) => door.cy * map.cols + door.cx + i));
  for (const cells of doorways) terrain.setTiles(cells, Tile.Wall);
  return map.refuges.map((plan, i) => ({
    plan, doorway: doorways[i], open: false, sealIn: -1, fromInside: false, swing: 0,
    lair: new FlowField(terrain, costs.zombie), path: new FlowField(terrain, costs.escort),
  }));
}

// ───────────────────────────── Techo ─────────────────────────────

/** ¿Está bajo el techo de un refugio, o en su puerta? */
export const underRoof = (w: World, x: number, y: number): boolean => refugeAt(w.map, x, y) >= 0;
/** ¿Están los dos en el mismo refugio, o los dos a cielo abierto? */
export const sameRoom = (w: World, a: { x: number; y: number }, x: number, y: number): boolean => refugeAt(w.map, a.x, a.y) === refugeAt(w.map, x, y);
/** El refugio cerrado en el que está un punto, si hay alguno. */
function lockedIn(w: World, { x, y }: { x: number; y: number }): Shelter | null {
  const s = w.refuges[refugeAt(w.map, x, y)];
  return s && !s.open ? s : null;
}
/** Casillas en las que no se coloca nada: todo el refugio y lo que queda justo frente a su puerta. */
export const isReserved = (w: World, cx: number, cy: number): boolean => w.refuges.some(({ plan: { cx: x, cy: y, w: wide, h: tall, door } }) =>
  (cx >= x && cx < x + wide && cy >= y && cy < y + tall) || (cx >= door.cx && cx < door.cx + DOOR && cy > door.cy && cy <= door.cy + 2));
/** ¿Cae en el marco de una puerta? */
export const inDoorway = (w: World, x: number, y: number): boolean => w.refuges.some((s) => s.doorway.includes(w.terrain.cellIndex(x, y)));

// ───────────────────────────── Puerta ─────────────────────────────

/** La puerta que un jugador tiene al lado y a la que está mirando, por dentro o por fuera. Desde el marco no cuenta: ahí dispara. */
export function doorBeside(w: World, p: Player): Shelter | null {
  if (w.refuges.length === 0 || !p.alive || inDoorway(w, p.x, p.y)) return null;
  const [cx, cy] = cellInFront(p);
  return w.refuges.find((s) => s.doorway.includes(cy * w.map.cols + cx)) ?? null;
}

/** El botón de disparo, junto a una puerta, la abre o la cierra. Devuelve true si gastó esa pulsación: el arma no dispara. */
export function workDoor(w: World, p: Player, c: Command): boolean {
  const s = c.firePressed ? doorBeside(w, p) : null;
  if (!s) return false;
  // Hasta que suelte el botón, el arma tampoco.
  p.arsenal.holdFire();
  p.dismantling = null;
  if (!s.open || s.sealIn >= 0) unlock(w, s);
  else if (jammed(w, s)) w.emit({ type: 'denied', player: p.index });
  else {
    s.sealIn = REFUGE.doorTime;
    s.fromInside = p.y < s.plan.bottom;
    announce(w, s, 'closing');
  }
  return true;
}

const announce = (w: World, { plan }: Shelter, state: 'opening' | 'closing' | 'shut'): void =>
  w.emit({ type: 'door', state, x: (plan.doorLeft + plan.doorRight) / 2, y: plan.bottom });

function unlock(w: World, s: Shelter): void {
  s.sealIn = -1;
  if (!s.open) turnTiles(w, s, Tile.Floor);
  s.open = true;
  announce(w, s, 'opening');
}

function turnTiles(w: World, s: Shelter, tile: Tile): void {
  w.terrain.setTiles(s.doorway, tile);
  renewWays(w.terrain, s.doorway);
}

export function updateRefuges(w: World, dt: number): void {
  for (const s of w.refuges) {
    const step = dt / REFUGE.doorTime;
    s.swing = clamp(s.open && s.sealIn < 0 ? 1 : 0, s.swing - step, s.swing + step);
    if (s.sealIn < 0) continue;
    if (jammed(w, s)) {
      unlock(w, s); // se atravesó un preso gigante: no hay puerta que lo mueva
      continue;
    }
    s.sealIn = Math.max(0, s.sealIn - dt);
    clearDoorway(w, s, s.sealIn > 0 ? REFUGE.doorPush * dt : Infinity);
    if (s.sealIn > 0) continue;
    s.sealIn = -1;
    s.open = false;
    turnTiles(w, s, Tile.Wall);
    announce(w, s, 'shut');
  }
}

/** ¿Toca el marco un cuerpo de ese radio? */
const touches = ({ plan }: Shelter, x: number, y: number, r: number): boolean =>
  x > plan.doorLeft - r && x < plan.doorRight + r && y > plan.bottom - CELL - r && y < plan.bottom + r;

/** Con un preso gigante en el marco no cierra. */
function jammed(w: World, s: Shelter): boolean {
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (e.kind === 'convict' && !e.dead && touches(s, e.x, e.y, e.radius)) return true;
  }
  return false;
}

/** Saca del marco a quien estorbe, hasta `push` unidades: los enemigos, siempre afuera; los suyos, hacia el lado de quien la cierra. */
function clearDoorway(w: World, s: Shelter, push: number): void {
  const { bottom } = s.plan;
  const shove = (o: { x: number; y: number }, r: number, out: boolean): void => {
    if (touches(s, o.x, o.y, r)) o.y = out ? Math.min(bottom + r + 0.5, o.y + push) : Math.max(bottom - CELL - r - 0.5, o.y - push);
  };
  for (let i = 0; i < w.enemies.count; i++) if (!w.enemies.items[i].dead) shove(w.enemies.items[i], w.enemies.items[i].radius, true);
  for (const p of w.players) if (p.alive) shove(p, PLAYER.radius, !s.fromInside);
  for (const a of w.agents) if (a.alive && a.z <= 0) shove(a, BODIES[a.squad].radius, !s.fromInside);
  for (let i = 0; i < w.shots.count; i++) {
    const { kind } = w.shots.items[i];
    if (kind === 'grenade' || kind === 'molotov' || kind === 'decoy' || kind === 'smoke' || kind === 'armySmoke' || kind === 'juggernaut') shove(w.shots.items[i], GRENADE.radius, true);
  }
}

// ───────────────────────────── Equipos de apoyo ─────────────────────────────

/** A quién sigue alguien del equipo: a su jefe o, con una puerta cerrada de por medio, al lugar donde lo espera junto a ella. */
export interface Lead { x: number; y: number; path: FlowField }

export function leadOf(w: World, a: Agent, leader: Player): Lead {
  const own = w.flows[leader.index].escort;
  const inside = lockedIn(w, a);
  const away = lockedIn(w, leader);
  if (inside === away) return { x: leader.x, y: leader.y, path: own };
  // Encerrado, espera adentro. Si no, va hasta la puerta de su jefe y lo espera afuera.
  if (inside) return { ...inside.plan.hall, path: own };
  const { plan, path } = away!;
  path.update(plan.porch.x, plan.porch.y);
  return { x: plan.porch.x, y: plan.porch.y + 24, path };
}
