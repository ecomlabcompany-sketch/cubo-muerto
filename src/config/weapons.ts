/** Descripción de cada arma. Sus números están en balance.ts. */
import { CALLS, type Magazine, MAGAZINES, PACKS, PRICES, SODA, SODA_PRICES } from './balance';
import type { ItemId, SmokeId, SodaId, SquadId, TurretId, WeaponId } from './types';

export interface WeaponInfo {
  id: WeaponId;
  /** Tecla de selección directa (solo en Un jugador), por posición física. null: solo se llega cambiando de arma. */
  key: string | null;
  /** Nombre en singular, para mensajes de desbloqueo. */
  name: string;
  /** Prefijo de sus mejoras: «Escopeta+». */
  short: string;
  /** Etiqueta sobre la cabeza del jugador y en las cajas. */
  label: string;
  /** Es un arma que dispara al frente (no se coloca ni se lanza). */
  gun: boolean;
  /** Explicación para la pantalla de instrucciones. */
  help: string;
}

/** En el orden del teclado: así las recorren también las teclas de arma siguiente y anterior. */
export const WEAPON_LIST: readonly WeaponInfo[] = [
  // Armas: la fila de números.
  { id: 'pistol', key: 'Digit1', name: 'Pistola', short: 'Pistola', label: 'Pistola', gun: true, help: 'Munición infinita. Siempre la llevas.' },
  { id: 'uzi', key: 'Digit2', name: 'UZI', short: 'UZI', label: 'UZI', gun: true, help: 'Ráfaga automática con algo de dispersión.' },
  { id: 'shotgun', key: 'Digit3', name: 'Escopeta', short: 'Escopeta', label: 'Escopeta', gun: true, help: 'Abanico corto que barre grupos.' },
  { id: 'ak47', key: 'Digit4', name: 'AK-47', short: 'AK-47', label: 'AK-47', gun: true, help: 'Automática y potente, con buen alcance.' },
  { id: 'm16', key: null, name: 'M16', short: 'M16', label: 'M16', gun: true, help: 'Una ráfaga de tres por toque. Cada bala pega como la AK-47, y comparte sus mejoras.' },
  { id: 'grenade', key: 'Digit5', name: 'Granada', short: 'Granada', label: 'Granadas', gun: false, help: 'Rebota en los muros y estalla al momento.' },
  { id: 'molotov', key: null, name: 'Molotov', short: 'Molotov', label: 'Molotov', gun: false, help: 'Se rompe al caer y el piso arde 5 segundos. A ti también te quema.' },
  { id: 'decoy', key: null, name: 'Señuelo', short: 'Señuelo', label: 'Señuelos', gun: false, help: 'Mono de juguete: atrae a zombies y diablos, y a los 5 segundos estalla como una granada.' },
  { id: 'claymore', key: 'Digit6', name: 'Mina claymore', short: 'Claymore', label: 'Claymores', gun: false, help: 'Mina que estalla cuando se acerca un enemigo.' },
  { id: 'flamethrower', key: 'Digit7', name: 'Lanzallamas', short: 'Lanzallamas', label: 'Lanzallamas', gun: true, help: 'Chorro corto que quema a todo el grupo. Siguen ardiendo al soltarlo.' },
  { id: 'rocket', key: 'Digit8', name: 'Cohete', short: 'Cohete', label: 'Cohetes', gun: true, help: 'Vuela recto y estalla al chocar.' },
  { id: 'minigun', key: 'Digit9', name: 'Minigun', short: 'Minigun', label: 'Minigun', gun: true, help: 'Fuego continuo de largo alcance. Al disparar caminas más lento.' },
  { id: 'rail', key: 'Digit0', name: 'Cañón de riel', short: 'Riel', label: 'Riel', gun: true, help: 'Rayo que atraviesa a todos en línea.' },
  { id: 'charge', key: null, name: 'Carga remota', short: 'Carga', label: 'Cargas', gun: false, help: 'Un uso la coloca; el siguiente la detona.' },
  // Defensas: la fila de abajo.
  { id: 'barrel', key: 'KeyZ', name: 'Barril', short: 'Barril', label: 'Barriles', gun: false, help: 'Se coloca enfrente y estalla al recibir daño.' },
  { id: 'barricade', key: 'KeyX', name: 'Barricada', short: 'Barricada', label: 'Barricadas', gun: false, help: 'Cierra el paso a los enemigos. Tus disparos la atraviesan sin dañarla.' },
  { id: 'sentry', key: 'KeyC', name: 'Torreta', short: 'Torreta', label: 'Torretas', gun: false, help: 'Disparo rápido contra el enemigo más cercano.' },
  { id: 'mortar', key: 'KeyV', name: 'Mortero', short: 'Mortero', label: 'Morteros', gun: false, help: 'Torreta que bombardea grupos, incluso detrás de los muros.' },
  { id: 'launcher', key: 'KeyB', name: 'Lanzacohetes', short: 'Lanzacohetes', label: 'Lanzacohetes', gun: false, help: 'Torreta de largo alcance que busca primero a diablos y presos gigantes.' },
  // Refuerzos: la fila del medio.
  { id: 'smoke', key: 'KeyF', name: 'Refuerzos FBI', short: 'Refuerzos FBI', label: 'Refuerzos FBI', gun: false, help: 'Llama a un helicóptero que baja a tres agentes para escoltarte.' },
  { id: 'armySmoke', key: 'KeyG', name: 'Refuerzos militares', short: 'Refuerzos militares', label: 'Refuerzos militares', gun: false, help: 'Llama a un helicóptero que baja a tres soldados con M16.' },
  { id: 'juggernaut', key: 'KeyH', name: 'Juggernaut', short: 'Juggernaut', label: 'Juggernaut', gun: false, help: 'Llama a un helicóptero que baja a un blindado con minigun.' },
];

export const WEAPON_IDS: readonly WeaponId[] = WEAPON_LIST.map((w) => w.id);

export const WEAPON_INFO: Readonly<Record<WeaponId, WeaponInfo>> = Object.fromEntries(
  WEAPON_LIST.map((w) => [w.id, w]),
) as Record<WeaponId, WeaponInfo>;

export const TURRET_IDS: readonly TurretId[] = ['sentry', 'mortar', 'launcher'];
/** Lo que se coloca para defenderse, en el orden de sus teclas. */
export const DEFENSE_IDS: readonly WeaponId[] = ['barrel', 'barricade', ...TURRET_IDS];

export const isTurret = (id: WeaponId): id is TurretId => (TURRET_IDS as readonly WeaponId[]).includes(id);

/** A quién trae cada granada de humo. */
export const SQUAD_OF: Readonly<Record<SmokeId, SquadId>> = { smoke: 'fbi', armySmoke: 'army', juggernaut: 'heavy' };
export const SMOKE_IDS: readonly SmokeId[] = ['smoke', 'armySmoke', 'juggernaut'];
export const isSmoke = (id: WeaponId): id is SmokeId => id in SQUAD_OF;

/** Las torretas, el apoyo en helicóptero, el molotov, el señuelo, la UZI, la M16 y la minigun son solo contra zombies: en Duelo no existen. */
export const inDuel = (id: WeaponId): boolean => !isTurret(id) && !isSmoke(id) && id !== 'molotov' && id !== 'decoy' && id !== 'uzi' && id !== 'm16' && id !== 'minigun';

/** Lo que no existe en los demás mapas: solo se consigue en la caja de un refugio. */
export const REFUGE_ONLY: readonly WeaponId[] = ['m16', 'molotov', 'decoy'];

/** El cargador de un arma, o undefined si no recarga: lo que se lanza o se coloca. */
export const magazineOf = (id: WeaponId): Magazine | undefined => (MAGAZINES as Partial<Record<WeaponId, Magazine>>)[id];

/** Lo que vende la caja de armas de un refugio: se compra una vez. */
export type GunId = keyof typeof PRICES;
export const ARMORY = Object.keys(PRICES) as readonly GunId[];
/** Lo que venden la caja de explosivos y la de apoyo aéreo: viene por unidades, que se gastan, y se puede volver a comprar. */
export const BUNDLES = { ...PACKS, ...CALLS };
export type PackId = keyof typeof BUNDLES;
export const EXPLOSIVES = Object.keys(PACKS) as readonly (keyof typeof PACKS)[];
export const AIR_SUPPORT = Object.keys(CALLS) as readonly (keyof typeof CALLS)[];
export const isPack = (id: ItemId): id is PackId => id in BUNDLES;
export type SoldId = GunId | PackId;
export const isSold = (id: ItemId): id is SoldId => id in PRICES || isPack(id);

/** Botellas: cómo se llaman y qué hacen. No son armas: se beben al comprarlas. */
export const SODA_INFO: Readonly<Record<SodaId, Pick<WeaponInfo, 'name' | 'short' | 'help'>>> = {
  runSoda: { name: 'Correr', short: 'Correr', help: 'Toca dos veces una dirección y mantenla: corres más rápido. Si disparas, frenas.' },
  lifeSoda: { name: 'Vida ×3', short: 'Vida ×3', help: 'Tu vida pasa de 100 a 300 y queda llena.' },
  reviveSoda: { name: 'Revivir', short: 'Revivir', help: `Cada una es una vida: vuelves a los ${SODA.revive} segundos con la pistola, tu dinero y tus mejoras.` },
};
/** Las que ya se venden. */
export const SODAS = Object.keys(SODA_PRICES) as readonly (keyof typeof SODA_PRICES)[];
export const isSoda = (id: ItemId): id is SodaId => id in SODA_INFO;
/** La que se puede tomar cuantas veces se quiera: cada una suma. */
export const stacks = (id: ItemId): boolean => id === 'reviveSoda';
export const infoOf = (id: ItemId): Pick<WeaponInfo, 'name' | 'short' | 'help'> => (isSoda(id) ? SODA_INFO[id] : WEAPON_INFO[id]);

/** Todo lo que se vende en alguna caja. */
export type GoodId = SoldId | keyof typeof SODA_PRICES;
export const priceOf = (id: GoodId): number => (isPack(id) ? BUNDLES[id].price : id in SODA_PRICES ? SODA_PRICES[id as keyof typeof SODA_PRICES] : PRICES[id as GunId]);

/** Las teclas del 1 al 0, en ese orden. En los mapas con refugios, el jugador escoge qué va en cada una; la pistola siempre va en la 1. */
export const KEY_CODES: readonly string[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => `Digit${n}`);
/** Lo que se pone en esas teclas: armas de fuego, granadas y minas. Las defensas y los refuerzos conservan siempre la suya. */
export const isKeyed = (id: WeaponId): boolean => !DEFENSE_IDS.includes(id) && !isSmoke(id);
export const KEYED_IDS: readonly WeaponId[] = WEAPON_IDS.filter(isKeyed);
export const FIXED_IDS: readonly WeaponId[] = WEAPON_IDS.filter((id) => !isKeyed(id));
