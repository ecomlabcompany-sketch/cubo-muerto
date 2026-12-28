/** Armas y mejoras conseguidas en la partida. Una vez logradas no se pierden. */
import { AMMO, WEAPONS, type WeaponNumbers } from '../config/balance';
import { MILESTONES, type Milestone } from '../config/milestones';
import type { WeaponId } from '../config/types';
import { magazineOf, WEAPON_IDS } from '../config/weapons';

export interface WeaponStats extends WeaponNumbers {
  /** Añade explosiones pequeñas alrededor de la principal. */
  cluster: boolean;
  /** Balas que caben en su cargador, o 0 si no recarga. */
  magazine: number;
}

/** De quién son las mejoras de un arma. La M16 no tiene propias: recibe las de la AK-47. El señuelo, las de la granada. */
const teacherOf = (weapon: WeaponId): WeaponId => (weapon === 'm16' ? 'ak47' : weapon === 'decoy' ? 'grenade' : weapon);

/** Números de un arma con las mejoras dadas. Dentro de una familia, la última reemplaza a la anterior. */
export function computeStats(weapon: WeaponId, reached: readonly Milestone[]): WeaponStats {
  const base = WEAPONS[weapon];
  const size = magazineOf(weapon)?.size ?? 0;
  const stats: WeaponStats = { ...base, cluster: false, magazine: size };
  for (const { weapon: owner, upgrade } of reached) {
    if (owner !== teacherOf(weapon) || !upgrade) continue;
    switch (upgrade.family) {
      case 'rate': stats.rate = base.rate * upgrade.value; break;
      case 'damage': stats.damage = base.damage * upgrade.value; break;
      case 'ammo':
        stats.ammo = base.ammo * upgrade.value;
        stats.magazine = size * upgrade.value;
        break;
      case 'range': stats.range = base.range * upgrade.value; break;
      case 'spread': stats.spread = upgrade.value; break;
      case 'blast': stats.blastRadius = base.blastRadius * upgrade.value; break;
      case 'cluster': stats.cluster = true; break;
      case 'armor': stats.health = base.health * upgrade.value; break;
      case 'salvo': stats.pellets = base.pellets * upgrade.value; break;
      case 'burn': stats.burn = base.burn * upgrade.value; break;
    }
  }
  if (AMMO.infinite) stats.ammo = Infinity;
  return stats;
}

export class Unlocks {
  /** Cuántos hitos de la lista se han conseguido. La lista está ordenada por número. */
  private count = 0;
  readonly weapons = new Set<WeaponId>(['pistol']);
  readonly stats = {} as Record<WeaponId, WeaponStats>;

  constructor() {
    this.refresh(WEAPON_IDS);
  }

  get reached(): readonly Milestone[] {
    return MILESTONES.slice(0, this.count);
  }

  has(m: Milestone): boolean {
    return MILESTONES.indexOf(m) < this.count;
  }

  /** Concede todos los hitos hasta ese multiplicador y devuelve los nuevos. */
  advance(multiplier: number): Milestone[] {
    const from = this.count;
    while (this.count < MILESTONES.length && MILESTONES[this.count].at <= multiplier) this.count++;
    if (this.count === from) return [];
    const gained = MILESTONES.slice(from, this.count);
    for (const m of gained) if (!m.upgrade) this.weapons.add(m.weapon);
    const improved = new Set(gained.map((m) => m.weapon));
    this.refresh(WEAPON_IDS.filter((id) => improved.has(teacherOf(id))));
    return gained;
  }

  unlockAll(): void {
    this.advance(Infinity);
  }

  private refresh(weapons: Iterable<WeaponId>): void {
    const reached = this.reached;
    for (const id of weapons) this.stats[id] = computeStats(id, reached);
  }
}
