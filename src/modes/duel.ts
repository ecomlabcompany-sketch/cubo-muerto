/** Reglas de Duelo: gana quien llegue primero a la meta de bajas. */
import { CELL, DUEL, PLAYER } from '../config/balance';
import type { DuelGoal } from '../config/types';
import type { Player } from '../entities/entities';
import { spawnPlayer } from '../entities/players';
import { removeCharges } from '../weapons/traps';
import { Tile } from '../world/map';
import { isFree } from '../world/terrain';
import type { World } from './world';

/** Marcador después de una muerte. Nadie puede matarse solo: la baja siempre es del rival. */
export function duelScore(kills: readonly [number, number], killer: number): [number, number] {
  const next: [number, number] = [kills[0], kills[1]];
  if (killer >= 0) next[killer]++;
  return next;
}

/** Quién ganó, o -1 si nadie llegó a la meta. */
export function duelWinner(kills: readonly [number, number], goal: number): number {
  return kills.findIndex((k) => k >= goal);
}

export class Duel {
  winner = -1;
  /** Espera entre la última baja y la pantalla final. */
  private endIn = -1;

  constructor(private readonly w: World, readonly goal: DuelGoal) {}

  playerDied(victim: Player, killer: number): void {
    const { players } = this.w;
    const score = duelScore([players[0].kills, players[1].kills], killer);
    players[0].kills = score[0];
    players[1].kills = score[1];
    this.w.emit({ type: 'duelKill', killer, victim: victim.index });
    victim.respawnIn = DUEL.respawn;
    // Se pierde el arsenal: cada vida empieza solo con la pistola.
    victim.arsenal.reset();
    removeCharges(this.w, victim.index);
    if (this.winner >= 0) return;
    this.winner = duelWinner(score, this.goal);
    if (this.winner >= 0) this.endIn = PLAYER.deathPause;
  }

  update(dt: number): void {
    const { w } = this;
    if (w.over) return;
    if (this.endIn >= 0) {
      this.endIn -= dt;
      if (this.endIn < 0) {
        w.over = true;
        w.emit({ type: 'matchOver' });
      }
      return;
    }
    for (const p of w.players) {
      if (p.alive) continue;
      p.respawnIn -= dt;
      if (p.respawnIn > 0) continue;
      const spot = this.farthestSpot(w.players[1 - p.index]);
      spawnPlayer(w, p, spot.x, spot.y, PLAYER.maxHealth);
    }
  }

  /** El punto libre con el recorrido más largo hasta el rival, sin pasarse de lo que marque el mapa. */
  farthestSpot(rival: Player): { x: number; y: number } {
    const { w } = this;
    const { map, terrain } = w;
    const flow = w.flows[rival.index].zombie;
    flow.update(rival.x, rival.y);
    let best = map.spawns[0];
    let bestDistance = -1;
    for (let cy = 0; cy < map.rows; cy++) {
      for (let cx = 0; cx < map.cols; cx++) {
        if (terrain.tile(cx, cy) !== Tile.Floor) continue;
        const x = (cx + 0.5) * (map.width / map.cols);
        const y = (cy + 0.5) * (map.height / map.rows);
        const d = flow.distanceAt(x, y);
        if (d === Infinity || d > map.duelReach * CELL || d <= bestDistance || !isFree(terrain, x, y, PLAYER.radius, true, true)) continue;
        bestDistance = d;
        best = { cx, cy, x, y };
      }
    }
    return best;
  }
}
