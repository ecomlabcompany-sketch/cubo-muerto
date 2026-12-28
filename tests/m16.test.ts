/** La M16 del jugador: una ráfaga de tres por toque, con las balas de la AK-47 y menos por segundo. */
import { describe, expect, it } from 'vitest';
import { BURST, CELL, PLAYER, PRICES, SQUAD_GUNS, WEAPONS } from '../src/config/balance';
import { MILESTONES } from '../src/config/milestones';
import { inDuel } from '../src/config/weapons';
import { SOUND_IDS } from '../src/core/synth';
import { spawnEnemy } from '../src/entities/enemies';
import type { Command } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { character, STANDING } from '../src/render/figures';
import { computeStats, Unlocks } from '../src/systems/unlocks';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const OPEN = MAPS.find((m) => m.id === 'tierra-de-nadie')!;
const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });
const at = (n: number) => MILESTONES.filter((m) => m.at <= n);

function armed(): World {
  const w = makeWorld({ map: OPEN });
  w.survival!.breakIn = 1e9;
  w.players[0].arsenal.fill('m16');
  w.players[0].arsenal.select('m16');
  return w;
}
/** En qué ticks salió una bala, con esas órdenes. */
function shots(w: World, ticks: number, order: (t: number) => Command): number[] {
  const list: number[] = [];
  for (let t = 0; t < ticks; t++) {
    w.step([order(t)]);
    if (w.drainEvents().some((e) => e.type === 'shoot' && e.weapon === 'm16')) list.push(t);
  }
  return list;
}

describe('números', () => {
  it('cada bala pega y llega como la de la AK-47, salen cerca de 20 % menos por segundo y cuesta 2.000', () => {
    const { rate, ...rest } = WEAPONS.ak47;
    expect(WEAPONS.m16).toEqual({ ...rest, rate: 5.5 });
    expect(WEAPONS.m16.range).toBe(8.5 * CELL);
    expect(1 - WEAPONS.m16.rate / rate).toBeCloseTo(0.21, 2);
    expect([PRICES.m16, PRICES.ak47]).toEqual([2000, 2500]);
    expect(BURST).toMatchObject({ shots: 3, gap: 0.066 });
  });

  it('la de los soldados sigue igual: alcance de AK-47 y sin mejoras', () => {
    expect(SQUAD_GUNS.army).toMatchObject({ stats: WEAPONS.ak47, trace: 'ak47', spread: 5, burst: 3, gap: 0.066, length: 31, side: 3 });
  });

  it('hereda cada mejora de la AK-47 sobre sus propios números', () => {
    const s = (n: number) => computeStats('m16', at(n));
    expect(s(12).rate).toBe(5.5);
    expect(s(13).rate).toBeCloseTo(5.5 * 2.25);
    expect(s(23).range).toBeCloseTo(8.5 * 1.5 * CELL);
    expect(s(48).damage).toBe(48);
    expect(s(61).range).toBe(Infinity);
    expect(s(90).damage).toBe(96);
    const u = new Unlocks();
    u.advance(48);
    expect(u.stats.m16).toEqual(computeStats('m16', at(48)));
  });

  it('no la da la racha ni existe en Duelo', () => {
    expect(MILESTONES.some((m) => m.weapon === 'm16')).toBe(false);
    expect(inDuel('m16')).toBe(false);
  });
});

describe('ráfagas', () => {
  it('un toque dispara tres balas seguidas, aunque se suelte el botón', () => {
    expect(shots(armed(), 60, (t) => (t === 0 ? PRESS : cmd({})))).toEqual([0, 4, 8]);
  });

  it('manteniendo el botón no sale otra, tampoco con fuego rápido; al soltar y volver a oprimir, sí', () => {
    for (const streak of [1, 13]) {
      const w = armed();
      w.unlocks.advance(streak);
      expect(shots(w, 300, (t) => (t === 0 ? PRESS : HOLD))).toEqual([0, 4, 8]);
      expect(shots(w, 60, (t) => (t === 0 ? cmd({}) : t === 1 ? PRESS : HOLD))).toEqual([1, 5, 9]);
    }
  });

  it('tocando sin parar salen las ráfagas a su ritmo, siempre separadas', () => {
    for (const [streak, count, pause] of [[1, 55, 20], [13, 124, 5]]) {
      const w = armed();
      w.unlocks.advance(streak);
      const list = shots(w, 600, (t) => (t % 10 === 0 ? PRESS : t % 10 < 5 ? HOLD : cmd({})));
      expect(Math.abs(list.length - count)).toBeLessThanOrEqual(4);
      const gaps = list.slice(1).map((t, i) => t - list[i]);
      expect(gaps.slice(0, 5)).toEqual([4, 4, expect.any(Number), 4, 4]);
      expect(gaps.every((gap, i) => (i % 3 === 2 ? gap > pause : gap <= 5))).toBe(true);
    }
  });

  it('un toque un poco adelantado espera su turno, y uno muy adelantado no cuenta', () => {
    // La siguiente puede salir a los 0,55 s: en el tick 32.
    expect(shots(armed(), 90, (t) => (t === 0 || t === 22 ? PRESS : cmd({}))).slice(3)).toEqual([32, 36, 40]);
    expect(shots(armed(), 90, (t) => (t === 0 || t === 12 ? PRESS : cmd({})))).toEqual([0, 4, 8]);
  });

  it('el toque en espera se olvida al cambiar de arma', () => {
    const w = armed();
    const order = (t: number): Command => (t === 0 || t === 22 ? PRESS : t === 24 ? cmd({ select: 'pistol' }) : t === 26 ? cmd({ select: 'm16' }) : cmd({}));
    expect(shots(w, 90, order)).toEqual([0, 4, 8]);
  });

  it('en Cooperativo cada quien suelta las suyas', () => {
    const w = makeWorld({ map: OPEN, mode: 'coop' });
    w.survival!.breakIn = 1e9;
    for (const { arsenal } of w.players) {
      arsenal.fill('m16');
      arsenal.select('m16');
    }
    const count = [0, 0];
    for (let t = 0; t < 120; t++) {
      w.step([t === 0 ? PRESS : HOLD, t === 0 || t === 60 ? PRESS : cmd({})]);
      for (const e of w.drainEvents()) if (e.type === 'shoot') count[e.player]++;
    }
    expect(count).toEqual([3, 6]);
  });

  it('cambiar de arma corta la ráfaga y no la retoma al volver', () => {
    const w = armed();
    expect(shots(w, 2, (t) => (t === 0 ? PRESS : cmd({ select: 'pistol' })))).toEqual([0]);
    expect(shots(w, 30, (t) => (t === 3 ? cmd({ select: 'm16' }) : cmd({})))).toEqual([]);
  });

  it('camina a su velocidad de siempre mientras dispara', () => {
    const w = armed();
    const [p] = w.players;
    run(w, 0.3, [cmd({ x: -1, fire: true })]);
    const { x } = p;
    run(w, 0.5, [cmd({ x: -1, fire: true })]);
    expect((x - p.x) * 2).toBeCloseTo(PLAYER.speed, 0);
  });
});

it('llega igual de lejos que la AK-47, y el trazo sale de la punta del cañón', () => {
  for (const [id, cells, hits] of [['ak47', 8, true], ['m16', 8, true], ['ak47', 9.6, false], ['m16', 9.6, false]] as const) {
    const w = armed();
    const [p] = w.players;
    p.arsenal.fill(id);
    p.arsenal.select(id);
    p.dir = 0;
    w.unlocks.stats[id].spread = 0;
    const e = spawnEnemy(w, 'convict', p.x + cells * CELL, p.y, 0);
    const { health } = e;
    w.step([PRESS]);
    expect(e.health < health).toBe(hits);
    const trace = w.drainEvents().find((v) => v.type === 'trace');
    if (trace?.type === 'trace' && id === 'm16') expect(trace.x0 - p.x).toBeCloseTo(31);
  }
});

it('se dibuja con el mismo fusil de los soldados y tiene su propio sonido', () => {
  const look = (id: 'm16' | 'ak47') => JSON.stringify(character('beto', id, STANDING));
  expect(look('m16')).not.toBe(look('ak47'));
  expect(SOUND_IDS).toContain('carbine');
});
