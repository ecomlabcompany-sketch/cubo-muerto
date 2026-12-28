/**
 * Enemigos sin presa a su alcance: todas están detrás de la puerta cerrada de un refugio. Se acercan a la zona y deambulan por ella, de
 * un lugar a otro y cada uno por su lado, en vez de amontonarse en la puerta. Apenas se abra, o alguien quede afuera, vuelven a perseguir.
 */
import { CELL, REFUGE } from '../config/balance';
import { TAU } from '../core/math';
import type { World } from '../modes/world';
import type { Shelter } from '../systems/refuges';
import { refugeAt } from '../world/refuges';
import { hasClearWalk } from '../world/terrain';
import { followFlow, steer } from './enemies';
import type { Enemy } from './entities';

/** Lugares que compara antes de escoger el siguiente. */
const CHOICES = 9;

export function roam(w: World, e: Enemy): void {
  const { roam: zone } = REFUGE;
  const den = denOf(w, e);
  const away = den?.lair.distanceAt(e.x, e.y) ?? Infinity;
  const far = Math.min(zone.farMax, zone.far + zone.perEnemy * w.enemies.count);
  // Cada uno se detiene a su propia distancia: así no llegan todos al mismo borde.
  if (den && away < Infinity && away > far * (e.roaming ? 1.4 : 0.45 + 0.55 * ((e.id * 0.618) % 1))) {
    e.roaming = false;
    followFlow(w, e, den.lair, 0, 0);
    return;
  }
  if (!e.roaming) {
    e.roaming = true;
    e.spotFor = e.restFor = 0;
  }
  if (e.restFor > 0) return;
  if (e.spotFor > 0) {
    const [dx, dy] = [e.spotX - e.x, e.spotY - e.y];
    if (Math.hypot(dx, dy) > 8) {
      steer(e, dx, dy);
      return;
    }
    e.spotFor = 0;
    e.restFor = w.rng.range(zone.rest[0], zone.rest[1]);
    return;
  }
  pickSpot(w, e, den, far);
}

/** El refugio cerrado más cercano que tenga adentro a alguien que perseguir. */
function denOf(w: World, e: Enemy): Shelter | null {
  let best: Shelter | null = null;
  let nearest = Infinity;
  w.refuges.forEach((s, i) => {
    const d = Math.hypot(s.plan.porch.x - e.x, s.plan.porch.y - e.y);
    if (s.open || d >= nearest || !w.hunt.quarry.some((q) => refugeAt(w.map, q.x, q.y) === i)) return;
    best = s;
    nearest = d;
  });
  const den = best as Shelter | null;
  den?.lair.update(den.plan.porch.x, den.plan.porch.y);
  return den;
}

/** Escoge a dónde caminar: un lugar al que llegue derecho, con poca gente, ni pegado a la puerta ni fuera de la zona. */
function pickSpot(w: World, e: Enemy, den: Shelter | null, far: number): void {
  const { near, step, elbow, pace } = REFUGE.roam;
  let best = Infinity;
  for (let i = 0; i < CHOICES; i++) {
    const angle = w.rng.next() * TAU;
    const d = w.rng.range(step[0], step[1]);
    const [x, y] = [e.x + Math.cos(angle) * d, e.y + Math.sin(angle) * d];
    if (!hasClearWalk(w.terrain, e.x, e.y, x, y, e.radius)) continue;
    const away = den ? den.lair.distanceAt(x, y) : near;
    const outside = away < near ? near - away : away > far ? Math.min(away - far, far) : 0;
    const score = w.spatial.query(x, y, elbow) + (outside / CELL) * 3;
    if (score >= best) continue;
    best = score;
    e.spotX = x;
    e.spotY = y;
    e.spotFor = (d / (e.speed * pace)) * 1.4 + 0.5;
  }
  // Rodeado por todas partes: espera un momento y vuelve a mirar.
  if (best === Infinity) e.restFor = w.rng.range(0.3, 0.8);
}
