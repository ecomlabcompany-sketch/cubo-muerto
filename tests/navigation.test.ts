import { describe, expect, it } from 'vitest';
import { CELL, WEAPONS } from '../src/config/balance';
import { spawnEnemy } from '../src/entities/enemies';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, ROOM, run } from './helpers';

describe('navegación', () => {
  it.each(MAPS.map((m) => [m.name, m] as const))('en %s todos los zombies llegan al jugador', (_name, map) => {
    const w = makeWorld({ map });
    w.survival!.breakIn = 1e9;
    w.invulnerable = true;
    // El jugador muere simbólicamente: su cuerpo no estorba y se mide solo el recorrido.
    const p = w.players[0];
    const pending = new Set<number>();
    for (const g of map.gates) pending.add(spawnEnemy(w, 'zombie', g.x + g.inX * CELL, g.y + g.inY * CELL, 90).id);
    const limit = ((map.cols + map.rows) * CELL * 1.7) / 90 + 12;
    for (let t = 0; t < limit * 60 && pending.size > 0; t++) {
      w.step([]);
      for (let i = w.enemies.count - 1; i >= 0; i--) {
        const e = w.enemies.items[i];
        if (Math.hypot(e.x - p.x, e.y - p.y) > 60) continue;
        pending.delete(e.id);
        e.dead = true;
      }
    }
    expect(pending.size).toBe(0);
  });

  it('si una barricada cierra el único paso, la golpean hasta romperla', () => {
    const w = makeWorld();
    w.survival!.breakIn = 1e9;
    w.invulnerable = true;
    for (let cy = 1; cy < 10; cy++) w.terrain.add('barricade', 7, cy, WEAPONS.barricade.health, 0, 0);
    for (let i = 0; i < 6; i++) spawnEnemy(w, 'zombie', 12 * CELL, (2 + i) * CELL, 60);
    run(w, 45);
    expect(w.events.some((e) => e.type === 'obstacleBroken')).toBe(true);
    const near = w.enemies.items.slice(0, w.enemies.count).filter((e) => Math.hypot(e.x - w.players[0].x, e.y - w.players[0].y) < 90);
    expect(near.length).toBe(6);
  });

  it('si solo hay barriles en el paso, los golpean hasta detonarlos', () => {
    const w = makeWorld();
    w.survival!.breakIn = 1e9;
    w.invulnerable = true;
    for (let cy = 1; cy < 10; cy++) w.terrain.add('barrel', 7, cy, 60, -1, 0);
    for (let i = 0; i < 4; i++) spawnEnemy(w, 'zombie', 12 * CELL, (3 + i) * CELL, 60);
    run(w, 25);
    expect(w.events.some((e) => e.type === 'explosion')).toBe(true);
  });

  it('el jugador corre a 150 unidades por segundo, también en diagonal, y no atraviesa muros', () => {
    for (const c of [cmd({ x: 1 }), cmd({ x: 1, y: 1 })]) {
      const w = makeWorld();
      w.survival!.breakIn = 1e9;
      run(w, 0.2, [c]);
      const { x, y } = w.players[0];
      run(w, 0.5, [c]);
      const moved = Math.hypot(w.players[0].x - x, w.players[0].y - y);
      expect(moved).toBeGreaterThan(73);
      expect(moved).toBeLessThan(77);
      run(w, 10, [c]);
      expect(w.players[0].x).toBeLessThanOrEqual((ROOM.cols - 1) * CELL - 11);
    }
  });

  it('misma semilla y mismas órdenes, misma partida', () => {
    const play = (seed: number): string => {
      const w = makeWorld({ map: MAPS[0], seed });
      for (let t = 0; t < 1500; t++) {
        const phase = Math.floor(t / 40) % 4;
        w.step([cmd({ x: phase === 0 ? 1 : phase === 2 ? -1 : 0, y: phase === 1 ? 1 : phase === 3 ? -1 : 0, fire: true })]);
      }
      return JSON.stringify([w.score, w.kills, w.enemies.items.slice(0, w.enemies.count).map((e) => [e.x, e.y, e.health])]);
    };
    expect(play(7)).toBe(play(7));
    expect(play(7)).not.toBe(play(8));
  });
});
