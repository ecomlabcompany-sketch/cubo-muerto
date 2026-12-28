/** Cajas de armas: curan y dan un arma de las desbloqueadas. */
import { CRATE, PLAYER } from '../config/balance';
import type { WeaponId } from '../config/types';
import { inDuel } from '../config/weapons';
import { healAgents } from '../entities/agents';
import type { Crate, Player } from '../entities/entities';
import type { World } from '../modes/world';
import { giveWeapon } from './rewards';
import { healthOf } from './sodas';

/** Lo que dan donde las armas se compran. */
const LOOT: readonly WeaponId[] = ['uzi', 'shotgun'];

export function createCrates(w: World): Crate[] {
  return w.map.crates.map(({ x, y }) => ({ x, y, active: true, timer: 0, permanent: true, born: -10 }));
}

/** Caja que dejan los diablos y los presos gigantes al morir: se queda hasta que alguien la recoja. `delay`: segundos que tarda en salir. */
export function dropCrate(w: World, x: number, y: number, delay = 0): void {
  w.crates.push({ x, y, active: delay <= 0, timer: delay, permanent: false, born: w.time });
  if (delay <= 0) w.emit({ type: 'crateSpawn', x, y });
}

export function updateCrates(w: World, dt: number): void {
  for (let i = w.crates.length - 1; i >= 0; i--) {
    const c = w.crates[i];
    if (!c.active) {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.active = true;
        c.born = w.time;
        w.emit({ type: 'crateSpawn', x: c.x, y: c.y });
      }
      continue;
    }
    for (const p of w.players) {
      if (!p.alive || Math.hypot(p.x - c.x, p.y - c.y) >= PLAYER.radius + CRATE.radius) continue;
      open(w, p, c);
      if (c.permanent) {
        c.active = false;
        c.timer = CRATE.respawn;
      } else w.crates.splice(i, 1);
      break;
    }
  }
}

function open(w: World, p: Player, c: Crate): void {
  p.health = Math.min(healthOf(p), p.health + CRATE.heal);
  healAgents(w, p.index, CRATE.heal);
  const weapon = drawWeapon(w, p);
  if (weapon) giveWeapon(p, weapon);
  w.emit({ type: 'pickup', player: p.index, weapon, x: c.x, y: c.y });
}

/** Sortea entre las armas desbloqueadas: cuanto menos munición tiene una, más probable es. */
export function drawWeapon(w: World, p: Player): WeaponId | null {
  if (w.economy) {
    // La que le falte de las dos. Con ambas, la caja solo cura.
    const missing = LOOT.filter((id) => !p.arsenal.usable(id));
    return missing.length > 0 ? w.rng.pick(missing) : null;
  }
  // Las torretas y el apoyo son solo contra zombies: en Duelo no salen.
  const options = [...w.unlocks.weapons].filter((id) => id !== 'pistol' && (!w.duel || inDuel(id)));
  const weights = options.map((id) => {
    const ammo = p.arsenal.ammo[id];
    const full = w.unlocks.stats[id].ammo;
    // Se compara antes de dividir: con munición infinita, ∞ / ∞ no es un número y arruinaría el sorteo.
    const missing = ammo >= full ? 0 : 1 - ammo / full;
    return CRATE.weightFull + CRATE.weightNeed * missing;
  });
  const i = w.rng.weighted(weights);
  return i < 0 ? null : options[i];
}
