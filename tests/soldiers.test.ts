/** Los soldados de la granada amarilla, su M16 y la orden de quedarse en un punto. */
import { describe, expect, it } from 'vitest';
import { PEOPLE, SOLDIERS, SQUADS } from '../src/config/agents';
import { BODIES, CELL, CRATE, SQUAD_GUNS, SUPPORT, WEAPONS } from '../src/config/balance';
import { MILESTONES } from '../src/config/milestones';
import type { ModeId, SmokeId, SquadId, WeaponId } from '../src/config/types';
import { inDuel, SQUAD_OF, WEAPON_IDS } from '../src/config/weapons';
import { addAgent, hurtAgent } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import type { Agent } from '../src/entities/entities';
import { hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { drawWeapon } from '../src/systems/crates';
import { underRoof } from '../src/systems/refuges';
import { TIMES } from '../src/weapons/airlift';
import { addBlast } from '../src/weapons/blasts';
import { detour } from '../src/world/flow';
import { Tile } from '../src/world/map';
import { MAPS } from '../src/world/maps';
import { hasSight, isFree } from '../src/world/terrain';
import { cmd, makeWorld, run } from './helpers';

const PRESS = cmd({ fire: true, firePressed: true });
const OPEN = MAPS.find((m) => m.id === 'tierra-de-nadie')!;
const { drop: DROP_AT, gone: GONE_AT, leave: LEAVE_AT, slide: SLIDE_AT } = TIMES.army;
const DELIVERY = SUPPORT.fuse + SUPPORT.call + SLIDE_AT + SUPPORT.crews.army.stagger * 2 + SUPPORT.crews.army.slide;

/** Partida sin oleadas. */
function quiet(options: Parameters<typeof makeWorld>[0] = {}): World {
  const w = makeWorld({ map: OPEN, ...options });
  if (w.survival) w.survival.breakIn = 1e9;
  run(w, 0.1);
  return w;
}

function callSupport(w: World, smoke: SmokeId, player = 0): void {
  const { arsenal } = w.players[player];
  arsenal.fill(smoke);
  arsenal.select(smoke);
  arsenal.cooldown[smoke] = 0;
  w.step(w.players.map((_, i) => (i === player ? PRESS : cmd({}))));
  w.step([]);
}

/** Alguien ya en el suelo, sin la protección del aterrizaje. */
function stand(w: World, squad: SquadId, x: number, y: number, person = 0, owner = 0): Agent {
  const a = addAgent(w, person, owner, x, y, 0, squad);
  a.invulnerable = 0;
  return a;
}
const trio = (w: World, squad: SquadId, x = 0, y = 0): Agent[] => [0, 1, 2].map((i) => stand(w, squad, w.players[0].x + 60 + x, w.players[0].y - 40 + i * 40 + y, i));
const count = (w: World, type: string): number => w.events.filter((e) => e.type === type).length;
const order = (w: World, squad: SquadId): void => w.step([cmd({ order: squad })]);
const away = (a: Agent, p: { x: number; y: number }): number => Math.hypot(a.x - p.x, a.y - p.y);

describe('granada amarilla', () => {
  it('se gana en ×46, sale en las cajas y no existe en Duelo', () => {
    expect(MILESTONES.filter((m) => m.weapon === 'armySmoke').map((m) => [m.at, m.upgrade])).toEqual([[46, null]]);
    expect(inDuel('armySmoke')).toBe(false);
    const seen = (w: World): Set<WeaponId | null> => new Set(Array.from({ length: 3000 }, () => drawWeapon(w, w.players[0])));
    const before = makeWorld();
    before.unlocks.advance(45);
    const after = makeWorld();
    after.unlocks.advance(46);
    expect([seen(before).has('armySmoke'), seen(after).has('armySmoke'), seen(makeWorld({ mode: 'duel' })).has('armySmoke')]).toEqual([false, true, false]);
  });

  it('trae tres soldados distintos, con 100 de vida, y vuelves solo al arma que llevabas', () => {
    const w = quiet();
    const { arsenal } = w.players[0];
    arsenal.fill('ak47');
    arsenal.select('ak47');
    run(w, 1);
    callSupport(w, 'armySmoke');
    expect(arsenal.current).toBe('ak47');
    run(w, DELIVERY + 0.2);
    expect(w.agents.map((a) => [a.squad, SOLDIERS[a.person], a.health, a.owner])).toEqual([['army', 'Mora', 100, 0], ['army', 'Novak', 100, 0], ['army', 'Okoro', 100, 0]]);
    run(w, GONE_AT);
    expect(w.airlifts).toHaveLength(0);
  });

  it('cada equipo lleva su propia cuenta: nadie se repite mientras queden caras libres', () => {
    const w = quiet();
    for (const smoke of ['smoke', 'armySmoke', 'armySmoke', 'smoke', 'armySmoke'] as const) callSupport(w, smoke);
    run(w, DELIVERY + LEAVE_AT * 5 + 5);
    const names = (squad: SquadId): string[] => w.agents.filter((a) => a.squad === squad).map((a) => SQUADS[squad][a.person]);
    expect(names('fbi').sort()).toEqual([...PEOPLE.slice(0, 6)].sort());
    expect(names('army').sort()).toEqual([...SOLDIERS].sort());
  });

  it('los dos helicópteros se turnan si caen en el mismo lugar', () => {
    const w = quiet();
    callSupport(w, 'smoke');
    callSupport(w, 'armySmoke');
    let busiest = 0;
    for (let t = 0; t < 60 * 16; t++) {
      w.step([]);
      busiest = Math.max(busiest, w.airlifts.filter((l) => l.flight >= 0 && l.flight < LEAVE_AT).length);
    }
    expect(busiest).toBe(1);
    expect(w.agents).toHaveLength(6);
  });

  it.each(MAPS.map((m) => [m.name, m] as const))('en %s los soldados pisan suelo libre, separados y del mismo lado del muro', (_name, map) => {
    const w = quiet({ map, seed: 21 });
    const p = w.players[0];
    for (let i = 0; i < 10; i++) {
      do {
        p.x = p.px = (w.rng.int(map.cols) + 0.5) * CELL;
        p.y = p.py = (w.rng.int(map.rows) + 0.5) * CELL;
      } while (!isFree(w.terrain, p.x, p.y, 11, true, true) || underRoof(w, p.x, p.y)); // bajo techo no se puede lanzar
      p.dir = w.rng.int(8);
      w.agents = [];
      callSupport(w, 'armySmoke');
      run(w, SUPPORT.fuse + SUPPORT.call + DROP_AT);
      const [lift] = w.airlifts.slice(-1);
      expect(w.agents).toHaveLength(3);
      lift.spots.forEach((s, k) => {
        expect(w.terrain.tile(Math.floor(s.x / CELL), Math.floor(s.y / CELL))).toBe(Tile.Floor);
        expect(isFree(w.terrain, s.x, s.y, BODIES.army.radius, true, true)).toBe(true);
        expect(hasSight(w.terrain, lift.x, lift.y, s.x, s.y)).toBe(true);
        for (const o of lift.spots.slice(k + 1)) expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThan(BODIES.army.radius * 2);
      });
      w.airlifts = [];
    }
  });
});

describe('M16', () => {
  /** Dispara 20 segundos contra un blanco eterno. */
  const shoot = (squad: SquadId, upgraded = false): { times: number[]; damage: number } => {
    const w = quiet();
    if (upgraded) w.unlocks.unlockAll();
    const p = w.players[0];
    stand(w, squad, p.x + 80, p.y);
    const dummy = spawnEnemy(w, 'devil', p.x + 260, p.y, 0);
    dummy.health = 1e7;
    const times: number[] = [];
    for (let t = 0; t < 60 * 20; t++) {
      dummy.fireIn = 9;
      // Clavado en su lugar: si no, cada bala lo empuja hasta sacarlo del alcance.
      dummy.x = dummy.px = p.x + 260;
      dummy.y = dummy.py = p.y;
      w.events = [];
      w.step([]);
      if (count(w, 'agentFire')) times.push(t);
    }
    return { times, damage: 1e7 - dummy.health };
  };

  it('dispara ráfagas de tres, separadas por una pausa', () => {
    const { times } = shoot('army');
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    const quick = gaps.filter((g) => g <= 5);
    const pause = gaps.filter((g) => g > 12);
    expect(quick.length + pause.length).toBe(gaps.length);
    expect(quick.length / pause.length).toBeGreaterThan(1.9);
    expect(quick.length / pause.length).toBeLessThan(2.1);
  });

  it('pega lo mismo que la AK-47 sin mejoras, y las mejoras del combo nunca le llegan', () => {
    const { ak47 } = WEAPONS;
    const { times, damage } = shoot('army');
    expect(SQUAD_GUNS.army.stats).toBe(WEAPONS.ak47);
    expect(times.length / 20).toBeGreaterThan(ak47.rate * 0.97);
    expect(times.length / 20).toBeLessThanOrEqual(ak47.rate + 0.15);
    expect(damage / times.length).toBeCloseTo(ak47.damage, 0);
    expect(shoot('army', true)).toEqual({ times, damage });
  });

  it('el FBI sigue con su pistola, bala por bala', () => {
    const { times, damage } = shoot('fbi');
    expect(times.length / 20).toBeLessThanOrEqual(WEAPONS.pistol.rate + 0.05);
    expect(damage / times.length).toBeCloseTo(WEAPONS.pistol.damage, 0);
    expect(Math.min(...times.slice(1).map((t, i) => t - times[i]))).toBeGreaterThanOrEqual(19);
  });
});

describe('soldados: las mismas reglas del FBI', () => {
  it('ni tus armas ni ninguna explosión los hieren; los zombies sí', () => {
    for (const mode of ['single', 'coop'] as ModeId[]) {
      const w = quiet({ mode });
      const team = trio(w, 'army');
      for (const owner of [0, 1, -1]) addBlast(w, team[1].x, team[1].y, 200, 999, owner, 'rocket', true);
      run(w, 1);
      expect(team.map((a) => a.health)).toEqual([100, 100, 100]);
      hurtAgent(w, team[0], 6);
      expect(team[0].health).toBe(94);
    }
  });

  it.each(WEAPON_IDS.filter((id) => !(id in SQUAD_OF)))('%s del jugador no les quita nada', (id) => {
    const w = quiet();
    w.unlocks.unlockAll();
    const p = w.players[0];
    p.invulnerable = 0;
    const team = trio(w, 'army');
    p.arsenal.fill(id);
    p.arsenal.select(id);
    p.dir = 0;
    for (let t = 0; t < 60 * 3; t++) w.step([t % 20 === 0 ? PRESS : cmd({ fire: true })]);
    expect(team.map((a) => a.health)).toEqual([100, 100, 100]);
  });

  it('sus bajas suben el combo y el puntaje, y se curan cuando abres una caja', () => {
    const w = quiet();
    const p = w.players[0];
    const team = trio(w, 'army');
    for (let i = 0; i < 4; i++) spawnEnemy(w, 'zombie', p.x + 250, p.y - 60 + i * 40, 40);
    run(w, 4);
    expect([w.kills, w.score]).toEqual([4, 100 * (1 + 2 + 3 + 4)]);
    team[0].health = 20;
    p.x = p.px = w.crates[0].x;
    p.y = p.py = w.crates[0].y;
    w.step([]);
    expect(team[0].health).toBe(20 + CRATE.heal);
  });

  it('en Cooperativo cada quien tiene los suyos y, si cae, siguen a su compañero', () => {
    const w = quiet({ mode: 'coop' });
    const [a, b] = w.players;
    b.x = b.px = a.x + 400;
    b.y = b.py = a.y;
    callSupport(w, 'armySmoke', 0);
    callSupport(w, 'armySmoke', 1);
    run(w, DELIVERY + 3);
    expect(w.agents.map((g) => g.owner).sort()).toEqual([0, 0, 0, 1, 1, 1]);
    a.invulnerable = 0;
    hurtPlayer(w, a, 500, { owner: -1, kind: 'enemy' });
    run(w, 5);
    for (const g of w.agents) expect(away(g, b)).toBeLessThan(5 * CELL);
  });
});

describe('orden de quedarse', () => {
  it.each(['fbi', 'army'] as const)('%s: se quedan donde están aunque te vayas lejos y, con otra orden, vuelven a seguirte', (squad) => {
    const w = quiet();
    const p = w.players[0];
    trio(w, squad);
    run(w, 3);
    order(w, squad);
    const posts = w.agents.map((a) => ({ x: a.x, y: a.y }));
    p.x = p.px = p.x + 12 * CELL;
    run(w, 6);
    w.agents.forEach((a, i) => expect(away(a, posts[i])).toBeLessThan(10));
    order(w, squad);
    expect(w.agents.every((a) => a.guard === null)).toBe(true);
    run(w, 6);
    for (const a of w.agents) expect(away(a, p)).toBeLessThan(4 * CELL);
  });

  it('cada tecla manda solo a su equipo', () => {
    const w = quiet();
    trio(w, 'fbi');
    trio(w, 'army', 80);
    order(w, 'fbi');
    expect(w.agents.map((a) => [a.squad, a.guard !== null])).toEqual([['fbi', true], ['fbi', true], ['fbi', true], ['army', false], ['army', false], ['army', false]]);
    order(w, 'army');
    order(w, 'fbi');
    expect(w.agents.map((a) => a.guard !== null)).toEqual([false, false, false, true, true, true]);
  });

  it('los que llegan después te siguen; otra orden los deja en un segundo punto sin mover a los primeros, y la siguiente llama a todos', () => {
    const w = quiet();
    const p = w.players[0];
    const first = trio(w, 'army');
    run(w, 2);
    order(w, 'army');
    const posts = first.map((a) => ({ ...a.guard! }));
    p.x = p.px = p.x + 9 * CELL;
    const second = [3, 4, 5].map((i) => stand(w, 'army', p.x + (i - 4) * 40, p.y + 50, i));
    run(w, 3);
    expect(second.every((a) => a.guard === null && away(a, p) < 4 * CELL)).toBe(true);
    order(w, 'army');
    expect(first.map((a) => a.guard)).toEqual(posts);
    expect(second.every((a) => a.guard !== null)).toBe(true);
    order(w, 'army');
    expect(w.agents.every((a) => a.guard === null)).toBe(true);
  });

  it('sin nadie en el suelo no pasa nada, y quienes van en el helicóptero no la reciben', () => {
    const w = quiet();
    order(w, 'army');
    callSupport(w, 'armySmoke');
    run(w, 2);
    order(w, 'army');
    run(w, DELIVERY);
    expect(w.agents.map((a) => a.guard)).toEqual([null, null, null]);
  });

  it('defienden el punto: matan a quien se acerca aunque estés lejos', () => {
    const w = quiet();
    const p = w.players[0];
    trio(w, 'army');
    run(w, 2);
    order(w, 'army');
    const at = { x: w.agents[0].x, y: w.agents[0].y };
    p.x = p.px = p.x + 16 * CELL;
    p.invulnerable = 1e9;
    for (let i = 0; i < 10; i++) spawnEnemy(w, 'zombie', at.x - 230, at.y - 90 + i * 20, 55);
    run(w, 8);
    expect(w.kills).toBe(10);
  });

  it('si los rodean ceden unos pasos y, al despejarse, vuelven a su lugar', () => {
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, 'army', p.x + 90, p.y);
    run(w, 1);
    order(w, 'army');
    const post = { ...a.guard! };
    p.x = p.px = p.x + 15 * CELL;
    p.invulnerable = 1e9;
    const mob = [0, 1, 2, 3].map((i) => {
      const e = spawnEnemy(w, 'zombie', post.x - 130, post.y - 45 + i * 30, 66);
      e.health = 1e9;
      return e;
    });
    let farthest = 0;
    for (let t = 0; t < 60 * 7; t++) {
      a.health = 100;
      w.step([]);
      farthest = Math.max(farthest, away(a, post));
    }
    expect(farthest).toBeGreaterThan(20);
    expect(farthest).toBeLessThan(6 * CELL);
    for (const e of mob) e.dead = true;
    run(w, 5);
    expect(away(a, post)).toBeLessThan(10);
  });

  it('quietos de verdad: sin enemigos no tiemblan, ni solos ni apretados en el mismo sitio', () => {
    const w = quiet();
    const p = w.players[0];
    for (let i = 0; i < 6; i++) stand(w, i % 2 ? 'army' : 'fbi', p.x + 200 + (i % 3) * 14, p.y + Math.floor(i / 3) * 14, i);
    w.step([cmd({ order: 'fbi' })]);
    w.step([cmd({ order: 'army' })]);
    run(w, 4);
    const at = w.agents.map((a) => [a.x, a.y]);
    run(w, 3);
    expect(w.agents.map((a) => [a.x, a.y])).toEqual(at);
    expect(w.agents.every((a) => !a.moving)).toBe(true);
  });

  it('no estorban: el jugador pasa caminando entre ellos y después recuperan su lugar', () => {
    const w = quiet();
    const p = w.players[0];
    const start = p.x;
    const team = [0, 1, 2].map((i) => stand(w, 'army', p.x + 120 + i * 60, p.y, i));
    order(w, 'army');
    run(w, 3, [cmd({ x: 1 })]);
    const alone = quiet();
    run(alone, 0, []);
    alone.step([cmd({ order: 'army' })]);
    run(alone, 3, [cmd({ x: 1 })]);
    expect(p.x - start).toBeCloseTo(alone.players[0].x - start, 5);
    run(w, 3);
    for (const a of team) expect(away(a, a.guard!)).toBeLessThan(10);
  });

  it('si colocas algo sobre su lugar, cuida el sitio más cercano en el que puede estar', () => {
    const w = quiet();
    const p = w.players[0];
    const a = stand(w, 'army', p.x + 4 * CELL, p.y);
    order(w, 'army');
    w.terrain.add('barricade', Math.floor(a.x / CELL), Math.floor(a.y / CELL), 300, 0, w.time);
    run(w, 3);
    expect(isFree(w.terrain, a.x, a.y, BODIES.army.radius * 0.9, true, true)).toBe(true);
    expect(a.moving).toBe(false);
    expect(away(a, a.guard!)).toBeLessThan(10);
  });

  it('vuelve rodeando lo que haya en medio; si está cerrado, espera', () => {
    const w = quiet();
    const p = w.players[0];
    const [cx, cy] = [Math.floor(p.x / CELL) + 5, Math.floor(p.y / CELL)];
    const a = stand(w, 'army', (cx + 0.5) * CELL, (cy + 0.5) * CELL);
    order(w, 'army');
    const post = { ...a.guard! };
    const wall = [-2, -1, 0, 1, 2].map((dy) => w.terrain.add('barricade', cx + 2, cy + dy, 300, 0, 0));
    // Algo lo empujó al otro lado de la barrera.
    a.x = a.px = (cx + 4.5) * CELL;
    expect(detour(w.terrain, a, post, BODIES.army.radius)).not.toBeNull();
    run(w, 6);
    expect(away(a, post)).toBeLessThan(10);
    for (const o of wall) w.terrain.remove(o);
    for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) w.terrain.add('barricade', cx + 4 + dx, cy + dy, 300, 0, 0);
    a.x = a.px = (cx + 4.5) * CELL;
    a.y = a.py = (cy + 0.5) * CELL;
    expect(detour(w.terrain, a, post, BODIES.army.radius)).toBeNull();
    run(w, 3);
    expect(away(a, post)).toBeGreaterThan(3 * CELL);
  });

  it('con órdenes, la misma semilla repite la misma partida', () => {
    const play = (): string => {
      const w = makeWorld({ map: MAPS[5], seed: 31, rules: { difficulty: 'expert' } });
      w.players[0].invulnerable = 1e9;
      for (let i = 0; i < 34; i++) {
        if (i % 11 === 2) callSupport(w, i % 2 ? 'armySmoke' : 'smoke');
        if (i % 7 === 5) order(w, i % 2 ? 'fbi' : 'army');
        run(w, 1, [cmd({ x: i % 4 === 0 ? 1 : i % 4 === 2 ? -1 : 0, fire: true })]);
      }
      return JSON.stringify([w.score, w.kills, w.agents.map((a) => [a.squad, a.person, a.x, a.y, a.health, a.guard]), w.enemies.count]);
    };
    expect(play()).toBe(play());
  });
});
