/** Comprar en la caja de armas de un refugio y escoger qué va en cada tecla del 1 al 0. */
import { describe, expect, it } from 'vitest';
import { CELL, PLAYER, PRICES, REFUGE, SHOP } from '../src/config/balance';
import type { ModeId, RefugeKind, WeaponId } from '../src/config/types';
import { ARMORY, KEYED_IDS } from '../src/config/weapons';
import { defaultBindings, Input } from '../src/core/input';
import { spawnEnemy } from '../src/entities/enemies';
import type { Command, Player } from '../src/entities/entities';
import { hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { chestBeside, COLUMNS, GOODS } from '../src/systems/shop';
import { lanesFor } from '../src/ui/counter';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const FIRE = cmd({ fire: true, firePressed: true });

/** Copia independiente de la tabla pedida. */
const TABLE = { uzi: 750, shotgun: 1000, m16: 2000, ak47: 2500, flamethrower: 4000, rocket: 5000, minigun: 7500, rail: 9000 };

/** Partida sin oleadas con cada jugador frente a la caja de ese refugio, mirándola. */
function atChest(kind: RefugeKind = 'armas', mode: ModeId = 'single', map = CITIES[0]): World {
  const w = makeWorld({ map, mode });
  w.survival!.breakIn = 1e9;
  const { chest } = w.refuges.find((r) => r.plan.kind === kind)!.plan;
  w.players.forEach((p, i) => {
    p.x = p.px = chest.x + (mode === 'coop' ? (i === 0 ? 14 : -14) : 0);
    p.y = p.py = chest.y + PLAYER.radius + 1;
    p.dir = 6;
    p.money = 0;
  });
  return w;
}
/** Un toque de una orden: un tick con ella y otro sin nada. */
function tap(w: World, c: Partial<Command>, index = 0): void {
  w.step(w.players.map((_, i) => (i === index ? cmd(c) : cmd({}))));
  w.step([]);
}
const fire = (w: World, index = 0): void => tap(w, FIRE, index);
/** Abre la caja con esas monedas. */
function shopping(money: number, ...have: WeaponId[]): { w: World; p: Player } {
  const w = atChest();
  const [p] = w.players;
  for (const id of have) p.arsenal.fill(id);
  p.money = money;
  fire(w);
  expect(p.counter).not.toBeNull();
  return { w, p };
}
/** Lleva el señalador hasta un arma de la lista. */
function goTo(w: World, id: (typeof ARMORY)[number], index = 0): void {
  const s = w.players[index].counter!;
  const target = ARMORY.indexOf(id);
  while (Math.floor(s.at / 2) < Math.floor(target / 2)) tap(w, { y: 1 }, index);
  while (Math.floor(s.at / 2) > Math.floor(target / 2)) tap(w, { y: -1 }, index);
  if (s.at !== target) tap(w, { x: target > s.at ? 1 : -1 }, index);
  expect(s).toMatchObject({ zone: 'goods', at: target });
}
const told = (w: World): string[] => w.drainEvents().flatMap((e) => (e.type === 'counter' ? [e.what] : e.type === 'denied' ? ['denied'] : []));

describe('abrir una caja', () => {
  it.each(CITIES.map((m) => [m.name, m] as const))('%s: al lado y mirándola; la pulsación no dispara', (_name, map) => {
    for (const kind of ['armas', 'explosivos', 'apoyo'] as const) {
      const w = atChest(kind, 'single', map);
      const [p] = w.players;
      expect(chestBeside(w, p)?.kind).toBe(kind);
      for (const dir of [0, 1, 2, 3, 4]) {
        p.dir = dir;
        expect(chestBeside(w, p)).toBeNull();
      }
      p.dir = 6;
      w.step([FIRE]);
      expect(p.counter?.chest).toBe(kind);
      expect(w.drainEvents().some((e) => e.type === 'shoot')).toBe(false);
    }
  });

  it('se llega caminando a cada una, y desde el resto del cuarto o desde afuera el botón dispara', () => {
    for (const map of CITIES) {
      const w = makeWorld({ map });
      w.survival!.breakIn = 1e9;
      const [p] = w.players;
      for (const { plan } of w.refuges) {
        p.x = p.px = plan.hall.x;
        p.y = p.py = plan.hall.y;
        p.dir = 6;
        expect(chestBeside(w, p)).toBeNull();
        run(w, 2.5, [cmd({ y: -1 })]);
        expect(chestBeside(w, p)).toBe(plan);
        p.y = p.py = plan.top - PLAYER.radius - 1;
        p.dir = 2;
        expect(chestBeside(w, p)).toBeNull();
      }
    }
  });

  it('lo que vende cada una: las ocho armas, con la tabla pedida, y los explosivos y defensas; la de apoyo, los tres humos y las tres botellas', () => {
    expect(PRICES).toEqual(TABLE);
    expect(GOODS).toEqual({ armas: Object.keys(TABLE), explosivos: ['grenade', 'molotov', 'decoy', 'claymore', 'charge', 'barrel', 'barricade', 'sentry', 'mortar', 'launcher'], apoyo: ['smoke', 'armySmoke', 'juggernaut', 'runSoda', 'lifeSoda', 'reviveSoda'] });
  });

  it('la partida no se detiene: el jugador se queda quieto y los enemigos siguen', () => {
    const { w, p } = shopping(500);
    const e = spawnEnemy(w, 'zombie', p.x + 60, p.y + 60, 60);
    const [x, y, time] = [e.x, e.y, w.time];
    const at = [p.x, p.y, p.dir];
    run(w, 0.5, [cmd({ x: 1, y: 1 })]);
    expect(w.time).toBeGreaterThan(time);
    expect(Math.hypot(e.x - x, e.y - y)).toBeGreaterThan(5);
    expect([p.x, p.y, p.dir]).toEqual(at);
  });

  it('se cierra con cualquiera de las teclas de cambiar de arma, sin cambiarla y sin disparar hasta soltar el botón', () => {
    for (const cycle of [1, -1] as const) {
      const { w, p } = shopping(0, 'uzi');
      p.arsenal.select('uzi');
      w.drainEvents();
      w.step([cmd({ cycle, fire: true })]);
      expect(p.counter).toBeNull();
      expect(p.arsenal.current).toBe('uzi');
      run(w, 0.5, [cmd({ fire: true })]);
      expect(w.drainEvents().some((e) => e.type === 'shoot')).toBe(false);
      p.dir = 2;
      w.step([]);
      w.step([FIRE]);
      expect(w.drainEvents().some((e) => e.type === 'shoot')).toBe(true);
    }
  });

  it('se cierra si el jugador cae o si algo lo aleja', () => {
    const one = shopping(0);
    one.p.invulnerable = 0;
    hurtPlayer(one.w, one.p, 999, { owner: -1, kind: 'enemy' });
    expect(one.p.counter).toBeNull();
    const two = shopping(0);
    two.p.y = two.p.py = two.p.y + SHOP.leash;
    two.w.step([]);
    expect(two.p.counter).toBeNull();
  });

  it('desde cualquier lugar en que se abra, se queda abierta', () => {
    let places = 0;
    for (const map of CITIES) {
      const w = makeWorld({ map });
      w.survival!.breakIn = 1e9;
      const [p] = w.players;
      for (const { plan } of w.refuges) {
        for (let x = plan.left + 46; x <= plan.right - 46; x += 4) {
          for (let y = plan.top + 46; y < plan.top + 140; y += 6) {
            for (const dir of [5, 6, 7]) {
              p.x = p.px = x;
              p.y = p.py = y;
              p.dir = dir;
              p.counter = null;
              if (!chestBeside(w, p)) continue;
              places++;
              w.step([FIRE]);
              w.step([]);
              expect(p.counter).not.toBeNull();
            }
          }
        }
      }
    }
    expect(places).toBeGreaterThan(300);
  });

  it('abrirla corta la ráfaga que venía disparando, y no la termina al cerrar', () => {
    const w = atChest();
    const [p] = w.players;
    p.arsenal.fill('m16');
    p.arsenal.select('m16');
    p.dir = 2;
    w.step([FIRE]);
    p.dir = 6;
    w.step([]);
    fire(w);
    tap(w, { cycle: 1 });
    w.drainEvents();
    run(w, 0.5);
    expect(w.drainEvents().some((e) => e.type === 'shoot')).toBe(false);
  });

  it('la puerta del refugio sigue abriendo y cerrando con el mismo botón', () => {
    const w = atChest();
    const [p] = w.players;
    const s = w.refuges.find((r) => r.plan.kind === 'armas')!;
    p.x = p.px = s.plan.porch.x - CELL / 2;
    p.y = p.py = s.plan.bottom - CELL - PLAYER.radius - 3;
    p.dir = 2;
    fire(w);
    expect([s.open, p.counter]).toEqual([true, null]);
    fire(w);
    run(w, REFUGE.doorTime + 0.1);
    expect(s.open).toBe(false);
  });
});

describe('escoger', () => {
  it('las teclas de moverse recorren la lista de dos en dos y, debajo, las teclas; sin salirse por ningún lado', () => {
    const { w, p } = shopping(0);
    const s = p.counter!;
    const path: [Partial<Command>, string, number][] = [
      [{ x: -1 }, 'goods', 0], [{ y: -1 }, 'goods', 0], [{ x: 1 }, 'goods', 1], [{ x: 1 }, 'goods', 1], [{ y: 1 }, 'goods', 3], [{ y: 1 }, 'goods', 5], [{ y: 1 }, 'goods', 7],
      [{ y: 1 }, 'keys', 7], [{ y: 1 }, 'keys', 7], [{ x: 1 }, 'keys', 8], [{ x: 1 }, 'keys', 9], [{ x: 1 }, 'keys', 9], [{ y: -1 }, 'goods', 7], [{ x: -1 }, 'goods', 6],
      [{ y: 1 }, 'keys', 2], [{ x: -1 }, 'keys', 1], [{ x: -1 }, 'keys', 1], [{ y: -1 }, 'goods', 6],
    ];
    for (const [c, zone, at] of path) {
      tap(w, c);
      expect(s).toMatchObject({ zone, at });
    }
  });

  it('la dirección con la que llega caminando no cuenta hasta soltarla', () => {
    const w = atChest();
    const [p] = w.players;
    p.x = p.px = p.x - 20;
    p.dir = 7;
    const walking = { x: 1, y: -1 } as const;
    w.step([cmd({ ...FIRE, ...walking })]);
    run(w, 1.5, [cmd(walking)]);
    expect(p.counter).toMatchObject({ zone: 'goods', at: 0 });
    w.step([]);
    tap(w, walking);
    expect(p.counter!.at).toBe(1);
  });

  it('manteniendo una dirección avanza solo, con una espera antes del segundo paso', () => {
    const { w, p } = shopping(0);
    const hold = cmd({ y: 1 });
    w.step([hold]);
    expect(p.counter!.at).toBe(2);
    run(w, SHOP.repeat.first - 0.05, [hold]);
    expect(p.counter!.at).toBe(2);
    run(w, 0.1, [hold]);
    expect(p.counter!.at).toBe(4);
    run(w, SHOP.repeat.next, [hold]);
    expect(p.counter!.at).toBe(6);
  });
});

describe('comprar', () => {
  it.each(Object.entries(TABLE) as [(typeof ARMORY)[number], number][])('%s cuesta %i: descuenta justo eso, cae en la primera tecla libre y queda en la mano', (id, price) => {
    const { w, p } = shopping(price + 30);
    goTo(w, id);
    w.drainEvents();
    fire(w);
    expect(told(w)).toEqual(['buy']);
    expect(p.money).toBe(30);
    expect(p.arsenal.usable(id)).toBe(true);
    expect(p.arsenal.keys!.slice(0, 3)).toEqual(['pistol', id, null]);
    expect(p.arsenal.current).toBe(id);
    expect(p.counter).not.toBeNull();
  });

  it('si no alcanza, avisa y no cambia nada, aunque falte una moneda', () => {
    const { w, p } = shopping(TABLE.ak47 - 1);
    goTo(w, 'ak47');
    w.drainEvents();
    fire(w);
    expect(told(w)).toEqual(['denied']);
    expect([p.money, p.arsenal.usable('ak47'), p.arsenal.current]).toEqual([TABLE.ak47 - 1, false, 'pistol']);
  });

  it('una que ya es suya no se cobra otra vez: la levanta para cambiarla de tecla', () => {
    const { w, p } = shopping(5000, 'grenade', 'uzi');
    fire(w);
    expect(p.money).toBe(5000);
    expect(p.counter).toMatchObject({ zone: 'keys', at: 2, held: 'uzi' });
  });

  it('mantener el botón no compra varias, y el toque que abrió la caja no compra', () => {
    const w = atChest();
    const [p] = w.players;
    p.money = 1e6;
    w.step([FIRE]);
    run(w, 0.5, [cmd({ fire: true })]);
    expect(p.money).toBe(1e6);
    w.step([]);
    w.step([FIRE]);
    run(w, 0.5, [cmd({ fire: true })]);
    expect(p.money).toBe(1e6 - TABLE.uzi);
  });

  it('con las nueve teclas ocupadas se guarda sin tecla y no quita lo que llevas en la mano', () => {
    const { w, p } = shopping(9000, 'uzi', 'shotgun', 'ak47', 'm16', 'flamethrower', 'rocket', 'minigun', 'grenade', 'claymore');
    p.arsenal.select('m16');
    goTo(w, 'rail');
    fire(w);
    expect(p.money).toBe(0);
    expect(p.arsenal.loose()).toEqual(['rail']);
    expect(p.arsenal.current).toBe('m16');
  });

  it('en Cooperativo compran los dos a la vez, cada quien con su dinero y sus armas', () => {
    const w = atChest('armas', 'coop');
    const [a, b] = w.players;
    [a.money, b.money] = [800, 1000];
    w.step([FIRE, FIRE]);
    w.step([]);
    tap(w, { x: 1 }, 1);
    w.step([FIRE, FIRE]);
    w.step([]);
    expect([a.money, b.money]).toEqual([50, 0]);
    expect([a.arsenal.keys![1], b.arsenal.keys![1]]).toEqual(['uzi', 'shotgun']);
    tap(w, { cycle: 1 }, 0);
    expect([a.counter, b.counter !== null]).toEqual([null, true]);
  });
});

describe('teclas del 1 al 0', () => {
  /** Un arsenal que escoge sus teclas, con esas armas ya puestas en orden. */
  const arsenal = (...ids: WeaponId[]) => {
    const w = atChest();
    const [p] = w.players;
    for (const id of ids) p.arsenal.fill(id);
    return { w, p, a: p.arsenal };
  };

  it('lo que se consigue cae en la primera libre; las defensas y los refuerzos conservan la suya', () => {
    const { a } = arsenal('barrel', 'grenade', 'smoke', 'uzi', 'sentry', 'charge');
    expect(a.keys).toEqual(['pistol', 'grenade', 'uzi', 'charge', null, null, null, null, null, null]);
    expect(a.loose()).toEqual([]);
    a.fill('uzi');
    expect(a.keys!.filter((id) => id === 'uzi')).toHaveLength(1);
  });

  it('las armas de fuego, las granadas y las minas se pueden equipar; nada más', () => {
    expect(KEYED_IDS).toEqual(['pistol', 'uzi', 'shotgun', 'ak47', 'm16', 'grenade', 'molotov', 'decoy', 'claymore', 'flamethrower', 'rocket', 'minigun', 'rail', 'charge']);
    const { a } = arsenal('barrel', 'smoke');
    expect([a.assign('barrel', 3), a.assign('smoke', 3)]).toEqual([false, false]);
  });

  it('cambiar de tecla intercambia, y la pistola no se mueve de la 1', () => {
    const { a } = arsenal('uzi', 'shotgun');
    expect(a.assign('uzi', 2)).toBe(true);
    expect(a.keys!.slice(0, 4)).toEqual(['pistol', 'shotgun', 'uzi', null]);
    expect(a.assign('uzi', 9)).toBe(true);
    expect(a.keys).toEqual(['pistol', 'shotgun', null, null, null, null, null, null, null, 'uzi']);
    for (const [id, key] of [['uzi', 0], ['pistol', 4], ['rail', 4], ['uzi', 9], ['uzi', 10], ['uzi', -1]] as const) expect(a.assign(id, key)).toBe(false);
    expect(a.keys![0]).toBe('pistol');
  });

  it('una guardada toma el lugar de otra, que queda guardada; si la llevabas en la mano, pasas a la nueva', () => {
    const { a } = arsenal('uzi', 'shotgun', 'ak47', 'm16', 'flamethrower', 'rocket', 'minigun', 'rail', 'grenade', 'claymore', 'charge');
    expect(a.loose()).toEqual(['claymore', 'charge']);
    a.select('uzi');
    expect(a.assign('claymore', 1)).toBe(true);
    expect([a.keys![1], a.current]).toEqual(['claymore', 'claymore']);
    expect(a.loose()).toEqual(['uzi', 'charge']);
    // Contadas como lugares: el 10 es la primera guardada.
    expect(a.swap(10, 1)).toBe(true);
    expect([a.keys![1], a.current]).toEqual(['uzi', 'uzi']);
    expect(a.swap(1, 11)).toBe(true);
    expect(a.keys![1]).toBe('charge');
    expect([a.swap(10, 11), a.swap(0, 3), a.swap(3, 0)]).toEqual([false, false, false]);
  });

  it('en la caja se levanta una, se lleva a otra tecla y se deja; en la misma, solo la suelta', () => {
    const { w, p } = shopping(0, 'uzi', 'shotgun');
    const s = p.counter!;
    for (let i = 0; i < 4; i++) tap(w, { y: 1 });
    tap(w, { x: -1 });
    expect(s).toMatchObject({ zone: 'keys', at: 1 });
    w.drainEvents();
    fire(w);
    expect(s.held).toBe('uzi');
    tap(w, { y: -1 });
    expect(s.zone).toBe('keys');
    for (let i = 0; i < 4; i++) tap(w, { x: 1 });
    fire(w);
    expect(p.arsenal.keys!.slice(0, 6)).toEqual(['pistol', null, 'shotgun', null, null, 'uzi']);
    expect(s.held).toBeNull();
    expect(told(w)).toEqual(['lift', 'point', 'point', 'point', 'point', 'assign']);
    fire(w);
    fire(w);
    expect(told(w)).toEqual(['lift', 'point']);
    expect(p.arsenal.keys![5]).toBe('uzi');
  });

  it('en la caja también basta con señalarla y pulsar su número', () => {
    const { w, p } = shopping(0, 'uzi');
    tap(w, { key: 6 });
    expect(p.arsenal.keys![6]).toBe('uzi');
    w.drainEvents();
    tap(w, { key: 0 });
    goTo(w, 'rail');
    tap(w, { key: 3 });
    expect(told(w).filter((e) => e === 'denied')).toHaveLength(2);
    expect(p.arsenal.keys!.filter((id) => id !== null)).toEqual(['pistol', 'uzi']);
  });

  it('en la de explosivos y en la de apoyo también se acomodan', () => {
    for (const kind of ['explosivos', 'apoyo'] as const) {
      const down = Math.ceil(GOODS[kind].length / COLUMNS);
      const w = atChest(kind);
      const [p] = w.players;
      p.arsenal.fill('uzi');
      p.money = 1e5;
      fire(w);
      for (let i = 0; i < down; i++) tap(w, { y: 1 });
      tap(w, { x: -1 });
      expect(p.counter).toMatchObject({ zone: 'keys', at: 1 });
      fire(w);
      tap(w, { x: 1 });
      fire(w);
      expect(p.arsenal.keys!.slice(0, 3)).toEqual(['pistol', null, 'uzi']);
      expect(p.money).toBe(1e5);
    }
  });

  it('cada número saca lo que haya en esa tecla; una vacía no hace nada, y las letras siguen con lo suyo', () => {
    const { w, p, a } = arsenal('rocket', 'grenade', 'barrel');
    const input = new Input(defaultBindings());
    const pressed = (code: string): void => {
      input.down(code);
      w.step(input.read(1));
      input.up(code);
    };
    p.dir = 2;
    for (const [code, id] of [['Digit2', 'rocket'], ['Digit3', 'grenade'], ['Numpad2', 'rocket'], ['Digit4', 'rocket'], ['Digit8', 'rocket'], ['Digit1', 'pistol'], ['KeyZ', 'barrel'], ['Numpad1', 'pistol']] as const) {
      pressed(code);
      expect(a.current).toBe(id);
    }
    a.assign('rocket', 9);
    pressed('Digit0');
    expect(a.current).toBe('rocket');
  });

  it('en los demás mapas cada número sigue sacando su arma de siempre', () => {
    const w = makeWorld();
    w.survival!.breakIn = 1e9;
    const { arsenal: a } = w.players[0];
    for (const id of ['uzi', 'rail'] as const) a.fill(id);
    const input = new Input(defaultBindings());
    for (const [code, id] of [['Digit0', 'rail'], ['Digit2', 'uzi'], ['Digit4', 'uzi']] as const) {
      input.down(code);
      w.step(input.read(1));
      input.up(code);
      expect(a.current).toBe(id);
    }
    expect([a.keys, a.loose(), a.hasKey('m16')]).toEqual([null, [], true]);
  });

  it('arma siguiente y anterior recorren lo equipado en el orden de las teclas y después las defensas y los refuerzos; lo guardado, no', () => {
    const { a } = arsenal('uzi', 'shotgun', 'ak47', 'm16', 'flamethrower', 'rocket', 'minigun', 'rail', 'grenade', 'claymore', 'barrel', 'sentry', 'smoke');
    a.assign('rail', 1);
    const seen: WeaponId[] = [];
    for (let i = 0; i < 13; i++) {
      a.cycle(1);
      seen.push(a.current);
    }
    expect(seen).toEqual(['rail', 'shotgun', 'ak47', 'm16', 'flamethrower', 'rocket', 'minigun', 'uzi', 'grenade', 'barrel', 'sentry', 'smoke', 'pistol']);
    a.cycle(-1);
    expect(a.current).toBe('smoke');
    expect(a.loose()).toEqual(['claymore']);
  });

  it('después de lanzar el humo vuelves al arma que llevabas aunque la hayas cambiado de tecla', () => {
    const { w, p, a } = arsenal('uzi', 'smoke');
    const s = w.refuges.find((r) => r.plan.kind === 'armas')!;
    p.x = p.px = s.plan.porch.x;
    p.y = p.py = s.plan.bottom + 90;
    p.dir = 2;
    a.select('uzi');
    run(w, 1);
    a.assign('uzi', 7);
    a.select('smoke');
    w.step([FIRE]);
    expect(a.current).toBe('uzi');
  });
});

describe('dónde se muestra', () => {
  const W = 288;
  it('un panel nunca tapa la caja si hay lugar, nunca se sale de la pantalla y en Cooperativo nunca se enciman', () => {
    for (let width = 640; width <= 1300; width += 33) {
      for (let cx = 60; cx <= width - 60; cx += 7) {
        const [one] = lanesFor(cx, width, true);
        const [two, first] = lanesFor(cx, width, false);
        for (const x of [one, two, first]) {
          expect(x).toBeGreaterThanOrEqual(8);
          expect(x + W).toBeLessThanOrEqual(width - 8);
        }
        expect(first - (two + W)).toBeGreaterThanOrEqual(0);
        if (cx - 24 - W >= 8 || cx + 24 + W <= width - 8) expect(one + W <= cx - 24 || one >= cx + 24).toBe(true);
      }
    }
  });
});
