/** Torretas: buscan un objetivo, giran hacia él y disparan solas. */
import { DT, ROCKET, SHELL, TURRET, TURRETS } from '../config/balance';
import type { TurretId } from '../config/types';
import { clamp, TAU, turnTo } from '../core/math';
import type { Enemy, Shot, Turret } from '../entities/entities';
import type { World } from '../modes/world';
import { underRoof } from '../systems/refuges';
import type { WeaponStats } from '../systems/unlocks';
import { hasSight, type Obstacle } from '../world/terrain';
import { fireBullet } from './fire';

/** Con mucha gente, el mortero compara como mucho a estos enemigos. */
const MORTAR_SAMPLE = 24;

export function updateTurrets(w: World, dt: number): void {
  for (const o of w.terrain.turrets) operate(w, o, o.turret!, dt);
}

function operate(w: World, o: Obstacle, t: Turret, dt: number): void {
  t.recoil = Math.max(0, t.recoil - dt * 7);
  if (w.time - o.born < TURRETS[t.id].deploy) return;
  // Puede quedar un poco por debajo de cero para no perder fracciones de cadencia.
  t.cooldown = Math.max(-dt, t.cooldown - dt);

  const stats = w.unlocks.stats[t.id];
  if (t.target && (t.target.dead || t.target.id !== t.targetId)) {
    t.target = null;
    t.scan = 0;
  }
  if (--t.scan <= 0) {
    // El desfase por casilla evita que todas busquen en el mismo tick.
    t.scan = TURRET.scanTicks + (o.cell % 4);
    t.target = chooseTarget(w, o, t.id, stats);
    if (t.target) t.targetId = t.target.id;
  }
  if (!t.target) {
    // Sin nadie a la vista, vigila de lado a lado.
    t.angle += Math.sin(w.time * 1.1 + o.cell) * 0.5 * dt;
    return;
  }

  const aim = aimPoint(w, o, t.id, t.target);
  const want = Math.atan2(aim.y - o.y, aim.x - o.x);
  const off = turnTo(t.angle, want);
  const step = TURRETS[t.id].turn * dt;
  t.angle += clamp(off, -step, step);
  if (Math.abs(off) > TURRET.aimTolerance || t.cooldown > 0) return;
  if (t.id !== 'mortar' && !hasSight(w.terrain, o.x, o.y, t.target.x, t.target.y)) {
    t.scan = 0;
    return;
  }

  t.cooldown += 1 / stats.rate;
  t.recoil = 1;
  if (t.id === 'sentry') shootBullet(w, o, want, stats);
  else if (t.id === 'mortar') lobShell(w, o, want, aim, stats);
  else launchMissiles(w, o, t, want, stats);
  t.shots += stats.pellets;
}

// ───────────────────────────── Puntería ─────────────────────────────

function chooseTarget(w: World, o: Obstacle, id: TurretId, stats: WeaponStats): Enemy | null {
  if (w.enemies.count === 0) return null;
  if (id === 'mortar') return thickestCrowd(w, o, stats);
  let best: Enemy | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (e.dead || e.entering) continue;
    const d = Math.hypot(e.x - o.x, e.y - o.y);
    if (d > stats.range) continue;
    // Para el lanzacohetes, cualquier diablo o preso gigante a tiro va antes que el zombie más cercano.
    const score = id === 'launcher' && e.kind === 'zombie' ? d + stats.range : d;
    if (score >= bestScore || !hasSight(w.terrain, o.x, o.y, e.x, e.y)) continue;
    best = e;
    bestScore = score;
  }
  return best;
}

/** El enemigo con más compañía alrededor. El mortero no necesita verlo: lanza por encima de los muros, pero no a través de un techo. */
function thickestCrowd(w: World, o: Obstacle, stats: WeaponStats): Enemy | null {
  const stride = Math.ceil(w.enemies.count / MORTAR_SAMPLE);
  let best: Enemy | null = null;
  let most = 0;
  for (let i = w.tick % stride; i < w.enemies.count; i += stride) {
    const e = w.enemies.items[i];
    if (e.dead || e.entering) continue;
    const d = Math.hypot(e.x - o.x, e.y - o.y);
    if (d < SHELL.minRange || d > stats.range || underRoof(w, e.x, e.y)) continue;
    const crowd = w.spatial.query(e.x, e.y, stats.blastRadius * 0.8) + (e.kind === 'zombie' ? 0 : 2);
    if (crowd <= most) continue;
    most = crowd;
    best = e;
  }
  return best;
}

const shellFlight = (distance: number): number => SHELL.flightBase + distance / SHELL.speed;

/** Dónde estará el objetivo cuando llegue el disparo. */
function aimPoint(w: World, o: Obstacle, id: TurretId, e: Enemy): { x: number; y: number } {
  if (id === 'sentry') return e;
  const d = Math.hypot(e.x - o.x, e.y - o.y);
  const flight = id === 'mortar' ? shellFlight(d) : (d * 2) / (ROCKET.startSpeed + ROCKET.topSpeed);
  // Cuenta lo que avanza de verdad: quien empuja contra una barricada no se mueve.
  const moved = Math.min(e.speed, Math.hypot(e.x - e.px, e.y - e.py) / DT);
  const x = e.x + e.sx * moved * flight;
  const y = e.y + e.sy * moved * flight;
  return hasSight(w.terrain, e.x, e.y, x, y) ? { x, y } : e;
}

// ───────────────────────────── Disparo ─────────────────────────────

function shootBullet(w: World, o: Obstacle, angle: number, stats: WeaponStats): void {
  announce(w, o, 'sentry', angle);
  const spread = (stats.spread / 360) * TAU * (w.rng.next() - 0.5);
  fireBullet(w, { x: o.x, y: o.y, owner: o.owner, length: TURRETS.sentry.muzzle, turret: true }, 'sentry', angle + spread, stats);
}

function lobShell(w: World, o: Obstacle, angle: number, aim: { x: number; y: number }, stats: WeaponStats): void {
  announce(w, o, 'mortar', angle);
  const s = newShot(w, o, 'shell', angle, 0, stats);
  const flight = shellFlight(Math.hypot(aim.x - o.x, aim.y - o.y));
  s.vx = (aim.x - s.x) / flight;
  s.vy = (aim.y - s.y) / flight;
  s.z = s.pz = 26;
  // El impulso justo para volver al suelo al terminar el vuelo.
  s.vz = (SHELL.gravity * flight) / 2 - s.z / flight;
}

function launchMissiles(w: World, o: Obstacle, t: Turret, angle: number, stats: WeaponStats): void {
  announce(w, o, 'launcher', angle);
  for (let i = 0; i < stats.pellets; i++) {
    // Alterna el cajón izquierdo y el derecho; en una salva, los dos se abren un poco.
    const side = (t.shots + i) % 2 === 0 ? 1 : -1;
    const heading = angle + (stats.pellets > 1 ? side * 0.05 : 0);
    const s = newShot(w, o, 'missile', heading, side * 6.5, stats);
    s.vx = Math.cos(heading) * ROCKET.startSpeed;
    s.vy = Math.sin(heading) * ROCKET.startSpeed;
    s.z = s.pz = 24;
    s.vz = 0;
  }
}

function announce(w: World, o: Obstacle, turret: TurretId, angle: number): void {
  const { muzzle } = TURRETS[turret];
  w.emit({ type: 'turretFire', turret, x: o.x + Math.cos(angle) * muzzle, y: o.y + Math.sin(angle) * muzzle, angle });
}

/** Proyectil recién salido de la boca del arma. `aside` lo corre hacia su derecha. */
function newShot(w: World, o: Obstacle, kind: 'shell' | 'missile', angle: number, aside: number, stats: WeaponStats): Shot {
  const { muzzle } = TURRETS[kind === 'shell' ? 'mortar' : 'launcher'];
  const s = w.shots.obtain();
  s.kind = kind;
  s.x = s.px = o.x + Math.cos(angle) * muzzle - Math.sin(angle) * aside;
  s.y = s.py = o.y + Math.sin(angle) * muzzle + Math.cos(angle) * aside;
  s.age = 0;
  s.spin = 0;
  s.owner = o.owner;
  s.damage = stats.damage;
  s.blastRadius = stats.blastRadius;
  s.cluster = stats.cluster;
  return s;
}
