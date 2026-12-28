/** Uso de cada arma: disparar, colocar, lanzar y detonar. */
import { BARREL, BURST, CELL, CONVICT, FLAME, GRENADE, PLAYER, ROCKET, SQUAD_GUNS, TURRET, WHIRL } from '../config/balance';
import type { SmokeId, TurretId, WeaponId } from '../config/types';
import { isSmoke, isTurret } from '../config/weapons';
import { clamp, DIR_X, DIR_Y, TAU, turnTo } from '../core/math';
import { type Command, createTurret, type Enemy, type Player } from '../entities/entities';
import { destroyObstacle, hurtEnemy, scorchEnemy, setAblaze } from '../entities/enemies';
import { hurtPlayer } from '../entities/players';
import type { World } from '../modes/world';
import { inDoorway, isReserved, underRoof } from '../systems/refuges';
import type { WeaponStats } from '../systems/unlocks';
import { Tile } from '../world/map';
import { castGrid, EVERYONE, isFree, NOBODY, type Obstacle } from '../world/terrain';
import { addBlast, ignite, isAlly } from './blasts';
import { throwMolotov } from './molotov';

/** Distancia del centro del jugador a la boca del arma. */
const MUZZLE = 17;
/** Los cañones de la AK-47, la M16 y la minigun son largos y van a la derecha del cuerpo: el trazo sale de su punta. */
const LONG: Partial<Record<WeaponId, { length: number; side: number }>> = {
  ak47: { length: 28, side: 3 },
  m16: { length: SQUAD_GUNS.army.length, side: SQUAD_GUNS.army.side },
  minigun: { length: SQUAD_GUNS.heavy.length, side: SQUAD_GUNS.heavy.side },
};
/** Retroceso de cada arma de fuego que no es el normal. */
const KICK: Partial<Record<WeaponId, number>> = { uzi: 0.7, shotgun: 1.6 };
/** Rayos con los que se mide hasta dónde llega el chorro en cada parte del abanico. */
const FLAME_RAYS = 7;

export function useWeapon(w: World, p: Player, c: Command, dt: number): void {
  const id = p.arsenal.current;
  finishBurst(w, p, dt);
  // La M16 suelta una ráfaga por toque: mantener el botón no encadena otra.
  p.arsenal.pulled = id !== 'm16' ? 0 : c.firePressed ? BURST.early : Math.max(0, p.arsenal.pulled - dt);
  if (dismantle(w, p, c, dt)) return;
  if (p.arsenal.awaitRelease(c.fire)) return;
  // La carga remota, las torretas, las granadas de humo y todo lo que va por unidades necesitan una pulsación nueva para cada uso.
  const wants = id === 'm16' ? p.arsenal.pulled > 0 : id === 'charge' || isSmoke(id) || isTurret(id) || p.arsenal.counts(id) ? c.firePressed : c.fire || c.firePressed;
  if (!wants) return;
  if (p.arsenal.reloading[id] > 0) {
    if (c.firePressed) w.emit({ type: 'denied', player: p.index });
    return;
  }
  const stats = w.unlocks.stats[id];
  // El chorro sale en cada tick, aunque queme por pulsos.
  if (id === 'flamethrower') showFlame(w, p, stats, c.firePressed);
  if (p.arsenal.cooldown[id] > 0) return;
  if (!trigger(w, p, id, stats)) {
    if (c.firePressed) w.emit({ type: 'denied', player: p.index });
    p.arsenal.cooldown[id] = 0.08;
    return;
  }
  p.arsenal.cooldown[id] += isTurret(id) ? TURRET.placeEvery : (id === 'm16' ? BURST.shots : 1) / stats.rate;
  if (isSmoke(id)) p.arsenal.returnToMain();
  else if (p.arsenal.current === id) p.arsenal.main = id; // si gastó la última unidad, ya volvió a su arma de fuego
}

function trigger(w: World, p: Player, id: WeaponId, stats: WeaponStats): boolean {
  switch (id) {
    case 'pistol':
    case 'uzi':
    case 'ak47':
    case 'shotgun':
    case 'minigun':
      shoot(w, p, id, stats);
      return true;
    case 'm16':
      // La primera bala sale al instante; las demás, solas.
      p.arsenal.pulled = 0;
      p.arsenal.burst = Math.min(BURST.shots, p.arsenal.rounds?.m16 ?? Infinity) - 1;
      p.arsenal.burstIn = BURST.gap;
      shoot(w, p, id, stats);
      return true;
    case 'flamethrower':
      burnAhead(w, p, stats);
      return true;
    case 'rail':
      shootRail(w, p, stats);
      return true;
    case 'rocket':
      launchRocket(w, p, stats);
      return true;
    case 'smoke':
    case 'armySmoke':
    case 'juggernaut':
      // Bajo techo no la vería el helicóptero: se la queda en la mano.
      if (underRoof(w, p.x, p.y)) return false;
      throwGrenade(w, p, id, stats);
      return true;
    case 'grenade':
    case 'decoy':
      throwGrenade(w, p, id, stats);
      return true;
    case 'molotov':
      announce(w, p, id, 1);
      throwMolotov(w, p, stats);
      return true;
    case 'barrel':
    case 'barricade':
    case 'sentry':
    case 'mortar':
    case 'launcher':
      return placeObstacle(w, p, id);
    case 'claymore':
      return placeTrap(w, p, 'claymore', stats);
    case 'charge':
      return useCharge(w, p, stats);
  }
}

function announce(w: World, p: Player, weapon: WeaponId, recoil: number): void {
  p.recoil = recoil;
  w.emit({
    type: 'shoot', weapon, player: p.index, dir: p.dir,
    x: p.x + DIR_X[p.dir] * MUZZLE, y: p.y + DIR_Y[p.dir] * MUZZLE,
  });
}

// ───────────────────────────── Balas ─────────────────────────────

/** Lo que le falta a la ráfaga de la M16: sale aunque suelte el botón, pero no si cambia de arma. */
function finishBurst(w: World, p: Player, dt: number): void {
  const { arsenal } = p;
  if (arsenal.burst === 0) return;
  if (arsenal.current !== 'm16') {
    arsenal.burst = 0;
    return;
  }
  arsenal.burstIn -= dt;
  if (arsenal.burstIn > 0) return;
  arsenal.burst--;
  arsenal.burstIn += BURST.gap;
  shoot(w, p, 'm16', w.unlocks.stats.m16);
}

function shoot(w: World, p: Player, id: 'pistol' | 'uzi' | 'ak47' | 'm16' | 'shotgun' | 'minigun', stats: WeaponStats): void {
  announce(w, p, id, KICK[id] ?? 1);
  if (id === 'minigun') p.whirl = WHIRL.firing;
  p.arsenal.spend(id);
  const aim = (p.dir / 8) * TAU;
  const spread = (stats.spread / 360) * TAU;
  const from: Muzzle = { x: p.x, y: p.y, owner: p.index, length: MUZZLE, turret: false, ...LONG[id] };
  for (let i = 0; i < stats.pellets; i++) {
    const offset = stats.pellets > 1
      ? spread * ((i + 0.5) / stats.pellets - 0.5) + w.rng.range(-0.025, 0.025)
      : spread * (w.rng.next() - 0.5);
    fireBullet(w, from, id, aim + offset, stats);
  }
}

/** Distancia a la que un rayo entra en un círculo, o Infinity. */
function rayCircle(x: number, y: number, dx: number, dy: number, cx: number, cy: number, r: number): number {
  const along = (cx - x) * dx + (cy - y) * dy;
  if (along < 0) return Infinity;
  const off2 = (cx - x) ** 2 + (cy - y) ** 2 - along * along;
  if (off2 > r * r) return Infinity;
  return Math.max(0, along - Math.sqrt(r * r - off2));
}

const HIT_RADIUS = { zombie: 15, devil: 19, convict: CONVICT.hitRadius } as const;
const hitRadiusOf = (e: Enemy): number => HIT_RADIUS[e.kind];

/** Los jugadores a los que pueden alcanzar las balas de otro: solo el rival en Duelo. Al compañero lo atraviesan. */
function bulletVictims(w: World, owner: number): Player[] {
  if (w.mode !== 'duel') return [];
  return w.players.filter((o) => o.index !== owner && o.alive);
}

/** De dónde sale una bala. */
export interface Muzzle {
  x: number;
  y: number;
  owner: number;
  /** Distancia del centro a la boca del arma: ahí empieza el trazo. */
  length: number;
  /** Cuánto a la derecha del centro empieza el trazo. La bala siempre sale del centro. */
  side?: number;
  /** El cañón de una torreta va alto: sus balas pasan por encima de barricadas y barriles. */
  turret: boolean;
  /** La dispara un agente: no aturde al diablo ni daña barriles o autos. */
  ally?: boolean;
  /** Es de la minigun: aunque la dispare un aliado, sí frena al diablo y sí revienta barriles y autos. */
  heavy?: boolean;
  /** Altura de más de quien dispara, si está en el aire. */
  z?: number;
}

/** Las barricadas que atraviesan los disparos de un jugador y de su equipo: todas y, en Duelo, solo las suyas. */
export const openTo = (w: World, owner: number): number => (owner < 0 ? NOBODY : w.duel ? owner : EVERYONE);

export function fireBullet(w: World, from: Muzzle, id: WeaponId, angle: number, stats: WeaponStats): void {
  const { x, y } = from;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const grid = castGrid(w.terrain, x, y, dx, dy, stats.range, from.turret ? 'walls' : 'barricades', openTo(w, from.owner));
  let reach = grid.distance;
  let obstacle: Obstacle | null = grid.obstacle;
  let end: 'air' | 'wall' | 'metal' | 'flesh' = obstacle ? 'metal' : grid.blocked ? 'wall' : 'air';
  let enemy: Enemy | null = null;
  let player: Player | null = null;

  for (const o of w.terrain.obstacles) {
    if (o.kind !== 'barrel' || from.turret) continue;
    const d = rayCircle(x, y, dx, dy, o.x, o.y, BARREL.radius + 1);
    if (d < reach) {
      reach = d;
      obstacle = o;
      end = 'metal';
    }
  }
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (e.dead) continue;
    const d = rayCircle(x, y, dx, dy, e.x, e.y, hitRadiusOf(e));
    if (d < reach) {
      reach = d;
      enemy = e;
      obstacle = null;
      end = 'flesh';
    }
  }
  for (const o of bulletVictims(w, from.owner)) {
    const d = rayCircle(x, y, dx, dy, o.x, o.y, PLAYER.hitRadius);
    if (d < reach) {
      reach = d;
      player = o;
      enemy = null;
      obstacle = null;
      end = 'flesh';
    }
  }

  const start = Math.min(from.length, reach);
  const side = from.side ?? 0;
  const visible = Math.min(reach, 1400);
  w.emit({
    type: 'trace', weapon: id, end, z: from.z ?? 0,
    x0: x + dx * start - dy * side, y0: y + dy * start + dx * side,
    x1: x + dx * visible, y1: y + dy * visible,
  });
  if (player) hurtPlayer(w, player, stats.damage, { owner: from.owner, kind: 'bullet' });
  else if (enemy) hurtEnemy(w, enemy, stats.damage, dx, dy, stats.knockback, false, from.heavy || (!from.turret && !from.ally), from.owner);
  else if (obstacle && (!from.ally || from.heavy)) damageObstacle(w, obstacle, stats.damage, from.owner, dx, dy, { x: x + dx * reach, y: y + dy * reach });
}

/**
 * Daño de bala, explosión, fuego o pisotón a un barril, un auto, una barricada o una torreta.
 * `at`: dónde pegó la bala; si no se sabe, en el centro.
 */
export function damageObstacle(
  w: World, o: Obstacle, damage: number, owner: number, dx: number, dy: number, at: { x: number; y: number } = o,
): void {
  if (o.kind === 'barrel') {
    ignite(w, o, owner);
    return;
  }
  o.flash = 0.08;
  if (o.car) {
    // Un auto es largo: las chispas salen donde pegó la bala.
    if (at !== o) w.emit({ type: 'obstacleHit', kind: 'car', x: at.x + dx * 14, y: at.y + dy * 14, dx, dy });
    o.health = Math.max(0, o.health - damage);
    if (o.health <= 0) ignite(w, o, owner);
    return;
  }
  o.health -= damage;
  if (o.health <= 0) destroyObstacle(w, o);
  else w.emit({ type: 'obstacleHit', kind: o.kind, x: o.x, y: o.y, dx, dy });
}

/** Rayo que atraviesa todo menos los muros del mapa. No daña las torretas ni las barricadas propias. */
function shootRail(w: World, p: Player, stats: WeaponStats): void {
  announce(w, p, 'rail', 2.2);
  p.arsenal.spend('rail');
  const dx = DIR_X[p.dir];
  const dy = DIR_Y[p.dir];
  const grid = castGrid(w.terrain, p.x, p.y, dx, dy, stats.range, 'walls');
  const reach = grid.distance;
  const end = grid.blocked ? 'wall' : 'air';
  w.emit({
    type: 'trace', weapon: 'rail', end, z: 0,
    x0: p.x + dx * Math.min(MUZZLE, reach), y0: p.y + dy * Math.min(MUZZLE, reach),
    x1: p.x + dx * reach, y1: p.y + dy * reach,
  });
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (!e.dead && rayCircle(p.x, p.y, dx, dy, e.x, e.y, hitRadiusOf(e) + 3) < reach) {
      hurtEnemy(w, e, stats.damage, dx, dy, stats.knockback, false, true, p.index);
    }
  }
  for (const o of bulletVictims(w, p.index)) {
    if (rayCircle(p.x, p.y, dx, dy, o.x, o.y, PLAYER.hitRadius + 2) < reach) {
      hurtPlayer(w, o, stats.damage, { owner: p.index, kind: 'bullet' });
    }
  }
  for (const o of [...w.terrain.obstacles]) {
    if (o.turret || (o.kind === 'barricade' && isAlly(w, p.index, o.owner))) continue;
    const r = o.kind === 'barrel' ? BARREL.radius + 2 : CELL * 0.5;
    // Basta con que cruce una de sus casillas: los autos ocupan dos.
    const d = Math.min(...o.cells.map((cell) => {
      const { x, y } = w.terrain.centerOf(cell);
      return rayCircle(p.x, p.y, dx, dy, x, y, r);
    }));
    if (d < reach) damageObstacle(w, o, stats.damage, p.index, dx, dy, { x: p.x + dx * d, y: p.y + dy * d });
  }
}

// ───────────────────────────── Lanzallamas ─────────────────────────────

/** Avisa del chorro para que se vea y se oiga, con lo lejos que llega en cada parte del abanico. */
function showFlame(w: World, p: Player, stats: WeaponStats, start: boolean): void {
  const aim = (p.dir / 8) * TAU;
  const spread = (stats.spread / 360) * TAU;
  const reach: number[] = [];
  for (let i = 0; i < FLAME_RAYS; i++) {
    const a = aim + spread * (i / (FLAME_RAYS - 1) - 0.5);
    reach.push(castGrid(w.terrain, p.x, p.y, Math.cos(a), Math.sin(a), stats.range, 'barricades', openTo(w, p.index)).distance);
  }
  w.emit({ type: 'flame', player: p.index, x: p.x, y: p.y, dir: p.dir, spread, reach, start });
}

/** Un pulso de calor: quema a todos los que estén dentro del abanico, sin que unos cubran a otros. */
function burnAhead(w: World, p: Player, stats: WeaponStats): void {
  announce(w, p, 'flamethrower', 0.5);
  p.arsenal.spend('flamethrower');
  const aim = (p.dir / 8) * TAU;
  const half = (stats.spread / 720) * TAU;
  const caught = (x: number, y: number, r: number): boolean => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d - r >= stats.range) return false;
    // De cerca un cuerpo ocupa más ángulo: por eso el margen crece.
    if (d > r && Math.abs(turnTo(aim, Math.atan2(y - p.y, x - p.x))) > half + Math.asin(r / d)) return false;
    return fireReaches(w, p, x, y, r * 0.8);
  };

  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (e.dead || !caught(e.x, e.y, hitRadiusOf(e))) continue;
    if (e.kind !== 'devil') {
      const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
      const push = e.kind === 'zombie' ? stats.knockback : 0;
      e.kx += ((e.x - p.x) / d) * push;
      e.ky += ((e.y - p.y) / d) * push;
      setAblaze(e, stats.burn, stats.damage * FLAME.burnRate, p.index);
    }
    scorchEnemy(w, e, stats.damage, p.index);
  }
  for (const o of bulletVictims(w, p.index)) {
    if (o.invulnerable > 0 || !caught(o.x, o.y, PLAYER.hitRadius)) continue;
    o.burn = FLAME.rivalBurn;
    o.burnRate = stats.damage * FLAME.burnRate;
    o.burnOwner = p.index;
    hurtPlayer(w, o, stats.damage, { owner: p.index, kind: 'fire' });
  }
  // Las barricadas y las torretas no se queman; los barriles estallan y los autos se calientan hasta estallar.
  for (const o of w.terrain.obstacles) if (o.kind === 'barrel' && caught(o.x, o.y, BARREL.radius)) ignite(w, o, p.index);
  const heated = new Set<Obstacle>();
  for (let i = 0; i < FLAME_RAYS; i++) {
    const a = aim + half * 2 * (i / (FLAME_RAYS - 1) - 0.5);
    const { obstacle } = castGrid(w.terrain, p.x, p.y, Math.cos(a), Math.sin(a), stats.range, 'barricades', openTo(w, p.index));
    if (obstacle?.car) heated.add(obstacle);
  }
  for (const o of heated) damageObstacle(w, o, stats.damage, p.index, 0, 0);
}

/** ¿Llega el fuego hasta un cuerpo? Basta con que alcance uno de sus lados. Lo detienen los muros y, en Duelo, las barricadas del rival. */
function fireReaches(w: World, { x: x0, y: y0, index }: Player, x1: number, y1: number, r: number): boolean {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const sx = (-(y1 - y0) / d) * r;
  const sy = ((x1 - x0) / d) * r;
  return [0, 1, -1].some((side) => {
    const dx = x1 + sx * side - x0;
    const dy = y1 + sy * side - y0;
    const far = Math.hypot(dx, dy);
    return far < 1e-6 || !castGrid(w.terrain, x0, y0, dx / far, dy / far, far, 'barricades', openTo(w, index)).blocked;
  });
}

// ───────────────────────────── Proyectiles ─────────────────────────────

function launchRocket(w: World, p: Player, stats: WeaponStats): void {
  announce(w, p, 'rocket', 1.8);
  p.arsenal.spend('rocket');
  const s = w.shots.obtain();
  const dx = DIR_X[p.dir];
  const dy = DIR_Y[p.dir];
  // Pegado a un muro sale desde el propio jugador, para no nacer al otro lado.
  const clear = isFree(w.terrain, p.x + dx * MUZZLE, p.y + dy * MUZZLE, ROCKET.radius, false, false);
  s.kind = 'rocket';
  s.x = s.px = p.x + (clear ? dx * MUZZLE : 0);
  s.y = s.py = p.y + (clear ? dy * MUZZLE : 0);
  s.vx = dx * ROCKET.startSpeed;
  s.vy = dy * ROCKET.startSpeed;
  s.z = s.pz = 17;
  s.vz = 0;
  s.age = 0;
  s.owner = p.index;
  s.damage = stats.damage;
  s.blastRadius = stats.blastRadius;
  s.cluster = stats.cluster;
  s.spin = 0;
}

function throwGrenade(w: World, p: Player, id: 'grenade' | 'decoy' | SmokeId, stats: WeaponStats): void {
  announce(w, p, id, 1);
  p.arsenal.spend(id);
  const s = w.shots.obtain();
  const speed = (stats.range * GRENADE.drag) / (1 - Math.exp(-GRENADE.drag * GRENADE.fuse));
  s.kind = id;
  s.x = s.px = p.x;
  s.y = s.py = p.y;
  s.vx = DIR_X[p.dir] * speed;
  s.vy = DIR_Y[p.dir] * speed;
  s.z = s.pz = 20;
  s.vz = 95;
  s.age = 0;
  s.ringing = -1;
  s.owner = p.index;
  s.damage = stats.damage;
  s.blastRadius = stats.blastRadius;
  s.cluster = stats.cluster;
  s.spin = 0;
}

// ───────────────────────────── Colocables ─────────────────────────────

/** Casilla a la que mira un jugador: ahí coloca barriles, barricadas y torretas. */
export const cellInFront = (p: Player): [cx: number, cy: number] => [
  Math.floor(p.x / CELL) + Math.round(DIR_X[p.dir]), Math.floor(p.y / CELL) + Math.round(DIR_Y[p.dir]),
];

function placeObstacle(w: World, p: Player, id: 'barrel' | 'barricade' | TurretId): boolean {
  const [cx, cy] = cellInFront(p);
  // Sin unidades solo sirve para desmontar.
  if (p.arsenal.ammo[id] <= 0 || !canPlace(w, cx, cy, p)) return false;
  const health = id === 'barrel' ? BARREL.meleeHealth : w.unlocks.stats[id].health;
  const turret = isTurret(id) ? createTurret(id, (p.dir / 8) * TAU) : null;
  const o = w.terrain.add(isTurret(id) ? 'turret' : id, cx, cy, health, p.index, w.time, turret);
  p.arsenal.spend(id);
  w.emit({ type: 'place', what: id, x: o.x, y: o.y });
  return true;
}

/**
 * Lo que un jugador puede quitar de la casilla que mira: una torreta, con cualquier torreta en la mano, o una barricada,
 * con otra en la mano. En Duelo cada uno quita solo sus barricadas. Donde van por unidades, se puede sacar aunque no quede ninguna.
 */
export function removable(w: World, p: Player): Obstacle | null {
  const { current } = p.arsenal;
  if (current !== 'barricade' && !isTurret(current)) return null;
  const o = w.terrain.obstacleAt(...cellInFront(p));
  if (current !== 'barricade') return o?.turret ? o : null;
  return o?.kind === 'barricade' && isAlly(w, p.index, o.owner) ? o : null;
}

/**
 * Mantener el botón frente a una defensa que se puede quitar la desmonta y la devuelve.
 * Hay que empezar a pulsar mirándola: así no se desmonta la que se acaba de poner.
 */
function dismantle(w: World, p: Player, c: Command, dt: number): boolean {
  const o = removable(w, p);
  if (!o || !(c.fire || c.firePressed)) {
    p.dismantling = null;
    return false;
  }
  if (c.firePressed) {
    p.dismantling = o;
    p.dismantled = 0;
  }
  // Sin haber empezado a pulsar frente a ella no la quita. Las barricadas, además, se siguen colocando en fila.
  if (p.dismantling !== o) return o.turret !== null;
  p.dismantled += dt;
  if (p.dismantled < TURRET.dismantleTime) return true;
  p.dismantling = null;
  w.terrain.remove(o);
  // Vuelve a quien la compró, aunque la quite su compañero.
  const home = w.economy ? w.players[o.owner] ?? p : p;
  home.arsenal.ammo[o.turret?.id ?? 'barricade']++;
  // Las barricadas se colocan sin soltar el botón: sin esta espera pondría otra en el mismo lugar.
  if (!o.turret) p.arsenal.holdFire();
  w.emit({ type: 'dismantle', what: o.turret ? 'turret' : 'barricade', x: o.x, y: o.y });
  return true;
}

/** Una casilla admite un objeto si es suelo y no hay nada ni nadie encima. Ni dentro de un refugio ni frente a su puerta. */
export function canPlace(w: World, cx: number, cy: number, placer: Player | null): boolean {
  if (w.terrain.tile(cx, cy) !== Tile.Floor || w.terrain.obstacleAt(cx, cy) || isReserved(w, cx, cy)) return false;
  const x = (cx + 0.5) * CELL;
  const y = (cy + 0.5) * CELL;
  const covers = (bx: number, by: number, r: number): boolean => {
    const nx = clamp(bx, x - CELL / 2, x + CELL / 2);
    const ny = clamp(by, y - CELL / 2, y + CELL / 2);
    return (bx - nx) ** 2 + (by - ny) ** 2 < r * r;
  };
  for (const c of w.crates) if ((c.active || c.permanent) && covers(c.x, c.y, 8)) return false;
  for (const o of w.players) if (o !== placer && o.alive && covers(o.x, o.y, PLAYER.radius)) return false;
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (!e.dead && covers(e.x, e.y, e.radius - 2)) return false;
  }
  return true;
}

function placeTrap(w: World, p: Player, kind: 'claymore' | 'charge', stats: WeaponStats): boolean {
  let x = p.x + DIR_X[p.dir] * stats.range;
  let y = p.y + DIR_Y[p.dir] * stats.range;
  if (!isFree(w.terrain, x, y, 6, true, true)) {
    x = p.x;
    y = p.y;
  }
  if (inDoorway(w, x, y)) return false; // la puerta la aplastaría
  const t = w.traps.obtain();
  t.kind = kind;
  t.x = x;
  t.y = y;
  t.dir = p.dir;
  t.owner = p.index;
  t.age = 0;
  t.damage = stats.damage;
  t.blastRadius = stats.blastRadius;
  t.cluster = stats.cluster;
  if (kind === 'charge') p.arsenal.chargePlaced = true;
  p.arsenal.spend(kind);
  w.emit({ type: 'place', what: kind, x, y });
  return true;
}

function useCharge(w: World, p: Player, stats: WeaponStats): boolean {
  if (!p.arsenal.chargePlaced) return placeTrap(w, p, 'charge', stats);
  for (let i = w.traps.count - 1; i >= 0; i--) {
    const t = w.traps.items[i];
    if (t.kind !== 'charge' || t.owner !== p.index) continue;
    addBlast(w, t.x, t.y, stats.blastRadius, t.damage, t.owner, 'charge', stats.cluster);
    w.traps.releaseAt(i);
  }
  p.arsenal.chargePlaced = false;
  p.arsenal.dropIfEmpty();
  return true;
}
