/** Barricadas y torretas: quién las rompe, qué las atraviesa y cómo se quitan. */
import { describe, expect, it } from 'vitest';
import { BARREL, CELL, TURRET, WEAPONS } from '../src/config/balance';
import type { ModeId, SquadId, WeaponId } from '../src/config/types';
import { TURRET_IDS, WEAPON_LIST } from '../src/config/weapons';
import { addAgent } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import { createTurret, type Enemy, type Player } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { addBlast, ignite } from '../src/weapons/blasts';
import { removable } from '../src/weapons/fire';
import type { Obstacle } from '../src/world/terrain';
import { cmd, makeWorld, run } from './helpers';

const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });
const FULL = WEAPONS.barricade.health;
const GUNS = WEAPON_LIST.filter((w) => w.gun && w.id !== 'rocket').map((w) => w.id);
const center = (c: number): number => (c + 0.5) * CELL;

/** Sala sin oleadas: el jugador 1 en la casilla (3, 5), mirando a la derecha, y el 2 lejos. */
function room(mode: ModeId = 'single', weapon: WeaponId = 'pistol'): { w: World; p: Player } {
  const w = makeWorld({ mode });
  if (w.survival) w.survival.breakIn = 1e9;
  for (const o of w.players) { o.invulnerable = 0; put(o, 12, 9); }
  const p = w.players[0];
  put(p, 3, 5);
  p.dir = 0;
  p.arsenal.fill(weapon);
  p.arsenal.select(weapon);
  return { w, p };
}
function put(p: Player, cx: number, cy: number): void { p.x = p.px = center(cx); p.y = p.py = center(cy); }
const wall = (w: World, cx = 4, cy = 5, owner = 0): Obstacle => w.terrain.add('barricade', cx, cy, FULL, owner, -9);
const target = (w: World, cx = 5): Enemy => { const e = spawnEnemy(w, 'zombie', center(cx), center(5), 0); e.health = 1e6; return e; };
const stands = (w: World, o: Obstacle): boolean => w.terrain.grid[o.cell] === o;
const count = (w: World, type: string): number => w.events.filter((e) => e.type === type).length;

describe('tus disparos', () => {
  it.each(GUNS)('%s atraviesa la barricada y no la daña, ni en Un jugador ni en Cooperativo', (id) => {
    for (const [mode, owner] of [['single', 0], ['coop', 0], ['coop', 1]] as const) {
      const { w } = room(mode, id);
      const o = wall(w, 4, 5, owner);
      const e = target(w);
      w.step([PRESS]);
      run(w, 1, [HOLD]);
      expect(e.health).toBeLessThan(1e6);
      expect([stands(w, o), o.health, o.flash]).toEqual([true, FULL, 0]);
      expect(count(w, 'obstacleHit')).toBe(0);
    }
  });

  it('el cohete sigue estallando al tocarla, sin dañarla', () => {
    const { w } = room('single', 'rocket');
    const o = wall(w, 6);
    w.step([PRESS]);
    run(w, 0.6);
    const blast = w.events.find((e) => e.type === 'explosion');
    expect(blast?.type === 'explosion' && blast.x).toBeLessThan(6 * CELL + 1);
    expect([stands(w, o), o.health]).toEqual([true, FULL]);
  });

  it.each(['fbi', 'army', 'heavy'] as const)('los de %s también la atraviesan sin dañarla', (squad: SquadId) => {
    const { w } = room();
    const o = [3, 4, 5, 6, 7].map((cy) => wall(w, 7, cy));
    const a = addAgent(w, 0, 0, center(5), center(5), 0, squad);
    a.guard = { x: a.x, y: a.y };
    const e = target(w, 9);
    run(w, 3);
    expect(count(w, 'agentFire')).toBeGreaterThan(3);
    expect(e.health).toBeLessThan(1e6);
    for (const b of o) expect(b.health).toBe(FULL);
  });

  it('un auto sigue deteniendo las balas', () => {
    const { w } = room();
    w.terrain.park({ kind: 'auto', dir: 0, cells: [4, 5].map((cx) => ({ cx, cy: 5, x: center(cx), y: center(5) })) } as unknown as Parameters<typeof w.terrain.park>[0]);
    const e = target(w, 7);
    w.step([PRESS]);
    expect(e.health).toBe(1e6);
  });
});

describe('torreta, mortero y lanzacohetes siguen la misma regla', () => {
  /** Una torreta ya colocada que no dispara: así solo cuenta lo que le hacen los demás. */
  const placed = (w: World, id: (typeof TURRET_IDS)[number], cx: number, owner = 0): Obstacle =>
    w.terrain.add('turret', cx, 5, 200, owner, 1e9, createTurret(id, 0));

  it.each(TURRET_IDS)('%s: ninguna arma de los jugadores la daña, y los disparos pasan por encima', (id) => {
    for (const gun of [...GUNS, 'rocket' as const]) {
      for (const [mode, owner] of [['single', 0], ['coop', 1]] as const) {
        const { w } = room(mode, gun);
        w.unlocks.unlockAll();
        const o = placed(w, id, 4, owner);
        const e = target(w);
        w.step([PRESS]);
        run(w, 1.5, [HOLD]);
        expect(e.health).toBeLessThan(1e6);
        expect([gun, stands(w, o), o.health, o.flash]).toEqual([gun, true, 200, 0]);
      }
    }
  });

  it.each(TURRET_IDS)('%s: los disparos del FBI, los militares y el Juggernaut pasan por encima sin dañarla', (id) => {
    for (const squad of ['fbi', 'army', 'heavy'] as const) {
      const { w } = room();
      const o = placed(w, id, 7);
      const a = addAgent(w, 0, 0, center(5), center(5), 0, squad);
      a.guard = { x: a.x, y: a.y };
      const e = target(w, 9);
      run(w, 3);
      expect(e.health).toBeLessThan(1e6);
      expect(o.health).toBe(200);
    }
  });

  it.each(TURRET_IDS)('%s se quita con cualquier torreta en la mano, también la del compañero', (id) => {
    for (const held of TURRET_IDS) {
      const { w } = room('coop', held);
      const o = placed(w, id, 4, 1);
      w.step([PRESS]);
      run(w, 0.7, [HOLD]);
      expect(stands(w, o)).toBe(false);
    }
  });
});

describe('explosivos de los jugadores', () => {
  it('ninguno daña barricadas ni torretas, propias o del compañero', () => {
    for (const source of ['grenade', 'rocket', 'claymore', 'charge', 'barrel', 'car', 'tank', 'mortar', 'launcher', 'cluster'] as const) {
      for (const owner of [0, 1]) {
        const { w } = room('coop');
        const all = [wall(w, 6, 5, owner), ...TURRET_IDS.map((id, i) => w.terrain.add('turret', 7 + i, 5, 200, owner, 1e9, createTurret(id, 0)))];
        for (const o of all) addBlast(w, o.x, o.y - 20, 200, 9999, 0, source, true);
        run(w, 1);
        expect([source, ...all.map((o) => stands(w, o) && o.health === o.maxHealth)]).toEqual([source, true, true, true, true]);
      }
    }
  });
});

describe('los enemigos la siguen rompiendo', () => {
  it('a golpes y con un barril del mapa que ellos detonan', () => {
    const { w } = room();
    const o = wall(w, 7);
    ignite(w, w.terrain.add('barrel', 8, 5, BARREL.meleeHealth, -1, 0), -1);
    run(w, 0.5);
    expect(o.health).toBeLessThan(FULL);
  });
});

describe('Duelo', () => {
  it.each(GUNS.filter((id) => id !== 'uzi' && id !== 'minigun'))('%s atraviesa las propias y no las daña; las del rival', (id) => {
    for (const owner of [0, 1]) {
      const { w } = room('duel', id);
      const rival = w.players[1];
      put(rival, 5, 5);
      const o = wall(w, 4, 5, owner);
      w.step([PRESS]);
      // El fuego no daña barricadas y el riel lo atraviesa todo, como siempre.
      expect(o.health < FULL).toBe(owner === 1 && id !== 'flamethrower');
      expect(rival.health < 100).toBe(owner === 0 || id === 'rail');
    }
  });

  it('cada uno quita solo las suyas', () => {
    for (const owner of [0, 1]) {
      const { w } = room('duel', 'barricade');
      const o = wall(w, 4, 5, owner);
      w.step([PRESS]);
      run(w, 1, [HOLD]);
      expect(stands(w, o)).toBe(owner === 1);
    }
  });
});

describe('quitarla', () => {
  it('manteniendo el botón 0,6 segundos con otra en la mano, y no vuelve a poner una hasta soltarlo', () => {
    const { w, p } = room('single', 'barricade');
    const o = wall(w);
    w.step([PRESS]);
    run(w, TURRET.dismantleTime - 0.1, [HOLD]);
    expect([stands(w, o), p.dismantling === o]).toEqual([true, true]);
    run(w, 0.15, [HOLD]);
    expect(count(w, 'dismantle')).toBe(1);
    run(w, 2, [HOLD]);
    expect(w.terrain.obstacleAt(4, 5)).toBeNull();
    w.step([cmd({})]);
    w.step([PRESS]);
    expect(w.terrain.obstacleAt(4, 5)?.kind).toBe('barricade');
  });

  it('el toque que la colocó, mantenido, no la quita; soltar antes de tiempo, tampoco', () => {
    const { w } = room('single', 'barricade');
    w.step([PRESS]);
    run(w, 2, [HOLD]);
    expect(w.terrain.obstacleAt(4, 5)?.kind).toBe('barricade');
    for (let i = 0; i < 8; i++) {
      run(w, 0.05);
      w.step([PRESS]);
      run(w, 0.4, [HOLD]);
    }
    expect(w.terrain.obstacleAt(4, 5)?.kind).toBe('barricade');
  });

  it('caminando con el botón apretado se siguen colocando en fila', () => {
    const { w, p } = room('single', 'barricade');
    p.dir = 6;
    w.step([PRESS]);
    for (let cx = 4; cx <= 9; cx++) {
      p.x = p.px = center(cx);
      run(w, 0.4, [HOLD]);
    }
    for (let cx = 3; cx <= 9; cx++) expect(w.terrain.obstacleAt(cx, 4)?.kind).toBe('barricade');
  });

  it('con una torreta en la mano solo se quitan torretas, y con la barricada, solo barricadas', () => {
    for (const [held, faced, can] of [['sentry', 'barricade', false], ['barricade', 'turret', false], ['pistol', 'barricade', false], ['barricade', 'barricade', true]] as const) {
      const { w, p } = room('single', held);
      if (faced === 'barricade') wall(w);
      else {
        const other = room('single', 'mortar');
        other.w.step([PRESS]);
        const { turret } = other.w.terrain.obstacleAt(4, 5)!;
        w.terrain.add('turret', 4, 5, 200, 0, -9, turret);
      }
      expect(removable(w, p) !== null).toBe(can);
    }
  });

  it('en Cooperativo también se quitan las del compañero', () => {
    const { w } = room('coop', 'barricade');
    const o = wall(w, 4, 5, 1);
    w.step([PRESS]);
    run(w, 0.7, [HOLD]);
    expect(stands(w, o)).toBe(false);
  });
});
