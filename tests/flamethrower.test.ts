import { describe, expect, it } from 'vitest';
import { BARREL, CELL, DEVIL, FLAME, WEAPONS, ZOMBIE } from '../src/config/balance';
import type { ModeId } from '../src/config/types';
import { spawnEnemy } from '../src/entities/enemies';
import type { Enemy, Player } from '../src/entities/entities';
import type { GameEvent } from '../src/entities/events';
import type { World } from '../src/modes/world';
import { spotAt } from '../src/world/map';
import { cmd, makeWorld, run } from './helpers';

const HOLD = cmd({ fire: true });
const PRESS = cmd({ fire: true, firePressed: true });
const FIRE = WEAPONS.flamethrower;
/** Segundos entre dos pulsos de calor. */
const PULSE = 1 / FIRE.rate;

/** Sala sin oleadas, con el jugador 1 mirando a la derecha y el lanzallamas en la mano. El jugador 2 queda lejos. */
function arena(mode: ModeId = 'single', allUpgrades = false): { w: World; p: Player } {
  const w = makeWorld({ mode });
  if (w.survival) w.survival.breakIn = 1e9;
  if (allUpgrades) w.unlocks.unlockAll();
  for (const p of w.players) p.invulnerable = 0;
  if (w.players[1]) place(w.players[1], 13, 9);
  const p = w.players[0];
  place(p, 3, 5);
  p.dir = 0;
  p.arsenal.fill('flamethrower');
  p.arsenal.select('flamethrower');
  return { w, p };
}

function place(p: Player, cx: number, cy: number): void {
  p.x = p.px = (cx + 0.5) * CELL;
  p.y = p.py = (cy + 0.5) * CELL;
}

/** Zombie quieto a cierta distancia del jugador. */
const zombie = (w: World, p: Player, dx: number, dy = 0): Enemy => spawnEnemy(w, 'zombie', p.x + dx, p.y + dy, 0);
const of = <T extends GameEvent['type']>(w: World, type: T): Extract<GameEvent, { type: T }>[] =>
  w.events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe('lanzallamas: el chorro', () => {
  it('quema a todos los del abanico a la vez, hasta 4 casillas, sin que unos cubran a otros', () => {
    const { w, p } = arena();
    const line = [1, 2, 3, 4].map((cells) => zombie(w, p, cells * CELL));
    w.step([PRESS]);
    for (const e of line) expect(e.health).toBeLessThan(ZOMBIE.health);
  });

  it('no alcanza más lejos, ni a los lados, ni atrás', () => {
    const { w, p } = arena();
    const safe = [zombie(w, p, 4 * CELL + 20), zombie(w, p, 0, 60), zombie(w, p, 0, -60), zombie(w, p, -40), zombie(w, p, 70, 70)];
    run(w, 1, [HOLD]);
    for (const e of safe) expect([e.health, e.burn]).toEqual([ZOMBIE.health, 0]);
  });

  it('atraviesa las barricadas sin dañarlas', () => {
    const { w, p } = arena();
    const shield = w.terrain.add('barricade', 5, 5, WEAPONS.barricade.health, 0, 0);
    const hidden = zombie(w, p, 3 * CELL);
    run(w, PULSE * 2, [HOLD]);
    expect(hidden.health).toBeLessThan(ZOMBIE.health);
    expect(shield.health).toBe(WEAPONS.barricade.health);
  });

  it('avisa hasta dónde llega: el dibujo atraviesa las barricadas, pero no un auto', () => {
    const { w, p } = arena();
    w.step([PRESS]);
    expect(Math.max(...of(w, 'flame')[0].reach)).toBeCloseTo(4 * CELL);
    w.terrain.add('barricade', 5, 5, WEAPONS.barricade.health, 0, 0);
    w.events = [];
    w.step([HOLD]);
    expect(Math.max(...of(w, 'flame')[0].reach)).toBeCloseTo(4 * CELL);
    w.terrain.remove(w.terrain.obstacleAt(5, 5)!);
    w.terrain.park({ kind: 'auto', dir: 0, cells: [spotAt(5, 5), spotAt(6, 5)] });
    w.events = [];
    w.step([HOLD]);
    const [flame] = of(w, 'flame');
    expect(flame.reach[flame.reach.length >> 1]).toBeCloseTo(5 * CELL - p.x);
  });

  it('sale sin parar mientras se mantiene el botón y se corta al soltarlo', () => {
    const { w } = arena();
    w.step([PRESS]);
    run(w, 5, [HOLD]);
    const seen = of(w, 'flame');
    expect(seen).toHaveLength(301);
    expect(seen.filter((e) => e.start)).toHaveLength(1);
    expect(w.players[0].arsenal.ammo.flamethrower).toBe(Infinity);
    w.events = [];
    run(w, 1);
    expect(of(w, 'flame')).toHaveLength(0);
  });

  it('hace estallar los barriles que alcanza', () => {
    const { w } = arena();
    w.terrain.add('barrel', 6, 5, BARREL.meleeHealth, -1, 0);
    w.step([PRESS]);
    run(w, 0.3);
    expect(of(w, 'explosion')).toHaveLength(1);
    expect(w.players[0].health).toBe(100);
  });
});

describe('lanzallamas: seguir ardiendo', () => {
  it('quien recibe el fuego sigue ardiendo al soltar el botón y cae carbonizado', () => {
    const { w, p } = arena();
    const e = zombie(w, p, 90);
    run(w, PULSE * 2, [HOLD]);
    expect(e.dead).toBe(false);
    expect(e.burn).toBeGreaterThan(2);
    run(w, FIRE.burn);
    expect(w.kills).toBe(1);
    expect(of(w, 'enemyDied')[0]).toMatchObject({ kind: 'zombie', burnt: true, blown: false });
  });

  it('sus bajas suben el combo y el puntaje como las de cualquier arma', () => {
    const { w, p } = arena();
    for (const dx of [60, 90, 120]) zombie(w, p, dx);
    run(w, 1, [HOLD]);
    expect(w.kills).toBe(3);
    expect(w.combo.best).toBe(4);
    expect(w.score).toBe(100 * (1 + 2 + 3));
  });

  it('se apaga a los 2,5 segundos y la mejora lo hace durar el doble', () => {
    for (const [allUpgrades, seconds] of [[false, 2.5], [true, 5]] as const) {
      const { w, p } = arena('single', allUpgrades);
      const e = zombie(w, p, 90);
      e.health = 1e6;
      w.step([PRESS]);
      run(w, seconds - 0.1);
      expect(e.burn).toBeGreaterThan(0);
      run(w, 0.2);
      expect(e.burn).toBeLessThanOrEqual(0);
      const after = e.health;
      run(w, 1);
      expect(e.health).toBe(after);
    }
  });

  it('un zombie nuevo nunca nace ardiendo, aunque ocupe el lugar de uno quemado', () => {
    const { w, p } = arena();
    const first = zombie(w, p, 90);
    run(w, 1, [HOLD]);
    run(w, 0.1);
    const next = zombie(w, p, 0, -120);
    expect(next).toBe(first);
    expect(next.burn).toBe(0);
    run(w, 1);
    expect(next.health).toBe(ZOMBIE.health);
  });
});

describe('lanzallamas: diablos', () => {
  it('reciben la mitad y no quedan ardiendo', () => {
    const { w, p } = arena();
    w.invulnerable = true;
    const devil = spawnEnemy(w, 'devil', p.x + 100, p.y, 0);
    w.step([PRESS]);
    expect(devil.health).toBeCloseTo(DEVIL.health - FIRE.damage * FLAME.devilFactor);
    expect(devil.burn).toBe(0);
    const { health } = devil;
    run(w, 1);
    expect(devil.health).toBe(health);
  });

  it('no los aturde: pueden seguir lanzando fuego mientras se queman', () => {
    const { w, p } = arena();
    w.invulnerable = true;
    const devil = spawnEnemy(w, 'devil', p.x + 110, p.y, 0);
    devil.health = 1e6;
    run(w, 4, [HOLD]);
    expect(devil.stun).toBe(0);
    expect(of(w, 'fireball').length).toBeGreaterThan(0);
  });
});

describe('lanzallamas: jugadores', () => {
  it('no hiere a quien lo usa ni a su compañero, ni con todas las mejoras', () => {
    for (const mode of ['single', 'coop', 'duel'] as const) {
      const { w, p } = arena(mode, true);
      place(p, 1, 5);
      p.dir = 4;
      run(w, 2, [HOLD]);
      expect(p.health).toBe(100);
    }
    const { w, p } = arena('coop', true);
    place(w.players[1], 5, 5);
    run(w, 2, [HOLD]);
    expect([p.health, w.players[1].health, w.players[1].burn]).toEqual([100, 100, 0]);
  });

  it('en Duelo un toque breve no mata: el rival recibe daño reducido y se apaga en un segundo', () => {
    const { w } = arena('duel');
    const rival = w.players[1];
    place(rival, 6, 5);
    run(w, 0.2, [HOLD]);
    expect(rival.health).toBeLessThan(100);
    expect(rival.burn).toBeGreaterThan(0);
    place(rival, 6, 9);
    run(w, FLAME.rivalBurn + 0.1);
    expect(rival.burn).toBe(0);
    expect(rival.health).toBeGreaterThan(40);
    const { health } = rival;
    run(w, 1);
    expect(rival.health).toBe(health);
  });

  it('en Duelo la baja cuenta para quien prendió el fuego y se reaparece sin arder', () => {
    const { w, p } = arena('duel');
    const rival = w.players[1];
    place(rival, 6, 5);
    for (let t = 0; t < 60 * 4 && rival.alive; t++) w.step([HOLD]);
    expect(rival.alive).toBe(false);
    expect([p.kills, rival.kills]).toEqual([1, 0]);
    run(w, 2.1);
    expect([rival.alive, rival.burn, rival.health]).toEqual([true, 0, 100]);
  });

  it('en Duelo no quema a quien acaba de aparecer', () => {
    const { w } = arena('duel');
    const rival = w.players[1];
    place(rival, 6, 5);
    rival.invulnerable = 1;
    run(w, 0.9, [HOLD]);
    expect([rival.health, rival.burn]).toEqual([100, 0]);
  });
});

describe('AK-47', () => {
  it('es más poderosa que la UZI: más daño por segundo, más alcance y más puntería', () => {
    const { ak47: ak, uzi: UZI } = WEAPONS;
    expect(ak.damage * ak.rate).toBeGreaterThan(UZI.damage * UZI.rate * 1.25);
    expect(ak.range).toBeGreaterThan(UZI.range);
    expect(ak.spread).toBeLessThan(UZI.spread);
    // Balas para derribar a un zombie, sin mejoras.
    expect(Math.ceil(ZOMBIE.health / ak.damage)).toBeLessThan(Math.ceil(ZOMBIE.health / UZI.damage));
  });

  it('la bala sale del centro aunque el trazo empiece en la punta del cañón', () => {
    const { w, p } = arena();
    p.arsenal.fill('ak47');
    p.arsenal.select('ak47');
    const e = zombie(w, p, 100);
    w.step([PRESS]);
    expect(e.health).toBe(ZOMBIE.health - WEAPONS.ak47.damage);
    const [trace] = of(w, 'trace');
    expect(trace.x0).toBeGreaterThan(p.x + 25);
    expect(trace.y0).toBeGreaterThan(p.y + 1);
  });
});
