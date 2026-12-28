import { describe, expect, it } from 'vitest';
import { CAR, CELL, PLAYER, WEAPONS } from '../src/config/balance';
import { spawnEnemy } from '../src/entities/enemies';
import type { GameEvent } from '../src/entities/events';
import type { World } from '../src/modes/world';
import { addBlast } from '../src/weapons/blasts';
import { Floor, type GameMap, parseMap } from '../src/world/map';
import type { Obstacle } from '../src/world/terrain';
import { validateMap } from '../src/world/validate';
import { cmd, makeWorld, run } from './helpers';

/** Calle de 17×9 con un auto que mira a la derecha, a cuatro casillas del jugador. */
const street = (extra: Record<number, string> = {}): GameMap => {
  const rows = [
    '########E########',
    '#...............#',
    '#.+...........+.#',
    '#...............#',
    '#..1...a>.....2.#',
    '#...............#',
    '#...............#',
    '#...............#',
    '########E########',
  ].map((row, i) => extra[i] ?? row);
  return parseMap('calle', `nombre: Calle\ntema: ciudad\n---\n${rows.join('\n')}`);
};

const cars = (w: World): Obstacle[] => w.terrain.obstacles.filter((o) => o.car);
const quiet = (options: Parameters<typeof makeWorld>[0] = {}): World => {
  const w = makeWorld({ map: street(), ...options });
  if (w.survival) w.survival.breakIn = 1e9;
  for (const p of w.players) {
    p.dir = 0;
    p.invulnerable = 0;
  }
  return w;
};
const booms = (events: readonly GameEvent[]): GameEvent[] => events.filter((e) => e.type === 'explosion' && e.source === 'car');
const fire = cmd({ fire: true, firePressed: true });

describe('mapa de ciudad', () => {
  it('lee autos en las cuatro direcciones, con su centro entre las dos casillas', () => {
    const map = street({ 1: '#a>.<t.^..p.....#', 2: '#.+....m..v...+.#' });
    expect(validateMap(map)).toEqual([]);
    expect(map.cars.map((c) => [c.kind, c.dir])).toEqual([['auto', 0], ['taxi', 4], ['ambulancia', 6], ['patrulla', 2], ['auto', 0]]);
    const w = makeWorld({ map });
    const taxi = cars(w)[1];
    expect([taxi.x / CELL, taxi.y / CELL]).toEqual([5, 1.5]);
    expect(taxi.cells).toHaveLength(2);
  });

  it('agrupa las construcciones y deduce el suelo que tapan', () => {
    const map = street({ 5: '#,,AAA,:::R::KK.#', 6: '#,,AAA,:::::.KK.#' });
    expect(map.structures).toEqual([
      { kind: 'edificio', cx: 3, cy: 5, w: 3, h: 2 }, { kind: 'arbol', cx: 10, cy: 5, w: 1, h: 1 }, { kind: 'contenedor', cx: 13, cy: 5, w: 2, h: 2 },
    ]);
    expect(map.floors[5 * map.cols + 10]).toBe(Floor.Grass);
    expect(map.floors[4 * map.cols + 7]).toBe(Floor.Street);
  });

  it('avisa si un auto está mal escrito o si se usan letras de ciudad en otro tema', () => {
    expect(() => street({ 1: '#a..............#' })).toThrow('le falta el frente');
    expect(() => street({ 1: '#..>............#' })).toThrow('no tiene auto detrás');
    expect(() => parseMap('x', 'nombre: X\n---\n####\n#1A#\n####')).toThrow('símbolo desconocido');
  });
});

describe('autos', () => {
  it('estallan a tiros: varias balas, una sola explosión y queda el chasis en su lugar', () => {
    const w = quiet();
    const car = cars(w)[0];
    run(w, 0.4, [fire]);
    expect(car.health).toBeLessThan(CAR.health);
    expect(booms(w.events)).toHaveLength(0);
    run(w, 6, [fire]);
    expect(booms(w.events)).toHaveLength(1);
    expect(car.car!.wreck).toBe(true);
    expect(w.terrain.obstacleAt(7, 4)).toBe(car);
    expect(w.terrain.obstacleAt(8, 4)).toBe(car);
  });

  it('detienen las balas también cuando ya están quemados', () => {
    const w = quiet();
    cars(w)[0].car!.wreck = true;
    const e = spawnEnemy(w, 'zombie', 11 * CELL, 4.5 * CELL, 0);
    e.think = 1e9;
    run(w, 1, [fire]);
    expect(e.health).toBe(60);
  });

  it('la explosión mata zombies y suma bajas, pero no hiere a quien la provocó ni a su compañero', () => {
    const w = quiet({ mode: 'coop' });
    const [p, mate] = w.players;
    p.x = 6 * CELL;
    p.y = mate.y = 4.5 * CELL;
    mate.x = 6.4 * CELL;
    for (let i = 0; i < 4; i++) spawnEnemy(w, 'zombie', (8.6 + i * 0.4) * CELL, 6.4 * CELL, 0).think = 1e9;
    run(w, 6, [fire]);
    expect(booms(w.events)).toHaveLength(1);
    expect(w.kills).toBe(4);
    expect(p.health).toBe(PLAYER.maxHealth);
    expect(mate.health).toBe(PLAYER.maxHealth);
  });

  it('si lo revienta un enemigo no es de nadie y hiere, pero no mata de un golpe', () => {
    const w = quiet();
    const p = w.players[0];
    p.x = 6 * CELL;
    p.y = 4.5 * CELL;
    addBlast(w, 8 * CELL, 4.5 * CELL, 2 * CELL, 200, -1, 'grenade');
    run(w, 0.05);
    const before = p.health;
    run(w, 1);
    expect(booms(w.events)).toHaveLength(1);
    expect(before - p.health).toBeGreaterThan(20);
    expect(before - p.health).toBeLessThanOrEqual(CAR.damage * CAR.strayFactor);
    expect(CAR.damage * CAR.strayFactor).toBeLessThan(PLAYER.maxHealth);
  });

  it('se encadenan en un estacionamiento, cada uno una sola vez', () => {
    const map = street({ 1: '#...a>..........#', 2: '#.+.a>.a>.a>..+.#', 4: '#..1..........2.#' });
    const w = quiet({ map });
    const all = cars(w);
    expect(all).toHaveLength(4);
    addBlast(w, all[1].x, all[1].y, 2 * CELL, 200, 0, 'rocket');
    run(w, 5);
    expect(booms(w.events)).toHaveLength(4);
    expect(all.every((o) => o.car!.wreck)).toBe(true);
  });

  it('el lanzallamas los calienta hasta que estallan y el riel los cruza', () => {
    const w = quiet();
    const p = w.players[0];
    p.x = 5.4 * CELL;
    p.y = 4.5 * CELL;
    p.arsenal.fill('flamethrower');
    p.arsenal.select('flamethrower');
    run(w, 0.5, [fire]);
    expect(booms(w.events)).toHaveLength(0);
    run(w, 2.5, [fire]);
    expect(booms(w.events)).toHaveLength(1);

    const rail = quiet();
    rail.players[0].arsenal.fill('rail');
    rail.players[0].arsenal.select('rail');
    const e = spawnEnemy(rail, 'zombie', 11 * CELL, 4.5 * CELL, 0);
    e.think = 1e9;
    run(rail, 1, [fire]);
    expect(e.dead || rail.kills === 1).toBe(true);
    expect(cars(rail)[0].car!.wreck).toBe(true);
  });

  it('nadie los atraviesa, ni jugando sin choques, y no se puede colocar nada encima', () => {
    for (const collision of [true, false]) {
      const w = quiet({ rules: { collision } });
      run(w, 3, [cmd({ x: 1 })]);
      expect(w.players[0].x).toBeLessThanOrEqual(7 * CELL - PLAYER.radius + 0.01);
    }
    const w = quiet();
    const p = w.players[0];
    p.x = 6.5 * CELL;
    p.y = 4.5 * CELL;
    p.arsenal.fill('barricade');
    p.arsenal.select('barricade');
    run(w, 0.2, [fire]);
    expect(w.terrain.obstacles.some((o) => o.kind === 'barricade')).toBe(false);
  });

  it('los zombies los rodean y el diablo no los aplasta', () => {
    // Una fila de autos de arriba abajo con un hueco: hay que ir por él.
    const wall = parseMap('fila', 'nombre: Fila\ntema: ciudad\n---\n########E########\n#......a........#\n#.+....v......+.#\n#......a........#\n#..1...v......2.#\n#......a........#\n#......v........#\n#...............#\n########E########');
    expect(validateMap(wall)).toEqual([]);
    const w = quiet({ map: wall });
    w.invulnerable = true;
    for (let i = 0; i < 5; i++) spawnEnemy(w, 'zombie', 12 * CELL, (1.5 + i) * CELL, 60);
    spawnEnemy(w, 'devil', 13 * CELL, 3.5 * CELL, 55).fireIn = 1e9;
    run(w, 14);
    const { items, count } = w.enemies;
    expect(items.slice(0, count).filter((e) => e.x < 7 * CELL)).toHaveLength(6);
    expect(cars(w)).toHaveLength(3);
    expect(cars(w).every((o) => o.health === CAR.health)).toBe(true);
  });

  it('un zombie atraído por una torreta no se queda pegado al auto que la tapa', () => {
    const w = quiet();
    w.invulnerable = true;
    const stats = WEAPONS.sentry;
    w.terrain.add('turret', 6, 4, stats.health, 0, 0, { id: 'sentry', angle: 0, target: null, targetId: 0, scan: 1e9, cooldown: 1e9, recoil: 0, shots: 0 });
    const e = spawnEnemy(w, 'zombie', 9.4 * CELL, 4.5 * CELL, 60);
    run(w, 8);
    expect(e.x).toBeLessThan(8 * CELL);
  });

  it('la bola de fuego de un diablo los daña', () => {
    const w = quiet();
    w.invulnerable = true;
    const s = w.shots.obtain();
    Object.assign(s, { kind: 'fireball', x: 11 * CELL, y: 4.5 * CELL, px: 0, py: 0, vx: -200, vy: 0, z: 18, pz: 18, vz: 0, age: 0, owner: -1, damage: 20, blastRadius: 0, cluster: false, spin: 0 });
    run(w, 1);
    expect(cars(w)[0].health).toBe(CAR.health - 60);
    expect(w.shots.count).toBe(0);
  });
});
