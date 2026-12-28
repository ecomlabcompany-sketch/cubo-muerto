/**
 * Lo que pasa en la simulación y necesita verse u oírse.
 * La partida no sabe nada de gráficos ni de sonido: solo anota estos avisos.
 */
import type { Milestone } from '../config/milestones';
import type { EnemyKind, SodaId, SquadId, TurretId, WeaponId } from '../config/types';
import type { ObstacleKind } from '../world/terrain';
import type { BlastSource } from './entities';

export type GameEvent =
  | { type: 'shoot'; weapon: WeaponId; player: number; x: number; y: number; dir: number }
  /** `z` es la altura de más con la que sale, si quien dispara está en el aire. */
  | { type: 'trace'; weapon: WeaponId; x0: number; y0: number; x1: number; y1: number; z: number; end: 'air' | 'wall' | 'metal' | 'flesh' }
  /**
   * El chorro del lanzallamas, una vez por tick mientras sale. `reach` son distancias desde el centro del jugador
   * hasta donde llega el fuego, repartidas por el abanico de un borde al otro. `start`: acaba de encenderlo.
   */
  | { type: 'flame'; player: number; x: number; y: number; dir: number; spread: number; reach: readonly number[]; start: boolean }
  | { type: 'turretFire'; turret: TurretId; x: number; y: number; angle: number }
  | { type: 'place'; what: 'barrel' | 'barricade' | 'claymore' | 'charge' | TurretId; x: number; y: number }
  | { type: 'dismantle'; what: 'turret' | 'barricade'; x: number; y: number }
  | { type: 'denied'; player: number }
  | { type: 'switch'; player: number }
  /** Un jugador empezó a recargar, o ya terminó (`done`). */
  | { type: 'reload'; player: number; weapon: WeaponId; done: boolean; x: number; y: number }
  | { type: 'enemyHit'; kind: EnemyKind; x: number; y: number; dx: number; dy: number; damage: number }
  | { type: 'enemyDied'; id: number; kind: EnemyKind; variant: number; x: number; y: number; dx: number; dy: number; dir: number; turn: number; blown: boolean; burnt: boolean }
  | { type: 'enemySwing'; kind: EnemyKind; x: number; y: number; turn: number; hit: boolean }
  | { type: 'devilArrives'; x: number; y: number }
  | { type: 'convictArrives'; x: number; y: number }
  /** El preso gigante perdió otro tercio de su vida: se le rompe el uniforme. `stage` es 1 o 2. */
  | { type: 'convictTorn'; stage: number; x: number; y: number; turn: number }
  | { type: 'fireball'; x: number; y: number }
  | { type: 'fireballEnd'; x: number; y: number }
  | { type: 'obstacleHit'; kind: ObstacleKind; x: number; y: number; dx: number; dy: number }
  | { type: 'obstacleBroken'; kind: 'barricade' | 'turret'; x: number; y: number }
  | { type: 'explosion'; x: number; y: number; radius: number; source: BlastSource; automatic: boolean }
  | { type: 'bounce'; x: number; y: number }
  /** Un molotov se rompió y prendió el piso. */
  | { type: 'smash'; x: number; y: number; radius: number }
  | { type: 'armed'; x: number; y: number }
  /** Un señuelo cayó y empieza a sonar. */
  | { type: 'decoy'; x: number; y: number }
  | { type: 'pickup'; player: number; weapon: WeaponId | null; x: number; y: number }
  | { type: 'crateSpawn'; x: number; y: number }
  | { type: 'milestone'; milestone: Milestone }
  /** Premio por matar sin pausas. */
  | { type: 'bonus'; streak: number; amount: number }
  /** Alguien abrió o cerró una caja de refugio, movió lo que señala, levantó un arma o la puso en una tecla, o compró. */
  | { type: 'counter'; player: number; what: 'open' | 'close' | 'point' | 'lift' | 'assign' | 'buy' }
  /** Alguien destapó una botella, o ya se la acabó (`done`). */
  | { type: 'drink'; player: number; id: SodaId; done: boolean; x: number; y: number }
  | { type: 'comboDown'; multiplier: number }
  | { type: 'wave'; number: number }
  | { type: 'playerHurt'; player: number; x: number; y: number; damage: number; burnt: boolean }
  | { type: 'playerDied'; player: number; x: number; y: number }
  | { type: 'playerSpawned'; player: number; x: number; y: number }
  /** La puerta de un refugio se abre, se empieza a cerrar o quedó sellada. */
  | { type: 'door'; state: 'opening' | 'closing' | 'shut'; x: number; y: number }
  /** Una granada de humo empezó a soltarlo. */
  | { type: 'signal'; squad: SquadId; x: number; y: number }
  /** El helicóptero soltó las cuerdas o empieza a bajar el cable. */
  | { type: 'ropes'; squad: SquadId; x: number; y: number }
  | { type: 'agentLanded'; squad: SquadId; x: number; y: number }
  | { type: 'agentFire'; squad: SquadId; x: number; y: number; z: number; angle: number }
  /** Una pisada del Juggernaut. */
  | { type: 'agentStep'; x: number; y: number }
  | { type: 'agentHurt'; squad: SquadId; x: number; y: number; damage: number; burnt: boolean }
  | { type: 'agentDied'; squad: SquadId; person: number; owner: number; x: number; y: number; aim: number }
  | { type: 'duelKill'; killer: number; victim: number }
  | { type: 'matchOver' };
