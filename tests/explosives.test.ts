/** Explosivos y defensas por unidades, en los mapas con refugios: comprarlos, gastarlos, desmontarlos y lo que no cambia en los demás. */
import { describe, expect, it } from 'vitest';
import { PACKS, PLAYER, TURRET } from '../src/config/balance';
import type { ModeId, WeaponId } from '../src/config/types';
import { DEFENSE_IDS, EXPLOSIVES, isKeyed, isTurret } from '../src/config/weapons';
import { type Command, createTurret, type Player } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { grantMilestones } from '../src/systems/rewards';
import { GOODS } from '../src/systems/shop';
import { canPlace, cellInFront, removable } from '../src/weapons/fire';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

type PackId = keyof typeof PACKS;
const CITIES = MAPS.filter((m) => m.sheltered !== null);
const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });

/** Copia independiente de la tabla pedida: cuántas da y cuánto cuesta. */
const TABLE: Record<PackId, [number, number]> = {
  grenade: [3, 600], molotov: [3, 750], decoy: [3, 1000], claymore: [3, 900], charge: [3, 1200], barrel: [3, 600], barricade: [3, 400], sentry: [1, 1500], mortar: [1, 2500], launcher: [1, 3000],
};
const DEFENSES = DEFENSE_IDS as readonly PackId[];
const REMOVABLE = DEFENSES.filter((id) => id !== 'barrel');

/** Partida en una ciudad, sin oleadas ni nada que estorbe alrededor de los jugadores, que miran a la derecha. */
function city(mode: ModeId = 'single', map = CITIES[0]): World {
  const w = makeWorld({ map, mode });
  w.survival!.breakIn = 1e9;
  for (const o of [...w.terrain.obstacles]) if (w.distanceToPlayers(o.x, o.y) < 400) w.terrain.remove(o);
  w.players.forEach((p) => {
    p.dir = 0;
    p.invulnerable = 1e9;
  });
  return w;
}
const step = (w: World, c: Command, index = 0): void => w.step(w.players.map((_, i) => (i === index ? c : cmd({}))));
/** Un toque del botón, y el tiempo que haga falta para el siguiente. */
function press(w: World, index = 0, rest = 1): void {
  step(w, PRESS, index);
  run(w, rest);
}
function hold(w: World, seconds: number, index = 0): void {
  step(w, PRESS, index);
  for (let i = 0; i < Math.round(seconds * 60); i++) step(w, HOLD, index);
  w.step([]);
}
function take(p: Player, id: WeaponId, packs = 1): void {
  for (let i = 0; i < packs; i++) p.arsenal.fill(id);
  expect(p.arsenal.select(id)).toBe(true);
}
/** Lo que mira el jugador. */
const ahead = (w: World, p: Player) => w.terrain.obstacleAt(...cellInFront(p));

/** Frente a la caja de explosivos abierta, señalando eso. */
function shopping(id: PackId, money: number): { w: World; p: Player } {
  const w = city();
  const [p] = w.players;
  const { chest } = w.refuges.find((r) => r.plan.kind === 'explosivos')!.plan;
  p.x = p.px = chest.x;
  p.y = p.py = chest.y + PLAYER.radius + 1;
  p.dir = 6;
  p.money = money;
  press(w, 0, 0.1);
  p.counter!.at = EXPLOSIVES.indexOf(id);
  return { w, p };
}

describe('la caja de explosivos', () => {
  it('vende justo lo pedido, con esas unidades y esos precios', () => {
    expect(Object.fromEntries(EXPLOSIVES.map((id) => [id, [PACKS[id].units, PACKS[id].price]]))).toEqual(TABLE);
    expect(GOODS.explosivos).toEqual(EXPLOSIVES);
  });

  it.each(EXPLOSIVES.map((id) => [id]))('%s: cada compra suma su paquete, las veces que quiera, sin quitarle el arma de la mano', (id) => {
    const [units, price] = TABLE[id];
    const { w, p } = shopping(id, price * 5 + 7);
    for (let i = 1; i <= 5; i++) {
      press(w, 0, 0.05);
      expect([p.arsenal.ammo[id], p.money]).toEqual([units * i, price * (5 - i) + 7]);
    }
    press(w, 0, 0.05);
    expect([p.arsenal.ammo[id], p.money, p.arsenal.current]).toEqual([units * 5, 7, 'pistol']);
    expect(p.arsenal.keys!.filter((k) => k === id)).toHaveLength(isKeyed(id) ? 1 : 0);
  });

  it('en Cooperativo cada quien tiene las suyas', () => {
    const w = city('coop');
    take(w.players[0], 'grenade');
    expect(w.players.map((p) => p.arsenal.ammo.grenade)).toEqual([3, 0]);
  });
});

describe('se gastan', () => {
  it.each(['grenade', 'claymore', 'barrel', 'barricade'] as const)('%s: una por toque; mantener el botón no gasta más', (id) => {
    const w = city();
    const [p] = w.players;
    take(p, id);
    hold(w, 2);
    expect(p.arsenal.ammo[id]).toBe(2);
    p.dir = 2;
    press(w);
    expect(p.arsenal.ammo[id]).toBe(1);
    p.dir = 4;
    press(w);
    expect(p.arsenal.ammo[id]).toBe(0);
  });

  it('al gastar la última vuelve la última arma de fuego que llevaba, y no dispara hasta soltar el botón', () => {
    const w = city();
    const [p] = w.players;
    take(p, 'uzi');
    run(w, 1);
    take(p, 'grenade');
    for (let i = 0; i < 2; i++) press(w);
    expect(p.arsenal.current).toBe('grenade');
    w.drainEvents();
    step(w, PRESS);
    expect(p.arsenal.current).toBe('uzi');
    for (let i = 0; i < 40; i++) step(w, HOLD);
    expect(w.drainEvents().flatMap((e) => (e.type === 'shoot' ? [e.weapon] : []))).toEqual(['grenade']);
    w.step([]);
    step(w, PRESS);
    expect(w.drainEvents().flatMap((e) => (e.type === 'shoot' ? [e.weapon] : []))).toEqual(['uzi']);
    expect(p.arsenal.usable('grenade')).toBe(false);
    expect(p.arsenal.select('grenade')).toBe(false);
  });

  it('su tecla la conserva: al comprar más vuelve a servir', () => {
    const w = city();
    const [p] = w.players;
    p.arsenal.fill('uzi');
    take(p, 'grenade');
    p.arsenal.assign('grenade', 6);
    for (let i = 0; i < 3; i++) press(w);
    expect(p.arsenal.usable('grenade')).toBe(false);
    p.arsenal.fill('grenade');
    expect(p.arsenal.keys!.indexOf('grenade')).toBe(6);
  });

  it('la carga remota: un toque la pone y otro la detona, también la última', () => {
    const w = city();
    const [p] = w.players;
    take(p, 'charge');
    for (let i = 2; i >= 0; i--) {
      press(w);
      expect([p.arsenal.ammo.charge, p.arsenal.chargePlaced, p.arsenal.current]).toEqual([i, true, 'charge']);
      press(w);
      expect(p.arsenal.chargePlaced).toBe(false);
    }
    expect([p.arsenal.current, p.arsenal.usable('charge')]).toEqual(['pistol', false]);
  });

  it('donde no se puede colocar no se gasta', () => {
    const w = city();
    const [p] = w.players;
    take(p, 'sentry');
    w.terrain.add('barrel', ...cellInFront(p), 60, -1, 0);
    press(w);
    expect([p.arsenal.ammo.sentry, w.terrain.turrets.length]).toEqual([1, 0]);
  });
});

describe('desmontar', () => {
  it.each(REMOVABLE.map((id) => [id]))('%s: con 0 su tecla la sigue sacando mientras quede una puesta; desmontarla la devuelve', (id) => {
    const w = city();
    const [p] = w.players;
    take(p, id);
    p.arsenal.ammo[id] = 1;
    press(w);
    expect(ahead(w, p)).not.toBeNull();
    expect([p.arsenal.ammo[id], p.arsenal.current, p.arsenal.usable(id)]).toEqual([0, 'pistol', true]);

    expect(p.arsenal.select(id)).toBe(true);
    // Con 0 no se coloca otra.
    p.dir = 2;
    expect(canPlace(w, ...cellInFront(p), p)).toBe(true);
    w.drainEvents();
    press(w);
    expect(ahead(w, p)).toBeNull();
    expect(p.arsenal.ammo[id]).toBe(0);
    expect(w.drainEvents().some((e) => e.type === 'denied')).toBe(true);

    p.dir = 0;
    expect(removable(w, p)).not.toBeNull();
    hold(w, TURRET.dismantleTime + 0.4);
    expect(ahead(w, p)).toBeNull();
    expect([p.arsenal.ammo[id], p.arsenal.current]).toEqual([1, id]);
    press(w);
    expect(ahead(w, p)).not.toBeNull();
  });

  it('si rompen la última que quedaba, la suelta y su tecla deja de servir', () => {
    for (const id of REMOVABLE) {
      const w = city();
      const [p] = w.players;
      take(p, id);
      p.arsenal.ammo[id] = 1;
      press(w);
      p.arsenal.select(id);
      w.terrain.remove(ahead(w, p)!);
      w.step([]);
      expect([p.arsenal.current, p.arsenal.usable(id)]).toEqual(['pistol', false]);
    }
  });

  it('un barril puesto no se desmonta: con 0 su tecla no saca nada', () => {
    const w = city();
    const [p] = w.players;
    take(p, 'barrel');
    p.arsenal.ammo.barrel = 1;
    press(w);
    expect([p.arsenal.usable('barrel'), p.arsenal.current]).toEqual([false, 'pistol']);
  });

  it('en Cooperativo la quita cualquiera de los dos, pero vuelve a quien la puso', () => {
    for (const id of ['sentry', 'barricade'] as const) {
      const w = city('coop');
      const [a, b] = w.players;
      take(a, id);
      const before = a.arsenal.ammo[id];
      const [cx, cy] = cellInFront(b);
      w.terrain.add(isTurret(id) ? 'turret' : 'barricade', cx, cy, 100, 0, 0, isTurret(id) ? createTurret(id, 0) : null);
      take(b, id);
      const own = b.arsenal.ammo[id];
      hold(w, TURRET.dismantleTime + 0.4, 1);
      expect(ahead(w, b)).toBeNull();
      expect([a.arsenal.ammo[id], b.arsenal.ammo[id]]).toEqual([before + 1, own]);
    }
  });

  it('lo que puso el compañero no deja sacar las propias sin unidades', () => {
    const w = city('coop');
    const [a, b] = w.players;
    take(a, 'barricade');
    press(w);
    expect([a.arsenal.usable('barricade'), b.arsenal.usable('barricade')]).toEqual([true, false]);
  });
});

describe('la racha', () => {
  it('ya no da explosivos ni defensas, ni repone los que tengas; sus mejoras sí se aplican', () => {
    const w = city();
    const [p] = w.players;
    take(p, 'grenade');
    p.arsenal.ammo.grenade = 2;
    w.combo.set(125);
    grantMilestones(w);
    for (const id of EXPLOSIVES) expect(p.arsenal.ammo[id]).toBe(id === 'grenade' ? 2 : 0);
    expect(w.unlocks.stats.grenade).toMatchObject({ cluster: true, blastRadius: expect.closeTo(w.unlocks.stats.grenade.blastRadius) });
    expect(w.unlocks.stats.barricade.health).toBeGreaterThan(300);
    expect(w.unlocks.stats.sentry.damage).toBeGreaterThan(7);
  });
});

describe('en los demás mapas y en Duelo', () => {
  it('siguen siendo infinitos y salen con el botón apretado', () => {
    for (const [mode, map] of [['single', undefined], ['duel', undefined], ['duel', CITIES[0]]] as const) {
      const w = makeWorld({ mode, ...(map ? { map } : {}) });
      const [p] = w.players;
      if (w.survival) w.survival.breakIn = 1e9;
      take(p, 'grenade');
      step(w, PRESS);
      for (let i = 0; i < 180; i++) step(w, HOLD);
      expect(p.arsenal.ammo.grenade).toBe(Infinity);
      expect(p.arsenal.current).toBe('grenade');
      expect(w.drainEvents().filter((e) => e.type === 'shoot').length).toBeGreaterThan(2);
      expect(EXPLOSIVES.some((id) => p.arsenal.counts(id))).toBe(false);
    }
  });
});
