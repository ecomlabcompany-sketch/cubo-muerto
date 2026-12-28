/** El molotov: se lanza, se rompe donde cae y deja un charco de fuego que quema a todo el que lo pise. Solo en los mapas con refugios. */
import { BARREL, BODIES, GRENADE, MOLOTOV, PLAYER, TICK_RATE } from '../config/balance';
import { DIR_X, DIR_Y, TAU } from '../core/math';
import { hurtAgent } from '../entities/agents';
import { setAblaze } from '../entities/enemies';
import type { Fire, Player, Shot } from '../entities/entities';
import { hurtPlayer } from '../entities/players';
import type { World } from '../modes/world';
import type { WeaponStats } from '../systems/unlocks';
import { castGrid, EVERYONE, isFree, type Obstacle } from '../world/terrain';
import { ignite } from './blasts';
import { damageObstacle } from './fire';

/** Direcciones en las que se mide hasta dónde llega el fuego. */
const RAYS = 32;
/** Altura de la que sale de la mano. */
const HAND = 22;

/** Vuela en arco, sin frenarse, y cae justo a su alcance. */
export function throwMolotov(w: World, p: Player, stats: WeaponStats): void {
  p.arsenal.spend('molotov');
  const { flight, gravity } = MOLOTOV;
  const s = w.shots.obtain();
  s.kind = 'molotov';
  s.x = s.px = p.x;
  s.y = s.py = p.y;
  s.vx = (DIR_X[p.dir] * stats.range) / flight;
  s.vy = (DIR_Y[p.dir] * stats.range) / flight;
  s.z = s.pz = HAND;
  s.vz = (gravity * flight) / 2 - HAND / flight;
  s.age = 0;
  s.owner = p.index;
  s.damage = stats.damage;
  s.blastRadius = stats.blastRadius;
  s.cluster = false;
  s.spin = 0;
}

/** Pasa por encima de todos. Se rompe al tocar el suelo o el primer muro. Devuelve true cuando se rompió. */
export function flyMolotov(w: World, s: Shot, dt: number): boolean {
  s.vz -= MOLOTOV.gravity * dt;
  s.z = Math.max(0, s.z + s.vz * dt);
  s.spin += dt * 11;
  const [x, y] = [s.x + s.vx * dt, s.y + s.vy * dt];
  if (isFree(w.terrain, x, y, GRENADE.radius, false, false)) {
    s.x = x;
    s.y = y;
    if (s.z > 0) return false;
  }
  setFire(w, s.x, s.y, s.blastRadius, s.damage, s.owner);
  return true;
}

/** Prende un charco en el piso. */
export function setFire(w: World, x: number, y: number, radius: number, damage: number, owner: number): void {
  const fire: Fire = { x, y, radius, age: 0, owner, damage, reach: [], cars: [], version: -1 };
  measure(w, fire);
  w.fires.push(fire);
  w.emit({ type: 'smash', x, y, radius });
}

/**
 * Hasta dónde llega. Lo detienen los muros, las puertas cerradas y los autos; las barricadas y las torretas no: pasa por debajo sin
 * dañarlas. Se vuelve a medir si algo cambió en el mapa: una puerta que se cierra lo corta.
 */
function measure(w: World, f: Fire): void {
  if (f.version === w.terrain.version) return;
  f.version = w.terrain.version;
  const cars = new Set<Obstacle>();
  const reach = Array.from({ length: RAYS }, (_, i) => {
    const a = (i / RAYS) * TAU;
    const { distance, obstacle } = castGrid(w.terrain, f.x, f.y, Math.cos(a), Math.sin(a), f.radius, 'barricades', EVERYONE);
    if (obstacle?.car) cars.add(obstacle);
    return distance;
  });
  f.cars = [...cars];
  // Si quedó igual, se conserva la misma lista: así el dibujo sabe que no tiene que rehacerse.
  if (reach.some((r, i) => r !== f.reach[i])) f.reach = reach;
}

/** Hasta dónde llega un charco hacia un punto, contando que al prender se va extendiendo. */
export function reachTo(f: Fire, x: number, y: number): number {
  const n = f.reach.length;
  const at = ((Math.atan2(y - f.y, x - f.x) / TAU + 1) % 1) * n;
  const i = Math.floor(at) % n;
  return (f.reach[i] + (f.reach[(i + 1) % n] - f.reach[i]) * (at - Math.floor(at))) * Math.min(1, f.age / MOLOTOV.spread);
}

/** ¿Llega el fuego a menos de `gap` de un punto? */
export function licks(f: Fire, x: number, y: number, gap: number): boolean {
  const d = Math.hypot(x - f.x, y - f.y);
  return d < f.radius + gap && d - gap < reachTo(f, x, y);
}

/** ¿Pisa el fuego un cuerpo de ese radio? No basta con rozar la orilla: hay que meter medio cuerpo. */
export const stepsOn = (f: Fire, x: number, y: number, r: number): boolean => licks(f, x, y, r / 2);

export function updateFires(w: World, dt: number): void {
  if (w.fires.length === 0) return;
  for (const f of w.fires) f.age += dt;
  if (w.fires.some((f) => f.age >= MOLOTOV.lasts)) w.fires = w.fires.filter((f) => f.age < MOLOTOV.lasts);
  // A las personas y a los autos les duele a golpes, no en cada tick.
  const beat = w.tick % Math.round(MOLOTOV.every * TICK_RATE) === 0;
  for (const f of w.fires) {
    measure(w, f);
    for (let i = 0; i < w.enemies.count; i++) {
      const e = w.enemies.items[i];
      if (e.dead || e.kind === 'devil' || !stepsOn(f, e.x, e.y, e.radius)) continue;
      setAblaze(e, MOLOTOV.burn[e.kind], f.damage * (e.kind === 'convict' ? MOLOTOV.convictFactor : 1), f.owner);
    }
    for (const o of w.terrain.obstacles) if (o.kind === 'barrel' && stepsOn(f, o.x, o.y, BARREL.radius)) ignite(w, o, f.owner);
    if (beat) for (const o of f.cars) if (!o.car!.wreck) damageObstacle(w, o, MOLOTOV.cars * MOLOTOV.every, f.owner, 0, 0);
  }
  if (!beat) return;
  // Con dos charcos encimados duele lo mismo que con uno.
  const caught = (x: number, y: number, r: number): boolean => w.fires.some((f) => stepsOn(f, x, y, r));
  const damage = MOLOTOV.people * MOLOTOV.every;
  for (const p of w.players) if (p.alive && caught(p.x, p.y, PLAYER.radius)) hurtPlayer(w, p, damage, { owner: -1, kind: 'floor' });
  for (const a of w.agents) if (a.alive && a.z <= 0 && caught(a.x, a.y, BODIES[a.squad].radius)) hurtAgent(w, a, damage, true);
}
