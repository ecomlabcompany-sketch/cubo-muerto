/** Movimiento, mirada y daño de los jugadores. */
import { CELL, COOP, EXPLOSION, FLAME, PLAYER, SODA, WHIRL } from '../config/balance';
import { clamp, toDir8 } from '../core/math';
import type { World } from '../modes/world';
import { sameRoom, workDoor } from '../systems/refuges';
import { browse, openChest } from '../systems/shop';
import { drink, healthOf } from '../systems/sodas';
import { useWeapon } from '../weapons/fire';
import { reloadWeapon } from '../weapons/reload';
import { isFree, pushFromCircle, resolveTerrain } from '../world/terrain';
import { orderSquad } from './agents';
import { type Command, IDLE, type Player } from './entities';

/** Lo más que un choque puede desplazar al jugador en un tick. */
const MAX_PUSH = 5;
/** Cada cuánto duele seguir ardiendo. */
const BURN_EVERY = 0.2;

export function updatePlayers(w: World, commands: readonly Command[], dt: number): void {
  for (const p of w.players) {
    p.px = p.x;
    p.py = p.y;
    p.recoil = Math.max(0, p.recoil - dt * 9);
    p.spin += p.whirl * dt;
    p.whirl = Math.max(0, p.whirl - WHIRL.slows * dt);
    p.flash = Math.max(0, p.flash - dt);
    if (p.alive && p.burn > 0) smoulder(w, p, dt);
    if (!p.alive) {
      p.deadFor += dt;
      continue;
    }
    const c = commands[p.index] ?? IDLE;
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    if (PLAYER.regenPerSecond > 0) p.health = Math.min(healthOf(p), p.health + PLAYER.regenPerSecond * dt);
    if (p.drinking) drink(w, p, dt);
    // Con una caja abierta se queda quieto y sus teclas son para escoger. Bebiendo, no hace nada más.
    const busy = p.counter !== null || p.drinking !== null;
    sprint(p, busy ? IDLE : c, dt);
    move(w, p, busy ? IDLE : c, dt);
    if (!busy) switchWeapon(w, p, c);
    if (c.order) orderSquad(w, p, c.order);
    p.arsenal.tick(dt);
    reloadWeapon(w, p, c.reload && !busy, dt);
    if (p.drinking) continue;
    if (p.counter) browse(w, p, c, dt);
    else if (!workDoor(w, p, c) && !openChest(w, p, c)) useWeapon(w, p, c, dt);
  }
}

/** El rival alcanzado por el fuego sigue ardiendo un momento. Duele a golpes, no en cada tick. */
function smoulder(w: World, p: Player, dt: number): void {
  const before = Math.ceil(p.burn / BURN_EVERY);
  p.burn = Math.max(0, p.burn - dt);
  if (Math.ceil(p.burn / BURN_EVERY) < before) hurtPlayer(w, p, p.burnRate * BURN_EVERY, { owner: p.burnOwner, kind: 'fire' });
}

function switchWeapon(w: World, p: Player, c: Command): void {
  const { keys } = p.arsenal;
  const picked = keys && c.key !== null ? keys[c.key] : c.select;
  const changed = picked !== null ? p.arsenal.select(picked) : c.cycle !== 0 && p.arsenal.cycle(c.cycle);
  if (changed) w.emit({ type: 'switch', player: p.index });
}

/** Con la botella de correr: dos toques a una dirección y mantenerla. Sigue hasta que suelte todas o dispare, y puede girar sin parar. */
function sprint(p: Player, c: Command, dt: number): void {
  if (!p.sodas.has('runSoda')) return;
  p.coasting = c.x !== 0 || c.y !== 0 ? 0 : p.coasting + dt;
  p.running = !c.fire && !c.firePressed && (p.running ? p.coasting <= SODA.grace : c.dash && p.coasting === 0);
}

function move(w: World, p: Player, c: Command, dt: number): void {
  turn(p, c, dt);
  // La minigun pesa: mientras la dispara camina más despacio. Recargándola, no.
  const loaded = p.arsenal.current === 'minigun' && p.arsenal.reloading.minigun <= 0 && (c.fire || c.firePressed);
  const speed = PLAYER.speed * (loaded ? PLAYER.minigunSpeed : p.running ? SODA.speed : 1);
  const scale = c.x !== 0 && c.y !== 0 ? Math.SQRT1_2 : 1;
  p.vx = approach(p.vx, c.x * scale * speed);
  p.vy = approach(p.vy, c.y * scale * speed);

  const ox = p.x;
  const oy = p.y;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  collide(w, p);
  if ((c.x === 0) !== (c.y === 0)) slipAroundCorner(w, p, c, ox, oy, speed * dt);
  if (w.mode === 'coop') keepOnScreen(w, p, ox, oy);

  // Un obstáculo recién colocado empuja con suavidad, sin saltos bruscos.
  const dx = p.x - ox;
  const dy = p.y - oy;
  const d = Math.hypot(dx, dy);
  const most = p.running ? MAX_PUSH * SODA.speed : MAX_PUSH;
  if (d > most) {
    p.x = ox + (dx / d) * most;
    p.y = oy + (dy / d) * most;
  }

  const travelled = Math.hypot(p.x - ox, p.y - oy);
  p.moving = c.x !== 0 || c.y !== 0;
  if (p.moving) p.walk += Math.max(travelled, speed * dt * 0.35);
}

function approach(v: number, target: number): number {
  const next = v + (target - v) * PLAYER.response;
  return target === 0 && Math.abs(next) < 4 ? 0 : next;
}

/**
 * Mira hacia donde se mueve. Al pasar de una diagonal a uno de sus lados espera un instante:
 * así se conserva la diagonal cuando se sueltan las dos teclas casi a la vez.
 */
function turn(p: Player, c: Command, dt: number): void {
  if (c.x === 0 && c.y === 0) {
    p.turnDelay = 0;
    return;
  }
  const want = toDir8(c.x, c.y);
  const gap = (want - p.dir + 8) % 8;
  if (gap === 0) {
    p.turnDelay = 0;
    return;
  }
  const releasingDiagonal = p.dir % 2 === 1 && (gap === 1 || gap === 7);
  if (releasingDiagonal && p.turnDelay < PLAYER.turnGrace) {
    p.turnDelay += dt;
    return;
  }
  p.dir = want;
  p.turnDelay = 0;
}

function collide(w: World, p: Player): void {
  const solid = w.rules.collision;
  if (solid) {
    const n = w.spatial.query(p.x, p.y, PLAYER.radius + 24);
    for (let i = 0; i < n; i++) {
      const e = w.spatial.found[i];
      pushFromCircle(p, PLAYER.radius, e.x, e.y, e.radius);
    }
  }
  resolveTerrain(w.terrain, p, PLAYER.radius, true, solid);
}

/** Si camina recto y roza una esquina, lo desliza hacia el hueco. `step` es lo que avanza en un tick. */
function slipAroundCorner(w: World, p: Player, c: Command, ox: number, oy: number, step: number): void {
  const progress = c.x !== 0 ? (p.x - ox) * c.x : (p.y - oy) * c.y;
  if (progress > step * 0.4) return;
  const probe = (side: number): boolean => isFree(
    w.terrain,
    p.x + (c.x !== 0 ? c.x * 4 : side * PLAYER.cornerAssist),
    p.y + (c.y !== 0 ? c.y * 4 : side * PLAYER.cornerAssist),
    PLAYER.radius - 0.5, true, w.rules.collision,
  );
  const before = probe(-1);
  const after = probe(1);
  if (before === after) return;
  const nudge = (after ? 1 : -1) * step * 0.7;
  if (c.x !== 0) p.y += nudge;
  else p.x += nudge;
  collide(w, p);
}

/**
 * En cooperativo nadie se sale del encuadre compartido. Venía de (ox, oy): si la ventana se achicó y ya estaban más
 * lejos, no tira de ellos, solo les impide alejarse más.
 */
function keepOnScreen(w: World, p: Player, ox: number, oy: number): void {
  const other = w.players[1 - p.index];
  if (!other.alive) return;
  const maxX = Math.max(w.view.w - COOP.screenMargin * 2, Math.abs(ox - other.x));
  const maxY = Math.max(w.view.h - COOP.screenMargin * 3, Math.abs(oy - other.y));
  p.x = clamp(p.x, other.x - maxX, other.x + maxX);
  p.y = clamp(p.y, other.y - maxY, other.y + maxY);
}

export interface DamageSource {
  /** Jugador responsable, o -1 si fueron los enemigos. */
  owner: number;
  /** `floor`: el fuego de un molotov, que no perdona a nadie. */
  kind: 'enemy' | 'bullet' | 'blast' | 'fire' | 'floor';
  /** Parte del daño que hace una explosión sin dueño, si no es la de un barril del mapa. */
  strayFactor?: number;
}

/** Aplica daño a un jugador, salvo que venga de sus propias armas o de las de su compañero: de ellas solo le duele el fuego de un molotov. Devuelve el daño recibido. */
export function hurtPlayer(w: World, p: Player, amount: number, from: DamageSource): number {
  if (!p.alive || p.invulnerable > 0 || w.invulnerable || w.over) return 0;
  const damage = amount * damageFactor(w, p, from);
  if (damage <= 0) return 0;
  p.health -= damage;
  p.flash = 0.16;
  w.emit({ type: 'playerHurt', player: p.index, x: p.x, y: p.y, damage, burnt: from.kind === 'fire' || from.kind === 'floor' });
  if (p.health <= 0) killPlayer(w, p, from.owner);
  return damage;
}

function damageFactor(w: World, p: Player, from: DamageSource): number {
  if (from.kind === 'enemy' || from.kind === 'floor') return 1;
  // Explosión sin dueño: un barril o un auto del mapa que detonó un enemigo.
  if (from.owner < 0) return from.strayFactor ?? EXPLOSION.mapBarrelFactor;
  const rival = w.mode === 'duel' && from.owner !== p.index;
  if (!rival) return 0;
  return from.kind === 'blast' ? EXPLOSION.rivalFactor : from.kind === 'fire' ? FLAME.rivalFactor : 1;
}

function killPlayer(w: World, p: Player, killer: number): void {
  p.health = 0;
  p.alive = false;
  p.deadFor = 0;
  p.vx = p.vy = 0;
  p.moving = false;
  p.burn = 0;
  p.dismantling = null;
  p.counter = null;
  // Cada vida gasta una botella de revivir. Las demás de esa clase le quedan; las otras se pierden.
  const lives = p.sodas.get('reviveSoda') ?? 0;
  p.sodas.clear();
  if (lives > 1) p.sodas.set('reviveSoda', lives - 1);
  p.drinking = null;
  p.running = false;
  p.arsenal.burst = 0;
  p.arsenal.pulled = 0;
  w.emit({ type: 'playerDied', player: p.index, x: p.x, y: p.y });
  w.duel?.playerDied(p, killer);
  w.survival?.playerDied(p, lives > 0);
}

/** Devuelve a un jugador a la partida. */
export function spawnPlayer(w: World, p: Player, x: number, y: number, health: number): void {
  p.x = p.px = x;
  p.y = p.py = y;
  p.vx = p.vy = 0;
  p.health = health;
  p.alive = true;
  p.deadFor = 0;
  p.flash = 0;
  p.recoil = 0;
  p.invulnerable = PLAYER.spawnInvulnerability;
  w.emit({ type: 'playerSpawned', player: p.index, x, y });
}

/** Busca un lugar libre cerca de un punto, alejándose en espiral. Si el punto está dentro de un refugio, el lugar también. */
export function findFreeSpot(w: World, x: number, y: number, maxRings = 6): { x: number; y: number } | null {
  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  for (let ring = 0; ring <= maxRings; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const px = (cx + dx + 0.5) * CELL;
        const py = (cy + dy + 0.5) * CELL;
        if (!isFree(w.terrain, px, py, PLAYER.radius, true, true) || !sameRoom(w, { x, y }, px, py)) continue;
        if (w.spatial.query(px, py, PLAYER.radius + 16) > 0) continue;
        return { x: px, y: py };
      }
    }
  }
  return null;
}
