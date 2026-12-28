/** Entrega de armas y mejoras a los jugadores. */
import { PLAYER } from '../config/balance';
import { MILESTONES } from '../config/milestones';
import type { WeaponId } from '../config/types';
import { ARMORY } from '../config/weapons';
import type { Player } from '../entities/entities';
import type { World } from '../modes/world';

/** Armas de fuego a las que se pasa solo si se lleva la pistola. */
const AUTO_EQUIP: readonly WeaponId[] = ['uzi', 'ak47', 'shotgun'];

/** Da un arma con la munición completa. De la pistola se pasa solo a un arma de fuego y, al estrenar la AK-47, también de la UZI. */
export function giveWeapon(p: Player, weapon: WeaponId): void {
  const { current } = p.arsenal;
  const isNew = !p.arsenal.usable(weapon);
  p.arsenal.fill(weapon);
  const better = current === 'pistol' ? AUTO_EQUIP.includes(weapon) : current === 'uzi' && weapon === 'ak47' && isNew;
  if (PLAYER.autoEquip && better && p.arsenal.hasKey(weapon)) p.arsenal.select(weapon);
}

/** Comprueba si el multiplicador alcanzó hitos nuevos y reparte sus premios. */
export function grantMilestones(w: World): void {
  for (const milestone of w.unlocks.advance(w.combo.multiplier)) {
    if (!w.milestones.includes(milestone)) continue; // eso se compra, o esa mejora aquí no hace nada
    w.emit({ type: 'milestone', milestone });
    // Donde todo se compra, la racha solo mejora. Las mejoras de un arma sin comprar esperan a que la compre.
    if (w.economy) continue;
    const refills = !milestone.upgrade || milestone.upgrade.family === 'ammo';
    if (!refills) continue;
    for (const p of w.players) if (p.alive) giveWeapon(p, milestone.weapon);
  }
}

/**
 * Donde las armas se compran, quien empieza con la racha alta recibe desde el principio un paquete de cada explosivo y defensa que ella ya
 * había ganado, y una llamada de cada refuerzo. Las armas de fuego, no.
 */
export function giveStartingKit(w: World): void {
  const guns: readonly WeaponId[] = ARMORY;
  for (const m of MILESTONES) if (!m.upgrade && !guns.includes(m.weapon) && w.unlocks.has(m)) for (const p of w.players) giveWeapon(p, m.weapon);
}
