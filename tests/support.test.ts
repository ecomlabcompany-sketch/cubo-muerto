/** Apoyo en helicóptero: la granada de humo, la llegada y las reglas de los agentes. */
import { afterEach, describe, expect, it } from 'vitest';
import { PEOPLE } from '../src/config/agents';
import { BODIES, AMMO, BARREL, CAR, CELL, CRATE, DEVIL, SUPPORT, WEAPONS } from '../src/config/balance';
import type { ModeId, WeaponId } from '../src/config/types';
import { inDuel, isSmoke, WEAPON_IDS } from '../src/config/weapons';
import { addAgent, hurtAgent, postsFor } from '../src/entities/agents';
import { hurtEnemy, spawnEnemy } from '../src/entities/enemies';
import type { Agent, Command } from '../src/entities/entities';
import { hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { drawWeapon } from '../src/systems/crates';
import { TIMES } from '../src/weapons/airlift';
import { addBlast, ignite } from '../src/weapons/blasts';
import { MAPS } from '../src/world/maps';
import { Tile } from '../src/world/map';
import { hasSight, isFree } from '../src/world/terrain';
import { cmd, makeWorld, run } from './helpers';

const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });
const OPEN = MAPS.find((m) => m.id === 'tierra-de-nadie')!;
/** Lo que tarda en tocar el suelo el último, desde que se lanza la granada. */
const { drop: DROP_AT, gone: GONE_AT, leave: LEAVE_AT, slide: SLIDE_AT } = TIMES.fbi;
const DELIVERY = SUPPORT.fuse + SUPPORT.call + SLIDE_AT + SUPPORT.crews.fbi.stagger * 2 + SUPPORT.crews.fbi.slide;

/** Partida sin oleadas. */
function quiet(options: Parameters<typeof makeWorld>[0] = {}): World {
  const w = makeWorld({ map: OPEN, ...options });
  if (w.survival) w.survival.breakIn = 1e9;
  run(w, 0.1);
  return w;
}

/** Saca la granada de humo y la lanza. */
function callSupport(w: World, player = 0): void {
  const { arsenal } = w.players[player];
  arsenal.fill('smoke');
  arsenal.select('smoke');
  arsenal.cooldown.smoke = 0;
  const commands: Command[] = w.players.map((_, i) => (i === player ? PRESS : cmd({})));
  w.step(commands);
  w.step([]);
}

/** Agente ya en el suelo, sin la protección del aterrizaje. */
function agentAt(w: World, x: number, y: number, owner = 0, person = 0): Agent {
  const a = addAgent(w, person, owner, x, y, 0);
  a.invulnerable = 0;
  return a;
}
const count = (w: World, type: string): number => w.events.filter((e) => e.type === type).length;

afterEach(() => { AMMO.infinite = true; });

describe('granada de humo: usarla', () => {
  it('se gana con la baja que lleva el combo a ×28, para los dos en Cooperativo', () => {
    const w = quiet({ mode: 'coop' });
    w.unlocks.advance(27);
    w.combo.set(27);
    const has = (): boolean[] => w.players.map((p) => p.arsenal.usable('smoke'));
    expect(has()).toEqual([false, false]);
    hurtEnemy(w, spawnEnemy(w, 'zombie', w.players[0].x + 200, w.players[0].y, 0), 1e6, 1, 0, 0, false);
    expect(w.combo.multiplier).toBe(28);
    expect(has()).toEqual([true, true]);
  });

  it('sale con una pulsación y vuelve sola al arma que llevaba, aunque se llegue a ella pasando de arma', () => {
    const w = quiet();
    const { arsenal } = w.players[0];
    for (const id of ['ak47', 'grenade', 'rocket', 'smoke'] as const) arsenal.fill(id);
    arsenal.select('ak47');
    run(w, 1);
    // De la AK-47 a la del FBI: granada, cohete y humo, sin detenerse.
    for (let i = 0; i < 3; i++) {
      w.step([cmd({ cycle: 1 })]);
      run(w, 0.15);
    }
    expect(arsenal.current).toBe('smoke');
    w.step([PRESS]);
    expect(w.shots.items[0].kind).toBe('smoke');
    expect(arsenal.current).toBe('ak47');
  });

  it('mantener el botón no lanza otra ni dispara el arma a la que vuelve, hasta soltarlo', () => {
    const w = quiet();
    const { arsenal } = w.players[0];
    arsenal.fill('barricade');
    arsenal.select('barricade');
    run(w, 1);
    arsenal.fill('smoke');
    arsenal.select('smoke');
    w.step([PRESS]);
    run(w, 0.8, [HOLD]);
    expect(arsenal.current).toBe('barricade');
    expect([count(w, 'shoot'), count(w, 'place')]).toEqual([1, 0]);
    w.step([cmd({})]);
    w.step([PRESS]);
    expect(count(w, 'place')).toBe(1);
  });

  it('no se agota; con munición limitada, alcanza para las que dice la tabla', () => {
    const w = quiet();
    for (let i = 0; i < 25; i++) callSupport(w);
    expect(count(w, 'shoot')).toBe(25);
    expect(w.players[0].arsenal.ammo.smoke).toBe(Infinity);

    AMMO.infinite = false;
    const few = quiet();
    few.unlocks.advance(28);
    const { arsenal } = few.players[0];
    arsenal.fill('smoke');
    for (let i = 0; i < 5; i++) {
      arsenal.select('smoke');
      arsenal.cooldown.smoke = 0;
      few.step([arsenal.current === 'smoke' ? PRESS : cmd({})]);
      few.step([]);
    }
    expect(few.events.filter((e) => e.type === 'shoot' && e.weapon === 'smoke')).toHaveLength(WEAPONS.smoke.ammo);
  });
});

describe('granada de humo: la llegada', () => {
  it('trae exactamente tres personas distintas, con 100 de vida, y el helicóptero se va', () => {
    const w = quiet();
    callSupport(w);
    run(w, DELIVERY - 0.6);
    expect(w.agents.length).toBeLessThan(3);
    run(w, 0.8);
    expect(w.agents.map((a) => PEOPLE[a.person])).toEqual(['Díaz', 'Tanaka', 'Rossi']);
    for (const a of w.agents) expect([a.health, a.owner]).toEqual([100, 0]);
    run(w, GONE_AT);
    expect(w.airlifts).toHaveLength(0);
    expect(w.agents).toHaveLength(3);
    expect([count(w, 'signal'), count(w, 'ropes'), count(w, 'agentLanded')]).toEqual([1, 1, 3]);
  });

  it('no hay límite: cinco granadas, quince agentes, y nadie se repite mientras haya caras libres', () => {
    const w = quiet();
    for (let i = 0; i < 5; i++) callSupport(w);
    run(w, DELIVERY + LEAVE_AT * 5 + 5);
    expect(w.agents).toHaveLength(15);
    expect(new Set(w.agents.slice(0, 9).map((a) => a.person)).size).toBe(9);
  });

  it('dos helicópteros nunca bajan gente a la vez en el mismo lugar', () => {
    const w = quiet();
    for (let i = 0; i < 4; i++) callSupport(w);
    let busiest = 0;
    for (let t = 0; t < 60 * 30; t++) {
      w.step([]);
      busiest = Math.max(busiest, w.airlifts.filter((l) => l.flight >= 0 && l.flight < LEAVE_AT).length);
    }
    expect(busiest).toBe(1);
    expect(w.agents).toHaveLength(12);
  });

  it('pedido lejos de otro, no espera', () => {
    const w = quiet();
    const p = w.players[0];
    callSupport(w);
    p.x = p.px = p.x + 700;
    callSupport(w);
    run(w, DELIVERY + 0.3);
    expect(w.agents).toHaveLength(6);
  });

  it.each(MAPS.map((m) => [m.name, m] as const))('en %s siempre pisan suelo libre, separados y del mismo lado del muro', (_name, map) => {
    const w = quiet({ map, seed: 5 });
    const p = w.players[0];
    for (let i = 0; i < 14; i++) {
      // Desde cualquier lugar del mapa y hacia cualquier lado, también contra los muros.
      let x = 0;
      let y = 0;
      do {
        x = (w.rng.int(map.cols) + 0.5) * CELL;
        y = (w.rng.int(map.rows) + 0.5) * CELL;
      } while (!isFree(w.terrain, x, y, 11, true, true));
      p.x = p.px = x;
      p.y = p.py = y;
      p.dir = w.rng.int(8);
      w.agents = [];
      callSupport(w);
      run(w, SUPPORT.fuse + SUPPORT.call + SLIDE_AT);
      const [lift] = w.airlifts.slice(-1);
      expect(lift.spots).toHaveLength(3);
      for (const [k, s] of lift.spots.entries()) {
        expect(w.terrain.tile(Math.floor(s.x / CELL), Math.floor(s.y / CELL))).toBe(Tile.Floor);
        expect(isFree(w.terrain, s.x, s.y, BODIES.fbi.radius, true, true)).toBe(true);
        expect(hasSight(w.terrain, lift.x, lift.y, s.x, s.y)).toBe(true);
        for (const o of lift.spots.slice(k + 1)) expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThan(BODIES.fbi.radius * 2);
      }
      run(w, DROP_AT - SLIDE_AT);
      expect(w.agents).toHaveLength(3);
      w.airlifts = [];
    }
  });
});

describe('agentes: escoltar', () => {
  it('se reparten alrededor del jugador, a dos o tres casillas y cada uno por su lado', () => {
    const w = quiet();
    const p = w.players[0];
    for (let i = 0; i < 3; i++) agentAt(w, p.x + 20 * i, p.y + 60, 0, i);
    run(w, 3);
    const sides = w.agents.map((a) => Math.atan2(a.y - p.y, a.x - p.x));
    for (const a of w.agents) {
      const d = Math.hypot(a.x - p.x, a.y - p.y) / CELL;
      expect(d).toBeGreaterThan(1.5);
      expect(d).toBeLessThan(3);
    }
    for (let i = 0; i < 3; i++) for (let k = i + 1; k < 3; k++) expect(Math.abs(Math.atan2(Math.sin(sides[i] - sides[k]), Math.cos(sides[i] - sides[k])))).toBeGreaterThan(1.4);
  });

  it('hay puesto para todos, sin encimarse, por muchos que sean', () => {
    for (const n of [1, 3, 6, 9, 12, 13, 14, 30, 60]) {
      const posts = postsFor(n);
      expect(posts).toHaveLength(n);
      const at = posts.map(({ angle, distance }) => [Math.cos(angle) * distance, Math.sin(angle) * distance]);
      at.forEach(([x, y], i) => at.slice(i + 1).forEach(([ox, oy]) => expect(Math.hypot(x - ox, y - oy)).toBeGreaterThan(BODIES.fbi.radius * 2)));
    }
  });

  it.each(MAPS.map((m) => [m.name, m] as const))('en %s siguen al jugador a donde vaya, sin quedarse trabados', (_name, map) => {
    const w = quiet({ map, seed: 9 });
    w.invulnerable = true;
    const p = w.players[0];
    for (let i = 0; i < 6; i++) agentAt(w, p.x, p.y, 0, i);
    for (let trip = 0; trip < 4; trip++) {
      // El jugador aparece en un punto alejado: tienen que encontrar el camino completo.
      const flow = w.flows[0].escort;
      let x = 0;
      let y = 0;
      do {
        x = (w.rng.int(map.cols) + 0.5) * CELL;
        y = (w.rng.int(map.rows) + 0.5) * CELL;
      } while (!isFree(w.terrain, x, y, 11, true, true));
      p.x = p.px = x;
      p.y = p.py = y;
      flow.update(x, y);
      const farthest = Math.max(...w.agents.map((a) => flow.distanceAt(a.x, a.y)));
      run(w, (farthest * 1.15) / BODIES.fbi.walk + 2.5);
      for (const a of w.agents) expect(Math.hypot(a.x - p.x, a.y - p.y)).toBeLessThan(4.5 * CELL);
    }
  });

  it('nunca estorban: el jugador camina a su velocidad de siempre entre doce agentes', () => {
    const walk = (agents: number): number => {
      const w = quiet();
      const p = w.players[0];
      for (let i = 0; i < agents; i++) agentAt(w, p.x + 40 + (i % 4) * 26, p.y - 40 + Math.floor(i / 4) * 26, 0, i % 9);
      const x = p.x;
      run(w, 3, [cmd({ x: 1 })]);
      return p.x - x;
    };
    expect(walk(12)).toBeCloseTo(walk(0), 5);
  });

  it('en Cooperativo cada equipo sigue a quien lo pidió y, si cae, a su compañero', () => {
    const w = quiet({ mode: 'coop' });
    const [a, b] = w.players;
    b.x = b.px = a.x + 400;
    b.y = b.py = a.y;
    callSupport(w, 0);
    callSupport(w, 1);
    run(w, DELIVERY + 3);
    expect(w.agents.map((g) => g.owner).sort()).toEqual([0, 0, 0, 1, 1, 1]);
    for (const g of w.agents) expect(Math.hypot(g.x - w.players[g.owner].x, g.y - w.players[g.owner].y)).toBeLessThan(4 * CELL);
    a.invulnerable = 0;
    hurtPlayer(w, a, 500, { owner: -1, kind: 'enemy' });
    run(w, 5);
    for (const g of w.agents) expect(Math.hypot(g.x - b.x, g.y - b.y)).toBeLessThan(5 * CELL);
  });
});

describe('agentes: pelear', () => {
  it('matan solos, y sus bajas suben el combo y el puntaje', () => {
    const w = quiet();
    const p = w.players[0];
    for (let i = 0; i < 3; i++) agentAt(w, p.x + 30 * i, p.y, 0, i);
    for (let i = 0; i < 4; i++) spawnEnemy(w, 'zombie', p.x + 220, p.y - 60 + i * 40, 40);
    run(w, 5);
    expect(w.kills).toBe(4);
    expect(w.combo.best).toBe(5);
    expect(w.score).toBe(100 * (1 + 2 + 3 + 4));
  });

  it('solo usan la pistola del inicio: las mejoras del combo nunca les llegan', () => {
    const measure = (upgraded: boolean): { shots: number; damage: number } => {
      const w = quiet();
      if (upgraded) w.unlocks.unlockAll();
      const p = w.players[0];
      agentAt(w, p.x + 80, p.y);
      const dummy = spawnEnemy(w, 'devil', p.x + 260, p.y, 0);
      dummy.health = 1e6;
      dummy.casting = 0;
      for (let t = 0; t < 600; t++) {
        dummy.fireIn = 9;
        w.step([]);
      }
      return { shots: count(w, 'agentFire'), damage: 1e6 - dummy.health };
    };
    const plain = measure(false);
    expect(plain.shots).toBeGreaterThan(WEAPONS.pistol.rate * 9);
    expect(plain.shots).toBeLessThanOrEqual(WEAPONS.pistol.rate * 10);
    expect(plain.damage / plain.shots).toBeCloseTo(WEAPONS.pistol.damage, 0);
    expect(measure(true)).toEqual(plain);
  });

  it('sus balas atraviesan las barricadas sin dañarlas, y no dañan barriles ni autos ni aturden al diablo', () => {
    const city = MAPS.find((m) => m.id === 'cuarentena')!;
    const w = quiet();
    const p = w.players[0];
    const [cx, cy] = [Math.floor(p.x / CELL), Math.floor(p.y / CELL)];
    const wall = [-2, -1, 0, 1, 2].map((dy) => w.terrain.add('barricade', cx + 6, cy + dy, 300, 0, 0));
    const barrel = w.terrain.add('barrel', cx + 4, cy, BARREL.meleeHealth, 0, 0);
    for (let i = 0; i < 3; i++) agentAt(w, p.x + 20, p.y - 30 + i * 30, 0, i);
    const devil = spawnEnemy(w, 'devil', p.x + 9 * CELL, p.y, 0);
    devil.health = 1e6;
    for (let t = 0; t < 60 * 8; t++) {
      devil.fireIn = 9;
      w.step([]);
      expect(devil.stun).toBe(0);
    }
    for (const o of wall) expect(o.health).toBe(300);
    expect(w.terrain.grid[barrel.cell]).toBe(barrel);

    const streets = quiet({ map: city });
    const q = streets.players[0];
    for (let i = 0; i < 3; i++) agentAt(streets, q.x + 20 * i, q.y, 0, i);
    for (let i = 0; i < 40; i++) {
      const g = city.gates[(i * 7) % city.gates.length];
      spawnEnemy(streets, 'zombie', g.x + g.inX * CELL, g.y + g.inY * CELL, 90);
    }
    streets.invulnerable = true;
    run(streets, 25);
    expect(count(streets, 'agentFire')).toBeGreaterThan(20);
    for (const o of streets.terrain.obstacles) if (o.car && !o.car.wreck) expect(o.health).toBe(CAR.health);
  });

  it('los zombies van por quien tengan más cerca, sea agente o jugador', () => {
    const w = quiet();
    const p = w.players[0];
    const a = agentAt(w, p.x + 200, p.y);
    a.postDistance = 0;
    const nearAgent = spawnEnemy(w, 'zombie', p.x + 280, p.y, 0);
    const nearPlayer = spawnEnemy(w, 'zombie', p.x - 80, p.y, 0);
    nearAgent.health = nearPlayer.health = 1e6;
    run(w, 0.2);
    expect(nearAgent.foe).toBe(a);
    expect(nearPlayer.foe).toBeNull();
  });
});

describe('agentes: su vida', () => {
  /** Tres agentes pegados al jugador, que no se mueven. */
  const cluster = (options: Parameters<typeof makeWorld>[0] = {}): World => {
    const w = quiet(options);
    const p = w.players[0];
    p.invulnerable = 0;
    for (let i = 0; i < 3; i++) agentAt(w, p.x + 60, p.y - 24 + i * 24, 0, i);
    return w;
  };

  it.each(WEAPON_IDS.filter((id) => !isSmoke(id)))('%s del jugador, con todas las mejoras, no les quita nada', (id: WeaponId) => {
    const w = cluster();
    w.unlocks.unlockAll();
    const p = w.players[0];
    p.arsenal.fill(id);
    p.arsenal.select(id);
    p.dir = 0;
    // Un enemigo eterno entre ellos hace trabajar también a las torretas y a las minas.
    const bait = spawnEnemy(w, 'zombie', p.x + 90, p.y, 0);
    bait.health = 1e9;
    for (let t = 0; t < 60 * 6; t++) {
      bait.attack = 9;
      w.step([t % 20 === 0 ? PRESS : HOLD]);
    }
    expect(w.agents.map((a) => a.health)).toEqual([100, 100, 100]);
  });

  it('ninguna explosión los hiere: ni las tuyas, ni las de tu compañero, ni las que provoque un enemigo', () => {
    for (const mode of ['single', 'coop'] as ModeId[]) {
      const w = cluster({ mode });
      const { x, y } = w.agents[1];
      for (const owner of [0, 1, -1]) for (const source of ['rocket', 'car', 'barrel', 'mortar', 'charge'] as const) addBlast(w, x, y, 200, 999, owner, source, true);
      ignite(w, w.terrain.add('barrel', Math.floor(x / CELL) + 1, Math.floor(y / CELL), 60, -1, 0), -1);
      run(w, 1.5);
      expect(count(w, 'explosion')).toBeGreaterThan(80);
      expect(w.agents.map((a) => a.health)).toEqual([100, 100, 100]);
    }
  });

  it('los hieren los zombies, y los diablos con sus golpes y su fuego', () => {
    const hit = (kind: 'zombie' | 'devil', distance: number): string[] => {
      const w = quiet();
      const p = w.players[0];
      const a = agentAt(w, p.x + 260, p.y);
      const e = spawnEnemy(w, kind, a.x + distance, a.y, 0);
      e.health = 1e9;
      for (let t = 0; t < 60 * 4 && a.health === 100; t++) {
        // Quieto en su lugar: aquí solo importa el golpe.
        a.x = a.px = p.x + 260;
        a.y = a.py = p.y;
        w.step([]);
      }
      expect(a.health).toBe(100 - (kind === 'zombie' ? 6 : 20));
      return w.events.map((e2) => e2.type);
    };
    expect(hit('zombie', 24)).toContain('enemySwing');
    expect(hit('devil', 30)).toContain('enemySwing');
    expect(hit('devil', 6 * CELL)).toContain('fireballEnd');
  });

  it('al morir desaparecen y la partida sigue; termina cuando cae el jugador, aunque queden agentes', () => {
    const w = cluster();
    hurtAgent(w, w.agents[0], 60);
    expect(w.agents[0].alive).toBe(true);
    hurtAgent(w, w.agents[0], 60);
    run(w, 1);
    expect(w.agents).toHaveLength(2);
    expect(count(w, 'agentDied')).toBe(1);
    expect(w.over).toBe(false);
    hurtPlayer(w, w.players[0], 500, { owner: -1, kind: 'enemy' });
    run(w, 3);
    expect(w.over).toBe(true);
    expect(w.agents).toHaveLength(2);
  });

  it('una horda puede con ellos: no son inmortales', () => {
    const w = quiet();
    const p = w.players[0];
    p.invulnerable = 1e9;
    for (let i = 0; i < 3; i++) agentAt(w, p.x + 30 * i, p.y + 40, 0, i);
    for (let t = 0; t < 60 * 90 && w.agents.length > 0; t++) {
      while (w.enemies.count < 110) {
        const angle = w.rng.range(0, Math.PI * 2);
        spawnEnemy(w, 'zombie', p.x + Math.cos(angle) * 420, p.y + Math.sin(angle) * 420, 66);
      }
      w.step([]);
    }
    expect(w.agents.filter((a) => a.alive)).toHaveLength(0);
  });

  it('heridos se cuidan: retroceden antes de que los alcancen', () => {
    const closest = (health: number): number => {
      const w = quiet();
      const p = w.players[0];
      const a = agentAt(w, p.x + 75, p.y);
      a.health = health;
      const e = spawnEnemy(w, 'zombie', a.x + 95, a.y, 66);
      e.health = 1e9;
      let min = Infinity;
      for (let t = 0; t < 60 * 3; t++) {
        w.step([]);
        min = Math.min(min, Math.hypot(e.x - a.x, e.y - a.y));
      }
      return min;
    };
    expect(closest(30)).toBeGreaterThan(closest(100) + 10);
  });

  it(`al abrir una caja se curan ${CRATE.heal}, solo los de quien la abre y sin pasar de 100`, () => {
    const w = quiet({ mode: 'coop' });
    const [a, b] = w.players;
    const mine = agentAt(w, a.x, a.y + 60, 0, 0);
    const full = agentAt(w, a.x, a.y - 60, 0, 1);
    const other = agentAt(w, b.x, b.y + 60, 1, 2);
    mine.health = 20;
    full.health = 90;
    other.health = 20;
    const [crate] = w.crates;
    a.x = a.px = crate.x;
    a.y = a.py = crate.y;
    w.step([]);
    expect([mine.health, full.health, other.health]).toEqual([20 + CRATE.heal, 100, 20]);
  });
});

describe('el apoyo en Duelo y en las cajas', () => {
  it('en Duelo no sale; en los demás modos sí, como las otras armas', () => {
    expect(inDuel('smoke')).toBe(false);
    const duel = makeWorld({ mode: 'duel' });
    const solo = makeWorld();
    solo.unlocks.advance(28);
    const seen = (w: World): Set<WeaponId | null> => new Set(Array.from({ length: 2000 }, () => drawWeapon(w, w.players[0])));
    expect(seen(duel).has('smoke')).toBe(false);
    expect(seen(solo).has('smoke')).toBe(true);
  });
});

it('con apoyo, la misma semilla repite la misma partida', () => {
  const play = (): string => {
    const w = makeWorld({ map: MAPS[3], seed: 12, rules: { difficulty: 'expert' } });
    w.players[0].invulnerable = 1e9;
    for (let i = 0; i < 40; i++) {
      if (i % 12 === 2) callSupport(w);
      run(w, 1, [cmd({ x: i % 4 === 0 ? 1 : i % 4 === 2 ? -1 : 0, fire: true })]);
    }
    return JSON.stringify([w.score, w.kills, w.agents.map((a) => [a.person, a.x, a.y, a.health, a.aim]), w.enemies.count]);
  };
  const first = play();
  expect(first).toBe(play());
  expect(JSON.parse(first)[2].length).toBeGreaterThan(0);
  expect(DEVIL.damage).toBeGreaterThan(0);
});
