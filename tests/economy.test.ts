/** Monedas, racha y cajas sueltas en los mapas con refugios. */
import { describe, expect, it } from 'vitest';
import { BODIES, CRATE, MONEY } from '../src/config/balance';
import { MILESTONES, milestoneLabel, milestoneMessage } from '../src/config/milestones';
import type { DifficultyId, EnemyKind, ModeId, WeaponId } from '../src/config/types';
import { BUNDLES, isPack, isSold, WEAPON_IDS } from '../src/config/weapons';
import { addAgent } from '../src/entities/agents';
import { hurtEnemy, spawnEnemy } from '../src/entities/enemies';
import { createTurret, type Enemy, type Player } from '../src/entities/entities';
import { hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { drawWeapon, dropCrate } from '../src/systems/crates';
import { grantMilestones } from '../src/systems/rewards';
import { addBlast, ignite } from '../src/weapons/blasts';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const [CUARENTENA] = CITIES;
const HOLD = cmd({ fire: true });
const PRESS = cmd({ fire: true, firePressed: true });

/** Partida en Cuarentena, sin oleadas y sin nada que estorbe alrededor de los jugadores. */
function city(mode: ModeId = 'single', difficulty: DifficultyId = 'beginner'): World {
  const w = makeWorld({ map: CUARENTENA, mode, rules: { difficulty } });
  w.survival!.breakIn = 1e9;
  for (const o of [...w.terrain.obstacles]) if (w.distanceToPlayers(o.x, o.y) < 400) w.terrain.remove(o);
  w.players.forEach((p) => { p.invulnerable = 1e9; });
  return w;
}
const money = (w: World): number[] => w.players.map((p) => p.money);
const owned = (p: Player): WeaponId[] => WEAPON_IDS.filter((id) => p.arsenal.usable(id));
function weak(w: World, x: number, y: number, kind: EnemyKind = 'zombie'): Enemy {
  const e = spawnEnemy(w, kind, x, y, 0);
  e.health = 1;
  return e;
}
/** Mata a uno sin que nadie haya disparado de verdad. `by` es quien cobra. */
const slay = (w: World, kind: EnemyKind = 'zombie', by = 0): void => hurtEnemy(w, spawnEnemy(w, kind, 500, 500, 0), 1e9, 1, 0, 0, false, true, by);
function armed(w: World, index: number, id: WeaponId): Player {
  const p = w.players[index];
  p.arsenal.fill(id);
  p.arsenal.select(id);
  p.dir = 0;
  return p;
}
const press = (w: World, index: number): void => w.step(w.players.map((_, i) => (i === index ? PRESS : cmd({}))));

describe('dónde hay dinero', () => {
  it('solo en los mapas 19 y 20, en Un jugador y Cooperativo, y cada quien empieza con 500', () => {
    for (const map of MAPS) {
      for (const mode of ['single', 'coop', 'duel'] as const) {
        const w = makeWorld({ map, mode });
        const buys = CITIES.includes(map) && mode !== 'duel';
        expect(w.economy !== null).toBe(buys);
        for (const p of w.players) {
          expect(p.money).toBe(buys ? 500 : 0);
          expect(p.arsenal.keys !== null).toBe(buys);
        }
      }
    }
  });

  it('la tabla es la pedida', () => {
    expect(MONEY).toMatchObject({ start: 500, kill: { zombie: 50, devil: 120, convict: 250 }, streak: 10, bonus: 200 });
  });
});

describe('quién cobra cada baja', () => {
  it.each([['zombie', 50], ['devil', 120], ['convict', 250]] as const)('%s paga %i', (kind, pay) => {
    const w = city();
    slay(w, kind);
    expect(money(w)).toEqual([500 + pay]);
  });

  it.each(['pistol', 'uzi', 'ak47', 'm16', 'shotgun', 'minigun', 'rail', 'rocket', 'grenade', 'flamethrower'] as const)('con %s cobra quien disparó, no su compañero', (id) => {
    const w = city('coop');
    const p = armed(w, 1, id);
    weak(w, p.x + 90, p.y);
    press(w, 1);
    run(w, 1.6);
    expect(w.kills).toBe(1);
    expect(money(w)).toEqual([500, 550]);
  });

  it('quien muere ardiendo después de soltar el lanzallamas también le paga a quien lo quemó', () => {
    const w = city('coop');
    const p = armed(w, 1, 'flamethrower');
    const e = spawnEnemy(w, 'zombie', p.x + 80, p.y, 0);
    e.health = 25;
    press(w, 1);
    expect(e.dead).toBe(false);
    run(w, 2.4);
    expect(w.kills).toBe(1);
    expect(money(w)).toEqual([500, 550]);
  });

  it('las torretas y los refuerzos cobran para su dueño', () => {
    const w = city('coop');
    const p = w.players[1];
    const [cx, cy] = [Math.floor(p.x / 35) + 1, Math.floor(p.y / 35) + 3];
    w.terrain.add('turret', cx, cy, 100, 1, w.time - 5, createTurret('sentry', 0));
    weak(w, p.x + 150, p.y + 105);
    run(w, 1.5);
    expect(money(w)).toEqual([500, 550]);
    for (const o of [...w.terrain.turrets]) w.terrain.remove(o);
    addAgent(w, 0, 0, w.players[0].x - 40, w.players[0].y, Math.PI);
    weak(w, w.players[0].x - 170, w.players[0].y);
    run(w, 1.5);
    expect(money(w)).toEqual([550, 550]);
  });

  it('un barril paga a quien lo detonó; si fue un enemigo, a quien lo colocó y, si no era de nadie, se reparte', () => {
    for (const [owner, culprit, expected] of [[0, 1, [500, 550]], [0, -1, [550, 500]], [-1, -1, [525, 525]]] as const) {
      const w = city('coop');
      const p = w.players[0];
      const o = w.terrain.add('barrel', Math.floor(p.x / 35) + 5, Math.floor(p.y / 35), 60, owner, w.time);
      weak(w, o.x + 30, o.y);
      ignite(w, o, culprit);
      run(w, 0.4);
      expect(w.kills).toBe(1);
      expect(money(w)).toEqual(expected);
    }
  });

  it('en Un jugador lo que no hizo nadie también se cobra', () => {
    const w = city();
    weak(w, 600, 600);
    addBlast(w, 600, 600, 60, 500, -1, 'car');
    run(w, 0.1);
    expect(money(w)).toEqual([550]);
  });

  it('el caído sigue cobrando lo que matan sus torretas y su equipo', () => {
    const w = city('coop');
    w.players[1].invulnerable = 0;
    hurtPlayer(w, w.players[1], 999, { owner: -1, kind: 'enemy' });
    slay(w, 'devil', 1);
    expect(money(w)).toEqual([500, 620]);
  });
});

describe('premio de la racha', () => {
  it('cada 10 bajas seguidas dan 200 más, y en Cooperativo lo cobran los dos', () => {
    const w = city('coop');
    for (let i = 0; i < 9; i++) slay(w);
    expect(money(w)).toEqual([950, 500]);
    expect(w.drainEvents().some((e) => e.type === 'bonus')).toBe(false);
    slay(w, 'zombie', 1);
    expect(money(w)).toEqual([1150, 750]);
    expect(w.drainEvents().filter((e) => e.type === 'bonus')).toEqual([{ type: 'bonus', streak: 10, amount: 200 }]);
    for (let i = 0; i < 10; i++) slay(w);
    expect(money(w)).toEqual([1850, 950]);
  });

  it('si se apaga la mecha y el × baja, la cuenta vuelve a cero', () => {
    const w = city();
    for (let i = 0; i < 9; i++) slay(w);
    const { multiplier } = w.combo;
    while (w.combo.multiplier === multiplier) w.step([]);
    for (let i = 0; i < 9; i++) slay(w);
    expect(money(w)).toEqual([500 + 18 * 50]);
    slay(w);
    expect(money(w)).toEqual([500 + 19 * 50 + 200]);
  });

  it('mientras la mecha siga encendida, esperar entre una baja y otra no la corta', () => {
    const w = city();
    for (let i = 0; i < 10; i++) {
      slay(w);
      run(w, 1.5);
    }
    expect(money(w)).toEqual([500 + 10 * 50 + 200]);
  });
});

describe('lo que da la racha donde las armas se compran', () => {
  const reach = (w: World, multiplier: number): void => { w.combo.set(multiplier); grantMilestones(w); };

  it('ya no da ninguna arma, defensa ni refuerzo; sí las mejoras, menos las de munición de lo que va por unidades', () => {
    const w = city();
    reach(w, 125);
    expect(owned(w.players[0])).toEqual(['pistol']);
    const told = w.drainEvents().flatMap((e) => (e.type === 'milestone' ? [e.milestone] : []));
    expect(told).toEqual(w.milestones);
    expect([told.length, told.filter((m) => m.upgrade).length]).toEqual([65, 65]);
    expect(MILESTONES.filter((m) => !m.upgrade && !isSold(m.weapon))).toEqual([]);
    const hidden = MILESTONES.filter((m) => m.upgrade && !w.milestones.includes(m));
    expect(hidden.map((m) => [m.at, m.weapon, m.upgrade!.family])).toEqual([
      [26, 'barrel', 'ammo'], [36, 'barrel', 'ammo'], [42, 'grenade', 'ammo'], [52, 'grenade', 'ammo'], [54, 'claymore', 'ammo'], [64, 'claymore', 'ammo'], [68, 'charge', 'ammo'], [76, 'charge', 'ammo'],
    ]);
  });

  it('en los demás mapas y en Duelo, la lista de hitos es la de siempre', () => {
    expect(makeWorld().milestones).toBe(MILESTONES);
    expect(makeWorld({ map: CUARENTENA, mode: 'duel' }).milestones).toHaveLength(MILESTONES.filter((m) => !['uzi', 'minigun', 'smoke', 'armySmoke', 'juggernaut', 'sentry', 'mortar', 'launcher'].includes(m.weapon)).length);
  });

  it('una mejora de munición no regala el arma ni la saca a la mano', () => {
    const w = city();
    reach(w, 20);
    expect(w.players[0].arsenal.usable('ak47')).toBe(false);
    w.players[0].arsenal.fill('ak47');
    w.players[0].arsenal.select('pistol');
    reach(w, 39);
    expect(w.players[0].arsenal.current).toBe('pistol');
  });

  it('la mejora de un arma que aún no tienes te espera', () => {
    const w = city();
    reach(w, 56);
    w.players[0].arsenal.fill('shotgun');
    expect(w.unlocks.stats.shotgun).toMatchObject({ damage: 36, spread: 60 });
  });

  it('las mejoras de la AK-47 nombran también a la M16, solo aquí', () => {
    const upgrade = MILESTONES.find((m) => m.at === 48)!;
    expect([milestoneMessage(upgrade), milestoneMessage(upgrade, true)]).toEqual(['AK-47+: Daño doble', 'AK-47 y M16+: Daño doble']);
    expect(milestoneLabel(upgrade, true)).toBe('AK-47 y M16+ Daño doble');
    expect(milestoneMessage(MILESTONES[1], true)).toBe('Pistola+: Fuego veloz');
  });
});

describe('inicio según la dificultad', () => {
  const KIT: [DifficultyId, WeaponId[]][] = [
    ['beginner', []], ['intermediate', []],
    ['expert', ['grenade', 'barrel', 'barricade', 'sentry', 'smoke']],
    ['nightmare', ['grenade', 'claymore', 'barrel', 'barricade', 'sentry', 'smoke', 'armySmoke']],
  ];
  it.each(KIT)('%s: la pistola, 500 monedas, un paquete de cada explosivo y defensa que su racha ya había ganado y una llamada de cada refuerzo', (difficulty, kit) => {
    for (const mode of ['single', 'coop'] as const) {
      const w = city(mode, difficulty);
      for (const p of w.players) {
        expect(owned(p)).toEqual(['pistol', ...kit]);
        for (const id of kit) if (isPack(id)) expect(p.arsenal.ammo[id]).toBe(BUNDLES[id].units);
        expect(p.arsenal.current).toBe('pistol');
        expect(p.money).toBe(500);
      }
      expect(w.drainEvents().filter((e) => e.type === 'milestone')).toEqual([]);
    }
  });
});

describe('cajas sueltas', () => {
  const open = (w: World, p: Player): void => {
    dropCrate(w, p.x, p.y);
    w.step([]);
  };

  it('dan la UZI o la escopeta que te falte y, con las dos, solo curan', () => {
    const w = city();
    const [p] = w.players;
    w.unlocks.unlockAll();
    const first = new Set(Array.from({ length: 60 }, () => drawWeapon(w, p)));
    expect(first).toEqual(new Set(['uzi', 'shotgun']));
    open(w, p);
    expect(owned(p)).toHaveLength(2);
    open(w, p);
    expect(owned(p)).toEqual(['pistol', 'uzi', 'shotgun']);
    p.health = 40;
    open(w, p);
    expect(p.health).toBe(40 + CRATE.heal);
    expect(owned(p)).toEqual(['pistol', 'uzi', 'shotgun']);
    expect(drawWeapon(w, p)).toBeNull();
  });

  it('con la pistola en la mano pasas a la que recoges, y también curan a tu equipo', () => {
    const w = city();
    const [p] = w.players;
    const a = addAgent(w, 0, 0, p.x + 60, p.y, 0);
    a.health = 30;
    open(w, p);
    expect(['uzi', 'shotgun']).toContain(p.arsenal.current);
    expect(a.health).toBe(Math.min(BODIES.fbi.maxHealth, 30 + CRATE.heal));
  });

  it('el dinero no cambia al abrirlas', () => {
    const w = city();
    open(w, w.players[0]);
    expect(money(w)).toEqual([500]);
  });
});

it('con el botón apretado se sigue disparando igual que siempre lejos de una caja o de una puerta', () => {
  const w = city();
  armed(w, 0, 'ak47');
  run(w, 1, [HOLD]);
  expect(w.drainEvents().filter((e) => e.type === 'shoot').length).toBeGreaterThanOrEqual(7);
});
