/** La botella de revivir: volver a los tres segundos, lo que se pierde, lo que queda y los refuerzos que cuidan el sitio. */
import { describe, expect, it } from 'vitest';
import { AGENT, CELL, PLAYER, SODA, SODA_PRICES } from '../src/config/balance';
import type { ModeId, SquadId } from '../src/config/types';
import { WEAPON_IDS } from '../src/config/weapons';
import { addAgent } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import type { Agent, Player } from '../src/entities/entities';
import { hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { GOODS } from '../src/systems/shop';
import { grantMilestones } from '../src/systems/rewards';
import { gain, healthOf } from '../src/systems/sodas';
import { SmoothFocus } from '../src/render/camera';
import { MAPS } from '../src/world/maps';
import { refugeAt } from '../src/world/refuges';
import { isFree } from '../src/world/terrain';
import { cmd, makeWorld, run } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const PRESS = cmd({ fire: true, firePressed: true });

/** Partida en una ciudad, sin oleadas ni nada que estorbe cerca del inicio. */
function city(mode: ModeId = 'single', map = CITIES[0], seed = 1): World {
  const w = makeWorld({ map, mode, seed });
  w.survival!.breakIn = 1e9;
  for (const o of [...w.terrain.obstacles]) if (w.distanceToPlayers(o.x, o.y) < 400) w.terrain.remove(o);
  for (const p of w.players) p.invulnerable = 0;
  return w;
}
function kill(w: World, p: Player): void {
  p.invulnerable = 0;
  hurtPlayer(w, p, 1e4, { owner: -1, kind: 'enemy' });
  expect(p.alive).toBe(false);
}
const bless = (p: Player): Player => (gain(p, 'reviveSoda'), p);
const armory = (w: World): number => w.refuges.findIndex((r) => r.plan.kind === 'armas');
const inArmory = (w: World, p: Player): boolean => refugeAt(w.map, p.x, p.y) === armory(w);
const away = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
const mate = (w: World, x: number, y: number, squad: SquadId = 'fbi', owner = 0, person = 0): Agent =>
  Object.assign(addAgent(w, person, owner, x, y, 0, squad), { invulnerable: 0 });
/** Tres del FBI y el Juggernaut alrededor de un jugador, ya en sus puestos. */
function escort(w: World, p: Player): Agent[] {
  const team = [0, 1, 2].map((i) => mate(w, p.x + (i - 1) * 40, p.y + 45, 'fbi', p.index, i));
  team.push(mate(w, p.x, p.y - 50, 'heavy', p.index));
  run(w, 2);
  return team;
}
const order = (w: World, squad: SquadId): void => w.step([cmd({ order: squad })]);

describe('comprarla', () => {
  it('cuesta 3.000 y se vende con las otras dos, en la caja de apoyo aéreo', () => {
    expect(SODA_PRICES.reviveSoda).toBe(3000);
    expect(GOODS.apoyo.slice(-3)).toEqual(['runSoda', 'lifeSoda', 'reviveSoda']);
    expect(SODA.revive).toBe(3);
  });

  it('se compra, se bebe y sirve; después de usarla se puede volver a comprar, las veces que quiera', () => {
    const w = city();
    const [p] = w.players;
    const { chest } = w.refuges.find((r) => r.plan.kind === 'apoyo')!.plan;
    p.money = 9000;
    for (const left of [6000, 3000, 0]) {
      p.x = p.px = chest.x;
      p.y = p.py = chest.y + PLAYER.radius + 1;
      p.dir = 6;
      w.step([PRESS]);
      w.step([]);
      p.counter!.at = GOODS.apoyo.indexOf('reviveSoda');
      w.step([PRESS]);
      run(w, SODA.drink + 0.05);
      expect([p.money, p.sodas.has('reviveSoda')]).toEqual([left, true]);
      kill(w, p);
      expect(p.sodas.size).toBe(0);
      run(w, 3.1);
      expect([p.alive, w.over]).toEqual([true, false]);
    }
    kill(w, p);
    run(w, PLAYER.deathPause + 0.2);
    expect([p.alive, w.over]).toEqual([false, true]);
  });
});

describe('varias vidas', () => {
  it.each(['single', 'coop'] as const)('%s: se toma 25, una por una, y vuelve 25 veces', (mode) => {
    const w = city(mode);
    const [p] = w.players;
    const { chest } = w.refuges.find((r) => r.plan.kind === 'apoyo')!.plan;
    p.money = 25 * 3000;
    for (let n = 1; n <= 25; n++) {
      p.x = p.px = chest.x;
      p.y = p.py = chest.y + PLAYER.radius + 1;
      p.dir = 6;
      w.step([PRESS]);
      w.step([]);
      p.counter!.at = GOODS.apoyo.indexOf('reviveSoda');
      w.step([PRESS]);
      expect([p.counter, p.drinking?.id]).toEqual([null, 'reviveSoda']);
      run(w, SODA.drink + 0.05);
      expect([p.money, p.sodas.get('reviveSoda')]).toEqual([(25 - n) * 3000, n]);
    }
    for (let left = 24; left >= 0; left--) {
      kill(w, p);
      expect(p.sodas.get('reviveSoda') ?? 0).toBe(left);
      run(w, 3.1);
      expect([p.alive, p.health, w.over]).toEqual([true, 100, false]);
    }
    kill(w, p);
    run(w, 5);
    expect([p.alive, w.over]).toEqual([false, mode === 'single']);
  });

  it('al morir quedan las vidas, pero se pierden lo comprado y las otras botellas; la que iba a medio trago no suma', () => {
    const w = city();
    const p = bless(bless(bless(w.players[0])));
    gain(p, 'runSoda');
    gain(p, 'lifeSoda');
    p.arsenal.fill('m16');
    p.drinking = { id: 'reviveSoda', left: 0.5 };
    kill(w, p);
    expect([...p.sodas]).toEqual([['reviveSoda', 2]]);
    run(w, 3.1);
    expect([p.alive, p.health, healthOf(p), p.arsenal.usable('m16'), p.drinking]).toEqual([true, 100, 100, false, null]);
  });
});

describe('volver, en Un jugador', () => {
  it.each(CITIES.map((m) => [m.name, m] as const))('%s: a los 3 segundos justos, dentro del refugio de armas, con 100 de vida', (_name, map) => {
    const w = city('single', map);
    const p = bless(w.players[0]);
    gain(p, 'lifeSoda');
    kill(w, p);
    for (let i = 0; i < 179; i++) w.step([]);
    expect([p.alive, w.over]).toEqual([false, false]);
    w.step([]);
    expect([p.alive, p.health, healthOf(p), p.respawnIn]).toEqual([true, 100, 100, 0]);
    expect(p.invulnerable).toBeGreaterThan(1);
    expect(inArmory(w, p)).toBe(true);
    expect(isFree(w.terrain, p.x, p.y, PLAYER.radius, true, true)).toBe(true);
    run(w, 5);
    expect([p.alive, w.over]).toEqual([true, false]);
  });

  it('sin la botella es el fin, como siempre, y no se le quita nada', () => {
    const w = city();
    const [p] = w.players;
    p.arsenal.fill('uzi');
    kill(w, p);
    run(w, PLAYER.deathPause - 0.1);
    expect(w.over).toBe(false);
    run(w, 0.2);
    expect([w.over, p.alive, p.arsenal.usable('uzi')]).toEqual([true, false, true]);
  });

  it('si muere a medio trago, no le sirve', () => {
    const w = city();
    const [p] = w.players;
    p.drinking = { id: 'reviveSoda', left: 0.5 };
    kill(w, p);
    run(w, 4);
    expect([w.over, p.alive]).toEqual([true, false]);
  });

  it('la oleada no se detiene mientras vuelve', () => {
    const w = city();
    const p = bless(w.players[0]);
    w.survival!.breakIn = 0.5;
    kill(w, p);
    run(w, 2.5);
    expect(w.survival!.wave).toBe(1);
    expect(w.enemies.count).toBeGreaterThan(0);
  });

  it('aparece adentro aunque haya enemigos en el cuarto, sin encimarse con ellos', () => {
    const w = city();
    const p = bless(w.players[0]);
    const { hall } = w.refuges[armory(w)].plan;
    const e = spawnEnemy(w, 'zombie', hall.x, hall.y, 0);
    e.health = 1e9;
    kill(w, p);
    run(w, 3.02);
    expect(inArmory(w, p)).toBe(true);
    expect(away(p, e)).toBeGreaterThan(PLAYER.radius + e.radius);
  });
});

describe('lo que pierde y lo que conserva', () => {
  it('pierde armas, explosivos, defensas, humos y botellas; quedan la pistola llena, el dinero y las mejoras de la racha', () => {
    const w = city();
    const p = bless(w.players[0]);
    w.combo.set(60);
    grantMilestones(w);
    const { reached } = w.unlocks;
    const stats = structuredClone(w.unlocks.stats);
    for (const id of WEAPON_IDS) p.arsenal.fill(id);
    p.arsenal.select('ak47');
    gain(p, 'runSoda');
    p.money = 4321;
    const { score, kills } = w;
    kill(w, p);
    run(w, 3.1);
    expect(WEAPON_IDS.filter((id) => p.arsenal.usable(id))).toEqual(['pistol']);
    expect(p.arsenal.keys).toEqual(['pistol', ...Array(9).fill(null)]);
    expect([p.arsenal.current, p.arsenal.rounds!.pistol]).toEqual(['pistol', w.unlocks.stats.pistol.magazine]);
    expect([p.money, p.sodas.size, w.score, w.kills]).toEqual([4321, 0, score, kills]);
    expect(w.unlocks.reached).toEqual(reached);
    expect(w.unlocks.stats).toEqual(stats);
    // Al volver a comprar un arma, trae las mejoras que ya había ganado.
    p.arsenal.fill('ak47');
    expect(p.arsenal.rounds!.ak47).toBe(stats.ak47.magazine);
  });

  it('en Experto no le devuelve lo que se recibe al empezar', () => {
    const w = makeWorld({ map: CITIES[0], rules: { difficulty: 'expert' } });
    w.survival!.breakIn = 1e9;
    const p = bless(w.players[0]);
    expect(p.arsenal.usable('grenade')).toBe(true);
    kill(w, p);
    run(w, 3.1);
    expect(WEAPON_IDS.filter((id) => p.arsenal.usable(id))).toEqual(['pistol']);
  });

  it('lo que ya estaba puesto sigue en el mapa: defensas, minas y cargas; y sigue siendo suyo', () => {
    const w = city();
    const p = bless(w.players[0]);
    p.dir = 0;
    for (const id of ['sentry', 'barricade', 'claymore', 'charge'] as const) {
      p.arsenal.fill(id);
      p.arsenal.select(id);
      w.step([PRESS]);
      run(w, 0.8);
      p.x = p.px = p.x - 0.1;
      p.y = p.py = p.y + 2 * CELL;
    }
    const placed = (): unknown[] => [w.terrain.turrets.length, w.terrain.obstacles.filter((o) => o.kind === 'barricade').length, w.traps.items.slice(0, w.traps.count).map((t) => t.kind)];
    const before = placed();
    expect(before).toEqual([1, 1, ['claymore', 'charge']]);
    kill(w, p);
    run(w, 3.1);
    expect(placed()).toEqual(before);
    expect(['sentry', 'barricade', 'charge', 'claymore'].map((id) => p.arsenal.usable(id as 'sentry'))).toEqual([true, true, true, false]);
    expect(p.arsenal.ammo.sentry + p.arsenal.ammo.barricade + p.arsenal.ammo.charge).toBe(0);
    // La carga tiene tecla, y con ella se detona.
    w.step([cmd({ key: 1 })]);
    expect(p.arsenal.current).toBe('charge');
    w.drainEvents();
    w.step([PRESS]);
    run(w, 0.2);
    expect(w.drainEvents().some((e) => e.type === 'explosion' && e.source === 'charge')).toBe(true);
    expect(p.arsenal.usable('charge')).toBe(false);
  });
});

describe('los refuerzos cuidan el sitio', () => {
  it.each(CITIES.map((m) => [m.name, m] as const))('%s: se quedan donde murió, aunque él vuelva lejos, y cada tecla llama a su equipo desde allá', (_name, map) => {
    const w = city('single', map);
    const p = bless(w.players[0]);
    const team = escort(w, p);
    const grave = { x: p.x, y: p.y };
    kill(w, p);
    run(w, 12);
    expect(inArmory(w, p)).toBe(true);
    expect(away(p, grave)).toBeGreaterThan(15 * CELL);
    for (const a of team) {
      expect(a.guard).not.toBeNull();
      expect(away(a, grave)).toBeLessThan(4.5 * CELL);
      expect(a.moving).toBe(false);
    }
    order(w, 'fbi');
    expect(team.map((a) => a.guard === null)).toEqual([true, true, true, false]);
    order(w, 'heavy');
    expect(team.every((a) => a.guard === null && !a.vigil)).toBe(true);
    const before = team.map((a) => away(a, p));
    run(w, 6);
    team.forEach((a, i) => expect(away(a, p)).toBeLessThan(before[i] - 5 * CELL));
  });

  it('quien ya cuidaba otro punto sigue en el suyo', () => {
    const w = city();
    const p = bless(w.players[0]);
    escort(w, p);
    order(w, 'heavy');
    const heavy = w.agents.find((a) => a.squad === 'heavy')!;
    const post = { ...heavy.guard! };
    p.x = p.px = p.x + 6 * CELL;
    run(w, 3);
    kill(w, p);
    run(w, 4);
    expect([heavy.guard, heavy.vigil]).toEqual([post, false]);
  });

  it('el que venía lejos camina hasta el sitio', () => {
    const w = city();
    const p = bless(w.players[0]);
    const near = w.players[0].x + 14 * CELL;
    const a = mate(w, near, p.y);
    a.x = a.px = near;
    const grave = { x: p.x, y: p.y };
    kill(w, p);
    run(w, 14);
    expect(away(a, grave)).toBeLessThan(4.5 * CELL);
  });

  it('defienden el sitio mientras su jefe no está', () => {
    const w = city();
    const p = bless(w.players[0]);
    escort(w, p);
    const grave = { x: p.x, y: p.y };
    kill(w, p);
    for (let i = 0; i < 6; i++) spawnEnemy(w, 'zombie', grave.x + 180, grave.y - 60 + i * 20, 50);
    run(w, 8);
    expect(w.kills).toBe(6);
  });

  it('los que estaban por bajar cuando murió se quedan donde bajen; los que pida después, lo siguen', () => {
    for (const id of ['smoke', 'juggernaut'] as const) {
      const w = city();
      const p = bless(w.players[0]);
      p.dir = 0;
      p.arsenal.fill(id);
      p.arsenal.select(id);
      w.step([PRESS]);
      run(w, 2);
      expect(w.airlifts).toHaveLength(1);
      kill(w, p);
      run(w, 12);
      expect(p.alive).toBe(true);
      expect(w.agents.length).toBeGreaterThan(0);
      expect(w.agents.every((a) => a.vigil && a.guard !== null)).toBe(true);
      const old = w.agents.length;
      const spawn = w.map.spawns[0];
      p.x = p.px = spawn.x;
      p.y = p.py = spawn.y;
      p.arsenal.fill(id);
      p.arsenal.select(id);
      w.step([PRESS]);
      run(w, 14);
      expect(w.agents.length).toBe(old * 2);
      expect(w.agents.slice(old).every((a) => a.guard === null)).toBe(true);
    }
  });

  it('muchos en el mismo sitio no se enciman ni tiemblan', () => {
    const w = city('single', CITIES[1]);
    const p = bless(w.players[0]);
    for (let i = 0; i < 15; i++) mate(w, p.x + ((i % 5) - 2) * 34, p.y + (Math.floor(i / 5) - 1) * 34 + 10, 'fbi', 0, i % 9);
    run(w, 1);
    kill(w, p);
    run(w, 8);
    const at = w.agents.map((a) => ({ x: a.x, y: a.y }));
    run(w, 2);
    w.agents.forEach((a, i) => expect(away(a, at[i])).toBeLessThan(3));
    for (const a of w.agents) for (const b of w.agents) if (a !== b) expect(away(a, b)).toBeGreaterThan(20);
  });
});

describe('en Cooperativo', () => {
  it('con la botella vuelve a los 3 segundos junto a su compañero, con 100 de vida y sin esperar la oleada', () => {
    const w = city('coop');
    const [a, b] = w.players;
    bless(a).arsenal.fill('uzi');
    b.arsenal.fill('uzi');
    kill(w, a);
    run(w, 2.9);
    expect(a.alive).toBe(false);
    run(w, 0.2);
    expect([a.alive, a.health]).toEqual([true, 100]);
    expect(away(a, b)).toBeLessThan(4 * CELL);
    expect([a.arsenal.usable('uzi'), b.arsenal.usable('uzi')]).toEqual([false, true]);
  });

  it('sin la botella vuelve en la siguiente oleada, con media vida, la pistola y su dinero', () => {
    const w = city('coop');
    const [a, b] = w.players;
    w.survival!.wave = 1;
    a.arsenal.fill('uzi');
    a.arsenal.fill('grenade');
    gain(a, 'runSoda');
    a.money = 777;
    kill(w, a);
    run(w, 5);
    expect([a.alive, w.over]).toEqual([false, false]);
    w.survival!.breakIn = 0.01;
    run(w, 0.05);
    expect([a.alive, a.health, a.money, a.sodas.size]).toEqual([true, 50, 777, 0]);
    expect(WEAPON_IDS.filter((id) => a.arsenal.usable(id))).toEqual(['pistol']);
    expect(away(a, b)).toBeLessThan(4 * CELL);
  });

  it('si caen los dos y uno vuelve, la partida sigue: aparece en el refugio de armas', () => {
    const w = city('coop');
    const [a, b] = w.players;
    kill(w, b);
    kill(w, bless(a));
    run(w, 3.1);
    expect([a.alive, b.alive, w.over, inArmory(w, a)]).toEqual([true, false, false, true]);
    kill(w, a);
    run(w, PLAYER.deathPause + 0.1);
    expect(w.over).toBe(true);
  });

  it('con los dos caídos y las dos botellas, el segundo aparece junto al primero', () => {
    const w = city('coop');
    const [a, b] = w.players;
    kill(w, bless(a));
    run(w, 1);
    kill(w, bless(b));
    run(w, 2.1);
    expect([a.alive, b.alive]).toEqual([true, false]);
    run(w, 1.1);
    expect([b.alive, inArmory(w, a), inArmory(w, b)]).toEqual([true, true, true]);
  });

  it('si la oleada empieza sin nadie en pie, a quien le tocaba volver en ella vuelve con el otro', () => {
    const w = city('coop');
    const [a, b] = w.players;
    w.survival!.wave = 1;
    kill(w, b);
    kill(w, bless(a));
    w.survival!.breakIn = 1;
    run(w, 2);
    expect([w.survival!.wave, b.alive]).toEqual([2, false]);
    run(w, 1.1);
    expect([a.alive, b.alive, a.health, b.health]).toEqual([true, true, 100, 50]);
  });

  it('con la botella, su equipo cuida el sitio y vuelve con él cuando se les acerca', () => {
    const w = city('coop');
    const [a, b] = w.players;
    const team = escort(w, a);
    const grave = { x: a.x, y: a.y };
    b.x = b.px = a.x + 11 * CELL;
    run(w, 0.1);
    kill(w, bless(a));
    run(w, 6);
    expect(a.alive).toBe(true);
    expect(away(a, grave)).toBeGreaterThan(AGENT.recall + 3 * CELL);
    for (const m of team) expect([m.vigil, away(m, grave) < 4.5 * CELL]).toEqual([true, true]);
    // El compañero no los llama: solo su jefe.
    b.x = b.px = grave.x;
    b.y = b.py = grave.y;
    run(w, 0.5);
    expect(team.every((m) => m.vigil)).toBe(true);
    a.x = a.px = grave.x + CELL;
    a.y = a.py = grave.y;
    run(w, 0.5);
    expect(team.every((m) => !m.vigil && m.guard === null)).toBe(true);
  });

  it('sin la botella, su equipo se va con el compañero y vuelve con él cuando reaparece', () => {
    const w = city('coop');
    const [a, b] = w.players;
    w.survival!.wave = 1;
    const team = escort(w, a);
    kill(w, a);
    b.x = b.px = b.x + 10 * CELL;
    run(w, 6);
    for (const m of team) expect([m.guard, m.leader, away(m, b) < 5 * CELL]).toEqual([null, 1, true]);
    w.survival!.breakIn = 0.01;
    run(w, 0.1);
    expect(team.every((m) => m.leader === 0)).toBe(true);
  });
});

describe('lo demás', () => {
  it('en los mapas sin refugios nada cambia: ni en Un jugador ni en Cooperativo se pierden las armas', () => {
    const w = makeWorld({ mode: 'coop' });
    w.survival!.breakIn = 1e9;
    const [a] = w.players;
    a.arsenal.fill('uzi');
    kill(w, a);
    run(w, 4);
    expect([a.alive, a.arsenal.usable('uzi'), a.respawnIn]).toEqual([false, true, 0]);
  });

  it('la cámara pasa de una vez al refugio, y en lo demás se sigue suavizando', () => {
    const focus = new SmoothFocus();
    focus.update({ x: 0, y: 0 }, 1 / 60, 640);
    expect(focus.update({ x: 2000, y: 900 }, 1 / 60, 640)).toEqual({ x: 2000, y: 900 });
    expect(focus.update({ x: 1700, y: 900 }, 1 / 60, 640).x).toBeGreaterThan(1900);
    expect(focus.update({ x: 9000, y: 900 }, 1 / 60).x).toBeLessThan(3000);
  });

  it('la misma semilla repite la misma partida, con todo y muertes', () => {
    const play = (): unknown => {
      const w = makeWorld({ map: CITIES[0], mode: 'single', seed: 9 });
      const [p] = w.players;
      escort(w, p);
      for (let i = 0; i < 3; i++) {
        bless(p);
        kill(w, p);
        run(w, 6, [cmd({ x: i % 2 ? 1 : -1, fire: true })]);
      }
      return [p.x, p.y, w.score, w.agents.map((a) => [a.x, a.y, a.health]), w.enemies.count];
    };
    expect(play()).toEqual(play());
  });
});
