/** El molotov: su vuelo, el fuego que deja, a quién quema y a quién no, y cómo lo evitan los refuerzos. */
import { describe, expect, it } from 'vitest';
import { BARREL, BODIES, CELL, CONVICT, DEVIL, FLAME, MOLOTOV, PLAYER, WEAPONS, ZOMBIE } from '../src/config/balance';
import type { ModeId, SquadId } from '../src/config/types';
import { inDuel, isKeyed } from '../src/config/weapons';
import { addAgent, orderSquad } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import type { Agent, Command, Enemy, Fire, Player, Shot } from '../src/entities/entities';
import type { GameEvent } from '../src/entities/events';
import type { World } from '../src/modes/world';
import { drawWeapon } from '../src/systems/crates';
import { setFire, stepsOn } from '../src/weapons/molotov';
import { renewWays } from '../src/world/flow';
import { spotAt, Tile } from '../src/world/map';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });
const { damage: BURN, range: RANGE, blastRadius: RADIUS } = WEAPONS.molotov;

/** Partida en una ciudad, sin oleadas y con un claro de 30×12 casillas alrededor de los jugadores, que miran a la derecha. */
function city(mode: ModeId = 'single', map = CITIES[0]): { w: World; p: Player } {
  const w = makeWorld({ map, mode });
  w.survival!.breakIn = 1e9;
  const [p] = w.players;
  const [cx, cy] = [Math.floor(p.x / CELL), Math.floor(p.y / CELL)];
  const cells: [number, number][] = [];
  for (let y = cy - 6; y <= cy + 6; y++) {
    for (let x = cx - 15; x <= cx + 15; x++) {
      const o = w.terrain.obstacleAt(x, y);
      if (o) w.terrain.remove(o);
      cells.push([x, y]);
    }
  }
  build(w, cells, Tile.Floor);
  w.crates.length = 0;
  for (const q of w.players) {
    q.dir = 0;
    q.invulnerable = 0;
  }
  return { w, p };
}
/** Levanta muros o abre suelo en esas casillas, y lo avisa a los caminos. */
function build(w: World, spots: readonly (readonly [cx: number, cy: number])[], tile: Tile): void {
  const cells = spots.map(([x, y]) => y * w.terrain.cols + x);
  w.terrain.setTiles(cells, tile);
  renewWays(w.terrain, cells);
}
/** Lo mismo, con molotov en la mano. */
function armed(mode: ModeId = 'single', map = CITIES[0]): { w: World; p: Player } {
  const { w, p } = city(mode, map);
  p.arsenal.fill('molotov');
  p.arsenal.select('molotov');
  return { w, p };
}
const step = (w: World, c: Command = cmd({})): void => w.step(w.players.map((_, i) => (i === 0 ? c : cmd({}))));
const still = (w: World, p: Player, dx: number, dy = 0, kind: Enemy['kind'] = 'zombie'): Enemy => spawnEnemy(w, kind, p.x + dx, p.y + dy, 0);
const fireAt = (w: World, x: number, y: number, owner = 0): Fire => {
  setFire(w, x, y, RADIUS, BURN, owner);
  return w.fires[w.fires.length - 1];
};
const of = <T extends GameEvent['type']>(w: World, type: T): Extract<GameEvent, { type: T }>[] =>
  w.events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
/** Avanza hasta que se rompa la botella. Devuelve los segundos que tardó. */
function untilSmash(w: World): number {
  for (let t = 1; t < 200; t++) {
    step(w);
    if (w.fires.length > 0) return t / 60;
  }
  throw new Error('no se rompió');
}

describe('molotov: el vuelo', () => {
  it('cae a 4,5 casillas en poco más de medio segundo y prende un fuego de 4 de ancho', () => {
    const { w, p } = armed();
    step(w, PRESS);
    expect(w.shots.count).toBe(1);
    expect(untilSmash(w)).toBeCloseTo(MOLOTOV.flight, 1);
    const [f] = w.fires;
    expect(Math.abs(f.x - p.x - RANGE)).toBeLessThan(8);
    expect(f.y).toBeCloseTo(p.y);
    expect([RANGE, f.radius]).toEqual([4.5 * CELL, 2 * CELL]);
    expect(w.shots.count).toBe(0);
    expect(of(w, 'smash')).toHaveLength(1);
    expect(of(w, 'explosion')).toHaveLength(0);
  });

  it('pasa por encima de los zombies', () => {
    const { w, p } = armed();
    still(w, p, 2 * CELL);
    step(w, PRESS);
    untilSmash(w);
    expect(w.fires[0].x).toBeGreaterThan(p.x + 4 * CELL);
  });

  it('contra un muro se rompe de este lado, y el fuego no lo atraviesa', () => {
    const { w, p } = armed();
    const wall = Math.floor(p.x / CELL) + 3;
    build(w, Array.from({ length: 13 }, (_, i) => [wall, Math.floor(p.y / CELL) + i - 6] as const), Tile.Wall);
    const behind = still(w, p, 3.9 * CELL);
    step(w, PRESS);
    untilSmash(w);
    const [f] = w.fires;
    expect(f.x).toBeLessThan(wall * CELL);
    expect(f.x + f.reach[0]).toBeLessThanOrEqual(wall * CELL + 1e-6);
    run(w, 2);
    expect(behind.burn).toBe(0);
    // Hacia atrás sí llega entero.
    expect(f.reach[f.reach.length / 2]).toBeCloseTo(RADIUS);
  });

  it('una por toque, sin gastar más por mantener el botón, y con la última vuelve a su arma de fuego', () => {
    const { w, p } = armed();
    p.invulnerable = 1e9;
    step(w, PRESS);
    for (let i = 0; i < 180; i++) step(w, HOLD);
    expect([p.arsenal.ammo.molotov, w.shots.count + w.fires.length]).toEqual([2, 1]);
    for (let i = 0; i < 2; i++) {
      run(w, 1);
      step(w, PRESS);
    }
    expect([p.arsenal.ammo.molotov, p.arsenal.current]).toEqual([0, 'pistol']);
  });
});

describe('molotov: el fuego en el piso', () => {
  it('dura 5 segundos y se apaga', () => {
    const { w, p } = city();
    fireAt(w, p.x + 300, p.y);
    run(w, MOLOTOV.lasts - 0.05);
    expect(w.fires).toHaveLength(1);
    run(w, 0.1);
    expect(w.fires).toHaveLength(0);
    expect(MOLOTOV.lasts).toBe(5);
  });

  it('el zombie que lo toca arde hasta morir, aunque salga, en unos 3 segundos y sin recibir nada más', () => {
    const { w, p } = city();
    const f = fireAt(w, p.x + 300, p.y);
    const e = still(w, p, 300);
    run(w, 0.4);
    expect(e.burn).toBe(Infinity);
    e.x = e.px = f.x + 200;
    expect(stepsOn(f, e.x, e.y, e.radius)).toBe(false);
    run(w, 1);
    expect(e.health).toBeCloseTo(ZOMBIE.health - 1.4 * BURN, 0);
    run(w, 1.6);
    expect(e.dead).toBe(false);
    run(w, 0.5);
    expect(w.kills).toBe(1);
    expect(of(w, 'enemyDied')[0]).toMatchObject({ kind: 'zombie', burnt: true, blown: false });
    expect(ZOMBIE.health / BURN).toBeCloseTo(3.33, 2);
  });

  it('quema igual que hoy el lanzallamas después de soltarlo', () => {
    expect(BURN).toBeCloseTo(WEAPONS.flamethrower.damage * FLAME.burnRate);
  });

  it('una llamarada no apaga ni suaviza a quien ya arde sin remedio', () => {
    const { w, p } = city();
    const e = still(w, p, 80);
    e.health = 1e6;
    fireAt(w, e.x + 40, e.y);
    run(w, 0.4);
    w.fires.length = 0;
    p.arsenal.fill('flamethrower');
    p.arsenal.select('flamethrower');
    step(w, PRESS);
    run(w, 4);
    expect(e.burn).toBe(Infinity);
    expect(e.burnRate).toBeGreaterThanOrEqual(BURN);
  });

  it('el preso gigante arde mientras lo pisa y 5 segundos más, con la mitad del daño', () => {
    const { w, p } = city();
    const f = fireAt(w, p.x + 300, p.y);
    const e = still(w, p, 300, 0, 'convict');
    run(w, 2);
    const before = e.health;
    run(w, 1);
    expect(before - e.health).toBeCloseTo(BURN / 2, 5);
    e.x = e.px = f.x + 260;
    w.step([]);
    const out = e.health;
    run(w, 4.9);
    expect(e.burn).toBeGreaterThan(0);
    run(w, 0.2);
    expect(e.burn).toBeLessThanOrEqual(0);
    expect(out - e.health).toBeCloseTo((BURN / 2) * 5, 0);
    const after = e.health;
    run(w, 1);
    expect(e.health).toBe(after);
    expect(after).toBeGreaterThan(CONVICT.health - 80);
  });

  it('con dos charcos encimados nadie se quema más rápido', () => {
    const { w, p } = city();
    const big = still(w, p, 300, 0, 'convict');
    for (let i = 0; i < 3; i++) fireAt(w, p.x + 300, p.y);
    p.x = p.px = big.x;
    p.y = p.py = big.y - 50;
    run(w, 1);
    const [a, b] = [p.health, big.health];
    run(w, 1);
    expect(a - p.health).toBeCloseTo(MOLOTOV.people, 5);
    expect(b - big.health).toBeCloseTo(BURN / 2, 5);
  });

  it('las bajas las cobra quien lo lanzó y suben el combo', () => {
    const { w, p } = city('coop');
    const [, mate] = w.players;
    const money = w.players.map((q) => q.money);
    still(w, p, 300);
    fireAt(w, p.x + 300, p.y, mate.index);
    run(w, 4);
    expect(w.kills).toBe(1);
    expect(w.players.map((q, i) => q.money - money[i])).toEqual([0, 50]);
    expect(w.combo.best).toBe(2);
  });

  it('revienta los barriles y calienta los autos hasta que estallan, sin herir con eso a quien lo lanzó', () => {
    const { w, p } = city();
    const [cx, cy] = [Math.floor(p.x / CELL) + 5, Math.floor(p.y / CELL)];
    w.terrain.add('barrel', cx, cy, BARREL.meleeHealth, -1, 0);
    fireAt(w, (cx + 0.5) * CELL, (cy + 0.5) * CELL);
    run(w, 0.5);
    expect(of(w, 'explosion').map((e) => e.source)).toEqual(['barrel']);
    w.events = [];
    w.fires.length = 0;
    w.terrain.park({ kind: 'auto', dir: 0, cells: [spotAt(cx, cy), spotAt(cx + 1, cy)] });
    fireAt(w, (cx - 1) * CELL, (cy + 0.5) * CELL);
    run(w, MOLOTOV.lasts + 0.5);
    expect(of(w, 'explosion').map((e) => e.source)).toEqual(['car']);
    expect(p.health).toBe(PLAYER.maxHealth);
  });

  it('no daña barricadas ni torretas, y pasa por debajo de ellas', () => {
    const { w, p } = city();
    const [cx, cy] = [Math.floor(p.x / CELL) + 6, Math.floor(p.y / CELL)];
    const wall = w.terrain.add('barricade', cx + 1, cy, 300, 0, 0);
    p.arsenal.fill('sentry');
    const f = fireAt(w, (cx + 0.5) * CELL, (cy + 0.5) * CELL);
    expect(f.reach[0]).toBeCloseTo(RADIUS);
    run(w, MOLOTOV.lasts);
    expect(wall.health).toBe(300);
  });
});

describe('el diablo y el fuego', () => {
  const hit = (map: (typeof MAPS)[number], mode: ModeId = 'single'): Enemy => {
    const w = makeWorld({ map, mode });
    if (w.survival) w.survival.breakIn = 1e9;
    const [p] = w.players;
    p.invulnerable = 1e9;
    p.dir = 0;
    const e = spawnEnemy(w, 'devil', p.x + 50, p.y, 0);
    e.fireIn = 1e9;
    p.arsenal.fill('flamethrower');
    p.arsenal.select('flamethrower');
    step(w, PRESS);
    for (let i = 0; i < 30; i++) step(w, HOLD);
    return e;
  };

  it.each(CITIES.map((m) => [m.name, m] as const))('en %s es inmune al molotov y al lanzallamas: ni daño, ni arde, ni se aturde', (_, map) => {
    const { w, p } = city('single', map);
    const e = still(w, p, 300, 0, 'devil');
    fireAt(w, p.x + 300, p.y);
    run(w, MOLOTOV.lasts);
    expect([e.health, e.burn, e.stun]).toEqual([DEVIL.health, 0, 0]);
    const burnt = hit(map);
    expect([burnt.health, burnt.burn, burnt.stun]).toEqual([DEVIL.health, 0, 0]);
  });

  it('en los demás mapas el lanzallamas le sigue haciendo la mitad', () => {
    for (const map of MAPS.filter((m) => m.sheltered === null).slice(0, 4)) {
      const e = hit(map);
      const pulses = (DEVIL.health - e.health) / (WEAPONS.flamethrower.damage * FLAME.devilFactor);
      expect(pulses).toBeGreaterThan(4);
      expect(pulses).toBeCloseTo(Math.round(pulses), 5);
    }
  });
});

describe('a las personas también las quema', () => {
  it('a quien lo lanzó y a su compañero, 20 de vida por segundo y solo mientras lo pisan', () => {
    const { w, p } = city('coop');
    const [, mate] = w.players;
    mate.x = mate.px = p.x + 30;
    mate.y = mate.py = p.y;
    fireAt(w, p.x + 10, p.y);
    run(w, 2);
    // Ocho golpes de 5 en dos segundos; el primero puede caer antes de que el fuego llegue hasta ellos.
    for (const q of [p, mate]) expect([60, 65]).toContain(q.health);
    expect(MOLOTOV.people).toBe(20);
    p.x = p.px = w.fires[0].x - RADIUS - 20;
    w.step([]);
    const { health } = p;
    run(w, 1);
    expect(p.health).toBe(health);
    expect(of(w, 'playerHurt').every((e) => e.burnt)).toBe(true);
  });

  it('lo puede matar', () => {
    const { w, p } = city();
    p.health = 12;
    fireAt(w, p.x, p.y);
    run(w, 1.2);
    expect(p.alive).toBe(false);
  });

  it('recién aparecido no le hace nada', () => {
    const { w, p } = city();
    p.invulnerable = PLAYER.spawnInvulnerability;
    fireAt(w, p.x, p.y);
    run(w, 1.5);
    expect(p.health).toBe(PLAYER.maxHealth);
  });

  it.each(['fbi', 'army', 'heavy'] as SquadId[])('%s: le duele lo mismo si no tiene por dónde salir', (squad) => {
    const { w, p } = city();
    const [cx, cy] = [Math.floor(p.x / CELL) + 6, Math.floor(p.y / CELL)];
    build(w, [-1, 0, 1].flatMap((y) => [-1, 0, 1].filter((x) => x || y).map((x) => [cx + x, cy + y] as const)), Tile.Wall);
    const a = addAgent(w, 0, 0, (cx + 0.5) * CELL, (cy + 0.5) * CELL, 0, squad);
    a.invulnerable = 0;
    fireAt(w, a.x, a.y);
    run(w, 2);
    expect([40, 35]).toContain(BODIES[squad].maxHealth - a.health);
    expect(of(w, 'agentHurt').every((e) => e.burnt)).toBe(true);
  });
});

describe('los refuerzos evitan el fuego', () => {
  const inside = (w: World, a: Agent): boolean => w.fires.some((f) => stepsOn(f, a.x, a.y, BODIES[a.squad].radius));
  const team = (w: World, x: number, y: number, squad: SquadId): Agent[] =>
    [-23, 4, 21].slice(0, squad === 'heavy' ? 1 : 3).map((dy, i) => {
      const a = addAgent(w, i, 0, x, y + dy, 0, squad);
      a.invulnerable = 0;
      return a;
    });

  it.each(['fbi', 'army', 'heavy'] as SquadId[])('%s: con un charco entre ellos y su jefe lo rodean sin pisarlo', (squad) => {
    const { w, p } = city();
    const crew = team(w, p.x + 290, p.y, squad);
    fireAt(w, p.x + 150, p.y);
    for (let t = 0; t < 60 * 4; t++) {
      w.step([]);
      for (const a of crew) expect(inside(w, a)).toBe(false);
    }
    expect(w.fires).toHaveLength(1);
    for (const a of crew) {
      expect(a.health).toBe(BODIES[squad].maxHealth);
      expect(Math.hypot(a.x - p.x, a.y - p.y)).toBeLessThan(4 * CELL);
    }
  });

  it('en un pasillo que el fuego llena, esperan a que se apague y siguen', () => {
    const { w, p } = city();
    const [cx, cy] = [Math.floor(p.x / CELL), Math.floor(p.y / CELL)];
    build(w, Array.from({ length: 13 }, (_, i) => cx + 2 + i).flatMap((x) => [[x, cy - 2], [x, cy + 2]] as const), Tile.Wall);
    const crew = team(w, p.x + 11 * CELL, p.y, 'fbi');
    fireAt(w, p.x + 6 * CELL, p.y);
    for (let t = 0; t < 60 * 4.9; t++) {
      w.step([]);
      for (const a of crew) expect(inside(w, a)).toBe(false);
    }
    for (const a of crew) expect(a.x).toBeGreaterThan(p.x + 8 * CELL);
    run(w, 4);
    for (const a of crew) expect(a.x).toBeLessThan(p.x + 4 * CELL);
  });

  it('si les cae encima salen enseguida, y quien cuida un punto vuelve a él cuando se apaga', () => {
    const { w, p } = city();
    const crew = team(w, p.x + 200, p.y, 'army');
    run(w, 0.1);
    orderSquad(w, p, 'army');
    const posts = crew.map((a) => ({ ...a.guard! }));
    fireAt(w, p.x + 200, p.y);
    run(w, 1);
    for (const a of crew) {
      expect(inside(w, a)).toBe(false);
      expect(a.health).toBeGreaterThanOrEqual(BODIES.army.maxHealth - 15);
    }
    const health = crew.map((a) => a.health);
    run(w, 3.8);
    expect(crew.map((a) => a.health)).toEqual(health);
    run(w, 3);
    crew.forEach((a, i) => expect(Math.hypot(a.x - posts[i].x, a.y - posts[i].y)).toBeLessThan(14));
  });

  it('su jefe adentro del fuego: lo esperan en la orilla', () => {
    const { w, p } = city();
    p.invulnerable = 1e9;
    const crew = team(w, p.x + 200, p.y, 'fbi');
    fireAt(w, p.x, p.y);
    for (let t = 0; t < 60 * 4.5; t++) {
      w.step([]);
      for (const a of crew) expect(inside(w, a)).toBe(false);
    }
  });
});

describe('refugios y molotov', () => {
  it('la puerta cerrada detiene el fuego, y al cerrarla lo corta', () => {
    const { w } = city();
    const [s] = w.refuges;
    const [x, y] = [(s.plan.doorLeft + s.plan.doorRight) / 2, s.plan.bottom + 20];
    const up = 24; // tres cuartos de vuelta: hacia el fondo
    const shut = fireAt(w, x, y);
    expect(shut.reach[up]).toBeLessThanOrEqual(20 + 1e-6);
    s.open = true;
    w.terrain.setTiles(s.doorway, Tile.Floor);
    w.step([]);
    expect(shut.reach[up]).toBeCloseTo(RADIUS);
    w.terrain.setTiles(s.doorway, Tile.Wall);
    w.step([]);
    expect(shut.reach[up]).toBeLessThanOrEqual(20 + 1e-6);
  });
});

describe('con el señuelo', () => {
  /** Suelta un señuelo que ya está sonando. */
  const toy = (w: World, x: number, y: number): Shot => {
    const s = w.shots.obtain();
    Object.assign(s, { kind: 'decoy', x, y, px: x, py: y, vx: 0, vy: 0, z: 0, pz: 0, vz: 0, age: 1, owner: 0, damage: WEAPONS.decoy.damage, blastRadius: WEAPONS.decoy.blastRadius, cluster: false, spin: 0, ringing: 0 });
    return s;
  };

  it('quienes van por él se queman en el camino, menos el diablo, y el fuego no lo hace estallar antes', () => {
    const { w, p } = city();
    p.invulnerable = 1e9;
    const x = p.x + 8 * CELL;
    toy(w, x, p.y);
    fireAt(w, x, p.y);
    const crowd = [spawnEnemy(w, 'zombie', x - 130, p.y, 60), spawnEnemy(w, 'zombie', x + 130, p.y + 20, 60), spawnEnemy(w, 'devil', x, p.y - 130, 55)];
    run(w, 3);
    expect(w.decoys).toHaveLength(1);
    expect(crowd.map((e) => e.burn > 0)).toEqual([true, true, false]);
    expect(of(w, 'explosion')).toHaveLength(0);
    run(w, 2.2);
    expect(of(w, 'explosion').map((e) => e.source)).toEqual(['grenade']);
  });
});

describe('dónde existe', () => {
  it('se pone en una tecla del 1 al 0 y no existe en Duelo', () => {
    expect(isKeyed('molotov')).toBe(true);
    expect(inDuel('molotov')).toBe(false);
    const { p } = armed();
    expect(p.arsenal.keys!.indexOf('molotov')).toBe(1);
  });

  it('en los mapas sin refugios nunca sale: ni con toda la racha ni en las cajas', () => {
    for (const mode of ['single', 'coop'] as const) {
      const w = makeWorld({ mode, rules: { difficulty: 'nightmare' } });
      w.unlocks.unlockAll();
      expect(w.unlocks.weapons.has('molotov')).toBe(false);
      for (let i = 0; i < 300; i++) expect(drawWeapon(w, w.players[0])).not.toBe('molotov');
    }
  });

  it('la misma semilla repite la misma partida', () => {
    const play = (): string => {
      const { w, p } = armed();
      for (let i = 0; i < 6; i++) still(w, p, 120 + i * 12, (i - 3) * 14).speed = 40;
      for (let t = 0; t < 400; t++) step(w, t % 70 === 0 ? PRESS : cmd({}));
      return JSON.stringify([w.kills, p.health, w.fires, w.enemies.items.slice(0, w.enemies.count).map((e) => [e.x, e.y, e.health])]);
    };
    expect(play()).toBe(play());
  });
});
