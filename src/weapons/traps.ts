/** Minas claymore y cargas remotas ya colocadas. */
import { CLAYMORE } from '../config/balance';
import type { World } from '../modes/world';
import type { Trap } from '../entities/entities';
import { hasSight } from '../world/terrain';
import { addBlast } from './blasts';

export function updateTraps(w: World, dt: number): void {
  for (let i = w.traps.count - 1; i >= 0; i--) {
    const t = w.traps.items[i];
    const before = t.age;
    t.age += dt;
    if (t.kind !== 'claymore') continue;
    if (before < CLAYMORE.armTime && t.age >= CLAYMORE.armTime) w.emit({ type: 'armed', x: t.x, y: t.y });
    if (t.age < CLAYMORE.armTime || !isTriggered(w, t)) continue;
    w.traps.releaseAt(i);
    addBlast(w, t.x, t.y, t.blastRadius, t.damage, t.owner, 'claymore', t.cluster);
  }
}

function isTriggered(w: World, t: Trap): boolean {
  const r = CLAYMORE.triggerRadius;
  if (w.duel) {
    return w.players.some((p) => p.index !== t.owner && p.alive && p.invulnerable <= 0
      && Math.hypot(p.x - t.x, p.y - t.y) < r && hasSight(w.terrain, t.x, t.y, p.x, p.y));
  }
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) < r && hasSight(w.terrain, t.x, t.y, e.x, e.y)) return true;
  }
  return false;
}

/** Retira la carga pendiente de un jugador (al morir en Duelo pierde su arsenal). */
export function removeCharges(w: World, owner: number): void {
  for (let i = w.traps.count - 1; i >= 0; i--) {
    const t = w.traps.items[i];
    if (t.kind === 'charge' && t.owner === owner) w.traps.releaseAt(i);
  }
}
