import type { MatchRules, ModeId } from '../src/config/types';
import { type Command, IDLE } from '../src/entities/entities';
import { World } from '../src/modes/world';
import { type GameMap, parseMap } from '../src/world/map';

export const RULES: MatchRules = {
  difficulty: 'beginner', collision: true, devils: true, duelGoal: 10,
};

/** Sala vacía de 15×11 casillas con dos entradas. */
export const ROOM = parseMap('sala', `nombre: Sala
---
#######E#######
#.............#
#.+.........+.#
#.............#
#.............#
#..1.......2..#
#.............#
#.............#
#.............#
#.............#
#######E#######`);

export function makeWorld(
  options: { map?: GameMap; mode?: ModeId; seed?: number; rules?: Partial<MatchRules> } = {},
): World {
  return new World({
    map: options.map ?? ROOM,
    mode: options.mode ?? 'single',
    rules: { ...RULES, ...options.rules },
    characters: ['tito', 'nina'],
    seed: options.seed ?? 1,
  });
}

export const cmd = (c: Partial<Command>): Command => ({ ...IDLE, ...c });

/** Avanza la partida un número de segundos con la misma orden para cada jugador. */
export function run(w: World, seconds: number, commands: readonly Command[] = [IDLE, IDLE]): void {
  const ticks = Math.round(seconds * 60);
  for (let i = 0; i < ticks; i++) w.step(commands);
}
