/** Reglas de Un jugador y Cooperativo: oleadas crecientes hasta que no quede nadie en pie. */
import { CELL, CONVICT, COOP, DEVIL, DIFFICULTY, MAX_ENEMIES, PLAYER, SODA, WAVES, ZOMBIE } from '../config/balance';
import type { DifficultyId, EnemyKind } from '../config/types';
import { holdGround } from '../entities/agents';
import { spawnEnemy } from '../entities/enemies';
import type { Player } from '../entities/entities';
import { findFreeSpot, spawnPlayer } from '../entities/players';
import type { Gate } from '../world/map';
import type { World } from './world';

/** Cuántos enemigos trae una oleada de cierto nivel. */
export function waveSize(level: number, devils: boolean): { zombies: number; devils: number } {
  const zombies = WAVES.zombiesBase + WAVES.zombiesPerLevel * level;
  if (!devils || level < WAVES.devilsFromLevel) return { zombies, devils: 0 };
  const extra = Math.floor((level - WAVES.devilsFromLevel) / WAVES.levelsPerDevil);
  return { zombies, devils: Math.min(WAVES.devilsMax, 1 + extra) };
}

/** Presos gigantes de una oleada: pocos, y uno más cada varios niveles. */
export const convictCount = (level: number): number => (level < WAVES.convictsFromLevel ? 0
  : Math.min(WAVES.convictsMax, 1 + Math.floor((level - WAVES.convictsFromLevel) / WAVES.levelsPerConvict)));

/** Enemigos que entran por segundo en cierta oleada. */
export const spawnRate = (difficulty: DifficultyId, wave: number): number =>
  Math.min(WAVES.spawnRateMax, DIFFICULTY[difficulty].spawnRate + DIFFICULTY[difficulty].spawnRateGrowth * (wave - 1));

export const zombieSpeed = (level: number): number =>
  Math.min(ZOMBIE.speedMax, ZOMBIE.speedBase + ZOMBIE.speedPerLevel * (level - 1));

export class Survival {
  /** Número de oleada que ve el jugador; 0 antes de la primera. */
  wave = 0;
  pending: Record<EnemyKind, number> = { zombie: 0, devil: 0, convict: 0 };
  /** Segundos para la próxima oleada, o -1 si hay una en curso. */
  breakIn: number;
  private size = 0;
  private debt = 0;
  /** Los accesos del mapa, cada uno con todas sus casillas. */
  private readonly accesses: Gate[][];
  /** Accesos por los que falta que entre alguien en esta tanda. */
  private round: Gate[][] = [];
  /** Caídos a los que ya les tocaba volver, pero no había nadie en pie junto a quien aparecer. */
  private owed: Player[] = [];

  constructor(private readonly w: World) {
    this.accesses = accessesOf(w.map.gates);
    this.breakIn = DIFFICULTY[w.rules.difficulty].firstWaveDelay;
  }

  get level(): number {
    return DIFFICULTY[this.w.rules.difficulty].startLevel + Math.max(1, this.wave) - 1;
  }

  /** Enemigos de esta oleada que faltan por entrar. */
  private get left(): number {
    return this.pending.zombie + this.pending.devil + this.pending.convict;
  }

  update(dt: number): void {
    const { w } = this;
    if (w.over) return;
    for (const p of w.players) if (p.respawnIn > 0) this.countDown(p, dt);
    if (!w.players.some((p) => p.alive || p.respawnIn > 0)) {
      // La cámara se queda un momento con los caídos antes de terminar.
      if (w.players.every((p) => p.deadFor >= PLAYER.deathPause)) {
        w.over = true;
        w.emit({ type: 'matchOver' });
      }
      return;
    }
    if (this.breakIn >= 0) {
      this.breakIn -= dt;
      if (this.breakIn < 0) this.startWave();
      return;
    }
    this.spawn(dt);
    if (this.left === 0 && this.w.enemies.count <= Math.max(1, Math.floor(this.size * WAVES.clearedFraction))) {
      this.breakIn = WAVES.breakTime;
    }
  }

  private startWave(): void {
    const { w } = this;
    this.wave++;
    const { zombies, devils } = waveSize(this.level, w.rules.devils);
    const convicts = convictCount(this.level);
    this.pending = { zombie: zombies, devil: devils, convict: convicts };
    this.size = zombies + devils + convicts;
    // La primera tanda no espera: entran por todas partes a la vez.
    this.debt = this.accesses.length;
    this.round = [];
    w.emit({ type: 'wave', number: this.wave });
    if (this.wave > 1) for (const p of w.players) if (!p.alive && p.respawnIn <= 0) this.revive(p.index);
  }

  /**
   * Donde todo se compra, morir cuesta lo comprado: quedan el dinero, las mejoras de la racha y lo que ya estaba puesto en el mapa. Con
   * `returns`, había bebido la botella de revivir. En Un jugador, sin ella, la partida termina.
   */
  playerDied(p: Player, returns: boolean): void {
    const { w } = this;
    if (!w.economy || (!returns && w.mode === 'single')) return;
    if (returns) {
      p.respawnIn = SODA.revive;
      holdGround(w, p);
    }
    p.arsenal.strip();
  }

  /** Dónde vuelve quien bebió la botella: en el refugio de armas o, si su compañero sigue en pie, junto a él, porque comparten la pantalla. */
  returnSpot(): { x: number; y: number } {
    const { w } = this;
    const at = w.livingPlayers()[0] ?? w.refuges.find((r) => r.plan.kind === 'armas')!.plan.hall;
    return findFreeSpot(w, at.x, at.y) ?? at;
  }

  private countDown(p: Player, dt: number): void {
    const { w } = this;
    p.respawnIn -= dt;
    if (p.respawnIn > 1e-9) return;
    const { x, y } = this.returnSpot();
    p.respawnIn = 0;
    p.returnedAt = w.time;
    spawnPlayer(w, p, x, y, PLAYER.maxHealth);
    const { owed } = this;
    this.owed = [];
    for (const o of owed) if (!o.alive) this.revive(o.index);
  }

  /** El compañero caído vuelve junto al que sigue en pie. */
  private revive(index: number): void {
    const { w } = this;
    const partner = w.livingPlayers()[0];
    if (!partner) {
      this.owed.push(w.players[index]);
      return;
    }
    const spot = findFreeSpot(w, partner.x, partner.y) ?? partner;
    spawnPlayer(w, w.players[index], spot.x, spot.y, PLAYER.maxHealth * COOP.reviveHealth);
  }

  /** Entran por tandas: uno por cada acceso, todos al mismo tiempo. */
  private spawn(dt: number): void {
    const { w, pending } = this;
    const total = this.left;
    if (total === 0) return;
    const { length } = this.accesses;
    this.debt = Math.min(length, this.debt + spawnRate(w.rules.difficulty, this.wave) * dt);
    if (this.debt >= Math.min(length, total)) {
      // Si a un acceso no le cabe nadie más, los que esperaban ahí se suman a la tanda nueva: nunca detiene a los demás.
      this.debt += this.round.length;
      this.round = this.openAccesses();
      this.debt -= this.round.length;
    }
    // Quien encuentra ocupado su acceso lo intenta en el siguiente tick.
    this.round = this.round.filter((access) => {
      const { left } = this;
      if (left === 0 || w.enemies.count >= MAX_ENEMIES) return true;
      const gate = this.freeGate(access);
      if (!gate) return true;
      const pick = w.rng.int(left);
      const kind: EnemyKind = pick < pending.devil ? 'devil' : pick < pending.devil + pending.convict ? 'convict' : 'zombie';
      this.enter(kind, gate);
      pending[kind]--;
      return false;
    });
  }

  private enter(kind: EnemyKind, gate: Gate): void {
    const { w } = this;
    const slow = 1 - ZOMBIE.speedVariation;
    const speed = kind === 'zombie' ? zombieSpeed(this.level) * w.rng.range(slow, 2 - slow) : kind === 'devil' ? DEVIL.speed : CONVICT.speed;
    const start = startPoint(gate);
    const e = spawnEnemy(w, kind, start.x, start.y, speed);
    e.entering = true;
    e.inX = gate.inX;
    e.inY = gate.inY;
    e.turn = Math.atan2(gate.inY, gate.inX);
    if (kind === 'devil') w.emit({ type: 'devilArrives', x: gate.x, y: gate.y });
    if (kind === 'convict') w.emit({ type: 'convictArrives', x: gate.x, y: gate.y });
  }

  /** Todos los accesos, en desorden, menos los que un jugador tenga encima. */
  private openAccesses(): Gate[][] {
    const { w, accesses } = this;
    const clear = accesses.filter((a) => a.every((g) => w.distanceToPlayers(g.x, g.y) >= WAVES.minGateDistance));
    const open = clear.length > 0 ? clear : [...accesses];
    for (let i = open.length - 1; i > 0; i--) {
      const k = w.rng.int(i + 1);
      [open[i], open[k]] = [open[k], open[i]];
    }
    return open;
  }

  private freeGate(gates: readonly Gate[]): Gate | null {
    const { w } = this;
    if (gates.length === 0) return null;
    const first = w.rng.int(gates.length);
    for (let i = 0; i < gates.length; i++) {
      const g = gates[(first + i) % gates.length];
      const { x, y } = startPoint(g);
      let free = true;
      for (let k = 0; k < w.enemies.count && free; k++) {
        const e = w.enemies.items[k];
        free = Math.abs(e.x - x) > 24 || Math.abs(e.y - y) > 24;
      }
      if (free) return g;
    }
    return null;
  }
}

/** Junta las casillas de entrada vecinas: cada grupo es un acceso. */
export function accessesOf(gates: readonly Gate[]): Gate[][] {
  const left = [...gates];
  const accesses: Gate[][] = [];
  while (left.length > 0) {
    const access = [left.pop()!];
    for (const g of access) {
      for (let i = left.length - 1; i >= 0; i--) {
        if (Math.abs(left[i].cx - g.cx) + Math.abs(left[i].cy - g.cy) === 1) access.push(...left.splice(i, 1));
      }
    }
    accesses.push(access);
  }
  return accesses;
}

/** Los enemigos nacen fuera del mapa, una casilla detrás de la entrada. */
const startPoint = (g: Gate): { x: number; y: number } => ({ x: g.x - g.inX * CELL, y: g.y - g.inY * CELL });
