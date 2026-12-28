/** La caja de apoyo aéreo, en los mapas con refugios: comprar las granadas de humo, que cada una sea una sola llamada y lo que no cambia en los demás. */
import { describe, expect, it } from 'vitest';
import { CALLS, PLAYER } from '../src/config/balance';
import type { ModeId, SmokeId, WeaponId } from '../src/config/types';
import { AIR_SUPPORT, isKeyed, SMOKE_IDS, SODAS, SQUAD_OF } from '../src/config/weapons';
import { defaultBindings, Input } from '../src/core/input';
import type { Command, Player } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { grantMilestones } from '../src/systems/rewards';
import { GOODS } from '../src/systems/shop';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });

/** Copia independiente de la tabla pedida. */
const TABLE: Record<SmokeId, number> = { smoke: 2000, armySmoke: 3500, juggernaut: 8000 };
/** Cuántos bajan con cada una. */
const PEOPLE: Record<SmokeId, number> = { smoke: 3, armySmoke: 3, juggernaut: 1 };

/** Partida en una ciudad, sin oleadas ni nada que estorbe alrededor de los jugadores, que miran a la derecha. */
function city(mode: ModeId = 'single', map = CITIES[0]): World {
  const w = makeWorld({ map, mode });
  w.survival!.breakIn = 1e9;
  for (const o of [...w.terrain.obstacles]) if (w.distanceToPlayers(o.x, o.y) < 400) w.terrain.remove(o);
  for (const p of w.players) {
    p.dir = 0;
    p.invulnerable = 1e9;
  }
  return w;
}
const step = (w: World, c: Command, index = 0): void => w.step(w.players.map((_, i) => (i === index ? c : cmd({}))));
function press(w: World, index = 0, rest = 1): void {
  step(w, PRESS, index);
  run(w, rest);
}
/** Lleva a un jugador frente a la caja de apoyo y la abre. */
function visit(w: World, money: number, index = 0): Player {
  const p = w.players[index];
  const { chest } = w.refuges.find((r) => r.plan.kind === 'apoyo')!.plan;
  p.x = p.px = chest.x;
  p.y = p.py = chest.y + PLAYER.radius + 1;
  p.dir = 6;
  p.money = money;
  press(w, index, 0.1);
  expect(p.counter).toMatchObject({ chest: 'apoyo', zone: 'goods', at: 0 });
  return p;
}
const ready = (p: Player, id: WeaponId): void => {
  p.arsenal.fill(id);
  expect(p.arsenal.select(id)).toBe(true);
};
const thrown = (w: World): WeaponId[] => w.drainEvents().flatMap((e) => (e.type === 'shoot' ? [e.weapon] : []));

describe('la caja de apoyo aéreo', () => {
  it('vende las tres granadas de humo, de a una llamada, con esos precios, y después las botellas', () => {
    expect(Object.fromEntries(AIR_SUPPORT.map((id) => [id, CALLS[id].price]))).toEqual(TABLE);
    expect(AIR_SUPPORT.map((id) => CALLS[id].units)).toEqual([1, 1, 1]);
    expect(GOODS.apoyo).toEqual([...SMOKE_IDS, ...SODAS]);
  });

  it.each(CITIES.flatMap((m) => SMOKE_IDS.map((id) => [m.name, id, m] as const)))('%s, %s: cada compra suma una llamada, las veces que quiera, sin quitarle el arma de la mano', (_name, id, map) => {
    const w = city('single', map);
    const p = visit(w, TABLE[id] * 3 + 7);
    p.counter!.at = SMOKE_IDS.indexOf(id);
    for (let i = 1; i <= 3; i++) {
      press(w, 0, 0.05);
      expect([p.arsenal.ammo[id], p.money]).toEqual([i, TABLE[id] * (3 - i) + 7]);
    }
    w.drainEvents();
    press(w, 0, 0.05);
    expect(w.drainEvents().some((e) => e.type === 'denied')).toBe(true);
    expect([p.arsenal.ammo[id], p.money, p.arsenal.current]).toEqual([3, 7, 'pistol']);
    expect(isKeyed(id)).toBe(false);
    expect(p.arsenal.keys!.filter((k) => k !== null)).toEqual(['pistol']);
  });

  it('con las teclas de moverse se llega a las seis y a lo que lleva', () => {
    const w = city();
    const { counter } = visit(w, 0);
    const go = (x: -1 | 0 | 1, y: -1 | 0 | 1): [string, number] => {
      step(w, cmd({ x, y }));
      w.step([]);
      return [counter!.zone, counter!.at];
    };
    expect(go(1, 0)).toEqual(['goods', 1]);
    expect(go(0, 1)).toEqual(['goods', 3]);
    expect(go(0, 1)).toEqual(['goods', 5]);
    expect(go(-1, 0)).toEqual(['goods', 4]);
    expect(go(1, 0)).toEqual(['goods', 5]);
    expect(go(0, 1)).toEqual(['keys', 7]);
    expect(go(-1, 0)).toEqual(['keys', 6]);
    expect(go(0, -1)).toEqual(['goods', 5]);
    expect(go(-1, 0)).toEqual(['goods', 4]);
    expect(go(0, -1)).toEqual(['goods', 2]);
    expect(go(0, -1)).toEqual(['goods', 0]);
  });

  it('en Cooperativo cada quien paga y guarda las suyas, y el equipo es de quien lo llamó', () => {
    const w = city('coop');
    const p = visit(w, 2000, 1);
    press(w, 1, 0.05);
    expect(w.players.map((q) => [q.arsenal.ammo.smoke, q.money])).toEqual([[0, 500], [1, 0]]);
    step(w, cmd({ cycle: 1 }), 1);
    const spawn = w.map.spawns[1];
    p.x = p.px = spawn.x;
    p.y = p.py = spawn.y;
    p.dir = 0;
    p.arsenal.select('smoke');
    w.step([]);
    press(w, 1, 9);
    expect(w.agents.map((a) => [a.squad, a.owner])).toEqual([['fbi', 1], ['fbi', 1], ['fbi', 1]]);
    expect(p.arsenal.ammo.smoke).toBe(0);
  });
});

describe('cada compra es una sola llamada', () => {
  it.each(SMOKE_IDS.map((id) => [id]))('%s: un helicóptero, con su equipo, y ya no queda ninguna', (id) => {
    const w = city();
    const [p] = w.players;
    ready(p, id);
    step(w, PRESS);
    // Mantener el botón y volver a tocarlo no pide otro.
    for (let i = 0; i < 60; i++) step(w, HOLD);
    expect([p.arsenal.ammo[id], p.arsenal.usable(id), p.arsenal.select(id)]).toEqual([0, false, false]);
    let most = 0;
    for (let i = 0; i < 60 * 12; i++) {
      w.step([]);
      most = Math.max(most, w.airlifts.length);
    }
    expect(most).toBe(1);
    expect(w.agents.map((a) => a.squad)).toEqual(Array.from({ length: PEOPLE[id] }, () => SQUAD_OF[id]));
    expect(thrown(w).filter((t) => t === id)).toHaveLength(1);
  });

  it('con tres compradas salen tres helicópteros, uno por toque', () => {
    const w = city();
    const [p] = w.players;
    for (let i = 0; i < 3; i++) p.arsenal.fill('smoke');
    for (let i = 2; i >= 0; i--) {
      expect(p.arsenal.select('smoke')).toBe(true);
      press(w, 0, 1);
      expect(p.arsenal.ammo.smoke).toBe(i);
    }
    expect(p.arsenal.select('smoke')).toBe(false);
    run(w, 1);
    expect(w.airlifts).toHaveLength(3);
  });

  it('al lanzar la última vuelve a lo que llevaba, aunque no sea un arma de fuego, y no lo usa hasta soltar el botón', () => {
    const w = city();
    const [p] = w.players;
    p.arsenal.fill('uzi');
    for (const main of ['uzi', 'grenade', 'barricade'] as const) {
      ready(p, main);
      run(w, 1);
      ready(p, 'smoke');
      w.drainEvents();
      step(w, PRESS);
      expect([p.arsenal.current, p.arsenal.ammo.smoke]).toEqual([main, 0]);
      const { [main]: left } = p.arsenal.ammo;
      for (let i = 0; i < 40; i++) step(w, HOLD);
      expect(thrown(w)).toEqual(['smoke']);
      expect(p.arsenal.ammo[main]).toBe(left);
      w.step([]);
    }
  });

  it('si lo que llevaba ya no está, vuelve a su última arma de fuego', () => {
    const w = city();
    const [p] = w.players;
    ready(p, 'uzi');
    run(w, 1);
    ready(p, 'grenade');
    run(w, 1);
    ready(p, 'smoke');
    p.arsenal.ammo.grenade = 0;
    step(w, PRESS);
    expect(p.arsenal.current).toBe('uzi');
  });

  it('bajo techo no se lanza ni se gasta', () => {
    const w = city();
    const [p] = w.players;
    const { hall } = w.refuges.find((r) => r.plan.kind === 'apoyo')!.plan;
    p.x = p.px = hall.x;
    p.y = p.py = hall.y;
    ready(p, 'juggernaut');
    press(w);
    expect([p.arsenal.current, p.arsenal.ammo.juggernaut, w.airlifts.length]).toEqual(['juggernaut', 1, 0]);
  });

  it('F, G y H siguen sacando la suya; sin llamadas, no hacen nada', () => {
    const w = city();
    const [p] = w.players;
    const input = new Input(defaultBindings());
    const tap = (code: string): WeaponId => {
      input.down(code);
      w.step(input.read(1));
      input.up(code);
      return p.arsenal.current;
    };
    for (const code of ['KeyF', 'KeyG', 'KeyH']) expect(tap(code)).toBe('pistol');
    for (const id of SMOKE_IDS) p.arsenal.fill(id);
    expect(['KeyF', 'KeyG', 'KeyH'].map(tap)).toEqual(SMOKE_IDS);
  });
});

describe('la racha', () => {
  it('no da ninguna en las ciudades, ni en Un jugador ni en Cooperativo; el dinero sí', () => {
    for (const map of CITIES) {
      for (const mode of ['single', 'coop'] as const) {
        const w = makeWorld({ map, mode });
        w.combo.set(125);
        grantMilestones(w);
        for (const p of w.players) expect(SMOKE_IDS.map((id) => p.arsenal.ammo[id])).toEqual([0, 0, 0]);
        expect(w.milestones.every((m) => m.upgrade !== null)).toBe(true);
      }
    }
  });

  it('en los demás mapas sigue dándolas, y no se gastan', () => {
    const w = makeWorld();
    w.survival!.breakIn = 1e9;
    w.combo.set(99);
    grantMilestones(w);
    const [p] = w.players;
    for (const id of SMOKE_IDS) {
      expect([p.arsenal.usable(id), p.arsenal.counts(id)]).toEqual([true, false]);
      p.arsenal.select(id);
      press(w);
      expect(p.arsenal.ammo[id]).toBe(Infinity);
    }
  });
});
