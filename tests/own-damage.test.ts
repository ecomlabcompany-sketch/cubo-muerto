import { describe, expect, it } from 'vitest';
import { BARREL, CELL, EXPLOSION, WEAPONS } from '../src/config/balance';
import type { ModeId, WeaponId } from '../src/config/types';
import { spawnEnemy } from '../src/entities/enemies';
import type { Player } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { ignite } from '../src/weapons/blasts';
import { cmd, makeWorld, run } from './helpers';

const MODES: readonly ModeId[] = ['single', 'coop', 'duel'];
const FIRE = cmd({ fire: true, firePressed: true });

/** Partida sin oleadas, con todos vulnerables y el rival o compañero lejos, en la otra esquina. */
function arena(mode: ModeId, allUpgrades = false): World {
  const w = makeWorld({ mode });
  if (w.survival) w.survival.breakIn = 1e9;
  if (allUpgrades) w.unlocks.unlockAll();
  for (const p of w.players) p.invulnerable = 0;
  const other = w.players[1];
  if (other) put(other, 13, 9);
  return w;
}

function put(p: Player, cx: number, cy: number): void {
  p.x = p.px = (cx + 0.5) * CELL;
  p.y = p.py = (cy + 0.5) * CELL;
}

function arm(p: Player, id: WeaponId): void {
  p.arsenal.fill(id);
  p.arsenal.select(id);
}

const explosions = (w: World): number => w.events.filter((e) => e.type === 'explosion').length;
const barrelBeside = (w: World, p: Player, owner: number) =>
  w.terrain.add('barrel', Math.floor(p.x / CELL) + 1, Math.floor(p.y / CELL), BARREL.meleeHealth, owner, 0);

/** Cada arma explosiva, usada de la forma más imprudente posible: contra la pared y sin apartarse. */
const RECKLESS: Record<'grenade' | 'rocket' | 'claymore' | 'charge' | 'barrel', (w: World, p: Player) => void> = {
  grenade: (w) => { w.step([FIRE]); run(w, 2); },
  rocket: (w) => { w.step([FIRE]); run(w, 1); },
  charge: (w) => { w.step([FIRE]); run(w, 0.5); w.step([FIRE]); run(w, 0.6); },
  claymore: (w, p) => {
    w.step([FIRE]);
    // La activa el rival en Duelo o un zombie quieto: a tiro de la mina, pero sin alcanzar a golpear.
    if (w.duel) put(w.players[1], 1, 6);
    else spawnEnemy(w, 'zombie', p.x, p.y + 38, 0);
    run(w, 1.4);
  },
  barrel: (w, p) => {
    p.dir = 0;
    w.step([FIRE]);
    p.arsenal.select('pistol');
    run(w, 1, [FIRE]);
  },
};

describe('daño propio', () => {
  const cases = MODES.flatMap((mode) => Object.keys(RECKLESS).map((id) => [id as keyof typeof RECKLESS, mode] as const));

  it.each(cases)('%s no hiere a quien la usa en %s, ni con todas las mejoras', (id, mode) => {
    for (const allUpgrades of [false, true]) {
      const w = arena(mode, allUpgrades);
      const p = w.players[0];
      put(p, 1, 5);
      p.dir = 4;
      arm(p, id);
      RECKLESS[id](w, p);
      expect(explosions(w)).toBeGreaterThan(0);
      expect(w.events.filter((e) => e.type === 'playerHurt' && e.player === 0)).toEqual([]);
      expect(p.health).toBe(100);
    }
  });

  it('las explosiones propias siguen matando a los zombies que te rodean', () => {
    const w = arena('single');
    const p = w.players[0];
    arm(p, 'charge');
    w.step([FIRE]);
    for (const [dx, dy] of [[45, 0], [-45, 0], [0, 45], [0, -45]]) spawnEnemy(w, 'zombie', p.x + dx, p.y + dy, 0);
    run(w, 0.3);
    w.step([FIRE]);
    w.step([]);
    expect(w.kills).toBe(4);
    expect(p.health).toBe(100);
  });

  it('en Duelo el rival sí recibe la explosión y la baja cuenta para quien disparó', () => {
    const w = arena('duel');
    const [a, b] = w.players;
    put(a, 5, 5);
    put(b, 6, 5);
    a.dir = 0;
    arm(a, 'rocket');
    w.step([FIRE]);
    run(w, 0.3);
    expect(b.alive).toBe(false);
    expect(a.health).toBe(100);
    expect([a.kills, b.kills]).toEqual([1, 0]);
  });
});

describe('de quién es la explosión de un barril', () => {
  /** Vida que pierde el jugador 1 cuando `culprit` detona a su lado un barril puesto por `owner`. */
  const lost = (mode: ModeId, owner: number, culprit: number): number => {
    const w = arena(mode);
    const p = w.players[0];
    ignite(w, barrelBeside(w, p, owner), culprit);
    run(w, 0.5);
    expect(explosions(w)).toBe(1);
    return 100 - p.health;
  };

  it('si lo detonas tú no te hiere, sea tuyo o del mapa', () => {
    for (const mode of MODES) for (const owner of [0, -1]) expect(lost(mode, owner, 0)).toBe(0);
  });

  it('si un enemigo revienta uno que pusiste, tampoco; si es del mapa, sí', () => {
    for (const mode of ['single', 'coop'] as const) {
      expect(lost(mode, 0, -1)).toBe(0);
      expect(lost(mode, -1, -1)).toBeGreaterThan(0);
      expect(lost(mode, -1, -1)).toBeLessThanOrEqual(WEAPONS.barrel.damage * EXPLOSION.mapBarrelFactor);
    }
  });

  it('en Cooperativo los del compañero no te hieren; en Duelo los que detona el rival sí, aunque sean tuyos', () => {
    expect(lost('coop', 1, 1)).toBe(0);
    expect(lost('coop', -1, 1)).toBe(0);
    expect(lost('coop', 1, -1)).toBe(0);
    for (const owner of [0, 1, -1]) expect(lost('duel', owner, 1)).toBeGreaterThan(50);
  });

  it('los zombies que golpean un barril tuyo hasta reventarlo no te hieren con él', () => {
    for (const owner of [0, -1]) {
      const w = arena('single');
      const p = w.players[0];
      put(p, 6, 5);
      // Una fila de barriles cierra el paso: el zombie tiene que romperla.
      for (let cy = 1; cy < 10; cy++) w.terrain.add('barrel', 7, cy, 6, owner, 0);
      spawnEnemy(w, 'zombie', 9 * CELL, p.y, 60);
      for (let t = 0; t < 60 * 20 && explosions(w) === 0; t++) w.step([]);
      run(w, 1);
      expect(explosions(w)).toBeGreaterThan(1);
      if (owner === 0) expect(p.health).toBe(100);
      else expect(p.health).toBeLessThan(100);
    }
  });

  it('una cadena de barriles del mapa conserva a su dueño hasta el último', () => {
    for (const culprit of [0, -1]) {
      const w = arena('single');
      const p = w.players[0];
      put(p, 10, 8);
      for (let cx = 3; cx <= 9; cx++) w.terrain.add('barrel', cx, 8, BARREL.meleeHealth, -1, 0);
      ignite(w, w.terrain.obstacleAt(3, 8)!, culprit);
      run(w, 3);
      expect(explosions(w)).toBe(7);
      if (culprit === 0) expect(p.health).toBe(100);
      else expect(p.health).toBeLessThan(100);
    }
  });
});
