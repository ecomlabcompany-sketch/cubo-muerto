/** Explosiones y reacción en cadena de barriles y autos. */
import { BARREL, boomOf, CAR, EXPLOSION, GAS } from '../config/balance';
import { TAU } from '../core/math';
import type { Blast, BlastSource } from '../entities/entities';
import { hurtEnemy } from '../entities/enemies';
import { hurtPlayer } from '../entities/players';
import type { World } from '../modes/world';
import { hasSight, type Obstacle } from '../world/terrain';
import { damageObstacle } from './fire';

/** Programa una explosión para este mismo tick; con racimo, añade cinco pequeñas alrededor. */
export function addBlast(
  w: World, x: number, y: number, radius: number, damage: number, owner: number, source: BlastSource, cluster = false,
): void {
  const automatic = source === 'mortar' || source === 'launcher';
  queue(w, x, y, radius, damage, owner, source, automatic, 0);
  if (!cluster) return;
  const c = EXPLOSION.cluster;
  const turn = w.rng.next() * TAU;
  for (let i = 0; i < c.count; i++) {
    const angle = turn + (i / c.count) * TAU;
    const cx = x + Math.cos(angle) * radius * c.distance;
    const cy = y + Math.sin(angle) * radius * c.distance;
    const delay = w.rng.range(c.delayMin, c.delayMax);
    // Las que caerían detrás de un muro estallan pegadas a este lado.
    const reach = hasSight(w.terrain, x, y, cx, cy) ? 1 : 0.35;
    queue(w, x + (cx - x) * reach, y + (cy - y) * reach, radius * c.radius, damage * c.damage, owner, 'cluster', automatic, delay);
  }
}

function queue(
  w: World, x: number, y: number, radius: number, damage: number, owner: number, source: BlastSource, automatic: boolean, delay: number,
): void {
  const b = w.blasts.obtain();
  b.x = x;
  b.y = y;
  b.radius = radius;
  b.damage = damage;
  b.owner = owner;
  b.source = source;
  b.automatic = automatic;
  b.delay = delay;
}

export function updateBlasts(w: World, dt: number): void {
  for (let i = 0; i < w.blasts.count;) {
    const b = w.blasts.items[i];
    b.delay -= dt;
    if (b.delay > 0) {
      i++;
      continue;
    }
    const now: Blast = { ...b };
    w.blasts.releaseAt(i);
    explode(w, now);
  }
}

/**
 * Prende la mecha de un barril o de un auto. Si ya está encendido, o es un chasis quemado, no pasa nada.
 * `culprit` es el jugador que lo detona, o -1 si fue un enemigo: entonces la explosión es de quien lo colocó.
 */
export function ignite(w: World, o: Obstacle, culprit: number): void {
  if (o.fuse >= 0 || o.car?.wreck) return;
  o.fuse = o.car ? CAR.fuse : w.rng.range(BARREL.fuseMin, BARREL.fuseMax);
  o.culprit = culprit >= 0 ? culprit : o.owner;
}

export function updateObstacles(w: World, dt: number): void {
  const list = w.terrain.obstacles;
  for (let i = list.length - 1; i >= 0; i--) {
    const o = list[i];
    o.flash = Math.max(0, o.flash - dt);
    if (o.fuse < 0) continue;
    o.fuse -= dt;
    if (o.fuse > 0) continue;
    if (o.car) {
      // Queda como chasis antes de estallar: así ninguna cadena puede volver a él.
      o.car.wreck = true;
      o.health = 0;
      o.fuse = -1;
      o.born = w.time; // el chasis salta y arde un rato: se cuenta desde aquí
      const { blastRadius, damage } = boomOf(o.car.kind);
      addBlast(w, o.x, o.y, blastRadius, damage, o.culprit, o.car.kind === 'tanque' ? 'tank' : 'car');
      continue;
    }
    // Sale del mapa antes de estallar: así ninguna cadena puede volver a él.
    w.terrain.remove(o);
    const stats = w.unlocks.stats.barrel;
    addBlast(w, o.x, o.y, stats.blastRadius, stats.damage, o.culprit, 'barrel', stats.cluster);
  }
}

/** Parte del daño que llega a cierta distancia del centro. */
export function blastFalloff(distance: number, radius: number): number {
  const k = distance / radius;
  if (k >= 1) return 0;
  const inner = EXPLOSION.fullDamageZone;
  return k <= inner ? 1 : 1 - ((k - inner) / (1 - inner)) * (1 - EXPLOSION.edgeDamage);
}

/** ¿Llega la onda hasta un cuerpo? Basta con que alcance uno de sus lados. */
function reaches(w: World, b: Blast, x: number, y: number, r: number): boolean {
  if (hasSight(w.terrain, b.x, b.y, x, y)) return true;
  const d = Math.hypot(x - b.x, y - b.y) || 1;
  const sx = (-(y - b.y) / d) * r;
  const sy = ((x - b.x) / d) * r;
  return hasSight(w.terrain, b.x, b.y, x + sx, y + sy) || hasSight(w.terrain, b.x, b.y, x - sx, y - sy);
}

/** Nada de lo que hace un jugador rompe sus defensas ni las de su compañero; en Duelo, lo del rival sí. */
export const isAlly = (w: World, attacker: number, owner: number): boolean => attacker >= 0 && (!w.duel || attacker === owner);

function explode(w: World, b: Blast): void {
  w.emit({ type: 'explosion', x: b.x, y: b.y, radius: b.radius, source: b.source, automatic: b.automatic });

  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (e.dead || e.entering) continue;
    const dx = e.x - b.x;
    const dy = e.y - b.y;
    const d = Math.hypot(dx, dy);
    const power = blastFalloff(Math.max(0, d - e.radius * 0.6), b.radius);
    if (power <= 0 || !reaches(w, b, e.x, e.y, e.radius * 0.8)) continue;
    const n = d || 1;
    hurtEnemy(w, e, b.damage * power, dx / n, dy / n, EXPLOSION.knockback * power, true, !b.automatic, b.owner);
  }
  for (const p of w.players) {
    if (!p.alive) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    const power = blastFalloff(Math.max(0, d - 4), b.radius);
    if (power <= 0 || !reaches(w, b, p.x, p.y, 8)) continue;
    hurtPlayer(w, p, b.damage * power, { owner: b.owner, kind: 'blast', strayFactor: b.source === 'car' ? CAR.strayFactor : b.source === 'tank' ? GAS.tanque.strayFactor : undefined });
  }
  for (const o of [...w.terrain.obstacles]) {
    if (o.kind !== 'barrel' && !o.car && isAlly(w, b.owner, o.owner)) continue;
    const dx = o.x - b.x;
    const dy = o.y - b.y;
    const d = Math.hypot(dx, dy);
    const power = blastFalloff(Math.max(0, d - 12), b.radius);
    if (power <= 0 || !hasSight(w.terrain, b.x, b.y, o.x, o.y)) continue;
    const n = d || 1;
    damageObstacle(w, o, b.damage * power, b.owner, dx / n, dy / n);
  }
}
