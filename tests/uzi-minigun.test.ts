/** La UZI, que volvió, y la minigun en manos del jugador. */
import { describe, expect, it } from 'vitest';
import { CELL, PLAYER, SQUAD_GUNS, WEAPONS, ZOMBIE } from '../src/config/balance';
import { MILESTONES } from '../src/config/milestones';
import type { ModeId, WeaponId } from '../src/config/types';
import { inDuel } from '../src/config/weapons';
import { renderSound } from '../src/core/synth';
import { spawnEnemy } from '../src/entities/enemies';
import type { World } from '../src/modes/world';
import { drawWeapon } from '../src/systems/crates';
import { giveWeapon, grantMilestones } from '../src/systems/rewards';
import { computeStats } from '../src/systems/unlocks';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const OPEN = MAPS.find((m) => m.id === 'tierra-de-nadie')!;
const HOLD = cmd({ fire: true });
const at = (n: number) => MILESTONES.filter((m) => m.at <= n);

/** Partida sin oleadas, con esas armas y la última en la mano. */
function armed(...ids: WeaponId[]): World {
  const w = makeWorld({ map: OPEN });
  w.survival!.breakIn = 1e9;
  for (const id of ids) w.players[0].arsenal.fill(id);
  w.players[0].arsenal.select(ids.at(-1)!);
  return w;
}
const reach = (w: World, multiplier: number): void => { w.combo.set(multiplier); grantMilestones(w); };
/** Unidades que camina hacia la derecha en un segundo, ya en marcha. */
function pace(id: WeaponId, fire: boolean): number {
  const w = armed(id);
  const p = w.players[0];
  run(w, 0.3, [cmd({ x: -1, fire })]);
  const { x } = p;
  run(w, 0.5, [cmd({ x: -1, fire })]);
  return (x - p.x) * 2;
}

describe('UZI', () => {
  it('vuelve con los números que tuvo', () => {
    expect(WEAPONS.uzi).toMatchObject({ ammo: 100, damage: 14, rate: 9, range: 7 * CELL, spread: 7, knockback: 45 });
  });

  it('mejora en ×7, ×12 y ×19, y con todo sigue por debajo de la AK-47', () => {
    expect(computeStats('uzi', at(7)).rate).toBeCloseTo(9 * 2.25);
    expect(computeStats('uzi', at(12)).range).toBeCloseTo(7 * CELL * 1.5);
    expect(computeStats('uzi', at(19)).damage).toBe(28);
    const [uzi, ak] = (['uzi', 'ak47'] as const).map((id) => computeStats(id, at(125)));
    expect(uzi.damage * uzi.rate).toBeLessThan(ak.damage * ak.rate);
  });

  it('se pasa sola de la pistola a la UZI y de la UZI a la AK-47', () => {
    const w = makeWorld({ map: OPEN });
    const { arsenal } = w.players[0];
    reach(w, 2);
    expect(arsenal.current).toBe('uzi');
    reach(w, 5);
    expect(arsenal.current).toBe('ak47');
  });

  it('si ya tienes la AK-47 y eliges la UZI, ni las cajas ni las mejoras te la quitan', () => {
    const w = armed('ak47', 'uzi');
    const p = w.players[0];
    giveWeapon(p, 'ak47');
    reach(w, 17);
    expect(p.arsenal.current).toBe('uzi');
  });

  it('con la AK-47 en la mano, conseguir otras armas no la cambia', () => {
    const w = armed('ak47');
    for (const id of ['uzi', 'shotgun', 'minigun'] as const) giveWeapon(w.players[0], id);
    expect(w.players[0].arsenal.current).toBe('ak47');
  });

  it('suena distinto de la AK-47', () => {
    expect(renderSound('uzi').length).not.toBe(renderSound('ak47').length);
  });
});

describe('minigun del jugador', () => {
  it('es la del Juggernaut: 40 de daño, 10 balas por segundo y 12 casillas', () => {
    expect(WEAPONS.minigun).toMatchObject({ damage: 40, rate: 10, range: 12 * CELL });
    expect(SQUAD_GUNS.heavy.stats).toBe(WEAPONS.minigun);
  });

  it('se gana en ×93 y mejora en ×101 y ×107; con daño doble basta una bala', () => {
    expect(MILESTONES.filter((m) => m.weapon === 'minigun').map((m) => m.at)).toEqual([93, 101, 107]);
    expect(computeStats('minigun', at(101)).range).toBe(18 * CELL);
    expect(computeStats('minigun', at(100)).damage).toBeLessThan(ZOMBIE.health);
    expect(computeStats('minigun', at(107)).damage).toBeGreaterThanOrEqual(ZOMBIE.health);
  });

  it('dispara al instante y a ritmo parejo mientras se mantiene el botón', () => {
    const w = armed('minigun');
    w.step([cmd({ fire: true, firePressed: true })]);
    expect(w.drainEvents().filter((e) => e.type === 'shoot')).toHaveLength(1);
    let shots = 0;
    for (let t = 0; t < 300; t++) {
      w.step([HOLD]);
      shots += w.drainEvents().filter((e) => e.type === 'shoot' && e.weapon === 'minigun').length;
    }
    expect(shots).toBeGreaterThanOrEqual(49);
    expect(shots).toBeLessThanOrEqual(51);
  });

  it('un zombie cae con dos balas, y el trazo sale de la punta de los cañones', () => {
    const w = armed('minigun');
    const p = w.players[0];
    p.dir = 0;
    const e = spawnEnemy(w, 'zombie', p.x + 120, p.y, 0);
    w.step([cmd({ fire: true, firePressed: true })]);
    expect(e.health).toBe(ZOMBIE.health - 40);
    const trace = w.drainEvents().find((v) => v.type === 'trace')!;
    expect(trace).toMatchObject({ weapon: 'minigun' });
    if (trace.type === 'trace') expect(trace.x0 - p.x).toBeGreaterThan(35);
    run(w, 0.15, [HOLD]);
    expect(w.kills).toBe(1);
  });

  it('mientras se dispara se camina al 65 %; sin disparar, igual que siempre', () => {
    expect(pace('minigun', false)).toBeCloseTo(PLAYER.speed, 0);
    expect(pace('minigun', true)).toBeCloseTo(PLAYER.speed * 0.65, 0);
    for (const id of ['pistol', 'uzi', 'ak47', 'flamethrower'] as const) expect(pace(id, true)).toBeCloseTo(PLAYER.speed, 0);
  });

  it('los cañones giran al disparar y se detienen solos', () => {
    const w = armed('minigun');
    const p = w.players[0];
    run(w, 0.5, [HOLD]);
    expect(p.spin).toBeGreaterThan(5);
    run(w, 1.5);
    const { spin } = p;
    run(w, 0.5);
    expect(p.spin).toBe(spin);
  });
});

describe('dónde existen', () => {
  const seen = (mode: ModeId): Set<WeaponId | null> => {
    const w = makeWorld({ mode });
    w.unlocks.unlockAll();
    return new Set(Array.from({ length: 4000 }, () => drawWeapon(w, w.players[0])));
  };
  it.each(['uzi', 'minigun'] as const)('%s sale en las cajas de Un jugador y Cooperativo, y nunca en Duelo', (id) => {
    expect(seen('single').has(id)).toBe(true);
    expect(seen('coop').has(id)).toBe(true);
    expect(inDuel(id)).toBe(false);
    expect(seen('duel').has(id)).toBe(false);
  });
});
