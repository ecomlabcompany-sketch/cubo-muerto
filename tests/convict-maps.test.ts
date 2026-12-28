/** El preso gigante cabe y llega al jugador en los 20 mapas, desde cualquier entrada. */
import { expect, it } from 'vitest';
import { CELL } from '../src/config/balance';
import { spawnEnemy } from '../src/entities/enemies';
import { MAPS } from '../src/world/maps';
import { makeWorld } from './helpers';

it.each(MAPS.map((m) => [m.name, m] as const))('en %s llega desde todas las entradas', (_name, map) => {
  // Una de cada tres entradas en las ciudades: son muchas y vecinas entre sí.
  const gates = map.gates.filter((_, i) => map.gates.length < 40 || i % 3 === 0);
  const w = makeWorld({ map });
  w.survival!.breakIn = 1e9;
  w.invulnerable = true;
  const p = w.players[0];
  const pending = new Set<number>();
  for (const g of gates) pending.add(spawnEnemy(w, 'convict', g.x + g.inX * CELL, g.y + g.inY * CELL, 110).id);
  const limit = ((map.cols + map.rows) * CELL * 1.9) / 110 + 20;
  for (let t = 0; t < limit * 60 && pending.size > 0; t++) {
    w.step([]);
    for (let i = w.enemies.count - 1; i >= 0; i--) {
      const e = w.enemies.items[i];
      if (Math.hypot(e.x - p.x, e.y - p.y) > 70) continue;
      pending.delete(e.id);
      e.dead = true;
    }
  }
  expect(pending.size).toBe(0);
});
