/** Las botellas de gaseosa de la caja de apoyo aéreo: comprarlas, beberlas, correr y la vida ×3. */
import { describe, expect, it } from 'vitest';
import { CRATE, PLAYER, SODA, SODA_PRICES } from '../src/config/balance';
import type { ModeId, SodaId } from '../src/config/types';
import { SODA_INFO, SODAS } from '../src/config/weapons';
import { defaultBindings, Input } from '../src/core/input';
import type { Command, Player } from '../src/entities/entities';
import { hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { sipAt, sipping, soda } from '../src/render/sodas';
import { GOODS } from '../src/systems/shop';
import { healthOf } from '../src/systems/sodas';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const PRESS = cmd({ fire: true, firePressed: true });
const RIGHT = cmd({ x: 1 });
const DASH = cmd({ x: 1, dash: true });

function city(mode: ModeId = 'single', map = CITIES[0]): World {
  const w = makeWorld({ map, mode });
  w.survival!.breakIn = 1e9;
  for (const o of [...w.terrain.obstacles]) if (w.distanceToPlayers(o.x, o.y) < 400) w.terrain.remove(o);
  for (const p of w.players) p.invulnerable = 0;
  return w;
}
const step = (w: World, c: Command, index = 0): void => w.step(w.players.map((_, i) => (i === index ? c : cmd({}))));

/** Abre la caja de apoyo y deja señalada una botella. */
function visit(w: World, id: SodaId, money: number, index = 0): Player {
  const p = w.players[index];
  const { chest } = w.refuges.find((r) => r.plan.kind === 'apoyo')!.plan;
  p.x = p.px = chest.x;
  p.y = p.py = chest.y + PLAYER.radius + 1;
  p.dir = 6;
  p.money = money;
  step(w, PRESS, index);
  w.step([]);
  expect(p.counter?.chest).toBe('apoyo');
  p.counter!.at = GOODS.apoyo.indexOf(id as never);
  return p;
}
/** La compra y se la bebe. */
function buy(w: World, id: SodaId, index = 0): Player {
  const p = visit(w, id, 10_000, index);
  step(w, PRESS, index);
  run(w, SODA.drink + 0.05);
  expect(p.sodas.has(id)).toBe(true);
  return p;
}
/** Un pasillo despejado a la derecha del punto de partida. */
function outside(w: World, p: Player): void {
  const spawn = w.map.spawns[p.index];
  p.x = p.px = spawn.x;
  p.y = p.py = spawn.y;
  p.vx = p.vy = 0;
}
const speed = (p: Player): number => Math.hypot(p.x - p.px, p.y - p.py) * 60;

describe('comprar una botella', () => {
  it('cuestan lo pedido y van en la caja de apoyo', () => {
    expect(SODA_PRICES).toEqual({ runSoda: 2000, lifeSoda: 2500, reviveSoda: 3000 });
    expect(GOODS.apoyo.slice(-3)).toEqual(['runSoda', 'lifeSoda', 'reviveSoda']);
    expect(Object.keys(SODA_INFO)).toEqual(['runSoda', 'lifeSoda', 'reviveSoda']);
    for (const kind of ['armas', 'explosivos'] as const) expect(GOODS[kind].some((id) => id in SODA_INFO)).toBe(false);
  });

  it.each(CITIES.flatMap((m) => SODAS.map((id) => [m.name, id, m] as const)))('%s, %s: se cierra la caja y se bebe en 1 segundo, quieto y sin disparar', (_name, id, map) => {
    const w = city('single', map);
    const p = visit(w, id, SODA_PRICES[id] + 5);
    const { x, y } = p;
    w.drainEvents();
    step(w, PRESS);
    expect([p.money, p.counter, p.drinking?.id, p.sodas.size, p.dir]).toEqual([5, null, id, 0, 2]);
    const all = cmd({ x: -1, y: 1, fire: true, firePressed: true, dash: true, cycle: 1, key: 0 });
    for (let i = 0; i < 59; i++) step(w, all);
    expect(p.drinking).not.toBeNull();
    step(w, cmd({}));
    expect([p.drinking, p.sodas.has(id), p.x, p.y]).toEqual([null, true, x, y]);
    const events = w.drainEvents();
    expect(events.filter((e) => e.type === 'shoot')).toHaveLength(0);
    expect(events.flatMap((e) => (e.type === 'drink' ? [e.done] : []))).toEqual([false, true]);
  });

  it('el botón con que la compró no dispara al terminar hasta que lo suelte', () => {
    const w = city();
    const p = visit(w, 'runSoda', 2000);
    p.arsenal.fill('uzi');
    p.arsenal.select('uzi');
    w.drainEvents();
    step(w, PRESS);
    for (let i = 0; i < 90; i++) step(w, cmd({ fire: true }));
    expect(w.drainEvents().some((e) => e.type === 'shoot')).toBe(false);
    w.step([]);
    step(w, PRESS);
    expect(w.drainEvents().some((e) => e.type === 'shoot')).toBe(true);
  });

  it('sin dinero no se vende, y de las de correr y vida ×3 solo se puede tener una', () => {
    const w = city();
    let p = visit(w, 'lifeSoda', 2499);
    step(w, PRESS);
    expect([p.money, p.drinking, p.counter !== null]).toEqual([2499, null, true]);
    p.counter = null;
    p = buy(w, 'lifeSoda');
    visit(w, 'lifeSoda', 9000);
    w.drainEvents();
    step(w, PRESS);
    expect([p.money, p.drinking]).toEqual([9000, null]);
    expect(w.drainEvents().some((e) => e.type === 'denied')).toBe(true);
    step(w, cmd({ key: 3 }));
    expect(p.arsenal.keys!.filter((k) => k !== null)).toEqual(['pistol']);
  });

  it('en Cooperativo cada quien paga y disfruta la suya', () => {
    const w = city('coop');
    const p = buy(w, 'lifeSoda', 1);
    expect(w.players.map((q) => [q.health, q.sodas.size])).toEqual([[100, 0], [300, 1]]);
    expect(p.money).toBe(7500);
  });

  it('si muere a medio trago la pierde, y al morir se pierden todas', () => {
    const w = city('coop');
    const p = buy(w, 'runSoda');
    visit(w, 'lifeSoda', 2500);
    step(w, PRESS);
    run(w, 0.5);
    hurtPlayer(w, p, 1000, { owner: -1, kind: 'enemy' });
    expect([p.alive, p.drinking, p.sodas.size, p.running]).toEqual([false, null, 0, false]);
    expect(healthOf(p)).toBe(PLAYER.maxHealth);
  });
});

describe('vida ×3', () => {
  it('pasa de 100 a 300 y queda llena, aunque estuviera herido', () => {
    const w = city();
    w.players[0].health = 12;
    expect(buy(w, 'lifeSoda').health).toBe(300);
  });

  it('las cajas sueltas curan lo mismo de siempre, ahora hasta 300', () => {
    const w = city();
    const p = buy(w, 'lifeSoda');
    const open = (health: number): number => {
      p.health = health;
      w.crates.push({ x: p.x, y: p.y, active: true, timer: 0, permanent: false, born: 0 });
      w.step([]);
      return p.health;
    };
    expect([open(100), open(290)]).toEqual([100 + CRATE.heal, 300]);
    p.sodas.clear();
    expect(open(90)).toBe(100);
  });
});

describe('correr', () => {
  it('sin la botella, el doble toque no cambia nada', () => {
    const w = city();
    const [p] = w.players;
    outside(w, p);
    step(w, DASH);
    for (let i = 0; i < 20; i++) step(w, RIGHT);
    expect(p.running).toBe(false);
    expect(speed(p)).toBeCloseTo(PLAYER.speed, 3);
  });

  it('con ella, un 50 % más rápido: 25 % menos que el doble de antes, en recto y en diagonal, todo el tiempo que la mantenga', () => {
    const w = city();
    const p = buy(w, 'runSoda');
    outside(w, p);
    step(w, DASH);
    for (let i = 0; i < 20; i++) step(w, RIGHT);
    expect(speed(p)).toBeCloseTo(PLAYER.speed * 1.5, 3);
    outside(w, p);
    for (let i = 0; i < 25; i++) step(w, cmd({ x: 1, y: -1 }));
    expect(speed(p)).toBeCloseTo(PLAYER.speed * 1.5, 3);
    for (let i = 0; i < 60 * 60; i++) {
      outside(w, p);
      step(w, RIGHT);
    }
    expect(p.running).toBe(true);
  });

  it('un solo toque camina; puede girar sin parar, y al soltar todo deja de correr', () => {
    const w = city();
    const p = buy(w, 'runSoda');
    outside(w, p);
    for (let i = 0; i < 20; i++) step(w, RIGHT);
    expect(p.running).toBe(false);
    step(w, DASH);
    for (let i = 0; i < 4; i++) step(w, cmd({}));
    step(w, cmd({ y: 1 }));
    expect(p.running).toBe(true);
    for (let i = 0; i < 8; i++) step(w, cmd({}));
    step(w, RIGHT);
    expect(p.running).toBe(false);
  });

  it('disparar lo frena y dispara; para volver a correr hay que tocar dos veces otra vez', () => {
    const w = city();
    const p = buy(w, 'runSoda');
    outside(w, p);
    step(w, DASH);
    for (let i = 0; i < 10; i++) step(w, RIGHT);
    w.drainEvents();
    step(w, cmd({ x: 1, fire: true, firePressed: true }));
    expect(p.running).toBe(false);
    expect(w.drainEvents().some((e) => e.type === 'shoot')).toBe(true);
    for (let i = 0; i < 20; i++) step(w, RIGHT);
    expect([p.running, Math.round(speed(p))]).toEqual([false, PLAYER.speed]);
    step(w, cmd({ x: 1, dash: true, fire: true }));
    expect(p.running).toBe(false);
  });

  it('corriendo no atraviesa muros ni puertas cerradas', () => {
    const w = city();
    const p = buy(w, 'runSoda');
    const { plan } = w.refuges.find((r) => r.plan.kind === 'apoyo')!;
    for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, 1], [-1, 1]] as const) {
      p.x = p.px = plan.hall.x;
      p.y = p.py = plan.hall.y;
      step(w, cmd({ x, y, dash: true }));
      for (let i = 0; i < 120; i++) step(w, cmd({ x, y }));
      expect(p.running).toBe(true);
      expect(p.x > plan.left && p.x < plan.right && p.y > plan.top && p.y < plan.bottom).toBe(true);
    }
  });
});

describe('el doble toque', () => {
  const tap = (input: Input, code: string, at: number): void => {
    input.down(code, false, at);
    input.up(code);
  };
  it('cuenta con la misma tecla y a tiempo, por reloj, sin importar la velocidad del juego', () => {
    const dash = (codes: readonly (readonly [string, number])[]): boolean => {
      const input = new Input(defaultBindings());
      let last = false;
      for (const [code, at] of codes) {
        tap(input, code, at);
        [{ dash: last }] = input.read(1);
      }
      return last;
    };
    expect(dash([['ArrowRight', 0], ['ArrowRight', 200]])).toBe(true);
    expect(dash([['KeyD', 0], ['KeyD', 300]])).toBe(true);
    expect(dash([['ArrowRight', 0], ['ArrowRight', 350]])).toBe(false);
    expect(dash([['ArrowRight', 0], ['ArrowUp', 100], ['ArrowRight', 200]])).toBe(false);
    expect(dash([['ArrowRight', 0], ['ArrowLeft', 100]])).toBe(false);
    expect(dash([['Slash', 0], ['Slash', 100]])).toBe(false);
  });

  it('en Cooperativo es de quien tocó, y mantenerla apretada no cuenta como otro toque', () => {
    const input = new Input(defaultBindings());
    tap(input, 'KeyA', 0);
    input.down('KeyA', false, 100);
    expect(input.read(2).map((c) => c.dash)).toEqual([false, true]);
    input.down('KeyA', false, 150);
    expect(input.read(2).map((c) => c.dash)).toEqual([false, false]);
  });
});

describe('el dibujo', () => {
  it('las tres existen, y al beber la botella llega a la boca y vuelve', () => {
    for (const id of ['runSoda', 'lifeSoda', 'reviveSoda'] as const) expect(soda(id).length).toBeGreaterThan(soda(id, true).length);
    const moments = Array.from({ length: 61 }, (_, i) => sipAt(i / 60));
    expect([moments[0], Math.max(...moments), moments[60]]).toEqual([0, 4, 0]);
    expect(sipping('runSoda', 3, 8).hand[2]).toBeGreaterThan(sipping('runSoda', 0, 8).hand[2] + 5);
  });
});
