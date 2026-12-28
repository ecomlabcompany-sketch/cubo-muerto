import { describe, expect, it } from 'vitest';
import { CELL } from '../src/config/balance';
import { spawnEnemy } from '../src/entities/enemies';
import { MAPS } from '../src/world/maps';
import { parseMap } from '../src/world/map';
import { isFree } from '../src/world/terrain';
import { cmd, makeWorld, run } from './helpers';

const HALLS = parseMap('pasillos', `nombre: Pasillos
---
####E##########
#1............#
#.............#
#######.#######
#######.#######
#2...+...+....#
#.............#
####E##########`);

describe('movimiento del jugador', () => {
  it('empujando en diagonal contra un muro, se desliza a lo largo sin trabarse', () => {
    const w = makeWorld({ map: HALLS });
    w.survival!.breakIn = 1e9;
    run(w, 0.3, [cmd({ x: 1, y: -1 })]);
    const { x } = w.players[0];
    run(w, 1, [cmd({ x: 1, y: -1 })]);
    // La componente horizontal de la diagonal es 150 × 0,707 = 106 unidades por segundo.
    expect(w.players[0].x - x).toBeGreaterThan(100);
  });

  it('entra en un pasillo de una casilla aunque llegue un poco descentrado', () => {
    for (const offset of [-15, -8, 0, 8, 15]) {
      const w = makeWorld({ map: HALLS });
      w.survival!.breakIn = 1e9;
      const p = w.players[0];
      p.x = p.px = 7.5 * CELL + offset;
      p.y = p.py = 2.4 * CELL;
      run(w, 1.4, [cmd({ y: 1 })]);
      expect(p.y).toBeGreaterThan(5 * CELL);
    }
  });

  it.each(MAPS.map((m) => [m.name, m] as const))('en %s nunca queda dentro de un muro ni de un zombie', (_name, map) => {
    const w = makeWorld({ map, seed: 5 });
    w.invulnerable = true;
    const p = w.players[0];
    for (let t = 0; t < 900; t++) {
      const k = Math.floor(t / 23);
      w.step([cmd({ x: (((k * 7) % 3) - 1) as -1 | 0 | 1, y: (((k * 5 + 1) % 3) - 1) as -1 | 0 | 1 })]);
      expect(isFree(w.terrain, p.x, p.y, 10.5, true, false)).toBe(true);
    }
  });

  it('conserva la mirada en diagonal al soltar las dos teclas casi a la vez', () => {
    const w = makeWorld();
    run(w, 0.3, [cmd({ x: 1, y: 1 })]);
    expect(w.players[0].dir).toBe(1);
    run(w, 0.04, [cmd({ x: 1 })]);
    run(w, 0.5, [cmd({})]);
    expect(w.players[0].dir).toBe(1);
    run(w, 0.3, [cmd({ x: 1 })]);
    expect(w.players[0].dir).toBe(0);
  });

  it('sin colisión con objetos atraviesa zombies; con ella, le cierran el paso', () => {
    const advance = (collision: boolean): number => {
      const w = makeWorld({ rules: { collision } });
      w.survival!.breakIn = 1e9;
      w.invulnerable = true;
      for (let cy = 1; cy < 10; cy++) for (const dx of [0, 0.6]) spawnEnemy(w, 'zombie', (7 + dx) * CELL, (cy + 0.5) * CELL, 0);
      run(w, 2, [cmd({ x: 1 })]);
      return w.players[0].x;
    };
    expect(advance(false)).toBeGreaterThan(10 * CELL);
    expect(advance(true)).toBeLessThan(8 * CELL);
  });
});
