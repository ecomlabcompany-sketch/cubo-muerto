/** El Juggernaut de la granada blanca: su minigun, su armadura, cómo baja del cable y cómo te escolta. */
import { describe, expect, it } from 'vitest';
import { SQUADS } from '../src/config/agents';
import { BARREL, BODIES, CELL, CRATE, PLAYER, SQUAD_GUNS, SUPPORT, WEAPONS, ZOMBIE } from '../src/config/balance';
import { MILESTONES } from '../src/config/milestones';
import type { SmokeId, SquadId, WeaponId } from '../src/config/types';
import { inDuel, WEAPON_IDS } from '../src/config/weapons';
import { addAgent, hurtAgent } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import type { Agent } from '../src/entities/entities';
import { hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { drawWeapon } from '../src/systems/crates';
import { underRoof } from '../src/systems/refuges';
import { TIMES } from '../src/weapons/airlift';
import { addBlast } from '../src/weapons/blasts';
import { parseMap, spotAt, Tile } from '../src/world/map';
import { MAPS } from '../src/world/maps';
import { hasSight, isFree } from '../src/world/terrain';
import { cmd, makeWorld, ROOM, run } from './helpers';

const PRESS = cmd({ fire: true, firePressed: true });
const OPEN = MAPS.find((m) => m.id === 'tierra-de-nadie')!;
const BODY = BODIES.heavy;
const GUN = SQUAD_GUNS.heavy.stats;
/** Desde que se lanza la granada hasta que empieza a bajar, y hasta que pisa. */
const LOWERS = SUPPORT.fuse + SUPPORT.call + TIMES.heavy.slide;
const LANDS = LOWERS + SUPPORT.crews.heavy.slide;

/** Partida sin oleadas. */
function quiet(options: Parameters<typeof makeWorld>[0] = {}): World {
  const w = makeWorld({ map: OPEN, ...options });
  if (w.survival) w.survival.breakIn = 1e9;
  run(w, 0.1);
  return w;
}
function call(w: World, smoke: SmokeId = 'juggernaut', player = 0): void {
  const { arsenal } = w.players[player];
  arsenal.fill(smoke);
  arsenal.select(smoke);
  arsenal.cooldown[smoke] = 0;
  w.step(w.players.map((_, i) => (i === player ? PRESS : cmd({}))));
  w.step([]);
}
/** Alguien ya en el suelo, sin la protección del aterrizaje. */
function stand(w: World, x: number, y: number, squad: SquadId = 'heavy', owner = 0): Agent {
  const a = addAgent(w, 0, owner, x, y, 0, squad);
  a.invulnerable = 0;
  return a;
}
const count = (w: World, type: string): number => w.events.filter((e) => e.type === type).length;
const order = (w: World, squad: SquadId): void => w.step([cmd({ order: squad })]);
const away = (a: { x: number; y: number }, p: { x: number; y: number }): number => Math.hypot(a.x - p.x, a.y - p.y);

describe('granada blanca', () => {
  it('se gana en ×99, sale en las cajas y no existe en Duelo', () => {
    expect(MILESTONES.filter((m) => m.weapon === 'juggernaut').map((m) => [m.at, m.upgrade])).toEqual([[99, null]]);
    expect(inDuel('juggernaut')).toBe(false);
    const seen = (w: World): Set<WeaponId | null> => new Set(Array.from({ length: 4000 }, () => drawWeapon(w, w.players[0])));
    const before = makeWorld();
    before.unlocks.advance(98);
    const after = makeWorld();
    after.unlocks.advance(99);
    expect([seen(before).has('juggernaut'), seen(after).has('juggernaut'), seen(makeWorld({ mode: 'duel' })).has('juggernaut')]).toEqual([false, true, false]);
  });

  it('trae a uno solo, con el triple de vida, y vuelves al arma que llevabas', () => {
    const w = quiet();
    const { arsenal } = w.players[0];
    arsenal.fill('ak47');
    arsenal.select('ak47');
    run(w, 1);
    call(w);
    expect(arsenal.current).toBe('ak47');
    run(w, LANDS + 0.2);
    expect(w.agents.map((a) => [a.squad, SQUADS.heavy[a.person], a.health, a.owner])).toEqual([['heavy', 'Juggernaut', 3 * PLAYER.maxHealth, 0]]);
    run(w, SUPPORT.leave + 4);
    expect(w.airlifts).toHaveLength(0);
    expect(w.agents).toHaveLength(1);
  });

  it('no hay límite, y los helicópteros de los tres equipos se turnan', () => {
    const w = quiet();
    for (const smoke of ['juggernaut', 'smoke', 'juggernaut', 'armySmoke', 'juggernaut'] as const) call(w, smoke);
    let busiest = 0;
    for (let t = 0; t < 60 * 45; t++) {
      w.step([]);
      busiest = Math.max(busiest, w.airlifts.filter((l) => l.flight >= 0 && l.flight < TIMES[l.squad].leave).length);
    }
    expect(busiest).toBe(1);
    expect((['heavy', 'fbi', 'army'] as const).map((s) => w.agents.filter((a) => a.squad === s).length)).toEqual([3, 3, 3]);
  });

  it.each(MAPS.map((m) => [m.name, m] as const))('en %s pisa suelo libre y del mismo lado del muro', (_name, map) => {
    const w = quiet({ map, seed: 33 });
    const p = w.players[0];
    for (let i = 0; i < 10; i++) {
      do {
        p.x = p.px = (w.rng.int(map.cols) + 0.5) * CELL;
        p.y = p.py = (w.rng.int(map.rows) + 0.5) * CELL;
      } while (!isFree(w.terrain, p.x, p.y, 11, true, true) || underRoof(w, p.x, p.y)); // bajo techo no se puede lanzar
      p.dir = w.rng.int(8);
      w.agents = [];
      call(w);
      run(w, LANDS + 0.05);
      const [lift] = w.airlifts.slice(-1);
      const [spot] = lift.spots;
      expect(w.agents).toHaveLength(1);
      expect(w.agents[0].z).toBe(0);
      expect(w.terrain.tile(Math.floor(spot.x / CELL), Math.floor(spot.y / CELL))).toBe(Tile.Floor);
      expect(isFree(w.terrain, spot.x, spot.y, BODY.radius, true, true)).toBe(true);
      expect(hasSight(w.terrain, lift.x, lift.y, spot.x, spot.y)).toBe(true);
      w.airlifts = [];
    }
  });
});

describe('bajada con cable', () => {
  /** Recién sale del helicóptero, con unos zombies quietos alrededor. */
  const lowering = (map = OPEN): World => {
    const w = quiet({ map });
    call(w);
    run(w, LOWERS + 0.05);
    return w;
  };

  it('baja despacio y sin pararse, y dispara desde el aire', () => {
    const w = lowering();
    const [a] = w.agents;
    for (let i = 0; i < 6; i++) spawnEnemy(w, 'zombie', a.x + 150 + i * 14, a.y - 60 + i * 24, 0);
    w.events = [];
    let last = a.z;
    expect(last).toBeGreaterThan(100);
    let shots = 0;
    while (a.z > 0) {
      w.step([]);
      expect(a.z).toBeLessThanOrEqual(last);
      last = a.z;
      shots += w.events.filter((e) => e.type === 'agentFire' && e.squad === 'heavy' && (e.z > 0 || a.z === 0)).length;
      w.events = [];
    }
    expect(shots).toBeGreaterThanOrEqual(6);
    expect(w.kills).toBe(6);
  });

  it('mientras cuelga nadie lo toca ni va por él, y al pisar tiene un segundo de protección', () => {
    const w = lowering();
    const [a] = w.agents;
    const z = spawnEnemy(w, 'zombie', a.x + 8, a.y, 60);
    z.health = 1e7;
    const devil = spawnEnemy(w, 'devil', a.x + 120, a.y, 0);
    devil.health = 1e7;
    hurtAgent(w, a, 50);
    while (a.z > 0) {
      expect(z.foe).toBeNull();
      w.step([]);
    }
    expect(a.health).toBe(BODY.maxHealth);
    expect(a.invulnerable).toBeGreaterThan(0.9);
    hurtAgent(w, a, 50);
    expect(a.health).toBe(BODY.maxHealth);
    run(w, 1.1);
    hurtAgent(w, a, 50);
    expect(a.health).toBeLessThanOrEqual(BODY.maxHealth - 50);
  });

  it('desde el aire tira por encima de las barricadas, pero no de los muros', () => {
    const map = parseMap('muro', `nombre: Muro
---
#######E#######
#.............#
#........#....#
#........#....#
#........#....#
#..1.....#....#
#........#....#
#........#....#
#........#....#
#.............#
#######E#######`);
    const fired = (block: 'barricade' | 'wall'): number => {
      const w = quiet({ map });
      const a = stand(w, 5.5 * CELL, 5.5 * CELL);
      a.z = 90;
      if (block === 'barricade') for (let cy = 1; cy <= 9; cy++) w.terrain.add('barricade', 7, cy, 300, 0, 0);
      spawnEnemy(w, 'zombie', (block === 'wall' ? 11.5 : 8.5) * CELL, 5.5 * CELL, 0).health = 1e7;
      w.events = [];
      run(w, 1);
      return count(w, 'agentFire');
    };
    expect(fired('barricade')).toBeGreaterThan(5);
    expect(fired('wall')).toBe(0);
  });
});

describe('minigun calibre .50', () => {
  /** Dispara 10 segundos contra un blanco eterno. */
  const shoot = (squad: SquadId, distance = 260, upgraded = false): { times: number[]; damage: number } => {
    const w = quiet();
    if (upgraded) w.unlocks.unlockAll();
    const p = w.players[0];
    const a = stand(w, p.x + 80, p.y, squad);
    a.guard = { x: a.x, y: a.y };
    const dummy = spawnEnemy(w, 'devil', a.x + distance, p.y, 0);
    dummy.health = 1e7;
    const times: number[] = [];
    for (let t = 0; t < 600; t++) {
      dummy.fireIn = 9;
      dummy.x = dummy.px = a.x + distance;
      dummy.y = dummy.py = p.y;
      w.events = [];
      w.step([]);
      if (count(w, 'agentFire')) times.push(t);
    }
    return { times, damage: 1e7 - dummy.health };
  };

  it('pega más fuerte, más seguido y más lejos que la AK-47 y la M16', () => {
    expect(GUN.damage).toBe(40);
    expect(GUN.damage).toBeGreaterThan(1.5 * WEAPONS.ak47.damage);
    expect(GUN.range).toBeGreaterThan(WEAPONS.ak47.range);
    expect(GUN.range).toBe(12 * CELL);
    const heavy = shoot('heavy');
    const army = shoot('army');
    expect(heavy.damage / army.damage).toBeGreaterThan(2.2);
    // A once casillas solo llega él.
    expect(shoot('heavy', 11 * CELL).times.length).toBeGreaterThan(80);
    expect(shoot('army', 11 * CELL).times).toHaveLength(0);
  });

  it('dispara al instante y sin pausas, y las mejoras del combo nunca le llegan', () => {
    const { times, damage } = shoot('heavy');
    expect(times[0]).toBeLessThan(24);
    expect(Math.max(...times.slice(1).map((t, i) => t - times[i]))).toBeLessThanOrEqual(7);
    expect(times.length / 10).toBeGreaterThan(GUN.rate * 0.95);
    expect(damage / times.length).toBeCloseTo(GUN.damage, 0);
    expect(shoot('heavy', 260, true)).toEqual({ times, damage });
  });

  it('cada zombie cae con dos balas, que no lo atraviesan', () => {
    expect(Math.ceil(ZOMBIE.health / GUN.damage)).toBe(2);
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 60, p.y);
    for (let i = 0; i < 4; i++) spawnEnemy(w, 'zombie', a.x + 150 + i * 26, a.y, 0);
    const perShot: number[] = [];
    for (let t = 0; t < 200 && w.kills < 4; t++) {
      const before = w.kills;
      w.events = [];
      w.step([]);
      if (count(w, 'agentFire')) perShot.push(w.kills - before);
    }
    expect(perShot).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
  });

  it('frena al diablo: mientras le dispara no puede atacar. Los soldados no lo logran', () => {
    const fireballs = (squad: SquadId): number => {
      const w = quiet();
      const p = w.players[0];
      const a = stand(w, p.x + 80, p.y, squad);
      const devil = spawnEnemy(w, 'devil', a.x + 240, p.y, 0);
      devil.health = 1e7;
      devil.fireIn = 1;
      w.events = [];
      for (let t = 0; t < 600; t++) {
        devil.x = devil.px = a.x + 240;
        devil.y = devil.py = a.y;
        w.step([]);
      }
      return count(w, 'fireball');
    };
    expect(fireballs('heavy')).toBe(0);
    expect(fireballs('army')).toBeGreaterThan(2);
  });

  it('busca primero al diablo aunque tenga un zombie más cerca', () => {
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 60, p.y);
    spawnEnemy(w, 'zombie', a.x + 160, a.y + 60, 0).health = 1e7;
    spawnEnemy(w, 'devil', a.x + 250, a.y - 40, 0).health = 1e7;
    run(w, 0.4);
    expect(a.target?.kind).toBe('devil');
  });
});

describe('autos, barriles y barricadas', () => {
  /** Una fila: el tirador, algo en medio y un zombie quieto detrás. */
  const row = (squad: SquadId, put: (w: World) => void, seconds = 3): World => {
    const w = quiet({ map: ROOM });
    w.players[0].x = w.players[0].px = 2.5 * CELL;
    w.players[0].y = w.players[0].py = 5.5 * CELL;
    const a = stand(w, 4.5 * CELL, 5.5 * CELL, squad);
    a.guard = { x: a.x, y: a.y };
    put(w);
    spawnEnemy(w, 'zombie', 12 * CELL, 5.5 * CELL, 0).health = 1e7;
    w.events = [];
    run(w, seconds);
    return w;
  };
  const blasts = (w: World): string[] => w.events.flatMap((e) => (e.type === 'explosion' ? [e.source] : []));

  it('revienta el barril o el auto que le estorba, sin herir a nadie de los tuyos', () => {
    for (const [source, put] of [
      ['barrel', (w: World) => { w.terrain.add('barrel', 7, 5, BARREL.meleeHealth, 0, 0); }],
      ['car', (w: World) => { w.terrain.park({ kind: 'auto', dir: 0, cells: [spotAt(7, 5), spotAt(8, 5)] }); }],
    ] as const) {
      const w = row('heavy', put);
      expect(blasts(w)).toEqual([source]);
      expect([w.players[0].health, w.agents[0].health]).toEqual([PLAYER.maxHealth, BODY.maxHealth]);
      // El FBI y los soldados siguen esperando a tener el tiro limpio.
      for (const squad of ['fbi', 'army'] as const) {
        const other = row(squad, put);
        expect([blasts(other), count(other, 'agentFire')]).toEqual([[], 0]);
      }
    }
  });

  it('no gasta balas contra un chasis quemado, y atraviesa las barricadas sin dañarlas', () => {
    const wreck = row('heavy', (w) => { w.terrain.park({ kind: 'quemado', dir: 0, cells: [spotAt(7, 5), spotAt(8, 5)] }); });
    expect(count(wreck, 'agentFire')).toBe(0);
    const wall = row('heavy', (w) => { w.terrain.add('barricade', 7, 5, 300, 0, 0); });
    expect(count(wall, 'agentFire')).toBeGreaterThan(5);
    expect(wall.terrain.obstacleAt(7, 5)?.health).toBe(300);
  });
});

describe('armadura', () => {
  it('aguanta el triple que los demás y se cura 35 cuando abres una caja', () => {
    expect(BODY.maxHealth).toBe(3 * BODIES.army.maxHealth);
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 60, p.y);
    a.health = 100;
    const crate = w.crates.find((c) => c.active)!;
    p.x = p.px = crate.x;
    p.y = p.py = crate.y;
    w.step([]);
    expect(a.health).toBe(100 + CRATE.heal);
    a.health = BODY.maxHealth - 5;
    const other = w.crates.find((c) => c.active)!;
    p.x = p.px = other.x;
    p.y = p.py = other.y;
    w.step([]);
    expect(a.health).toBe(BODY.maxHealth);
  });

  it('solo lo hieren zombies y diablos: ni tus armas ni una explosión', () => {
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 60, p.y);
    w.unlocks.unlockAll();
    p.dir = 0;
    for (const id of WEAPON_IDS) {
      if (id === 'juggernaut' || id === 'smoke' || id === 'armySmoke') continue;
      p.arsenal.fill(id);
      p.arsenal.select(id);
      for (let t = 0; t < 50; t++) w.step([cmd({ fire: true, firePressed: t % 10 === 0 })]);
    }
    addBlast(w, a.x, a.y, 200, 500, -1, 'car');
    addBlast(w, a.x, a.y, 200, 500, 0, 'rocket');
    run(w, 1);
    expect(a.health).toBe(BODY.maxHealth);
    hurtAgent(w, a, ZOMBIE.damage);
    expect(a.health).toBe(BODY.maxHealth - ZOMBIE.damage);
  });

  it('cae cuando se le acaba la vida, y puedes pedir otro', () => {
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 60, p.y);
    w.events = [];
    hurtAgent(w, a, 1000);
    expect(w.events.filter((e) => e.type === 'agentDied')).toMatchObject([{ squad: 'heavy' }]);
    call(w);
    run(w, LANDS + 0.2);
    expect(w.agents.map((o) => [o.squad, o.health])).toEqual([['heavy', BODY.maxHealth]]);
  });
});

describe('escolta', () => {
  it('camina más lento que tú, pero si corres aprieta el paso y nunca lo pierdes', () => {
    expect(BODY.walk).toBeLessThan(PLAYER.speed);
    expect(BODY.run).toBeGreaterThan(PLAYER.speed);
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 70, p.y);
    run(w, 2);
    const near = away(a, p);
    let farthest = 0;
    let fastest = 0;
    for (const dir of [{ x: 1 }, { y: 1 }, { x: -1 }, { y: -1 }] as const) {
      for (let t = 0; t < 60 * 5; t++) {
        w.step([cmd(dir)]);
        farthest = Math.max(farthest, away(a, p));
        fastest = Math.max(fastest, Math.hypot(a.x - a.px, a.y - a.py) * 60);
      }
    }
    // Se queda atrás más que un agente, pero no más de lo que se ve en pantalla.
    expect(farthest).toBeGreaterThan(near + CELL);
    expect(farthest).toBeLessThan(8 * CELL);
    expect(fastest).toBeLessThanOrEqual(BODY.run * 1.35);
    run(w, 5);
    expect(away(a, p)).toBeLessThan(4 * CELL);
  });

  it('cada pisada se nota, y solo mientras camina', () => {
    const w = quiet();
    const p = w.players[0];
    stand(w, p.x + 70, p.y);
    stand(w, p.x - 70, p.y, 'army');
    run(w, 3);
    w.events = [];
    run(w, 2);
    expect(count(w, 'agentStep')).toBe(0);
    run(w, 3, [cmd({ x: 1 })]);
    expect(count(w, 'agentStep')).toBeGreaterThan(5);
    expect(count(w, 'agentStep')).toBeLessThan(20);
  });

  it('si lo rodean retrocede sin dejar de disparar', () => {
    const w = quiet();
    const p = w.players[0];
    hurtPlayer(w, p, 0, { owner: -1, kind: 'enemy' });
    const a = stand(w, p.x + 80, p.y);
    run(w, 1);
    for (let i = 0; i < 5; i++) spawnEnemy(w, 'zombie', a.x + 26, a.y - 30 + i * 15, 0).health = 1e7;
    const x = a.x;
    w.events = [];
    run(w, 1.2);
    expect(a.x).toBeLessThan(x - 8);
    expect(count(w, 'agentFire')).toBeGreaterThan(8);
  });

  it('demasiado lejos de ti no se queda peleando: se abre paso para alcanzarte', () => {
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 10 * CELL, p.y);
    if (!isFree(w.terrain, a.x, a.y, BODY.radius, true, true)) return;
    for (let i = 0; i < 4; i++) spawnEnemy(w, 'zombie', a.x + 40, a.y - 30 + i * 20, 0).health = 1e7;
    const start = away(a, p);
    run(w, 1.5);
    expect(away(a, p)).toBeLessThan(start - 1.5 * BODY.walk * 0.8);
  });

  it('con la orden se queda en su punto o vuelve a seguirte, sin tocar a los otros equipos; colgado no la recibe', () => {
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, p.x + 70, p.y);
    const soldier = stand(w, p.x - 70, p.y, 'army');
    run(w, 2);
    order(w, 'heavy');
    expect([a.guard !== null, soldier.guard]).toEqual([true, null]);
    const post = { x: a.x, y: a.y };
    run(w, 3, [cmd({ x: 1 })]);
    expect(away(a, post)).toBeLessThan(12);
    order(w, 'heavy');
    expect(a.guard).toBeNull();
    run(w, 5);
    expect(away(a, p)).toBeLessThan(4 * CELL);
    w.agents = [];
    call(w);
    run(w, LOWERS + 0.5);
    order(w, 'heavy');
    expect(w.agents[0].guard).toBeNull();
    run(w, SUPPORT.crews.heavy.slide);
    order(w, 'heavy');
    expect(w.agents[0].guard).not.toBeNull();
  });

  it('en Cooperativo cada jugador tiene el suyo', () => {
    const w = quiet({ mode: 'coop' });
    call(w, 'juggernaut', 0);
    run(w, LANDS + 8);
    call(w, 'juggernaut', 1);
    run(w, LANDS + 8);
    expect(w.agents.map((a) => [a.owner, a.leader])).toEqual([[0, 0], [1, 1]]);
  });

  it('con él, la misma semilla repite la misma partida', () => {
    const play = (): number[] => {
      const w = makeWorld({ map: OPEN, seed: 5, rules: { difficulty: 'expert' } });
      w.unlocks.unlockAll();
      call(w);
      run(w, 25, [cmd({ x: 1 })]);
      return [w.kills, w.score, ...w.agents.flatMap((a) => [a.x, a.y, a.health]), w.rng.next()];
    };
    expect(play()).toEqual(play());
  });
});
