/**
 * Una partida completa, sin gráficos ni sonido. Avanza a paso fijo con `step` y anota en
 * `events` lo que deba verse u oírse. Con la misma semilla y las mismas órdenes, se repite igual.
 */
import { BARREL, CELL, DECOY, DIFFICULTY, DT, MAX_ENEMIES, PLAYER, SCORE } from '../config/balance';
import { type Milestone, MILESTONES } from '../config/milestones';
import type { CharacterId, MatchRules, ModeId, WeaponId } from '../config/types';
import { inDuel, isPack, isSold, isTurret } from '../config/weapons';
import { Pool } from '../core/pool';
import { Rng } from '../core/rng';
import { updateAgents } from '../entities/agents';
import { type Agent, type Airlift, type Command, type Crate, type Fire, type Player, type Shot, createBlast, createEnemy, createPlayer, createShot, createTrap } from '../entities/entities';
import { updateEnemies } from '../entities/enemies';
import type { GameEvent } from '../entities/events';
import { updatePlayers } from '../entities/players';
import { updateShots } from '../entities/shots';
import { Combo } from '../systems/combo';
import { createCrates, updateCrates } from '../systems/crates';
import { Economy } from '../systems/economy';
import { createShelters, type Shelter, updateRefuges } from '../systems/refuges';
import { giveStartingKit } from '../systems/rewards';
import { Unlocks } from '../systems/unlocks';
import { updateAirlifts } from '../weapons/airlift';
import { Arsenal } from '../weapons/arsenal';
import { updateBlasts, updateObstacles } from '../weapons/blasts';
import { updateFires } from '../weapons/molotov';
import { updateTraps } from '../weapons/traps';
import { updateTurrets } from '../weapons/turrets';
import { FlowField, STRAIGHT } from '../world/flow';
import type { GameMap } from '../world/map';
import { playedOn } from '../world/refuges';
import { Spatial } from '../world/spatial';
import { Terrain } from '../world/terrain';
import { Duel } from './duel';
import { Survival } from './survival';

export interface MatchSetup {
  map: GameMap;
  mode: ModeId;
  rules: MatchRules;
  characters: readonly CharacterId[];
  seed: number;
  /** Monedas con las que empieza cada jugador, donde se compra. Si falta, las de siempre. */
  money?: number;
}

/** A quién persiguen los enemigos: jugadores, agentes, soldados y Juggernaut valen lo mismo. */
export type Quarry = Player | Agent;

/** El camino de cada clase de enemigo hasta la presa que le quede más cerca. */
export interface Hunt {
  /** Las presas, en el orden que usan los campos. */
  quarry: Quarry[];
  zombie: FlowField;
  devil: FlowField;
  /** Ticks que faltan para poder recalcular. */
  wait: number;
}

/** El camino de cada clase de enemigo hasta el señuelo que le quede más cerca, solo hasta donde se oye. */
export interface Bait {
  zombie: FlowField;
  devil: FlowField;
}

export interface PlayerFlows {
  /** Recorrido hasta él, como lo haría un zombie. Se calcula solo cuando alguien lo pide. */
  zombie: FlowField;
  /** Para sus agentes, que rodean todas las defensas. Solo se calcula si tiene alguno. */
  escort: FlowField;
  /** Hasta donde murió por última vez, para los que cuidan ese sitio. Solo donde se puede revivir. */
  vigil: { x: number; y: number; path: FlowField } | null;
}

export class World {
  readonly map: GameMap;
  readonly mode: ModeId;
  readonly rules: MatchRules;
  readonly rng: Rng;
  readonly terrain: Terrain;
  readonly spatial: Spatial;
  readonly players: Player[];
  readonly flows: PlayerFlows[];
  readonly hunt: Hunt;
  readonly bait: Bait;
  /** Refugios con sus puertas. Solo los hay contra zombies, en Cuarentena y en Villa Guayacán. */
  readonly refuges: readonly Shelter[];
  readonly enemies = new Pool(createEnemy);
  readonly shots = new Pool(createShot);
  readonly traps = new Pool(createTrap);
  readonly blasts = new Pool(createBlast);
  /** Los señuelos que están sonando. */
  readonly decoys: Shot[] = [];
  /** Agentes en pie y helicópteros pedidos, en el orden en que llegaron. */
  agents: Agent[] = [];
  airlifts: Airlift[] = [];
  /** Lo que arde en el piso por los molotov, del más viejo al más nuevo. */
  fires: Fire[] = [];
  /** Llegó o cayó un agente: hay que volver a repartir los puestos. */
  regroup = false;
  readonly crates: Crate[];
  readonly combo: Combo;
  readonly unlocks = new Unlocks();
  /** Los hitos del combo que valen en esta partida. */
  readonly milestones: readonly Milestone[];
  /** Monedas y compras: solo donde hay refugios. null en los demás mapas y en Duelo. */
  readonly economy: Economy | null;
  /** Las armas de fuego se recargan, también las del FBI y los soldados: solo donde hay refugios. */
  readonly reloads: boolean;
  /** Reglas de Un jugador y Cooperativo; null en Duelo. */
  readonly survival: Survival | null;
  /** Reglas de Duelo; null en los demás modos. */
  readonly duel: Duel | null;
  events: GameEvent[] = [];
  tick = 0;
  time = 0;
  score = 0;
  kills = 0;
  over = false;
  /** Cuánto mundo muestra la pantalla. Lo pone la vista; en Cooperativo nadie se sale de ahí. */
  readonly view = { w: 640, h: 480 };
  /** Solo para depuración: nadie recibe daño. */
  invulnerable = false;
  private nextEnemyId = 1;
  private nextAgentId = 1;

  constructor(readonly setup: MatchSetup) {
    this.map = playedOn(setup.map, setup.mode);
    this.mode = setup.mode;
    this.rules = setup.rules;
    this.rng = new Rng(setup.seed);
    this.terrain = new Terrain(this.map);
    this.spatial = new Spatial(this.map.cols, this.map.rows, MAX_ENEMIES + 64);
    for (const b of this.map.barrels) this.terrain.add('barrel', b.cx, b.cy, BARREL.meleeHealth, -1, -10);
    for (const c of this.map.cars) this.terrain.park(c);
    const zombie = { barricade: 260, turret: 260, barrel: 500 };
    const escort = { barricade: 900, turret: 900, barrel: 900 };
    this.refuges = createShelters(this, { zombie, escort });

    const duel = setup.mode === 'duel';
    const start = duel ? 1 : DIFFICULTY[setup.rules.difficulty].multiplier;
    this.combo = new Combo(start);
    if (duel) this.unlocks.unlockAll();
    else this.unlocks.advance(start);
    const buys = this.refuges.length > 0;
    this.reloads = buys;
    // En Duelo no hay torretas ni apoyo. Donde las armas, los explosivos y los refuerzos se compran, la racha ya no los da, y las mejoras de munición de lo
    // que va por unidades no harían nada.
    const counts = (m: Milestone): boolean => (m.upgrade ? !(m.upgrade.family === 'ammo' && isPack(m.weapon)) : !isSold(m.weapon));
    this.milestones = duel ? MILESTONES.filter((m) => inDuel(m.weapon)) : buys ? MILESTONES.filter(counts) : MILESTONES;

    const count = setup.mode === 'single' ? 1 : 2;
    this.players = [];
    for (let i = 0; i < count; i++) {
      const player = createPlayer(i, setup.characters[i] ?? 'tito', new Arsenal(this.unlocks, buys, (id) => this.hasStanding(i, id)));
      const spawn = this.map.spawns[i];
      player.x = player.px = spawn.x;
      player.y = player.py = spawn.y;
      player.invulnerable = PLAYER.spawnInvulnerability;
      this.players.push(player);
    }
    this.flows = this.players.map(() => ({ zombie: new FlowField(this.terrain, zombie), escort: new FlowField(this.terrain, escort), vigil: buys ? { x: 0, y: 0, path: new FlowField(this.terrain, escort) } : null }));
    // El diablo aplasta lo que pisa: solo rodea los barriles.
    const devil = { barricade: 0, turret: 0, barrel: 300 };
    this.hunt = { quarry: [], zombie: new FlowField(this.terrain, zombie), devil: new FlowField(this.terrain, devil), wait: 0 };
    const heard = (DECOY.lure / CELL) * STRAIGHT;
    this.bait = { zombie: new FlowField(this.terrain, zombie, heard), devil: new FlowField(this.terrain, devil, heard) };
    this.crates = createCrates(this);
    this.economy = buys ? new Economy(this) : null;
    if (buys) giveStartingKit(this);
    this.duel = duel ? new Duel(this, setup.rules.duelGoal) : null;
    this.survival = duel ? null : new Survival(this);
  }

  /** Avanza un tick (1/60 s de juego). */
  step(commands: readonly Command[]): void {
    this.tick++;
    this.time += DT;
    updatePlayers(this, commands, DT);
    updateEnemies(this, DT);
    updateTurrets(this, DT);
    updateAgents(this, DT);
    updateRefuges(this, DT);
    updateShots(this, DT);
    updateAirlifts(this, DT);
    updateTraps(this, DT);
    updateFires(this, DT);
    updateObstacles(this, DT);
    updateBlasts(this, DT);
    updateCrates(this, DT);
    if (this.survival) {
      const lost = this.combo.update(DT);
      if (lost > 0) {
        this.emit({ type: 'comboDown', multiplier: this.combo.multiplier });
        this.economy?.cool();
      }
      this.survival.update(DT);
    }
    this.duel?.update(DT);
  }

  emit(event: GameEvent): void {
    this.events.push(event);
  }

  /** Entrega los avisos pendientes y vacía la lista. */
  drainEvents(): GameEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  addScore(points: number): void {
    this.score = Math.min(SCORE.max, this.score + points);
  }

  newEnemyId(): number {
    return this.nextEnemyId++;
  }

  newAgentId(): number {
    return this.nextAgentId++;
  }

  livingPlayers(): Player[] {
    return this.players.filter((p) => p.alive);
  }

  /** Pone al día las presas de los enemigos y el camino hasta la más cercana. */
  updateHunt(): void {
    const { hunt } = this;
    // A quien todavía cuelga del cable no lo alcanzan. Si no queda nadie en pie, siguen hacia los caídos.
    let quarry: Quarry[] = [...this.livingPlayers(), ...this.agents.filter((a) => a.alive && a.z <= 0)];
    if (quarry.length === 0) quarry = this.players;
    // Si alguien llega o cae, cambian de rumbo enseguida; si solo se mueven, unas diez veces por segundo.
    const same = quarry.length === hunt.quarry.length && quarry.every((q, i) => q === hunt.quarry[i]);
    if (same && hunt.wait > 0) {
      hunt.wait--;
      return;
    }
    hunt.quarry = quarry;
    if (hunt.zombie.aim(quarry)) hunt.wait = 5;
    hunt.devil.aim(quarry);
  }

  /** ¿Tiene ese jugador puesta en el mapa alguna defensa de esa clase, de las que se pueden desmontar? */
  private hasStanding(owner: number, id: WeaponId): boolean {
    if (isTurret(id)) return this.terrain.turrets.some((o) => o.owner === owner && o.turret?.id === id);
    return id === 'barricade' && this.terrain.obstacles.some((o) => o.kind === 'barricade' && o.owner === owner);
  }

  /** Distancia mínima en línea recta a un jugador vivo. */
  distanceToPlayers(x: number, y: number): number {
    let best = Infinity;
    for (const p of this.players) if (p.alive) best = Math.min(best, Math.hypot(p.x - x, p.y - y));
    return best;
  }
}
