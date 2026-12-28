import { describe, expect, it } from 'vitest';
import { CELL, SHELL, TURRET, TURRETS, WEAPONS } from '../src/config/balance';
import type { EnemyKind, ModeId, TurretId } from '../src/config/types';
import { TURRET_IDS } from '../src/config/weapons';
import { spawnEnemy } from '../src/entities/enemies';
import { createTurret, type Enemy } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { drawWeapon } from '../src/systems/crates';
import { addBlast, ignite } from '../src/weapons/blasts';
import { canPlace } from '../src/weapons/fire';
import { MAPS } from '../src/world/maps';
import { parseMap } from '../src/world/map';
import type { Obstacle } from '../src/world/terrain';
import { cmd, makeWorld, run } from './helpers';

const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });

/** Dos salas separadas por un muro sin huecos a la altura del medio. */
const DIVIDED = parseMap('dividida', `nombre: Dividida
---
#######E#######
#......#......#
#.+....#....+.#
#......#......#
#......#......#
#..1...#...2..#
#......#......#
#......#......#
#......#......#
#.............#
#######E#######`);

/** Sala sin oleadas y con el jugador apartado en una esquina. */
function arena(options: Parameters<typeof makeWorld>[0] = {}): World {
  const w = makeWorld(options);
  if (w.survival) w.survival.breakIn = 1e9;
  w.invulnerable = true;
  const p = w.players[0];
  p.x = p.px = 1.5 * CELL;
  p.y = p.py = 9.5 * CELL;
  return w;
}

const turret = (w: World, id: TurretId, cx: number, cy: number, health = w.unlocks.stats[id].health): Obstacle =>
  w.terrain.add('turret', cx, cy, health, 0, w.time, createTurret(id, 0));
const barricade = (w: World, cx: number, cy: number, owner = 0): Obstacle =>
  w.terrain.add('barricade', cx, cy, WEAPONS.barricade.health, owner, w.time);
const enemy = (w: World, kind: EnemyKind, cx: number, cy: number, speed = 0): Enemy =>
  spawnEnemy(w, kind, (cx + 0.5) * CELL, (cy + 0.5) * CELL, speed);
const count = (w: World, type: string): number => w.events.filter((e) => e.type === type).length;
const stands = (w: World, o: Obstacle): boolean => w.terrain.grid[o.cell] === o;

describe('torretas: disparo', () => {
  it.each(TURRET_IDS)('%s mata sola a los zombies a su alcance, y sus bajas suben el combo', (id) => {
    const w = arena();
    turret(w, id, 4, 5);
    for (const cy of [4, 5, 6]) enemy(w, 'zombie', 8, cy);
    run(w, 12);
    expect(w.kills).toBe(3);
    expect(w.combo.best).toBe(4);
    expect(w.score).toBeGreaterThan(0);
  });

  it.each(TURRET_IDS)('%s no dispara hasta desplegarse ni fuera de su alcance', (id) => {
    const w = arena({ map: MAPS.find((m) => m.id === 'tierra-de-nadie') });
    w.players[0].x = w.players[0].px = 2 * CELL;
    const o = turret(w, id, 40, 29);
    const far = enemy(w, 'zombie', 40, 29);
    far.x = far.px = o.x + WEAPONS[id].range + 30;
    run(w, 4);
    expect(count(w, 'turretFire')).toBe(0);
    far.dead = true;

    const w2 = arena();
    turret(w2, id, 4, 5);
    enemy(w2, 'devil', 8, 5);
    run(w2, TURRETS[id].deploy - 0.05);
    expect(count(w2, 'turretFire')).toBe(0);
    run(w2, 1.5);
    expect(count(w2, 'turretFire')).toBeGreaterThan(0);
  });

  it.each(TURRET_IDS)('%s dispara por encima de barricadas y barriles, sin dañarlos', (id) => {
    const w = arena();
    turret(w, id, 4, 5);
    const cover = [4, 5, 6].map((cy) => barricade(w, 5, cy));
    w.terrain.add('barrel', 6, 5, 60, 0, 0);
    enemy(w, 'zombie', 10, 5);
    run(w, 8);
    expect(w.kills).toBe(1);
    for (const o of cover) expect([stands(w, o), o.health]).toEqual([true, WEAPONS.barricade.health]);
    expect(w.terrain.obstacleAt(6, 5)?.kind).toBe('barrel');
  });

  it('los muros del mapa detienen a la ametralladora y al lanzacohetes; el mortero lanza por encima', () => {
    for (const id of TURRET_IDS) {
      const w = arena({ map: DIVIDED });
      turret(w, id, 5, 5);
      enemy(w, 'zombie', 9, 5);
      run(w, 6);
      expect(w.kills).toBe(id === 'mortar' ? 1 : 0);
    }
  });

  it('el mortero elige al grupo más apretado y no alcanza lo que tiene pegado', () => {
    const w = arena();
    const o = turret(w, 'mortar', 2, 5);
    enemy(w, 'zombie', 6, 2);
    for (const [dx, dy] of [[0, 0], [20, 0], [0, 20], [20, 20]]) {
      const e = enemy(w, 'zombie', 10, 7);
      e.x += dx;
      e.y += dy;
    }
    run(w, TURRETS.mortar.deploy + 2.4);
    expect(w.kills).toBe(4);

    const close = arena();
    turret(close, 'mortar', 7, 5, 1e9);
    const e = enemy(close, 'devil', 7, 5);
    e.x = e.px = o.x + 5 * CELL + SHELL.minRange - 12;
    run(close, 5);
    expect(count(close, 'turretFire')).toBe(0);
  });

  it('el mortero acierta a un zombie que camina', () => {
    const w = arena();
    turret(w, 'mortar', 12, 1, 1e9);
    const e = enemy(w, 'zombie', 12, 8, 55);
    for (let t = 0; t < 60 * 8 && !e.dead; t++) w.step([]);
    expect(e.dead).toBe(true);
    expect(count(w, 'explosion')).toBeLessThanOrEqual(2);
  });

  it('el lanzacohetes va primero por el diablo aunque haya zombies más cerca', () => {
    const w = arena();
    const o = turret(w, 'launcher', 2, 5);
    enemy(w, 'zombie', 5, 2);
    const devil = enemy(w, 'devil', 11, 7);
    run(w, 1.6);
    expect(o.turret!.target).toBe(devil);
  });

  it('un objetivo que muere y se reutiliza no confunde a la torreta', () => {
    const w = arena();
    const o = turret(w, 'sentry', 4, 5);
    const first = enemy(w, 'zombie', 7, 5);
    run(w, 0.8);
    expect(o.turret!.target).toBe(first);
    first.dead = true;
    w.step([]);
    // La reserva entrega el mismo objeto, ahora fuera de alcance.
    const again = enemy(w, 'zombie', 13, 1);
    expect(again).toBe(first);
    run(w, 1);
    expect(o.turret!.target).toBeNull();
  });

  it('las mejoras llegan también a las ya colocadas', () => {
    const shots = (at: number): number => {
      const w = arena();
      turret(w, 'sentry', 4, 5);
      enemy(w, 'devil', 8, 5).health = 1e9;
      w.unlocks.advance(at);
      run(w, 5);
      return count(w, 'turretFire');
    };
    expect(shots(82) / shots(1)).toBeCloseTo(2.25, 1);
    const w = arena();
    w.unlocks.unlockAll();
    turret(w, 'launcher', 4, 5);
    enemy(w, 'devil', 9, 5).health = 1e9;
    run(w, TURRETS.launcher.deploy + 0.2);
    expect(w.shots.count).toBe(2);
  });
});

describe('torretas: enemigos', () => {
  it('un zombie que pasa cerca se desvía y la rompe; si está lejos, sigue al jugador', () => {
    const w = arena();
    const near = turret(w, 'mortar', 10, 3);
    enemy(w, 'zombie', 12, 2, 60);
    run(w, 30);
    expect(stands(w, near)).toBe(false);

    const w2 = arena({ map: MAPS.find((m) => m.id === 'tierra-de-nadie') });
    const p = w2.players[0];
    p.x = p.px = 30.5 * CELL;
    p.y = p.py = 29.5 * CELL;
    const away = turret(w2, 'mortar', 40, 40, 5);
    enemy(w2, 'zombie', 40, 29, 60);
    run(w2, 9);
    expect(stands(w2, away)).toBe(true);
  });

  it('con el jugador más cerca que la torreta, va por el jugador', () => {
    const w = arena();
    const p = w.players[0];
    p.x = p.px = 7.5 * CELL;
    p.y = p.py = 5.5 * CELL;
    const o = turret(w, 'mortar', 7, 1);
    const e = enemy(w, 'zombie', 9, 5, 50);
    run(w, 3);
    expect(e.prey).toBeNull();
    expect(o.health).toBe(o.maxHealth);
    expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeLessThan(40);
  });

  it('rodeada de barricadas aguanta más: primero hay que romper una', () => {
    const lasts = (walled: boolean): number => {
      const w = arena();
      const o = turret(w, 'mortar', 9, 5);
      if (walled) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) barricade(w, 9 + dx, 5 + dy);
      for (const cy of [4, 5, 6]) enemy(w, 'zombie', 12, cy, 60);
      for (const e of w.enemies.items) e.health = 1e9;
      for (let t = 0; t < 60 * 90; t++) {
        w.step([]);
        if (!stands(w, o)) return w.time;
      }
      return Infinity;
    };
    const open = lasts(false);
    const walled = lasts(true);
    expect(walled).toBeLessThan(90);
    expect(walled).toBeGreaterThan(open * 1.7);
  });

  it('el diablo aplasta torretas y barricadas; las reforzadas aguantan más pisotones', () => {
    const w = arena();
    for (const id of TURRET_IDS) turret(w, id, 8, 2 + TURRET_IDS.indexOf(id) * 3);
    for (let i = 0; i < 3; i++) enemy(w, 'devil', 11, 2 + i * 3, 55).health = 1e9;
    run(w, 8);
    expect(w.terrain.turrets).toHaveLength(0);

    const holds = (health: number): number => {
      const w2 = arena();
      const o = w2.terrain.add('barricade', 7, 9, health, 0, 0);
      const devil = enemy(w2, 'devil', 9, 9, 55);
      let since = -1;
      for (let t = 0; t < 60 * 20; t++) {
        w2.step([]);
        if (since < 0 && o.health < health) since = w2.time;
        if (!stands(w2, o)) return since < 0 ? 0 : w2.time - since;
        devil.fireIn = 9;
      }
      return Infinity;
    };
    expect(holds(300)).toBe(0);
    expect(holds(600)).toBeCloseTo(0.4, 1);
    expect(holds(1200)).toBeCloseTo(1.2, 1);
  });

  it('las balas de torreta no aturden al diablo: sigue lanzando fuego', () => {
    const w = arena();
    turret(w, 'sentry', 8, 9, 1e9);
    enemy(w, 'devil', 11, 5).health = 1e9;
    run(w, 6);
    expect(count(w, 'turretFire')).toBeGreaterThan(10);
    expect(count(w, 'fireball')).toBeGreaterThan(1);
  });
});

describe('torretas: colocar y desmontar', () => {
  /** Jugador mirando a la derecha con un arma en mano. */
  const holding = (id: TurretId, mode: ModeId = 'single'): World => {
    const w = arena({ mode });
    const p = w.players[0];
    p.dir = 0;
    p.arsenal.fill(id);
    p.arsenal.select(id);
    return w;
  };

  it('no hay límite: caben todas las que se quieran, una por pulsación', () => {
    const w = holding('sentry');
    const p = w.players[0];
    run(w, 3, [HOLD]);
    expect(w.terrain.turrets).toHaveLength(0);
    // Mirando hacia arriba, llena una fila de torretas y salta a la siguiente: 4 filas de 13.
    p.dir = 6;
    for (const cy of [1, 3, 5, 7]) {
      for (let cx = 1; cx <= 13; cx++) {
        p.x = p.px = (cx + 0.5) * CELL;
        p.y = p.py = (cy + 1.5) * CELL;
        run(w, TURRET.placeEvery + 0.02);
        w.step([PRESS]);
      }
    }
    expect(w.terrain.turrets).toHaveLength(4 * 13);
    expect(p.arsenal.ammo.sentry).toBe(Infinity);
    expect(p.arsenal.current).toBe('sentry');
  });

  it('mantener el botón frente a una la desmonta; pulsar varias veces, no', () => {
    const w = holding('mortar');
    w.step([PRESS]);
    expect(w.terrain.turrets).toHaveLength(1);
    // El mismo toque con el que se colocó, mantenido, no la quita.
    run(w, 2, [HOLD]);
    expect(w.terrain.turrets).toHaveLength(1);
    for (let i = 0; i < 8; i++) {
      w.step([PRESS]);
      run(w, 0.15, [cmd({})]);
    }
    expect(w.terrain.turrets).toHaveLength(1);
    w.step([PRESS]);
    run(w, TURRET.dismantleTime, [HOLD]);
    expect(w.terrain.turrets).toHaveLength(0);
    expect(count(w, 'dismantle')).toBe(1);
  });

  it('las balas del jugador pasan por encima de sus torretas y atraviesan sus barricadas, sin dañarlas', () => {
    for (const kind of ['turret', 'barricade'] as const) {
      const w = arena();
      const p = w.players[0];
      p.dir = 0;
      const o = kind === 'turret' ? turret(w, 'mortar', 3, 9) : barricade(w, 3, 9);
      const e = enemy(w, 'zombie', 6, 9);
      w.step([PRESS]);
      expect(e.health).toBeLessThan(60);
      expect(o.health).toBe(o.maxHealth);
    }
  });

  it('en Duelo no salen torretas de las cajas, pero sí barricadas', () => {
    const w = makeWorld({ mode: 'duel' });
    const seen = new Set(Array.from({ length: 3000 }, () => drawWeapon(w, w.players[0])));
    for (const id of TURRET_IDS) expect(seen.has(id)).toBe(false);
    expect(seen.has('barricade')).toBe(true);
    const solo = makeWorld();
    solo.unlocks.unlockAll();
    const all = new Set(Array.from({ length: 3000 }, () => drawWeapon(solo, solo.players[0])));
    for (const id of TURRET_IDS) expect(all.has(id)).toBe(true);
  });
});

describe('explosiones contra tus defensas', () => {
  const blastAt = (mode: ModeId, attacker: number, owner: number): boolean => {
    const w = arena({ mode });
    const o = barricade(w, 7, 5, owner);
    addBlast(w, o.x + 30, o.y, 80, 999, attacker, 'rocket');
    w.step([]);
    return stands(w, o);
  };

  it('las tuyas y las del compañero no las rompen; en Duelo, las del rival sí', () => {
    expect(blastAt('single', 0, 0)).toBe(true);
    expect(blastAt('coop', 1, 0)).toBe(true);
    expect(blastAt('duel', 0, 0)).toBe(true);
    expect(blastAt('duel', 1, 0)).toBe(false);
  });

  it('un barril del mapa que revienta un enemigo sí las daña', () => {
    const w = arena();
    const o = turret(w, 'sentry', 7, 5, 60);
    ignite(w, w.terrain.add('barrel', 8, 5, 60, -1, 0), -1);
    run(w, 0.5);
    expect(stands(w, o)).toBe(false);
  });

  it('las torretas nunca hieren a los jugadores', () => {
    for (const mode of ['single', 'coop'] as const) {
      const w = arena({ mode });
      w.unlocks.unlockAll();
      w.invulnerable = false;
      for (const p of w.players) p.invulnerable = 0;
      const p = w.players[0];
      p.x = p.px = 8.5 * CELL;
      p.y = p.py = 5.5 * CELL;
      for (const id of TURRET_IDS) turret(w, id, 3, 3 + TURRET_IDS.indexOf(id) * 2);
      enemy(w, 'devil', 9, 5).health = 1e9;
      for (let t = 0; t < 60 * 5; t++) {
        w.enemies.items[0].stun = 1;
        w.step([]);
      }
      expect(count(w, 'explosion')).toBeGreaterThan(2);
      expect(w.events.filter((e) => e.type === 'playerHurt')).toEqual([]);
    }
  });
});

describe('nadie se queda trabado entre defensas', () => {
  it.each(MAPS.map((m) => [m.name, m] as const))('en %s', (_name, map) => {
    const w = makeWorld({ map, seed: 21 });
    w.survival!.breakIn = 1e9;
    w.invulnerable = true;
    // Fortines al azar: una torreta que no dispara, rodeada a medias de barricadas y con algún barril.
    for (let tries = 0, made = 0; tries < 4000 && made < 9; tries++) {
      const cx = w.rng.int(map.cols);
      const cy = w.rng.int(map.rows);
      if (!canPlace(w, cx, cy, null)) continue;
      turret(w, 'mortar', cx, cy).turret!.cooldown = 1e9;
      made++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
        if (!canPlace(w, cx + dx, cy + dy, null) || w.rng.chance(0.3)) continue;
        if (w.rng.chance(0.15)) w.terrain.add('barrel', cx + dx, cy + dy, 60, 0, 0);
        else barricade(w, cx + dx, cy + dy);
      }
    }
    const foes = map.gates.flatMap((g, i) => {
      const e = spawnEnemy(w, i % 4 ? 'zombie' : 'devil', g.x + g.inX * CELL, g.y + g.inY * CELL, 75);
      e.health = 1e9;
      return [{ e, x: e.x, y: e.y, still: 0 }];
    });
    let worst = 0;
    for (let t = 0; t < 60 * 60; t++) {
      w.step([]);
      for (const f of foes) {
        const busy = f.e.attacking || f.e.casting > 0 || Math.hypot(f.e.x - f.x, f.e.y - f.y) > 12;
        // Esperar turno detrás de otro no es estar trabado.
        const queued = w.spatial.query(f.e.x, f.e.y, f.e.radius + 20) > 1;
        if (busy || queued) {
          f.x = f.e.x;
          f.y = f.e.y;
          f.still = 0;
        } else worst = Math.max(worst, ++f.still);
      }
    }
    expect(worst / 60).toBeLessThan(3);
  });
});

it('con torretas, la misma semilla repite la misma partida', () => {
  const play = (): string => {
    const w = makeWorld({ map: MAPS[0], seed: 11 });
    w.invulnerable = true;
    for (const [i, id] of TURRET_IDS.entries()) for (const cx of [9, 13, 17]) turret(w, id, cx, 7 + i * 2);
    run(w, 40);
    return JSON.stringify([w.score, w.kills, w.enemies.count, w.terrain.turrets.map((o) => [o.cell, o.health, o.turret!.angle])]);
  };
  expect(play()).toBe(play());
});
