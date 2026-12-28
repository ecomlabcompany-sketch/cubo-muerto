import { describe, expect, it } from 'vitest';
import { BARREL, CELL, DEVIL, WEAPONS } from '../src/config/balance';
import { hurtEnemy, spawnEnemy } from '../src/entities/enemies';
import type { World } from '../src/modes/world';
import { ignite } from '../src/weapons/blasts';
import { drawWeapon } from '../src/systems/crates';
import { cmd, makeWorld, run } from './helpers';

const quiet = (w: World): World => {
  if (w.survival) w.survival.breakIn = 1e9;
  w.players[0].invulnerable = 0;
  return w;
};
const count = (w: World, type: string): number => w.events.filter((e) => e.type === type).length;

describe('explosiones', () => {
  it('una fila de barriles estalla en cadena, cada uno una sola vez', () => {
    const w = quiet(makeWorld());
    const { terrain } = w;
    for (let i = 0; i < 11; i++) terrain.add('barrel', 2 + i, 8, BARREL.meleeHealth, -1, 0);
    ignite(w, terrain.obstacleAt(2, 8)!, 0);
    run(w, 4);
    expect(terrain.obstacles.filter((o) => o.kind === 'barrel')).toHaveLength(0);
    expect(count(w, 'explosion')).toBe(11);
    expect(w.blasts.count).toBe(0);
  });

  it('una sala llena de barriles termina: no hay bucles infinitos', () => {
    const w = quiet(makeWorld());
    let placed = 0;
    for (let cy = 6; cy <= 9; cy++) for (let cx = 1; cx <= 13; cx++) { w.terrain.add('barrel', cx, cy, BARREL.meleeHealth, -1, 0); placed++; }
    ignite(w, w.terrain.obstacleAt(1, 9)!, 0);
    run(w, 6);
    expect(count(w, 'explosion')).toBe(placed);
    expect(w.terrain.obstacles).toHaveLength(0);
  });

  it('una sola bala de cualquier arma, o el fuego, detona un barril, aunque haya una barricada en medio', () => {
    for (const id of ['pistol', 'ak47', 'shotgun', 'flamethrower', 'rail'] as const) {
      for (const shielded of [false, true]) {
        const w = quiet(makeWorld());
        const p = w.players[0];
        const cy = Math.floor(p.y / CELL);
        w.terrain.add('barrel', 6, cy, BARREL.meleeHealth, -1, 0);
        const shield = shielded ? w.terrain.add('barricade', 5, cy, WEAPONS.barricade.health, 0, 0) : null;
        p.arsenal.fill(id);
        p.arsenal.select(id);
        p.dir = 0;
        w.step([cmd({ fire: true, firePressed: true })]);
        run(w, 0.3);
        expect(count(w, 'explosion')).toBe(1);
        if (shield) expect(shield.health).toBe(WEAPONS.barricade.health);
      }
    }
  });
});

describe('diablo', () => {
  const setup = (): { w: World; devil: ReturnType<typeof spawnEnemy> } => {
    const w = quiet(makeWorld());
    w.players[0].x = w.players[0].px = 2 * CELL;
    return { w, devil: spawnEnemy(w, 'devil', 11 * CELL, w.players[0].y, DEVIL.speed) };
  };

  it('lanza bolas de fuego si tiene al jugador a la vista', () => {
    const { w } = setup();
    run(w, 2.5);
    expect(count(w, 'fireball')).toBeGreaterThan(0);
  });

  it('no puede atacar mientras recibe disparos', () => {
    const { w, devil } = setup();
    for (let t = 0; t < 60 * 6; t++) {
      if (t % 18 === 0) hurtEnemy(w, devil, 1, 0, 0, 0, false);
      w.step([]);
    }
    expect(count(w, 'fireball')).toBe(0);
    expect(w.players[0].health).toBe(100);
    run(w, 3);
    expect(count(w, 'fireball')).toBeGreaterThan(0);
  });

  it('su fuego detona barriles', () => {
    const { w } = setup();
    w.terrain.add('barrel', 6, Math.floor(w.players[0].y / CELL), 60, -1, 0);
    w.invulnerable = true;
    run(w, 4);
    expect(count(w, 'explosion')).toBe(1);
  });

  it('aplasta las barricadas y al morir deja una caja que no reaparece', () => {
    const { w, devil } = setup();
    w.invulnerable = true;
    for (let cy = 1; cy < 10; cy++) if (cy !== 2) w.terrain.add('barricade', 7, cy, WEAPONS.barricade.health, 0, 0);
    run(w, 5);
    expect(count(w, 'obstacleBroken')).toBeGreaterThan(0);
    const before = w.crates.length;
    hurtEnemy(w, devil, 9999, 1, 0, 0, false);
    expect(w.crates).toHaveLength(before + 1);
    const crate = w.crates[before];
    w.players[0].x = crate.x;
    w.players[0].y = crate.y;
    w.step([]);
    expect(w.crates).toHaveLength(before);
  });
});

describe('armas y cajas', () => {
  it('la carga se coloca con un uso y se detona con el siguiente, no al mantener', () => {
    const w = quiet(makeWorld());
    const p = w.players[0];
    p.arsenal.fill('charge');
    p.arsenal.select('charge');
    w.step([cmd({ fire: true, firePressed: true })]);
    run(w, 2, [cmd({ fire: true })]);
    expect(w.traps.count).toBe(1);
    expect(count(w, 'explosion')).toBe(0);
    p.x = p.px = 12 * CELL;
    w.step([cmd({ fire: true, firePressed: true })]);
    w.step([]);
    expect(w.traps.count).toBe(0);
    expect(count(w, 'explosion')).toBe(1);
  });

  it('la última carga se puede detonar aunque ya no quede munición', () => {
    const w = quiet(makeWorld());
    const { arsenal } = w.players[0];
    arsenal.ammo.charge = 1;
    arsenal.select('charge');
    w.step([cmd({ fire: true, firePressed: true })]);
    expect(arsenal.current).toBe('charge');
    run(w, 0.5);
    w.step([cmd({ fire: true, firePressed: true })]);
    expect(arsenal.current).toBe('pistol');
  });

  it('al cambiar de arma salta las vacías y al agotarse vuelve a la pistola', () => {
    const w = quiet(makeWorld());
    const { arsenal } = w.players[0];
    arsenal.fill('shotgun');
    arsenal.fill('rocket');
    arsenal.cycle(1);
    expect(arsenal.current).toBe('shotgun');
    arsenal.cycle(1);
    expect(arsenal.current).toBe('rocket');
    arsenal.cycle(1);
    expect(arsenal.current).toBe('pistol');
    arsenal.ammo.ak47 = 1;
    arsenal.select('ak47');
    w.step([cmd({ fire: true, firePressed: true })]);
    expect(arsenal.current).toBe('pistol');
  });

  it('las cajas solo dan armas desbloqueadas, curan 35 y vuelven a los 8 s', () => {
    const w = quiet(makeWorld());
    const p = w.players[0];
    expect(drawWeapon(w, p)).toBeNull();
    w.unlocks.advance(10);
    for (let i = 0; i < 60; i++) expect(['uzi', 'ak47', 'shotgun']).toContain(drawWeapon(w, p));
    p.health = 20;
    const crate = w.crates[0];
    p.x = p.px = crate.x;
    p.y = p.py = crate.y;
    w.step([]);
    expect(p.health).toBe(55);
    expect(crate.active).toBe(false);
    p.x = p.px = 8 * CELL;
    run(w, 7.8);
    expect(crate.active).toBe(false);
    run(w, 0.4);
    expect(crate.active).toBe(true);
  });

  it('los barriles y barricadas se alinean a la rejilla y no se colocan sobre nadie', () => {
    const w = quiet(makeWorld());
    const p = w.players[0];
    p.dir = 0;
    p.arsenal.fill('barrel');
    p.arsenal.select('barrel');
    const cx = Math.floor(p.x / CELL) + 1;
    const cy = Math.floor(p.y / CELL);
    const zombie = spawnEnemy(w, 'zombie', (cx + 0.5) * CELL, p.y, 0);
    w.spatial.build(w.enemies);
    w.step([cmd({ fire: true, firePressed: true })]);
    expect(w.terrain.obstacleAt(cx, cy)).toBeNull();
    zombie.dead = true;
    run(w, 0.2);
    w.step([cmd({ fire: true, firePressed: true })]);
    expect(w.terrain.obstacleAt(cx, cy)?.kind).toBe('barrel');
  });
});
