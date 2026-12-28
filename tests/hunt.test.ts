/** A quién persiguen los enemigos y por dónde entran: jugadores, FBI, soldados y Juggernaut valen lo mismo. */
import { describe, expect, it } from 'vitest';
import { BODIES, CELL, DEVIL, HUNT, WAVES, ZOMBIE } from '../src/config/balance';
import type { DifficultyId, EnemyKind, SquadId } from '../src/config/types';
import { addAgent, hurtAgent, orderSquad } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import type { Agent } from '../src/entities/entities';
import { accessesOf, convictCount, spawnRate, waveSize } from '../src/modes/survival';
import type { World } from '../src/modes/world';
import { MAPS } from '../src/world/maps';
import { parseMap } from '../src/world/map';
import { makeWorld, run } from './helpers';

const SQUADS: SquadId[] = ['fbi', 'army', 'heavy'];
const KINDS: EnemyKind[] = ['zombie', 'devil', 'convict'];

/** Pasillo de 40 casillas con un muro en medio que solo deja pasar por abajo. */
const HALL = parseMap('pasillo', `nombre: Pasillo
---
###################E####################
#......................................#
#..+................#...............+..#
#...................#..................#
#..1................#...............2..#
#...................#..................#
#...................#..................#
#......................................#
###################E####################`);

function quiet(options: Parameters<typeof makeWorld>[0] = {}): World {
  const w = makeWorld({ map: HALL, ...options });
  if (w.survival) w.survival.breakIn = 1e9;
  return w;
}
const at = (cx: number, cy: number): [number, number] => [(cx + 0.5) * CELL, (cy + 0.5) * CELL];

/** Alguien del equipo, quieto en su puesto y sin disparar. */
function posted(w: World, squad: SquadId, cx: number, cy: number): Agent {
  const a = addAgent(w, 0, 0, ...at(cx, cy), 0, squad);
  a.invulnerable = 0;
  a.guard = { x: a.x, y: a.y };
  a.cooldown = 1e9;
  return a;
}
function foe(w: World, kind: EnemyKind, cx: number, cy: number, speed = 60): ReturnType<typeof spawnEnemy> {
  const e = spawnEnemy(w, kind, ...at(cx, cy), speed);
  e.health = 1e9;
  return e;
}

describe('a quién persiguen', () => {
  describe.each(KINDS)('%s', (kind) => {
    it.each(SQUADS)('va por el equipo (%s) aunque esté lejísimos y sin verlo, si le queda más cerca que el jugador', (squad) => {
      const w = quiet();
      const a = posted(w, squad, 37, 1);
      const e = foe(w, kind, 21, 4);
      run(w, 0.2);
      expect(e.foe).toBe(a);
      const before = Math.hypot(a.x - e.x, a.y - e.y);
      expect(before).toBeGreaterThan(14 * CELL);
      run(w, 4);
      expect(Math.hypot(a.x - e.x, a.y - e.y)).toBeLessThan(before - 4 * CELL);
    });

    it.each(SQUADS)('llega hasta él (%s) y lo golpea', (squad) => {
      const w = quiet();
      const a = posted(w, squad, 30, 4);
      foe(w, kind, 24, 4);
      run(w, 12);
      expect(a.health).toBeLessThan(BODIES[squad].maxHealth);
      expect(w.players[0].health).toBe(100);
    });

    it('va por el jugador si es a él a quien tiene más cerca', () => {
      const w = quiet();
      for (const [i, squad] of SQUADS.entries()) posted(w, squad, 34, 2 + i);
      const e = foe(w, kind, 14, 4);
      run(w, 0.2);
      expect(e.foe).toBeNull();
      expect(e.target).toBe(0);
    });
  });

  it('cuenta lo que hay que caminar, no la línea recta: detrás de un muro no es cerca', () => {
    const w = quiet();
    const p = w.players[0];
    [p.x, p.y] = at(14, 4);
    // El agente está a 3 casillas en línea recta, pero al otro lado del muro.
    posted(w, 'fbi', 21, 4);
    const e = foe(w, 'zombie', 18.5, 4);
    run(w, 0.2);
    expect(e.foe).toBeNull();
  });

  it('cambia si otro le queda claramente más cerca, pero no a cada paso', () => {
    const w = quiet();
    const a = posted(w, 'fbi', 30, 3);
    const e = foe(w, 'zombie', 24, 3, 0);
    run(w, 0.2);
    expect(e.foe).toBe(a);
    const b = posted(w, 'army', 24 + 6 - (HUNT.stubbornness / CELL) * 0.6, 5);
    run(w, 0.3);
    expect(e.foe).toBe(a);
    b.guard = null;
    [b.x, b.y] = at(26, 4);
    b.guard = { x: b.x, y: b.y };
    run(w, 0.3);
    expect(e.foe).toBe(b);
  });

  it('si su presa cae, va por el siguiente más cercano', () => {
    const w = quiet();
    const [a, b] = [posted(w, 'fbi', 28, 3), posted(w, 'heavy', 36, 3)];
    const e = foe(w, 'zombie', 24, 3);
    run(w, 0.2);
    expect(e.foe).toBe(a);
    hurtAgent(w, a, 1e6);
    run(w, 0.2);
    expect(e.foe).toBe(b);
    hurtAgent(w, b, 1e6);
    run(w, 0.2);
    expect(e.foe).toBeNull();
    expect(e.target).toBe(0);
  });

  it('golpea a quien se le atraviesa aunque persiga a otro', () => {
    const w = quiet();
    const p = w.players[0];
    [p.x, p.y] = [p.px, p.py] = at(10, 4);
    p.invulnerable = 0;
    const e = foe(w, 'zombie', 11.2, 4, 0);
    run(w, 0.1);
    expect(e.target).toBe(0);
    const a = posted(w, 'army', 11.9, 4);
    p.invulnerable = 1e9;
    run(w, 1.5);
    expect(e.foe === a || e.target === 0).toBe(true);
    expect(a.health).toBeLessThan(100);
  });

  it('si una barricada encierra al equipo, la rompen para llegar a él', () => {
    const w = quiet();
    const a = posted(w, 'fbi', 1, 1);
    for (const [cx, cy] of [[2, 1], [1, 2], [2, 2]]) w.terrain.add('barricade', cx, cy, ZOMBIE.damage * 4, 0, 0);
    const p = w.players[0];
    [p.x, p.y] = at(37, 4);
    for (let i = 0; i < 3; i++) foe(w, 'zombie', 6, 1 + i);
    run(w, 20);
    expect(a.health).toBeLessThan(100);
  });

  it('el fuego del diablo también busca al equipo', () => {
    const w = quiet();
    const a = posted(w, 'heavy', 34, 4);
    foe(w, 'devil', 27, 4, 0);
    run(w, 5);
    expect(a.health).toBeLessThanOrEqual(BODIES.heavy.maxHealth - DEVIL.fireball.damage);
  });

  it('en Cooperativo valen igual los dos jugadores y sus equipos', () => {
    const w = quiet({ mode: 'coop' });
    const [one, two] = w.players;
    [one.x, one.y] = at(3, 1);
    [two.x, two.y] = at(14, 7);
    const a = posted(w, 'fbi', 37, 1);
    const [e1, e2, e3] = [foe(w, 'zombie', 5, 1, 0), foe(w, 'zombie', 16, 7, 0), foe(w, 'zombie', 30, 1, 0)];
    run(w, 0.2);
    expect([e1.target, e2.target, e3.foe]).toEqual([0, 1, a]);
  });

  it('un equipo que se queda cuidando lejos del jugador recibe su propia pelea', () => {
    const map = MAPS.find((m) => m.id === 'tierra-de-nadie')!;
    const w = makeWorld({ map, seed: 4, rules: { difficulty: 'expert' } });
    const g = map.gates.reduce((far, one) => (w.distanceToPlayers(one.x, one.y) > w.distanceToPlayers(far.x, far.y) ? one : far));
    const a = addAgent(w, 0, 0, g.x + g.inX * 4 * CELL, g.y + g.inY * 4 * CELL, 0, 'heavy');
    orderSquad(w, w.players[0], 'heavy');
    let chasing = 0;
    for (let t = 0; t < 60 * 20 && a.alive; t++) {
      w.step([]);
      for (let i = 0; i < w.enemies.count; i++) if (w.enemies.items[i].foe === a) chasing++;
    }
    expect(chasing).toBeGreaterThan(200);
  });
});

describe('por dónde entran y cuántos son', () => {
  it.each(MAPS.map((m) => [m.id, m] as const))('%s: la primera tanda entra por todos los accesos a la vez', (_, map) => {
    const w = makeWorld({ map, seed: 2, rules: { difficulty: 'expert' } });
    const accesses = accessesOf(map.gates);
    const far = accesses.filter((a) => a.every((g) => w.distanceToPlayers(g.x, g.y) >= WAVES.minGateDistance));
    while (w.enemies.count === 0) w.step([]);
    const used = new Set<number>();
    for (let i = 0; i < w.enemies.count; i++) {
      const e = w.enemies.items[i];
      used.add(accesses.findIndex((a) => a.some((g) => Math.hypot(g.x - e.x, g.y - e.y) < 1.2 * CELL)));
    }
    expect(far.length).toBeGreaterThan(1);
    expect(used.size).toBe(far.length);
    expect(used.has(-1)).toBe(false);
  });

  it('siguen repartidos entre todos los accesos hasta el final de la oleada', () => {
    const map = MAPS.find((m) => m.id === 'tierra-de-nadie')!;
    const w = makeWorld({ map, seed: 2, rules: { difficulty: 'expert', devils: false } });
    w.invulnerable = true;
    const accesses = accessesOf(map.gates);
    const uses = accesses.map(() => 0);
    const seen = new Set<number>();
    for (let t = 0; t < 60 * 40; t++) {
      w.step([]);
      for (let i = 0; i < w.enemies.count; i++) {
        const e = w.enemies.items[i];
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        uses[accesses.findIndex((a) => a.some((g) => Math.hypot(g.x - e.x, g.y - e.y) < 1.2 * CELL))]++;
      }
    }
    expect(seen.size).toBe(80 + convictCount(8));
    expect(Math.max(...uses) - Math.min(...uses)).toBeLessThanOrEqual(1);
  });

  it('si un acceso está tapado, los demás no se detienen', () => {
    const map = MAPS.find((m) => m.id === 'la-mesa')!;
    const w = makeWorld({ map, seed: 2, rules: { difficulty: 'expert', devils: false } });
    w.invulnerable = true;
    const [blocked] = accessesOf(map.gates);
    // Nadie se mueve de ahí: no cabe uno más.
    for (const g of blocked) Object.assign(spawnEnemy(w, 'zombie', g.x - g.inX * CELL, g.y - g.inY * CELL, 0), { entering: true, health: 1e9 });
    run(w, 60);
    expect(w.survival!.pending.zombie).toBe(0);
  });

  it('traen el doble de zombies que antes, los mismos diablos, y tardan lo mismo en entrar', () => {
    const old = (level: number): number => 8 + 4 * level;
    for (const level of [1, 4, 8, 15, 30]) {
      expect(waveSize(level, true).zombies).toBe(2 * old(level));
      expect(waveSize(level, false)).toEqual({ zombies: 2 * old(level), devils: 0 });
    }
    expect([3, 4, 8, 15, 60].map((level) => waveSize(level, true).devils)).toEqual([0, 1, 3, 6, 14]);
    const rates: Record<DifficultyId, [number, number]> = { beginner: [0.76, 0.24], intermediate: [1.05, 0.28], expert: [1.55, 0.34], nightmare: [4.6, 0.5] };
    for (const [id, [first, growth]] of Object.entries(rates) as [DifficultyId, [number, number]][]) {
      for (const wave of [1, 5, 40]) expect(spawnRate(id, wave)).toBeCloseTo(2 * Math.min(9, first + growth * (wave - 1)), 6);
    }
  });

  it('con equipos en el suelo, la misma semilla repite la misma partida', () => {
    const play = (): string => {
      const w = makeWorld({ map: MAPS[5], seed: 12, rules: { difficulty: 'expert' } });
      w.players[0].invulnerable = 1e9;
      SQUADS.forEach((s, i) => addAgent(w, i, 0, w.players[0].x + 30 * i, w.players[0].y + 30, 0, s));
      run(w, 15);
      return JSON.stringify([w.kills, w.enemies.items.slice(0, w.enemies.count).map((e) => [e.x, e.y, e.target, e.foe?.id])]);
    };
    expect(play()).toBe(play());
  });
});
