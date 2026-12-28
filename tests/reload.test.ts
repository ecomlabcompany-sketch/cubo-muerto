/** Recarga de las armas del jugador, del FBI y de los soldados, en los mapas con refugios. */
import { describe, expect, it } from 'vitest';
import { AGENT, BODIES, MAGAZINES, PLAYER, SQUAD_GUNS, WEAPONS } from '../src/config/balance';
import { MILESTONES } from '../src/config/milestones';
import type { ModeId, SquadId, WeaponId } from '../src/config/types';
import { magazineOf, WEAPON_IDS } from '../src/config/weapons';
import { ACTIONS, defaultBindings, Input, RESERVED } from '../src/core/input';
import { readBindings } from '../src/core/storage';
import { addAgent } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import type { Agent, Command, Player } from '../src/entities/entities';
import type { World } from '../src/modes/world';
import { computeStats } from '../src/systems/unlocks';
import { reloadProgress } from '../src/weapons/reload';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const HOLD = cmd({ fire: true });
const PRESS = cmd({ fire: true, firePressed: true });
const R = cmd({ reload: true });

/** Copia independiente de la tabla pedida: cargador, recarga y las mejoras de munición que tiene cada una. */
const TABLE = [
  ['pistol', 12, 1, []], ['uzi', 32, 1.5, []], ['shotgun', 8, 2.5, [16, 32]], ['ak47', 30, 2, [60, 120]], ['m16', 30, 2, [60, 120]],
  ['flamethrower', 100, 3, []], ['rocket', 1, 2, [2, 4]], ['minigun', 200, 4, []], ['rail', 3, 2.5, [6, 12]],
] as const satisfies readonly (readonly [WeaponId, number, number, readonly number[]])[];
const GUNS = TABLE.map(([id]) => id);

/** Partida sin oleadas, con el camino despejado y esa arma en la mano. */
function armed(id: WeaponId, { mode = 'single', map = CITIES[0], all = false }: { mode?: ModeId; map?: (typeof MAPS)[number]; all?: boolean } = {}): { w: World; p: Player } {
  const w = makeWorld({ map, mode });
  if (w.survival) w.survival.breakIn = 1e9;
  for (const o of [...w.terrain.obstacles]) if (w.distanceToPlayers(o.x, o.y) < 500) w.terrain.remove(o);
  if (all) w.unlocks.unlockAll();
  const [p] = w.players;
  p.invulnerable = 1e9;
  p.arsenal.fill(id);
  p.arsenal.select(id);
  return { w, p };
}
/** Ticks en los que sale un disparo. */
function shots(w: World, ticks: number, order: (t: number) => Command): number[] {
  const list: number[] = [];
  for (let t = 0; t < ticks; t++) {
    w.step([order(t)]);
    if (w.drainEvents().some((e) => e.type === 'shoot')) list.push(t);
  }
  return list;
}
const hold = (t: number): Command => (t === 0 ? PRESS : HOLD);
/** La M16 pide un toque por ráfaga: aquí la oprimen sin parar. */
const tap = (t: number): Command => (t % 2 === 0 ? PRESS : cmd({}));

describe('cargadores', () => {
  it.each(TABLE)('%s: %i balas y %f segundos', (id, size, reload, upgraded) => {
    expect(magazineOf(id)).toEqual({ size, reload });
    const sizes = [...new Set(MILESTONES.map((m) => computeStats(id, MILESTONES.filter((o) => o.at <= m.at)).magazine))];
    expect(sizes).toEqual([size, ...upgraded]);
  });

  it('solo las armas de fuego lo tienen', () => {
    expect(Object.keys(MAGAZINES).sort()).toEqual([...GUNS].sort());
    for (const id of WEAPON_IDS) if (!(GUNS as readonly WeaponId[]).includes(id)) expect(computeStats(id, MILESTONES).magazine).toBe(0);
  });

  it.each(TABLE)('%s: vacía el cargador a su cadencia de siempre, recarga sola y sigue si no se deja de disparar', (id, size, reload) => {
    const { w, p } = armed(id);
    const free = armed(id, { map: MAPS[17] });
    const ticks = Math.ceil((size / WEAPONS[id].rate + reload + 1.5) * 60);
    const order = id === 'm16' ? tap : hold;
    const list = shots(w, ticks, order);
    // Hasta vaciarse, tick por tick como en un mapa donde no se recarga.
    expect(list.slice(0, size)).toEqual(shots(free.w, ticks, order).slice(0, size));
    const wait = (list[size] - list[size - 1]) / 60;
    expect(Math.abs(wait - Math.max(reload, 1 / WEAPONS[id].rate))).toBeLessThan(0.04);
    expect(p.arsenal.ammo[id]).toBe(Infinity);
    expect(p.arsenal.current).toBe(id);
  });

  it('con sus mejoras, el cohete y el riel disparan más antes de recargar', () => {
    for (const [id, size] of [['rocket', 4], ['rail', 12]] as const) {
      const { w, p } = armed(id, { all: true });
      let n = 0;
      for (let t = 0; t < 1200 && p.arsenal.reloading[id] <= 0; t++) n += shots(w, 1, () => HOLD).length;
      expect(n).toBe(size);
    }
  });
});

describe('recargar', () => {
  it('con la tecla, si falta alguna bala; con el cargador lleno no hace nada', () => {
    const { w, p } = armed('ak47');
    w.step([R]);
    expect(reloadProgress(p)).toBeNull();
    w.step([PRESS]);
    expect(p.arsenal.rounds!.ak47).toBe(29);
    w.step([R]);
    expect(reloadProgress(p)).toBeGreaterThan(0);
    run(w, 1.9);
    expect(p.arsenal.rounds!.ak47).toBe(29);
    run(w, 0.1);
    expect([p.arsenal.rounds!.ak47, reloadProgress(p)]).toEqual([30, null]);
    expect(w.drainEvents().flatMap((e) => (e.type === 'reload' ? [e.done] : []))).toEqual([false, true]);
  });

  it('mientras recarga no dispara, avisa al apretar y volver a pedirla no la reinicia', () => {
    const { w, p } = armed('ak47');
    w.step([PRESS]);
    w.step([R]);
    w.drainEvents();
    const left = p.arsenal.reloading.ak47;
    expect(shots(w, 60, (t) => (t % 10 === 0 ? { ...PRESS, reload: true } : HOLD))).toEqual([]);
    expect(p.arsenal.reloading.ak47).toBeCloseTo(left - 1);
    w.step([PRESS]);
    expect(w.drainEvents().map((e) => e.type)).toEqual(['denied']);
  });

  it('al cambiar de arma queda en pausa y sigue donde iba; la otra dispara mientras tanto', () => {
    const { w, p } = armed('ak47');
    w.step([PRESS]);
    run(w, 1.2, [R]);
    const left = p.arsenal.reloading.ak47;
    expect(left).toBeGreaterThan(0.7);
    w.step([cmd({ select: 'pistol', key: 0 })]);
    expect(shots(w, 120, hold).length).toBeGreaterThan(4);
    expect(p.arsenal.reloading.ak47).toBe(left);
    w.step([cmd({ select: 'ak47', key: 1 })]);
    expect(p.arsenal.current).toBe('ak47');
    run(w, left - 0.1);
    expect(p.arsenal.rounds!.ak47).toBe(29);
    run(w, 0.1);
    expect(p.arsenal.rounds!.ak47).toBe(30);
  });

  it('cada arma guarda sus balas', () => {
    const { w, p } = armed('uzi');
    shots(w, 40, hold);
    const left = p.arsenal.rounds!.uzi;
    expect(left).toBeLessThan(32);
    p.arsenal.select('pistol');
    run(w, 3);
    p.arsenal.select('uzi');
    expect(p.arsenal.rounds!.uzi).toBe(left);
  });

  it('pedirla corta la ráfaga de la M16, y con menos de tres balas la ráfaga sale corta', () => {
    const { w, p } = armed('m16');
    w.step([PRESS]);
    w.step([R]);
    w.drainEvents();
    expect(shots(w, 30, () => cmd({}))).toEqual([]);
    p.arsenal.load('m16');
    p.arsenal.cooldown.m16 = 0;
    p.arsenal.rounds!.m16 = 2;
    expect(shots(w, 60, hold)).toHaveLength(2);
    expect(p.arsenal.rounds!.m16).toBe(0);
  });

  it('una mejora de munición agranda el cargador desde la siguiente recarga', () => {
    const { w, p } = armed('ak47');
    w.unlocks.advance(17);
    expect(p.arsenal.rounds!.ak47).toBe(30);
    run(w, 2.1, [R]);
    expect(p.arsenal.rounds!.ak47).toBe(60);
  });

  it('la minigun solo frena el paso al disparar, no al recargar', () => {
    const { w, p } = armed('minigun');
    p.arsenal.rounds!.minigun = 0;
    run(w, 0.4, [cmd({ x: 1, fire: true })]);
    expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(PLAYER.speed, 0);
  });

  it('el lanzallamas no echa fuego mientras recarga', () => {
    const { w, p } = armed('flamethrower');
    p.arsenal.rounds!.flamethrower = 0;
    run(w, 1, [HOLD]);
    expect(w.drainEvents().filter((e) => e.type === 'flame')).toEqual([]);
  });

  it('las granadas, las minas y las defensas no se recargan', () => {
    const { w, p } = armed('grenade');
    for (let i = 0; i < 2; i++) {
      w.step([PRESS]);
      run(w, 1, [cmd({ fire: true, reload: true })]);
    }
    const events = w.drainEvents();
    expect(events.some((e) => e.type === 'reload')).toBe(false);
    expect(events.filter((e) => e.type === 'shoot').length).toBe(2);
    expect(reloadProgress(p)).toBeNull();
  });

  it('en Cooperativo cada quien recarga lo suyo', () => {
    const { w, p } = armed('pistol', { mode: 'coop' });
    const [, q] = w.players;
    w.step([PRESS, PRESS]);
    w.step([cmd({}), R]);
    expect([reloadProgress(p), reloadProgress(q) !== null]).toEqual([null, true]);
  });
});

describe('dónde se recarga', () => {
  it('solo en los mapas con refugios, en Un jugador y Cooperativo', () => {
    for (const map of MAPS) {
      for (const mode of ['single', 'coop', 'duel'] as const) {
        const w = makeWorld({ map, mode });
        const reloads = CITIES.includes(map) && mode !== 'duel';
        expect([w.reloads, w.players[0].arsenal.rounds !== null]).toEqual([reloads, reloads]);
      }
    }
  });

  it('en los demás, la tecla no hace nada y se dispara sin parar', () => {
    const { w } = armed('ak47', { map: MAPS[17] });
    const list = shots(w, 600, (t) => ({ ...hold(t), reload: true }));
    expect(list.length).toBeGreaterThanOrEqual(69);
    expect(Math.max(...list.slice(1).map((t, i) => t - list[i]))).toBeLessThan(11);
  });
});

describe('refuerzos', () => {
  /** Uno que cuida su punto frente a un blanco que no se mueve ni muere. */
  function post(squad: SquadId, map = CITIES[0]): { w: World; a: Agent } {
    const { w, p } = armed('pistol', { map });
    const a = addAgent(w, 0, 0, p.x + 40, p.y, 0, squad);
    a.invulnerable = 1e9;
    a.guard = { x: a.x, y: a.y };
    spawnEnemy(w, 'convict', a.x + 130, a.y, 0).health = 1e9;
    return { w, a };
  }
  function agentShots(w: World, seconds: number): number[] {
    const list: number[] = [];
    for (let t = 0; t < seconds * 60; t++) {
      w.step([]);
      if (w.drainEvents().some((e) => e.type === 'agentFire')) list.push(t);
    }
    return list;
  }

  it.each([['fbi', 12, 1], ['army', 30, 2]] as const)('%s: %i balas y %i s de recarga', (squad, size, reload) => {
    const { w } = post(squad);
    const list = agentShots(w, 18);
    const gaps = list.slice(1).map((t, i) => (t - list[i]) / 60);
    const waits = gaps.flatMap((g, i) => (g > 0.7 ? [[i + 1, g] as const] : []));
    expect(waits.length).toBeGreaterThanOrEqual(2);
    waits.forEach(([n, g], i) => {
      expect(n).toBe(size * (i + 1));
      expect(Math.abs(g - reload)).toBeLessThan(0.05);
    });
  });

  it('el Juggernaut no para nunca, aunque pase de 200 balas', () => {
    const { w, a } = post('heavy');
    const list = agentShots(w, 25);
    expect(list.length).toBeGreaterThan(240);
    expect(Math.max(...list.slice(1).map((t, i) => t - list[i]))).toBeLessThanOrEqual(7);
    expect(a.reloading).toBe(0);
    expect(SQUAD_GUNS.heavy.magazine).toBeNull();
  });

  it('en calma completan el cargador, pero no entre un enemigo y el siguiente', () => {
    const { w, a } = post('army');
    agentShots(w, 1.5);
    const { rounds } = a;
    expect(rounds).toBeLessThan(30);
    w.enemies.items[0].dead = true;
    run(w, AGENT.calmReload - 0.1);
    expect([a.rounds, a.reloading]).toEqual([rounds, 0]);
    run(w, 2.4);
    expect([a.rounds, a.reloading]).toEqual([30, 0]);
    run(w, 5);
    expect(a.reloading).toBe(0);
  });

  it('en los mapas sin refugios siguen sin recargar', () => {
    const { w } = post('fbi', MAPS[17]);
    const list = agentShots(w, 12);
    expect(Math.max(...list.slice(1).map((t, i) => t - list[i]))).toBeLessThanOrEqual(21);
    expect(BODIES.fbi.maxHealth).toBe(100);
  });
});

describe('tecla de recargar', () => {
  it('Mayús derecha y R: en Un jugador valen las dos y en Cooperativo cada quien tiene la suya', () => {
    const input = new Input(defaultBindings());
    for (const [code, one, two] of [['ShiftRight', true, false], ['KeyR', false, true]] as const) {
      input.down(code);
      expect(input.read(1)[0].reload).toBe(true);
      expect(input.read(1)[0].reload).toBe(false);
      input.up(code);
      input.down(code);
      expect(input.read(2).map((c) => c.reload)).toEqual([one, two]);
      input.up(code);
    }
  });

  it('los controles guardados antes de que existiera se conservan, con una tecla libre para recargar', () => {
    const old = defaultBindings().map(({ reload, ...rest }) => (reload ? rest : rest)) as Record<string, string>[];
    expect(readBindings(old)).toEqual(defaultBindings());
    old[0].fire = 'KeyR';
    old[1].next = 'ShiftRight';
    const read = readBindings(old);
    expect([read[0].fire, read[1].next]).toEqual(['KeyR', 'ShiftRight']);
    const codes = read.flatMap((b) => ACTIONS.map(({ id }) => b[id]));
    expect(new Set(codes).size).toBe(ACTIONS.length * 2);
    for (const c of codes) expect(c in RESERVED).toBe(false);
    // Uno la trae y el otro no: la que ya estaba manda.
    const half = [{ ...old[0], fire: 'Slash', reload: 'KeyT' }, { ...old[1], next: 'KeyE' }];
    expect(readBindings(half).map((b) => b.reload)).toEqual(['KeyT', 'KeyR']);
  });
});
