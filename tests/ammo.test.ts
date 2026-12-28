import { afterEach, describe, expect, it } from 'vitest';
import { AMMO, CELL, WEAPONS } from '../src/config/balance';
import { MILESTONES } from '../src/config/milestones';
import type { WeaponId } from '../src/config/types';
import { isSmoke, REFUGE_ONLY, WEAPON_IDS } from '../src/config/weapons';
import type { World } from '../src/modes/world';
import { drawWeapon } from '../src/systems/crates';
import { computeStats } from '../src/systems/unlocks';
import { cmd, makeWorld } from './helpers';

const upTo = (n: number) => MILESTONES.filter((m) => m.at <= n);

/** Sala tranquila con el jugador ya armado con un arma. */
function armed(id: WeaponId, allUpgrades = false): World {
  const w = makeWorld();
  w.survival!.breakIn = 1e9;
  w.invulnerable = true;
  if (allUpgrades) w.unlocks.unlockAll();
  const { arsenal } = w.players[0];
  arsenal.fill(id);
  arsenal.select(id);
  return w;
}

/** Usa el arma en mano tantas veces como se pida y devuelve las que salieron de verdad. */
function use(w: World, times: number): number {
  const p = w.players[0];
  const id = p.arsenal.current;
  let used = 0;
  for (let t = 0; t < times * 3 && used < times; t++) {
    if (p.arsenal.current !== id) break;
    p.arsenal.cooldown[id] = 0;
    w.step([cmd({ fire: true, firePressed: true })]);
    used += w.drainEvents().filter((e) => e.type === 'shoot' || e.type === 'place').length;
    // Se despeja el lugar para que siempre haya dónde colocar la siguiente.
    for (const o of [...w.terrain.obstacles]) w.terrain.remove(o);
  }
  return used;
}

afterEach(() => { AMMO.infinite = true; });

describe('munición infinita', () => {
  // Las granadas de humo vuelven al arma anterior después de cada uso: tienen sus propias pruebas en support.test.ts.
  it.each(WEAPON_IDS.filter((id) => !isSmoke(id)))('%s no se agota ni cambia sola a la pistola, base y con todas las mejoras', (id) => {
    // El triple de lo que alcanzaba antes con la munición cuádruple.
    const times = id === 'pistol' ? 200 : WEAPONS[id].ammo * 4 * 3;
    for (const allUpgrades of [false, true]) {
      const w = armed(id, allUpgrades);
      expect(use(w, times)).toBe(times);
      expect(w.players[0].arsenal.current).toBe(id);
      expect(w.players[0].arsenal.ammo[id]).toBe(Infinity);
    }
  });

  it('vale en cualquier punto de la lista de hitos', () => {
    for (const { at } of MILESTONES) for (const id of WEAPON_IDS) expect(computeStats(id, upTo(at)).ammo).toBe(Infinity);
  });

  it('no regala armas: se sigue empezando solo con la pistola', () => {
    for (const mode of ['single', 'coop', 'duel'] as const) {
      const w = makeWorld({ mode, rules: { difficulty: 'nightmare' } });
      for (const p of w.players) expect(WEAPON_IDS.filter((id) => p.arsenal.usable(id))).toEqual(['pistol']);
    }
  });

  it('las cajas reparten bien: primero las armas que faltan y, con todas, por igual', () => {
    const w = makeWorld();
    w.unlocks.unlockAll();
    const p = w.players[0];
    // Lo que solo se compra en un refugio no sale en ninguna caja suelta.
    const others = WEAPON_IDS.filter((id) => id !== 'pistol' && !REFUGE_ONLY.includes(id));
    // Mil sorteos por arma: con todas llenas, cada una debe salir unas mil veces.
    const draw = (): Map<WeaponId, number> => {
      const seen = new Map<WeaponId, number>();
      for (let i = 0; i < others.length * 1000; i++) {
        const id = drawWeapon(w, p)!;
        seen.set(id, (seen.get(id) ?? 0) + 1);
      }
      return seen;
    };
    p.arsenal.fill('ak47');
    p.arsenal.fill('rail');
    const some = draw();
    for (const id of others) {
      const owned = id === 'ak47' || id === 'rail';
      expect(some.get(id) ?? 0).toBeGreaterThan(owned ? 0 : 1000);
      if (owned) expect(some.get(id)).toBeLessThan(150);
    }
    for (const id of others) p.arsenal.fill(id);
    const all = draw();
    for (const id of others) {
      expect(all.get(id)).toBeGreaterThan(850);
      expect(all.get(id)).toBeLessThan(1150);
    }
  });

  it('recoger una caja con todas las armas solo cura, sin tocar el arma en mano', () => {
    const w = armed('rocket', true);
    const p = w.players[0];
    for (const id of WEAPON_IDS) p.arsenal.fill(id);
    p.health = 40;
    p.x = p.px = w.crates[0].x;
    p.y = p.py = w.crates[0].y;
    w.step([]);
    expect(p.health).toBe(75);
    expect(p.arsenal.current).toBe('rocket');
    for (const id of WEAPON_IDS) expect(p.arsenal.ammo[id]).toBe(Infinity);
  });
});

describe('munición limitada (AMMO.infinite en false)', () => {
  it('conserva las cantidades de la tabla y sus mejoras, que se reemplazan', () => {
    AMMO.infinite = false;
    expect(computeStats('ak47', upTo(5)).ammo).toBe(90);
    expect(computeStats('ak47', upTo(17)).ammo).toBe(180);
    expect(computeStats('ak47', upTo(39)).ammo).toBe(360);
    expect(computeStats('pistol', upTo(125)).ammo).toBe(Infinity);
  });

  it('las armas se gastan y al agotarse se vuelve a la pistola', () => {
    AMMO.infinite = false;
    for (const id of WEAPON_IDS.filter((w) => w !== 'pistol' && w !== 'charge' && !isSmoke(w))) {
      const w = armed(id);
      w.players[0].x = w.players[0].px = 7.5 * CELL;
      expect(use(w, 999)).toBe(WEAPONS[id].ammo);
      expect(w.players[0].arsenal.current).toBe('pistol');
    }
  });

  it('las cajas favorecen a la que tiene menos munición', () => {
    AMMO.infinite = false;
    const w = makeWorld();
    w.unlocks.advance(10);
    const p = w.players[0];
    p.arsenal.fill('uzi');
    p.arsenal.fill('ak47');
    p.arsenal.ammo.shotgun = 2;
    let shotgun = 0;
    for (let i = 0; i < 2000; i++) if (drawWeapon(w, p) === 'shotgun') shotgun++;
    // Con tres armas en el sorteo le toca el 90 %.
    expect(shotgun).toBeGreaterThan(1720);
  });
});
