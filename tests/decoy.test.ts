/** El señuelo: comprarlo, lanzarlo, a quién atrae mientras suena y cómo estalla. */
import { describe, expect, it } from 'vitest';
import { BARREL, CELL, DECOY, PACKS, PLAYER, REFUGE, WEAPONS, ZOMBIE } from '../src/config/balance';
import { MILESTONES } from '../src/config/milestones';
import type { DifficultyId, EnemyKind } from '../src/config/types';
import { EXPLOSIVES, inDuel, isKeyed, REFUGE_ONLY } from '../src/config/weapons';
import { addAgent } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import { createTurret, type Enemy, type Shot } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { character, STANDING } from '../src/render/figures';
import { claps, isHot } from '../src/render/titi';
import { computeStats } from '../src/systems/unlocks';
import { parseMap } from '../src/world/map';
import { MAPS } from '../src/world/maps';
import { isFree } from '../src/world/terrain';
import { cmd, makeWorld, run } from './helpers';

const [CUARENTENA] = MAPS.filter((m) => m.sheltered !== null);
const PRESS = cmd({ fire: true, firePressed: true });

/** Campo abierto de 48×19 casillas, partido al fondo por un muro que solo deja pasar por abajo. */
const FIELD = parseMap('campo', `nombre: Campo
---
#######################E########################
#.....................................#........#
#.+...................................#......+.#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#...1..............................2..#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#.....................................#........#
#..............................................#
#######################E########################`);

const at = (cx: number, cy: number): [number, number] => [(cx + 0.5) * CELL, (cy + 0.5) * CELL];
function quiet(options: Parameters<typeof makeWorld>[0] = {}): World {
  const w = makeWorld({ map: FIELD, ...options });
  if (w.survival) w.survival.breakIn = 1e9;
  for (const p of w.players) p.invulnerable = 0;
  return w;
}
/** Pone un jugador en una casilla, mirando a la derecha. */
function stand(w: World, cx: number, cy: number, dir = 0, index = 0): World['players'][number] {
  const p = w.players[index];
  [p.x, p.y] = [p.px, p.py] = at(cx, cy);
  p.dir = dir;
  return p;
}
/** Un enemigo que no se muere, y a paso de zombie rápido. */
function foe(w: World, kind: EnemyKind, cx: number, cy: number, speed = 60): Enemy {
  const e = spawnEnemy(w, kind, ...at(cx, cy), speed);
  e.health = 1e9;
  return e;
}
/** Lanza uno hacia donde mira el jugador. */
function toss(w: World, index = 0): Shot {
  const { arsenal } = w.players[index];
  arsenal.fill('decoy');
  arsenal.select('decoy');
  arsenal.cooldown.decoy = 0;
  w.step(w.players.map((_, i) => (i === index ? PRESS : cmd({}))));
  return w.shots.items[w.shots.count - 1];
}
/** Deja uno sonando en un lugar, recién caído, como si lo hubiera lanzado el primer jugador. */
function drop(w: World, x: number, y: number): Shot {
  const { damage, blastRadius, cluster } = w.unlocks.stats.decoy;
  const s = Object.assign(w.shots.obtain(), { kind: 'decoy', x, y, px: x, py: y, vx: 0, vy: 0, z: 0.5, pz: 0.5, vz: -100, age: 0.6, owner: 0, damage, blastRadius, cluster, spin: 0 });
  w.step([]);
  expect(s.ringing).toBe(0);
  return s;
}
const away = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

describe('conseguirlo', () => {
  it('se vende en la caja de explosivos, de a 3 por 1.000, y va en una tecla del 1 al 0', () => {
    expect(PACKS.decoy).toEqual({ units: 3, price: 1000 });
    expect(EXPLOSIVES.slice(0, 3)).toEqual(['grenade', 'molotov', 'decoy']);
    expect(isKeyed('decoy')).toBe(true);
  });

  it('ni la racha, ni las cajas sueltas, ni las dificultades altas lo dan; en Duelo no existe', () => {
    expect(MILESTONES.some((m) => m.weapon === 'decoy')).toBe(false);
    expect([inDuel('decoy'), REFUGE_ONLY.includes('decoy')]).toEqual([false, true]);
    for (const difficulty of ['beginner', 'expert', 'nightmare'] as DifficultyId[]) {
      const w = quiet({ map: CUARENTENA, rules: { difficulty } });
      expect([w.players[0].arsenal.ammo.decoy, w.unlocks.weapons.has('decoy')]).toEqual([0, false]);
    }
  });

  it('cada toque gasta uno; con el último se vuelve al arma de fuego', () => {
    const w = quiet({ map: CUARENTENA });
    const { arsenal } = w.players[0];
    arsenal.fill('decoy');
    expect([arsenal.ammo.decoy, arsenal.keys![1]]).toEqual([3, 'decoy']);
    arsenal.select('decoy');
    for (const left of [2, 1, 0]) {
      w.step([PRESS]);
      for (let i = 0; i < 70; i++) w.step([cmd({ fire: true })]);
      expect(arsenal.ammo.decoy).toBe(left);
      run(w, 0.1);
    }
    expect(arsenal.current).toBe('pistol');
    expect(w.decoys).toHaveLength(3);
  });

  it('tiene los números de la granada y recibe sus mejoras, siempre las mismas', () => {
    for (const reach of [1, 33, 45, 57, 125]) {
      const reached = MILESTONES.filter((m) => m.at <= reach);
      expect(computeStats('decoy', reached)).toEqual(computeStats('grenade', reached));
    }
    const w = quiet();
    w.unlocks.advance(57);
    expect(w.unlocks.stats.decoy).toMatchObject({ cluster: true, blastRadius: WEAPONS.grenade.blastRadius * 1.75 });
  });
});

describe('vuela, cae y estalla', () => {
  it('cae a unas cuatro casillas y media, y los 5 segundos cuentan desde que toca el suelo', () => {
    for (const dir of [0, 1, 2, 7]) {
      const w = quiet();
      const p = stand(w, 18, 9, dir);
      const s = toss(w);
      let ticks = 1;
      while (s.ringing < 0) {
        w.step([]);
        ticks++;
      }
      expect(ticks / 60).toBeGreaterThan(0.5);
      expect(ticks / 60).toBeLessThan(0.7);
      expect(w.drainEvents().filter((e) => e.type === 'decoy')).toHaveLength(1);
      run(w, 1);
      const rest = { x: s.x, y: s.y };
      expect(away(rest, p) / CELL).toBeGreaterThan(3.7);
      expect(away(rest, p) / CELL).toBeLessThan(4.9);
      run(w, DECOY.life - 1 - 2 / 60);
      expect([w.shots.count, w.decoys.length]).toEqual([1, 1]);
      expect(away(rest, s)).toBeLessThan(0.5);
      run(w, 4 / 60);
      expect([w.shots.count, w.decoys.length]).toEqual([0, 0]);
    }
  });

  it('estalla igual que la granada y deja su lugar limpio para otros proyectiles', () => {
    const w = quiet();
    stand(w, 4, 9);
    const s = drop(w, ...at(20, 9));
    const e = foe(w, 'convict', 20, 9, 0);
    w.drainEvents();
    run(w, DECOY.life + 0.1);
    const [blast] = w.drainEvents().filter((v) => v.type === 'explosion');
    expect(blast).toMatchObject({ radius: WEAPONS.grenade.blastRadius, source: 'grenade', automatic: false });
    expect(1e9 - e.health).toBeCloseTo(WEAPONS.grenade.damage);
    expect(s.ringing).toBe(-1);
  });

  it('no hiere a los jugadores ni a su equipo, ni rompe sus defensas', () => {
    const w = quiet({ mode: 'coop' });
    const [cx, cy] = [20, 9];
    stand(w, cx - 1, cy);
    stand(w, cx + 1, cy, 0, 1);
    const a = addAgent(w, 0, 0, ...at(cx, cy - 1), 0, 'fbi');
    a.invulnerable = 0;
    a.guard = { x: a.x, y: a.y };
    const wall = w.terrain.add('barricade', cx, cy + 1, 300, 1, 0);
    drop(w, ...at(cx, cy));
    run(w, DECOY.life + 0.2);
    expect([w.players[0].health, w.players[1].health, a.health, wall.health]).toEqual([PLAYER.maxHealth, PLAYER.maxHealth, 100, 300]);
  });

  it('la baja la cobra quien lo lanzó', () => {
    const w = quiet({ map: CUARENTENA, mode: 'coop' });
    const [a, b] = w.players;
    const [before, other] = [a.money, b.money];
    const s = drop(w, a.x + 3 * CELL, a.y);
    const e = spawnEnemy(w, 'zombie', s.x, s.y - 30, 0);
    e.health = 60;
    run(w, DECOY.life + 0.1);
    expect([a.money - before, b.money - other]).toEqual([50, 0]);
  });

  it('si cae sobre un auto, un barril o una defensa, queda a su lado', () => {
    const w = quiet({ map: CUARENTENA });
    const cars = w.terrain.obstacles.filter((o) => o.car).slice(0, 12);
    const p = w.players[0];
    const [cx, cy] = [Math.floor(p.x / CELL), Math.floor(p.y / CELL)];
    const own = [w.terrain.add('barrel', cx + 2, cy, BARREL.meleeHealth, 0, 0), w.terrain.add('barricade', cx, cy + 2, 300, 0, 0), w.terrain.add('turret', cx - 2, cy, 180, 0, 0, createTurret('sentry', 0))];
    expect(cars.length).toBeGreaterThan(5);
    for (const o of [...cars, ...own]) {
      const s = drop(w, o.x + 3, o.y - 2);
      expect(isFree(w.terrain, s.x, s.y, 3, true, true)).toBe(true);
      expect(away(s, o)).toBeLessThan(2.2 * CELL);
      run(w, DECOY.life + 0.05);
    }
  });

  it('la puerta de un refugio que se cierra lo empuja afuera', () => {
    const w = quiet({ map: CUARENTENA });
    const [s] = w.refuges;
    const p = w.players[0];
    [p.x, p.y, p.dir] = [s.plan.porch.x - CELL / 2, s.plan.bottom + PLAYER.radius + 3, 6];
    w.step([PRESS]);
    w.step([]);
    expect(s.open).toBe(true);
    const toy = drop(w, s.plan.doorLeft + CELL, s.plan.bottom - CELL / 2);
    p.arsenal.select('pistol');
    w.step([PRESS]);
    run(w, REFUGE.doorTime + 0.1);
    expect(s.open).toBe(false);
    expect(toy.y).toBeGreaterThan(s.plan.bottom);
  });
});

describe('a quién atrae', () => {
  it.each(['zombie', 'devil'] as const)('%s: a menos de 12 casillas va hacia él; más lejos sigue por el jugador', (kind) => {
    const w = quiet();
    stand(w, 2, 9);
    const s = drop(w, ...at(20, 9));
    const near = [foe(w, kind, 31, 9), foe(w, kind, 20, 1), foe(w, kind, 10, 9)];
    const far = foe(w, kind, 34, 9);
    const before = near.map((e) => away(e, s));
    run(w, 0.2);
    expect(near.map((e) => e.lure)).toEqual([s, s, s]);
    expect([far.lure, far.target]).toEqual([null, 0]);
    run(w, 2.5);
    near.forEach((e, i) => expect(away(e, s)).toBeLessThan(before[i] - 2 * CELL));
  });

  it('el preso gigante no le hace caso', () => {
    const w = quiet();
    stand(w, 10, 9);
    drop(w, ...at(24, 9));
    const e = foe(w, 'convict', 20, 9);
    run(w, 3);
    expect([e.lure, e.target]).toEqual([null, 0]);
    expect(e.x).toBeLessThan(at(19, 9)[0]);
  });

  it('la distancia se cuenta caminando: detrás de un muro largo no lo oyen', () => {
    const w = quiet();
    stand(w, 2, 9);
    drop(w, ...at(36, 4));
    const e = foe(w, 'zombie', 40, 4);
    run(w, 0.5);
    expect(e.lure).toBeNull();
    // Junto al paso de abajo, sí.
    const other = foe(w, 'zombie', 36, 12);
    run(w, 0.2);
    expect(other.lure).not.toBeNull();
  });

  it.each(['zombie', 'devil'] as const)('%s: suelta al jugador que tenía al lado y no lo vuelve a tocar', (kind) => {
    const w = quiet();
    const p = stand(w, 20, 9);
    const e = foe(w, kind, 21, 9);
    run(w, 1.5);
    expect(p.health).toBeLessThan(PLAYER.maxHealth);
    p.health = PLAYER.maxHealth;
    drop(w, ...at(28, 9));
    run(w, 0.15);
    p.health = PLAYER.maxHealth;
    run(w, 3.5);
    expect(p.health).toBe(PLAYER.maxHealth);
    expect(e.lure).not.toBeNull();
    expect(e.x).toBeGreaterThan(at(24, 9)[0]);
  });

  it('golpea a quien se le atraviese en el camino', () => {
    const w = quiet();
    const p = stand(w, 20, 9);
    foe(w, 'zombie', 23, 9).flank = 0;
    drop(w, ...at(14, 9));
    run(w, 3);
    expect(p.health).toBeLessThan(PLAYER.maxHealth);
  });

  it('también suelta a los agentes y a las torretas', () => {
    const w = quiet();
    stand(w, 2, 9);
    const a = addAgent(w, 0, 0, ...at(20, 5), 0, 'fbi');
    a.invulnerable = 0;
    a.guard = { x: a.x, y: a.y };
    a.cooldown = 1e9;
    const gun = w.terrain.add('turret', 20, 13, 1e9, 0, 0, createTurret('sentry', 0));
    gun.turret!.cooldown = 1e9;
    const [hunter, breaker] = [foe(w, 'zombie', 21, 5), foe(w, 'zombie', 21, 13)];
    run(w, 1);
    expect([hunter.foe, breaker.prey]).toEqual([a, gun]);
    const s = drop(w, ...at(27, 9));
    run(w, 0.2);
    const [health, plate] = [a.health, gun.health];
    expect([hunter.lure, hunter.foe, breaker.lure, breaker.prey]).toEqual([s, null, s, null]);
    run(w, 3);
    expect([a.health, gun.health]).toEqual([health, plate]);
  });

  it('el diablo no le lanza fuego a nadie mientras lo oye', () => {
    const w = quiet();
    stand(w, 14, 9);
    const e = foe(w, 'devil', 20, 9);
    e.fireIn = 0;
    run(w, 0.15);
    expect(e.casting).toBeGreaterThan(0);
    drop(w, ...at(26, 9));
    w.drainEvents();
    run(w, 4.5);
    expect(w.drainEvents().filter((v) => v.type === 'fireball').length).toBe(0);
    expect(e.casting).toBe(0);
  });

  it('lo rodean y le pegan sin hacerle nada, y le dejan libre el lado de la cámara', () => {
    const w = quiet();
    stand(w, 2, 9);
    const s = drop(w, ...at(20, 9));
    const pack = Array.from({ length: 14 }, (_, i) => foe(w, 'zombie', 17 + (i % 7), i < 7 ? 6 : 12, 70));
    run(w, 4);
    w.drainEvents();
    run(w, 0.6);
    expect(s.ringing).toBeGreaterThan(4);
    expect(w.drainEvents().some((v) => v.type === 'enemySwing')).toBe(true);
    for (const e of pack) {
      expect(away(e, s)).toBeGreaterThan(ZOMBIE.radius + DECOY.room - 3);
      expect(Math.hypot(e.x - s.x, e.y - s.y - DECOY.gap.ahead)).toBeGreaterThan(ZOMBIE.radius + DECOY.gap.radius - 4);
    }
    expect(pack.filter((e) => away(e, s) < 2 * CELL).length).toBeGreaterThan(9);
  });

  it('con dos sonando, cada quien va al que le queda más cerca', () => {
    const w = quiet();
    stand(w, 2, 9);
    const [a, b] = [drop(w, ...at(12, 9)), drop(w, ...at(28, 9))];
    const [left, right] = [foe(w, 'zombie', 15, 9), foe(w, 'devil', 24, 9)];
    run(w, 0.2);
    expect([left.lure, right.lure]).toEqual([a, b]);
  });

  it('cuando estalla, los que queden vuelven a perseguir enseguida', () => {
    const w = quiet();
    stand(w, 4, 9);
    drop(w, ...at(16, 9));
    const pack = [foe(w, 'zombie', 18, 9), foe(w, 'devil', 14, 7)];
    run(w, DECOY.life - 0.1);
    expect(pack.every((e) => e.lure)).toBe(true);
    run(w, 0.2);
    expect(pack.map((e) => [e.lure, e.target])).toEqual([[null, 0], [null, 0]]);
  });

  it('los que deambulan junto a un refugio cerrado también lo oyen, pero no si quedó adentro', () => {
    const w = quiet({ map: CUARENTENA });
    const [s] = w.refuges;
    const { porch, hall, bottom } = s.plan;
    const p = w.players[0];
    [p.x, p.y] = [hall.x, hall.y];
    const e = foe(w, 'zombie', Math.floor(porch.x / CELL), Math.floor(bottom / CELL) + 4);
    run(w, 3);
    expect(e.target).toBe(-1);
    const inside = drop(w, hall.x, hall.y);
    run(w, 0.5);
    expect(e.lure).toBeNull();
    inside.ringing = DECOY.life;
    w.step([]);
    const outside = drop(w, porch.x, bottom + CELL * 2.5);
    run(w, 0.2);
    expect([e.lure, e.roaming]).toEqual([outside, false]);
  });
});

describe('cómo se ve y se oye', () => {
  it('va en la mano, y no se parece a la granada', () => {
    const look = (id: 'decoy' | 'grenade') => JSON.stringify(character('beto', id, STANDING));
    expect(look('decoy')).not.toBe(look('grenade'));
  });

  it('toca cada vez más rápido y solo el último segundo parpadea', () => {
    const [first, last] = [claps(1), claps(DECOY.life) - claps(DECOY.life - 1)];
    expect(last).toBeGreaterThan(first * 1.3);
    for (let t = 0; t < DECOY.life - 1; t += 0.05) expect(isHot(t)).toBe(false);
    expect(Array.from({ length: 20 }, (_, i) => isHot(DECOY.life - 0.95 + i * 0.05)).filter(Boolean).length).toBeGreaterThan(5);
  });
});
