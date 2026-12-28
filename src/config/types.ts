/** Identificadores compartidos por todo el juego. */

export type ModeId = 'single' | 'coop' | 'duel';
export type DifficultyId = 'beginner' | 'intermediate' | 'expert' | 'nightmare';
export type SpeedId = 'slow' | 'normal' | 'fast';
export type DuelGoal = 5 | 10 | 20 | 50;

/** Armas que se colocan y disparan solas. */
export type TurretId = 'sentry' | 'mortar' | 'launcher';

/** Granadas de humo. Cada una pide por helicóptero a un equipo: la violeta, agentes del FBI; la amarilla, soldados, y la blanca, un Juggernaut. */
export type SmokeId = 'smoke' | 'armySmoke' | 'juggernaut';
export type SquadId = 'fbi' | 'army' | 'heavy';

export type WeaponId =
  | 'pistol'
  | 'uzi'
  | 'ak47'
  | 'm16'
  | 'shotgun'
  | 'barrel'
  | 'grenade'
  | 'molotov'
  | 'decoy'
  | 'barricade'
  | 'claymore'
  | 'rocket'
  | 'charge'
  | 'flamethrower'
  | 'minigun'
  | 'rail'
  | SmokeId
  | TurretId;

/** Botellas de gaseosa de la caja de apoyo aéreo. Se beben al comprarlas y su efecto dura hasta morir. */
export type SodaId = 'runSoda' | 'lifeSoda' | 'reviveSoda';
/** Todo lo que puede verse en una mano o en una ficha de la tienda. */
export type ItemId = WeaponId | SodaId;

export type UpgradeFamily = 'rate' | 'damage' | 'ammo' | 'range' | 'spread' | 'blast' | 'cluster' | 'armor' | 'salvo' | 'burn';

/** Qué guarda la caja de un refugio. */
export type RefugeKind = 'armas' | 'explosivos' | 'apoyo';

/** `convict` es el preso gigante. */
export type EnemyKind = 'zombie' | 'devil' | 'convict';
export type CharacterId = 'tito' | 'nina' | 'leo' | 'vera' | 'beto' | 'toro' | 'lupe' | 'octavio';

/** Reglas que cambian la simulación de una partida. */
export interface MatchRules {
  difficulty: DifficultyId;
  /** El jugador choca con zombies, barricadas, torretas y barriles. */
  collision: boolean;
  devils: boolean;
  duelGoal: DuelGoal;
}
