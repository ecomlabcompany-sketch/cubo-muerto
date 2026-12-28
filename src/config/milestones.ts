/**
 * Los 91 hitos del combo: 18 armas nuevas y 73 mejoras.
 * Cada uno se consigue la primera vez que el multiplicador llega a su número.
 */
import { UPGRADES as U } from './balance';
import type { UpgradeFamily, WeaponId } from './types';
import { WEAPON_INFO } from './weapons';

export interface Milestone {
  at: number;
  weapon: WeaponId;
  /** null cuando el hito entrega el arma. */
  upgrade: { family: UpgradeFamily; value: number } | null;
  /** «AK-47» para armas o «Fuego rápido» para mejoras. */
  text: string;
}

const arma = (at: number, weapon: WeaponId): Milestone => ({
  at, weapon, upgrade: null, text: WEAPON_INFO[weapon].name,
});

const mejora = (
  at: number, weapon: WeaponId, [family, value, text]: readonly [UpgradeFamily, number, string],
): Milestone => ({ at, weapon, upgrade: { family, value }, text });

const FUEGO_VELOZ = ['rate', U.rateFast, 'Fuego veloz'] as const;
const FUEGO_RAPIDO = ['rate', U.rateRapid, 'Fuego rápido'] as const;
const DANO_DOBLE = ['damage', U.damageDouble, 'Daño doble'] as const;
const DANO_CUADRUPLE = ['damage', U.damageQuad, 'Daño cuádruple'] as const;
const MUNICION_DOBLE = ['ammo', U.ammoDouble, 'Munición doble'] as const;
const MUNICION_CUADRUPLE = ['ammo', U.ammoQuad, 'Munición cuádruple'] as const;
const LARGO_ALCANCE = ['range', U.rangeLong, 'Largo alcance'] as const;
const ALCANCE_INFINITO = ['range', U.rangeInfinite, 'Alcance infinito'] as const;
/** En el riel, el largo alcance ya no tiene límite. */
const LARGO_ALCANCE_RIEL = ['range', U.rangeInfinite, 'Largo alcance'] as const;
const DISPARO_ANCHO = ['spread', U.spreadWide, 'Disparo ancho'] as const;
const DISPARO_MAS_ANCHO = ['spread', U.spreadWider, 'Disparo más ancho'] as const;
const GRAN_EXPLOSION = ['blast', U.blastBig, 'Gran explosión'] as const;
const EXPLOSION_MAYOR = ['blast', U.blastBigger, 'Explosión mayor'] as const;
const RACIMO = ['cluster', 1, 'Explosión en racimo'] as const;
const REFORZADA = ['armor', U.armorDouble, 'Reforzada'] as const;
const BLINDADA = ['armor', U.armorQuad, 'Blindada'] as const;
const SALVA_DOBLE = ['salvo', U.salvoDouble, 'Salva doble'] as const;
const LLAMA_ANCHA = ['spread', U.flameWide, 'Llama ancha'] as const;
const FUEGO_PERSISTENTE = ['burn', U.burnLong, 'Fuego persistente'] as const;

export const MILESTONES: readonly Milestone[] = [
  arma(2, 'uzi'),
  mejora(3, 'pistol', FUEGO_VELOZ),
  arma(5, 'ak47'),
  mejora(7, 'uzi', FUEGO_RAPIDO),
  mejora(8, 'pistol', DANO_DOBLE),
  arma(10, 'shotgun'),
  mejora(12, 'uzi', LARGO_ALCANCE),
  mejora(13, 'ak47', FUEGO_RAPIDO),
  arma(15, 'barrel'),
  mejora(17, 'ak47', MUNICION_DOBLE),
  mejora(18, 'shotgun', FUEGO_VELOZ),
  mejora(19, 'uzi', DANO_DOBLE),
  arma(20, 'grenade'),
  mejora(21, 'shotgun', MUNICION_DOBLE),
  mejora(23, 'ak47', LARGO_ALCANCE),
  arma(25, 'sentry'),
  mejora(26, 'barrel', MUNICION_DOBLE),
  arma(28, 'smoke'),
  arma(30, 'barricade'),
  mejora(31, 'shotgun', DISPARO_ANCHO),
  mejora(32, 'barrel', GRAN_EXPLOSION),
  mejora(33, 'grenade', RACIMO),
  mejora(34, 'sentry', FUEGO_VELOZ),
  mejora(35, 'shotgun', LARGO_ALCANCE),
  mejora(36, 'barrel', MUNICION_CUADRUPLE),
  mejora(37, 'barricade', REFORZADA),
  mejora(39, 'ak47', MUNICION_CUADRUPLE),
  arma(40, 'claymore'),
  mejora(41, 'shotgun', MUNICION_CUADRUPLE),
  mejora(42, 'grenade', MUNICION_DOBLE),
  mejora(43, 'shotgun', FUEGO_RAPIDO),
  mejora(44, 'barrel', EXPLOSION_MAYOR),
  mejora(45, 'grenade', GRAN_EXPLOSION),
  arma(46, 'armySmoke'),
  mejora(47, 'claymore', RACIMO),
  mejora(48, 'ak47', DANO_DOBLE),
  mejora(49, 'sentry', DANO_DOBLE),
  arma(50, 'rocket'),
  mejora(51, 'shotgun', DISPARO_MAS_ANCHO),
  mejora(52, 'grenade', MUNICION_CUADRUPLE),
  mejora(53, 'barricade', BLINDADA),
  mejora(54, 'claymore', MUNICION_DOBLE),
  arma(55, 'charge'),
  mejora(56, 'shotgun', DANO_DOBLE),
  mejora(57, 'grenade', EXPLOSION_MAYOR),
  mejora(58, 'claymore', GRAN_EXPLOSION),
  mejora(59, 'rocket', FUEGO_VELOZ),
  arma(60, 'mortar'),
  mejora(61, 'ak47', ALCANCE_INFINITO),
  mejora(62, 'claymore', EXPLOSION_MAYOR),
  mejora(63, 'charge', RACIMO),
  mejora(64, 'claymore', MUNICION_CUADRUPLE),
  mejora(65, 'sentry', LARGO_ALCANCE),
  mejora(66, 'rocket', MUNICION_DOBLE),
  mejora(67, 'mortar', FUEGO_VELOZ),
  mejora(68, 'charge', MUNICION_DOBLE),
  arma(70, 'rail'),
  mejora(72, 'rocket', GRAN_EXPLOSION),
  arma(73, 'flamethrower'),
  mejora(74, 'charge', GRAN_EXPLOSION),
  arma(75, 'launcher'),
  mejora(76, 'charge', MUNICION_CUADRUPLE),
  mejora(77, 'mortar', GRAN_EXPLOSION),
  mejora(78, 'rail', FUEGO_VELOZ),
  mejora(80, 'rail', MUNICION_DOBLE),
  mejora(82, 'sentry', FUEGO_RAPIDO),
  mejora(83, 'flamethrower', DANO_DOBLE),
  mejora(85, 'rocket', MUNICION_CUADRUPLE),
  mejora(87, 'launcher', FUEGO_VELOZ),
  mejora(88, 'flamethrower', LLAMA_ANCHA),
  mejora(90, 'ak47', DANO_CUADRUPLE),
  mejora(92, 'mortar', LARGO_ALCANCE),
  arma(93, 'minigun'),
  mejora(94, 'flamethrower', LARGO_ALCANCE),
  mejora(95, 'charge', EXPLOSION_MAYOR),
  mejora(97, 'launcher', GRAN_EXPLOSION),
  arma(99, 'juggernaut'),
  mejora(100, 'rail', FUEGO_RAPIDO),
  mejora(101, 'minigun', LARGO_ALCANCE),
  mejora(102, 'flamethrower', FUEGO_PERSISTENTE),
  mejora(103, 'mortar', RACIMO),
  mejora(105, 'rocket', EXPLOSION_MAYOR),
  mejora(107, 'minigun', DANO_DOBLE),
  mejora(108, 'launcher', SALVA_DOBLE),
  mejora(110, 'rail', MUNICION_CUADRUPLE),
  mejora(112, 'flamethrower', DANO_CUADRUPLE),
  mejora(115, 'mortar', EXPLOSION_MAYOR),
  mejora(118, 'sentry', DANO_CUADRUPLE),
  mejora(120, 'rocket', FUEGO_RAPIDO),
  mejora(122, 'launcher', FUEGO_RAPIDO),
  mejora(125, 'rail', LARGO_ALCANCE_RIEL),
];

/** De quién es una mejora. Donde se compran la M16 y el señuelo, que comparten las de la AK-47 y las de la granada, se nombran los dos. */
const PAIRS: Partial<Record<WeaponId, string>> = { ak47: 'AK-47 y M16', grenade: 'Granada y señuelo' };
const ownersOf = (m: Milestone, shop: boolean): string => (shop ? PAIRS[m.weapon] : undefined) ?? WEAPON_INFO[m.weapon].short;

/** Texto del aviso al conseguir un hito. `shop`: en este mapa se compra. */
export function milestoneMessage(m: Milestone, shop = false): string {
  return m.upgrade ? `${ownersOf(m, shop)}+: ${m.text}` : `Nueva arma: ${m.text}`;
}

/** Texto en la lista de la pausa: las armas nuevas van en mayúsculas. */
export function milestoneLabel(m: Milestone, shop = false): string {
  return m.upgrade ? `${ownersOf(m, shop)}+ ${m.text}` : m.text.toLocaleUpperCase('es');
}
