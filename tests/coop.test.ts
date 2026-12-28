import { describe, expect, it } from 'vitest';
import { CELL } from '../src/config/balance';
import { hurtPlayer } from '../src/entities/players';
import { hurtEnemy, spawnEnemy } from '../src/entities/enemies';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const open = MAPS.find((m) => m.id === 'tierra-de-nadie')!;

describe('cooperativo', () => {
  it('comparte puntaje, combo y desbloqueos', () => {
    const w = makeWorld({ mode: 'coop', map: open });
    for (let i = 0; i < 4; i++) hurtEnemy(w, spawnEnemy(w, 'zombie', 500, 500, 0), 999, 1, 0, 0, false);
    expect(w.combo.multiplier).toBe(5);
    expect(w.score).toBe(100 * (1 + 2 + 3 + 4));
    for (const p of w.players) expect(p.arsenal.ammo.ak47).toBe(Infinity);
  });

  it('nadie sale del encuadre compartido', () => {
    const w = makeWorld({ mode: 'coop', map: open });
    w.survival!.breakIn = 1e9;
    run(w, 8, [cmd({ x: 1 }), cmd({ x: -1 })]);
    const [a, b] = w.players;
    expect(a.x - b.x).toBeLessThanOrEqual(640 - 60);
    run(w, 8, [cmd({ y: 1 }), cmd({ y: -1 })]);
    expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(480 - 60);
  });

  it('el caído vuelve en la siguiente oleada con media vida; sin nadie en pie, termina', () => {
    const w = makeWorld({ mode: 'coop', map: open });
    run(w, 2.5);
    const [a, b] = w.players;
    a.invulnerable = b.invulnerable = 0;
    hurtPlayer(w, a, 500, { owner: -1, kind: 'enemy' });
    expect(a.alive).toBe(false);
    b.invulnerable = 1e9;
    for (let t = 0; t < 60 * 60 && w.survival!.wave < 2; t++) {
      for (let i = 0; i < w.enemies.count; i++) w.enemies.items[i].dead = true;
      w.step([]);
    }
    expect(a.alive).toBe(true);
    expect(a.health).toBe(50);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(200);
    b.invulnerable = a.invulnerable = 0;
    hurtPlayer(w, a, 500, { owner: -1, kind: 'enemy' });
    hurtPlayer(w, b, 500, { owner: -1, kind: 'enemy' });
    run(w, 3);
    expect(w.over).toBe(true);
  });

  it('las balas y el fuego atraviesan al compañero sin herirlo y alcanzan al zombie que tiene detrás', () => {
    for (const id of ['pistol', 'ak47', 'shotgun', 'flamethrower', 'rail'] as const) {
      const w = makeWorld({ mode: 'coop' });
      w.survival!.breakIn = 1e9;
      run(w, 2.1);
      const [a, b] = w.players;
      a.dir = 0;
      a.arsenal.fill(id);
      a.arsenal.select(id);
      b.x = b.px = a.x + 2 * CELL;
      const zombie = spawnEnemy(w, 'zombie', b.x + 45, a.y, 0);
      const { health } = zombie;
      w.step([cmd({ fire: true, firePressed: true }), cmd({})]);
      expect(b.health).toBe(100);
      expect(zombie.health).toBeLessThan(health);
    }
  });
});
