/** Refugios de Cuarentena y Villa Guayacán: dónde están, sus puertas y cómo se portan enemigos y equipos con ellas cerradas. */
import { describe, expect, it } from 'vitest';
import { BODIES, CELL, CONVICT, DEVIL, PLAYER, REFUGE } from '../src/config/balance';
import type { EnemyKind, SquadId } from '../src/config/types';
import { addAgent, orderSquad } from '../src/entities/agents';
import { spawnEnemy } from '../src/entities/enemies';
import type { Agent, Enemy } from '../src/entities/entities';
import { findFreeSpot, hurtPlayer } from '../src/entities/players';
import type { World } from '../src/modes/world';
import { RefugeView } from '../src/render/refuge/view';
import { splitWalls, type WallPiece } from '../src/render/walls';
import { doorBeside, type Shelter, underRoof } from '../src/systems/refuges';
import { addBlast } from '../src/weapons/blasts';
import { canPlace } from '../src/weapons/fire';
import { FlowField } from '../src/world/flow';
import { parseMap, Tile, tileAt } from '../src/world/map';
import { MAPS, mapNamed, nameOf } from '../src/world/maps';
import { occupies } from '../src/world/pieces';
import { playedOn, refugeAt } from '../src/world/refuges';
import { isFree, Terrain } from '../src/world/terrain';
import { validateMap } from '../src/world/validate';
import { cmd, makeWorld, run } from './helpers';
import { deadEnds, hidden, narrowPockets, stadiumDoors, walkable } from './layout';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const [CUARENTENA] = CITIES;
const PRESS = cmd({ fire: true, firePressed: true });
const HOLD = cmd({ fire: true });

function quiet(options: Parameters<typeof makeWorld>[0] = {}): World {
  const w = makeWorld({ map: CUARENTENA, ...options });
  if (w.survival) w.survival.breakIn = 1e9;
  return w;
}
/** Deja a un jugador frente a la puerta, mirándola, por dentro o por fuera. */
function atDoor(w: World, s: Shelter, inside: boolean, index = 0): void {
  const p = w.players[index];
  p.x = p.px = s.plan.porch.x - CELL / 2;
  p.y = p.py = inside ? s.plan.bottom - CELL - PLAYER.radius - 3 : s.plan.bottom + PLAYER.radius + 3;
  p.dir = inside ? 2 : 6;
  p.vx = p.vy = 0;
}
/** Una pulsación del botón de disparo. */
function press(w: World, index = 0): void {
  w.step(w.players.map((_, i) => (i === index ? PRESS : cmd({}))));
  w.step([]);
}
/** Mete a un jugador y cierra la puerta. */
function lockIn(w: World, s: Shelter, index = 0): void {
  if (!s.open) {
    atDoor(w, s, false, index);
    press(w, index);
  }
  atDoor(w, s, true, index);
  press(w, index);
  run(w, REFUGE.doorTime + 0.05);
  expect(s.open).toBe(false);
}
function foe(w: World, kind: EnemyKind, x: number, y: number, speed = 60): Enemy {
  const e = spawnEnemy(w, kind, x, y, speed);
  e.health = 1e9;
  return e;
}
const mate = (w: World, x: number, y: number, squad: SquadId = 'fbi', owner = 0): Agent => Object.assign(addAgent(w, 0, owner, x, y, 0, squad), { invulnerable: 0, cooldown: 1e9 });
const enemies = (w: World): Enemy[] => w.enemies.items.slice(0, w.enemies.count).filter((e) => !e.dead);
const inside = (s: Shelter, o: { x: number; y: number }): boolean => o.x > s.plan.left && o.x < s.plan.right && o.y > s.plan.top && o.y < s.plan.bottom;

describe('dónde hay refugios', () => {
  it('solo en los mapas 19 y 20, tres en cada uno y uno de cada clase', () => {
    expect(CITIES.map((m) => MAPS.indexOf(m) + 1)).toEqual([19, 20]);
    for (const m of CITIES) expect(m.sheltered!.refuges.map((r) => r.kind).sort()).toEqual(['apoyo', 'armas', 'explosivos']);
    for (const m of MAPS) expect(m.refuges).toEqual([]);
  });

  it('existen en Un jugador y en Cooperativo; en Duelo el mapa es el de siempre', () => {
    for (const map of CITIES) {
      expect(makeWorld({ map, mode: 'single' }).refuges).toHaveLength(3);
      expect(makeWorld({ map, mode: 'coop' }).refuges).toHaveLength(3);
      const duel = makeWorld({ map, mode: 'duel' });
      expect(duel.map).toBe(map);
      expect(duel.refuges).toEqual([]);
      expect(duel.terrain.tiles).toBe(map.tiles);
      expect([duel.players[0].x, duel.players[0].y]).toEqual([map.spawns[0].x, map.spawns[0].y]);
    }
    for (const map of MAPS.filter((m) => !CITIES.includes(m))) expect(playedOn(map, 'single')).toBe(map);
  });

  describe.each(CITIES.map((m) => [m.name, m, m.sheltered!] as const))('%s', (_name, base, map) => {
    it('el mapa con refugios es válido y conserva su nombre, sus récords, sus entradas y todas sus cajas', () => {
      expect(validateMap(map)).toEqual([]);
      expect([map.id, map.name]).toEqual([base.id, base.name]);
      expect(map.gates).toBe(base.gates);
      expect(map.crates).toEqual(base.crates);
    });

    it('fuera de los refugios solo se liberan casillas: no aparece ningún muro nuevo', () => {
      for (let i = 0; i < map.tiles.length; i++) {
        const [cx, cy] = [i % map.cols, Math.floor(i / map.cols)];
        if (refugeAt(map, (cx + 0.5) * CELL, (cy + 0.5) * CELL) >= 0 || map.tiles[i] === base.tiles[i]) continue;
        expect([base.tiles[i], map.tiles[i]]).toEqual([Tile.Wall, Tile.Floor]);
      }
    });

    it('los refugios quedan esparcidos y lejos del inicio, que está en la zona central', () => {
      const [start] = map.spawns;
      expect(Math.abs(start.cx - map.cols / 2)).toBeLessThan(map.cols * 0.12);
      expect(Math.abs(start.cy - map.rows / 2)).toBeLessThan(map.rows * 0.18);
      const w = makeWorld({ map: base });
      for (const s of w.refuges) {
        s.path.update(s.plan.porch.x, s.plan.porch.y);
        expect(s.path.distanceAt(start.x, start.y)).toBeGreaterThan(40 * CELL);
        for (const o of w.refuges) if (o !== s) expect(Math.hypot(o.plan.left - s.plan.left, o.plan.top - s.plan.top)).toBeGreaterThan(55 * CELL);
      }
      for (const p of w.players) expect(underRoof(w, p.x, p.y)).toBe(false);
    });

    it('no dejan callejones sin salida ni cosas escondidas detrás', () => {
      const own = (d: { cx: number; cy: number }): boolean => refugeAt(map, (d.cx + 0.5) * CELL, (d.cy + 0.5) * CELL) >= 0;
      expect(deadEnds(map).filter((d) => !own(d)).map((d) => `${d.cx},${d.cy}`)).toEqual([]);
      expect(narrowPockets(map).filter((p) => p.size > 5)).toEqual([]);
      expect(hidden(map)).toEqual([]);
      for (const c of map.crates) expect(refugeAt(map, c.x, c.y + CELL)).toBe(-1);
    });

    it('frente a cada puerta hay espacio para deambular', () => {
      const free = walkable(map, true);
      for (const { door } of map.refuges) for (let y = 1; y <= 3; y++) for (let x = -1; x <= 2; x++) expect(free[(door.cy + y) * map.cols + door.cx + x]).toBe(1);
    });
  });

  it('el estadio de Villa Guayacán sigue igual: despejado y con dos puertas', () => {
    const base = MAPS.find((m) => m.id === 'villa-guayacan')!;
    const map = base.sheltered!;
    expect(stadiumDoors(map)).toHaveLength(2);
    for (let y = 53; y < 88; y++) for (let x = 1; x < 53; x++) expect(tileAt(map, x, y)).toBe(tileAt(base, x, y));
  });

  it('avisa si un refugio está mal escrito', () => {
    const block = (text: string): ReturnType<typeof parseMap> => parseMap('cuadra', `nombre: Cuadra\ntema: ciudad\n---
########E########
#...............#
#.+...........+.#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#..1.........2..#
########E########
---
${text}`);
    const map = block('refugio armas 5,3 6x5\ninicio 2,8 13,8');
    expect(validateMap(map)).toEqual([]);
    expect(validateMap(map.sheltered!)).toEqual([]);
    expect(map.sheltered!.refuges[0].door).toEqual({ cx: 7, cy: 7 });
    expect(() => block('refugio armas 5,3 6x5')).toThrow('inicio');
    expect(() => block('refugio cosas 5,3 6x5\ninicio 2,8 13,8')).toThrow(/línea 16.*un refugio lleva/);
    expect(() => block('refugio armas 5,3 4x4\ninicio 2,8 13,8')).toThrow(/un refugio lleva/);
    expect(() => block('refugio armas 1,1 6x5\ninicio 2,8 13,8')).toThrow('tapa la caja de 2,2');
    expect(() => block('refugio armas 12,4 6x5\ninicio 2,8 13,8')).toThrow('un refugio no cabe en');
  });
});

describe('puerta', () => {
  it('empieza cerrada: es un muro para los cuerpos, las balas y las explosiones', () => {
    const w = quiet();
    for (const s of w.refuges) {
      expect(s.open).toBe(false);
      for (const cell of s.doorway) expect(w.terrain.tiles[cell]).toBe(Tile.Wall);
      expect(isFree(w.terrain, s.plan.porch.x, s.plan.bottom - CELL / 2, 4, false, false)).toBe(false);
    }
  });

  it('el botón de disparo la abre desde afuera y la cierra desde adentro, sin gastar un tiro', () => {
    const w = quiet();
    const [s] = w.refuges;
    atDoor(w, s, false);
    expect(doorBeside(w, w.players[0])).toBe(s);
    press(w);
    expect(s.open).toBe(true);
    // Mantener el botón no dispara ni la vuelve a mover.
    atDoor(w, s, true);
    w.step([PRESS]);
    run(w, 1, [HOLD]);
    expect(s.open).toBe(false);
    for (const cell of s.doorway) expect(w.terrain.tiles[cell]).toBe(Tile.Wall);
    expect(w.events.filter((e) => e.type === 'shoot')).toEqual([]);
    expect(w.events.flatMap((e) => (e.type === 'door' ? [e.state] : []))).toEqual(['opening', 'closing', 'shut']);
    // Después de soltarlo, el arma responde como siempre.
    w.step([]);
    w.players[0].dir = 6;
    press(w);
    expect(w.events.filter((e) => e.type === 'shoot')).toHaveLength(1);
  });

  it('solo responde al lado y mirándola; desde el marco se dispara', () => {
    const w = quiet();
    const [s] = w.refuges;
    const p = w.players[0];
    atDoor(w, s, false);
    p.dir = 2;
    expect(doorBeside(w, p)).toBeNull();
    p.dir = 6;
    p.y += CELL;
    expect(doorBeside(w, p)).toBeNull();
    atDoor(w, s, false);
    press(w);
    p.y = p.py = s.plan.bottom - CELL / 2;
    for (const dir of [2, 6]) {
      p.dir = dir;
      expect(doorBeside(w, p)).toBeNull();
    }
  });

  it('dejar apretado el botón al pasar no la mueve', () => {
    const w = quiet();
    const [s] = w.refuges;
    atDoor(w, s, false);
    run(w, 1, [HOLD]);
    expect(s.open).toBe(false);
  });

  it('se abre y se cierra igual en Cooperativo, por cualquiera de los dos', () => {
    const w = quiet({ mode: 'coop' });
    const s = w.refuges[1];
    atDoor(w, s, false, 0);
    atDoor(w, s, false, 1);
    w.players[1].x += CELL;
    press(w, 1);
    expect(s.open).toBe(true);
    atDoor(w, s, true, 0);
    press(w, 0);
    run(w, 1);
    expect(s.open).toBe(false);
    w.players[1].dir = 6;
    press(w, 1);
    expect(s.open).toBe(true);
  });

  it('al cerrarse saca a los zombies y diablos del marco, y nunca los mete', () => {
    for (const kind of ['zombie', 'devil'] as const) {
      const w = quiet();
      w.invulnerable = true;
      const [s] = w.refuges;
      atDoor(w, s, false);
      press(w);
      atDoor(w, s, true);
      const pack = [0, 1, 2, 3].map((i) => foe(w, kind, s.plan.doorLeft + 14 + (i % 2) * 40, s.plan.bottom - 26 + i * 12, 0));
      press(w);
      run(w, REFUGE.doorTime + 0.05);
      expect(s.open).toBe(false);
      for (const e of pack) {
        expect(e.y).toBeGreaterThan(s.plan.bottom);
        expect(isFree(w.terrain, e.x, e.y, e.radius - 1, false, false)).toBe(true);
      }
    }
  });

  it('con el preso gigante en el marco no cierra, y si se atraviesa vuelve a abrirse', () => {
    const w = quiet();
    w.invulnerable = true;
    const [s] = w.refuges;
    atDoor(w, s, false);
    press(w);
    atDoor(w, s, true);
    const e = foe(w, 'convict', s.plan.porch.x + 12, s.plan.bottom - 4, 0);
    press(w);
    run(w, 1);
    expect(s.open).toBe(true);
    expect(w.events.some((x) => x.type === 'denied')).toBe(true);
    e.y = e.py = s.plan.bottom + 60;
    press(w);
    e.y = e.py = s.plan.bottom + 6;
    run(w, 1);
    expect(s.open).toBe(true);
    e.y = e.py = s.plan.bottom + 120;
    atDoor(w, s, true);
    press(w);
    run(w, 1);
    expect(s.open).toBe(false);
  });

  it('a los suyos los saca hacia el lado de quien la cierra', () => {
    for (const fromInside of [true, false]) {
      const w = quiet();
      const [s] = w.refuges;
      atDoor(w, s, false);
      press(w);
      const a = mate(w, s.plan.porch.x + 14, s.plan.bottom - 17);
      a.guard = { x: a.x, y: a.y };
      atDoor(w, s, fromInside);
      press(w);
      run(w, REFUGE.doorTime + 0.05);
      expect(s.open).toBe(false);
      expect(inside(s, a) && a.y < s.plan.bottom - CELL).toBe(fromInside);
    }
  });

  it('cerrada, nada la rompe ni la atraviesa', () => {
    const w = quiet();
    const [s] = w.refuges;
    lockIn(w, s);
    const p = w.players[0];
    p.invulnerable = 0;
    const { x, y } = s.plan.porch;
    for (let i = 0; i < 6; i++) addBlast(w, x, y - 8, 5 * CELL, 5000, -1, 'tank');
    const crowd = [foe(w, 'convict', x, y + 6, CONVICT.speed), foe(w, 'devil', x + 40, y + 20, DEVIL.speed), foe(w, 'zombie', x - 40, y + 10)];
    run(w, 25);
    expect(p.health).toBe(PLAYER.maxHealth);
    expect(s.open).toBe(false);
    for (const e of crowd) expect(inside(s, e)).toBe(false);
    for (const cell of s.doorway) expect(w.terrain.tiles[cell]).toBe(Tile.Wall);
  });

  it('las paredes tampoco dejan pasar disparos, granadas ni fuego del jugador encerrado', () => {
    for (const id of ['minigun', 'rail', 'rocket', 'grenade', 'flamethrower'] as const) {
      const w = quiet();
      const [s] = w.refuges;
      lockIn(w, s);
      const p = w.players[0];
      const e = foe(w, 'zombie', p.x, s.plan.bottom + 20, 0);
      p.arsenal.fill(id);
      p.arsenal.select(id);
      // Contra la pared, a un lado de la puerta: ahí el botón dispara.
      p.x = p.px = s.plan.doorLeft - CELL * 1.6;
      e.x = e.px = p.x;
      run(w, 3, [HOLD]);
      expect(e.health).toBe(1e9);
    }
  });

  it('no se coloca nada adentro ni frente a la puerta', () => {
    const w = quiet();
    for (const s of w.refuges) {
      const { cx, cy, w: wide, h, door } = s.plan;
      for (let y = cy; y < cy + h; y++) for (let x = cx; x < cx + wide; x++) expect(canPlace(w, x, y, null)).toBe(false);
      for (const dx of [0, 1]) for (const dy of [1, 2]) expect(canPlace(w, door.cx + dx, door.cy + dy, null)).toBe(false);
      expect(canPlace(w, door.cx, door.cy + 4, null)).toBe(true);
    }
  });
});

describe('enemigos con la puerta cerrada', () => {
  it.each(CITIES.map((m) => [m.name, m] as const))('en %s deambulan por la zona sin amontonarse en la puerta', (_name, map) => {
    const w = quiet({ map, seed: 5 });
    for (const s of w.refuges) {
      for (const e of enemies(w)) e.dead = true;
      lockIn(w, s);
      const { x, y } = s.plan.porch;
      // Llegan todos por el mismo lado, apretados contra la puerta.
      for (let i = 0; i < 40; i++) foe(w, i % 13 === 0 ? 'devil' : i % 17 === 0 ? 'convict' : 'zombie', x - 50 + (i % 5) * 25, y + 4 + Math.floor(i / 5) * 6);
      run(w, 25);
      const list = enemies(w);
      expect(list).toHaveLength(40);
      expect(list.every((e) => e.roaming && !inside(s, e))).toBe(true);
      const away = list.map((e) => s.lair.distanceAt(e.x, e.y) / CELL);
      // Cerca de la puerta quedan pocos, y nadie se va de la zona.
      expect(away.filter((d) => d < 2.5).length).toBeLessThanOrEqual(6);
      expect(Math.max(...away)).toBeLessThan(18);
      // No se quedan plantados: en unos segundos casi todos han cambiado de lugar.
      const before = list.map((e) => [e.x, e.y]);
      run(w, 6);
      expect(list.filter((e, i) => Math.hypot(e.x - before[i][0], e.y - before[i][1]) > 12).length).toBeGreaterThan(25);
      // Y repartidos: ninguno queda metido en un montón.
      const crowd = list.map((e) => list.filter((o) => o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 1.2 * CELL).length);
      expect(crowd.reduce((a, b) => a + b, 0) / crowd.length).toBeLessThan(3.2);
    }
  });

  it('los que vienen de lejos se acercan a la zona', () => {
    const w = quiet({ seed: 3 });
    const [s] = w.refuges;
    lockIn(w, s);
    const [gate] = w.map.gates.filter((g) => g.cy === 0);
    const e = foe(w, 'zombie', gate.x, gate.y + CELL, 90);
    run(w, 40);
    expect(e.roaming).toBe(true);
    expect(s.lair.distanceAt(e.x, e.y)).toBeLessThan(14 * CELL);
  });

  it('apenas se abre, vuelven a perseguir', () => {
    const w = quiet();
    w.invulnerable = true;
    const [s] = w.refuges;
    lockIn(w, s);
    const e = foe(w, 'zombie', s.plan.porch.x, s.plan.porch.y + 4 * CELL);
    run(w, 2);
    expect([e.roaming, e.target]).toEqual([true, -1]);
    atDoor(w, s, true);
    press(w);
    run(w, 0.3);
    expect([e.roaming, e.target]).toEqual([false, 0]);
    run(w, 6);
    expect(inside(s, e)).toBe(true);
  });

  it('si alguien quedó afuera, van por él', () => {
    const w = quiet();
    const [s] = w.refuges;
    lockIn(w, s);
    const a = mate(w, s.plan.porch.x, s.plan.porch.y + 9 * CELL, 'heavy');
    a.guard = { x: a.x, y: a.y };
    const e = foe(w, 'zombie', a.x + 5 * CELL, a.y);
    run(w, 0.5);
    expect([e.roaming, e.foe]).toEqual([false, a]);
  });

  it('en Cooperativo persiguen al que esté afuera', () => {
    const w = quiet({ mode: 'coop' });
    const [s] = w.refuges;
    const [p, partner] = w.players;
    lockIn(w, s, 0);
    [partner.x, partner.y] = [s.plan.porch.x, s.plan.porch.y + 5 * CELL];
    const e = foe(w, 'zombie', partner.x + 4 * CELL, partner.y);
    run(w, 0.5);
    expect(e.target).toBe(partner.index);
    expect(p.health).toBe(PLAYER.maxHealth);
  });

  it('uno que quedó encerrado sigue siendo un peligro adentro', () => {
    const w = quiet();
    const [s] = w.refuges;
    atDoor(w, s, false);
    press(w);
    const e = foe(w, 'zombie', s.plan.left + 2 * CELL, s.plan.top + 2 * CELL);
    lockIn(w, s);
    w.players[0].invulnerable = 0;
    run(w, 8);
    expect(inside(s, e)).toBe(true);
    expect(w.players[0].health).toBeLessThan(PLAYER.maxHealth);
  });

  it('la oleada sigue: siguen entrando mientras se está adentro', () => {
    const w = makeWorld({ map: CUARENTENA, seed: 8, rules: { difficulty: 'expert' } });
    const [s] = w.refuges;
    lockIn(w, s);
    run(w, 30);
    expect(w.survival!.wave).toBe(1);
    expect(enemies(w).length).toBeGreaterThan(40);
    expect(w.players[0].health).toBe(PLAYER.maxHealth);
  });
});

describe('equipos de apoyo', () => {
  it.each(['fbi', 'army', 'heavy'] as const)('entran con su jefe (%s) y nadie se queda en el marco', (squad) => {
    const w = quiet();
    const s = w.refuges[1];
    const p = w.players[0];
    atDoor(w, s, false);
    const team = Array.from({ length: squad === 'heavy' ? 1 : 3 }, (_, i) => mate(w, p.x - 40 + i * 40, p.y + 60, squad));
    run(w, 1);
    press(w);
    [p.x, p.y] = [s.plan.porch.x, s.plan.top + 2.6 * CELL];
    run(w, 5);
    for (const a of team) {
      expect(inside(s, a)).toBe(true);
      expect(a.y).toBeLessThan(s.plan.bottom - CELL + 4);
    }
    // Y salen con él.
    [p.x, p.y] = [s.plan.porch.x, s.plan.porch.y + 5 * CELL];
    run(w, 6);
    for (const a of team) expect(inside(s, a)).toBe(false);
  });

  it('con la orden de quedarse no entran', () => {
    const w = quiet();
    const [s] = w.refuges;
    const p = w.players[0];
    atDoor(w, s, false);
    const a = mate(w, p.x + 60, p.y + 90);
    run(w, 1);
    const post = { x: a.x, y: a.y };
    orderSquad(w, p, 'fbi');
    press(w);
    [p.x, p.y] = [s.plan.porch.x, s.plan.top + 2.6 * CELL];
    run(w, 5);
    expect(Math.hypot(a.x - post.x, a.y - post.y)).toBeLessThan(CELL);
  });

  it('quien queda afuera espera junto a la puerta, peleando, y entra cuando se abre', () => {
    const w = quiet({ seed: 2 });
    const [s] = w.refuges;
    lockIn(w, s);
    const a = mate(w, s.plan.porch.x + 12 * CELL, s.plan.porch.y + 3 * CELL, 'army');
    a.cooldown = 0;
    run(w, 8);
    expect(inside(s, a)).toBe(false);
    expect(Math.hypot(a.x - s.plan.porch.x, a.y - s.plan.porch.y)).toBeLessThan(3.6 * CELL);
    foe(w, 'zombie', a.x + 4 * CELL, a.y + CELL);
    run(w, 1.5);
    expect(w.events.some((e) => e.type === 'agentFire')).toBe(true);
    for (const e of enemies(w)) e.dead = true;
    atDoor(w, s, true);
    press(w);
    [w.players[0].x, w.players[0].y] = [s.plan.porch.x, s.plan.top + 2.6 * CELL];
    run(w, 5);
    expect(inside(s, a)).toBe(true);
  });

  it('quien queda encerrado espera adentro', () => {
    const w = quiet();
    const [s] = w.refuges;
    lockIn(w, s);
    const a = mate(w, s.plan.left + 2 * CELL, s.plan.top + 2 * CELL);
    [w.players[0].x, w.players[0].y] = [s.plan.porch.x, s.plan.porch.y + 6 * CELL];
    run(w, 5);
    expect(inside(s, a)).toBe(true);
    expect(Math.hypot(a.x - s.plan.hall.x, a.y - s.plan.hall.y)).toBeLessThan(3 * CELL);
  });

  it('bajo techo no se lanza una granada de humo, y se conserva', () => {
    for (const id of ['smoke', 'armySmoke', 'juggernaut'] as const) {
      const w = quiet();
      const [s] = w.refuges;
      const { arsenal } = w.players[0];
      lockIn(w, s);
      w.players[0].dir = 6;
      arsenal.fill(id);
      arsenal.select(id);
      const before = arsenal.ammo[id];
      press(w);
      run(w, 3);
      expect([arsenal.current, arsenal.ammo[id], w.airlifts.length]).toEqual([id, before, 0]);
      expect(w.events.some((e) => e.type === 'denied')).toBe(true);
    }
  });

  it('una granada de humo no entra por la puerta abierta, y nadie baja sobre el techo', () => {
    const w = quiet({ seed: 4 });
    const [s] = w.refuges;
    const p = w.players[0];
    atDoor(w, s, false);
    press(w);
    run(w, 0.5);
    p.y = p.py = s.plan.bottom + 2.4 * CELL;
    p.x = p.px = s.plan.porch.x;
    p.dir = 6;
    p.arsenal.fill('smoke');
    p.arsenal.select('smoke');
    press(w);
    run(w, 9);
    expect(w.agents).toHaveLength(3);
    const landed = w.events.filter((e) => e.type === 'agentLanded' || e.type === 'signal');
    expect(landed).toHaveLength(4);
    for (const e of landed) if ('x' in e) expect(underRoof(w, e.x, e.y)).toBe(false);
  });

  it('caben veinte con su jefe sin que ninguno termine en una pared', () => {
    const w = quiet();
    const [s] = w.refuges;
    atDoor(w, s, false);
    press(w);
    const team = Array.from({ length: 20 }, (_, i) => mate(w, s.plan.porch.x - 60 + (i % 5) * 30, s.plan.porch.y + 40 + Math.floor(i / 5) * 30, i % 2 ? 'fbi' : 'army'));
    [w.players[0].x, w.players[0].y] = [s.plan.porch.x, s.plan.top + 2.4 * CELL];
    run(w, 12);
    for (const a of team) expect(isFree(w.terrain, a.x, a.y, BODIES.fbi.radius - 1, true, true)).toBe(true);
    expect(team.filter((a) => inside(s, a)).length).toBeGreaterThan(14);
  });
});

describe('dibujo', () => {
  it.each(CITIES.map((m) => [m.name, m] as const))('%s: cada casilla de muro la tapa una sola cosa, y lo que no es un refugio se dibuja igual que en Duelo', (_, map) => {
    const { cols } = map;
    const { tiles, refuges } = map.sheltered!;
    const pieces = splitWalls(map.sheltered!);
    const cover = new Uint8Array(tiles.length);
    for (const p of pieces) {
      if (p.refuge && p.refuge.part !== 'casa') continue;
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!p.piece || occupies(p.piece, p.cx + x - p.piece.cx, p.cy + y - p.piece.cy)) cover[(p.cy + y) * cols + p.cx + x]++;
    }
    tiles.forEach((tile, i) => {
      const roofed = refugeAt({ refuges }, ((i % cols) + 0.5) * CELL, (Math.floor(i / cols) + 0.5) * CELL) >= 0;
      if (tile === Tile.Wall || roofed) expect(cover[i], `casilla ${i % cols},${Math.floor(i / cols)}`).toBe(1);
    });
    const look = ({ style, cx, cy, w, h, variant, baseY, rise, shade }: WallPiece): string => [style, cx, cy, w, h, variant, baseY, rise, shade].join();
    const usual = new Set(splitWalls(map).map(look));
    for (const p of pieces) if (!p.refuge) expect(usual.has(look(p)), look(p)).toBe(true);
    // Cada refugio da una sola sombra, la del edificio.
    expect(pieces.filter((p) => p.refuge && p.shade > 0)).toHaveLength(3);
  });

  it('el techo se quita solo al que tiene a alguien adentro, y vuelve cuando sale', () => {
    const w = quiet({ mode: 'coop' });
    const [s, other] = w.refuges;
    const pieces = splitWalls(w.map);
    const view = new RefugeView(w, pieces);
    const ctx = { globalAlpha: 1 } as CanvasRenderingContext2D;
    /** Partes que se dibujan, en orden. */
    const shown = (shelter: Shelter): string[] => {
      const list: string[] = [];
      for (const p of pieces) if (p.refuge?.plan === shelter.plan && RefugeView.leads(p)) view.draw(ctx, p, (part, dx) => list.push(`${part.refuge!.part}${dx || ''}`));
      return list;
    };
    const { x, y } = s.plan.hall;
    expect(shown(s)).toEqual(['hoja0', 'hoja1', 'casa']);
    expect(view.hides(x, y)).toBe(true);
    expect(view.hides(s.plan.porch.x, s.plan.porch.y)).toBe(false);
    [w.players[1].x, w.players[1].y] = [x, y];
    view.update(0.1);
    expect(shown(s)).toEqual(['fondo', 'baul', 'baja0', 'baja1', 'frente', 'hoja0', 'hoja1', 'casa']);
    view.update(0.2);
    expect(shown(s)).toEqual(['fondo', 'baul', 'baja0', 'baja1', 'frente']);
    expect(view.hides(x, y)).toBe(false);
    expect(shown(other)).toEqual(['hoja0', 'hoja1', 'casa']);
    // Con la puerta abierta, sus hojas se corren una hacia cada lado.
    s.swing = 1;
    expect(shown(s)).toEqual(['fondo', 'baul', `baja0-${CELL}`, `baja1${CELL}`, 'frente']);
    [w.players[1].x, w.players[1].y] = [s.plan.porch.x, s.plan.porch.y];
    view.update(0.5);
    expect(shown(s)).toEqual([`hoja0-${CELL}`, `hoja1${CELL}`, 'casa']);
    expect(ctx.globalAlpha).toBe(1);
  });

  it('otro hilo encuentra el mapa con refugios por su nombre', () => {
    for (const map of CITIES) {
      expect(mapNamed(nameOf(map))).toBe(map);
      expect(mapNamed(nameOf(map.sheltered!))).toBe(map.sheltered);
      expect(nameOf(map)).not.toBe(nameOf(map.sheltered!));
    }
  });
});

describe('lo demás', () => {
  it('el compañero que vuelve junto a uno encerrado aparece adentro', () => {
    const w = quiet({ mode: 'coop' });
    const [s] = w.refuges;
    const [p, partner] = w.players;
    lockIn(w, s, 0);
    for (const [x, y] of [[s.plan.left + CELL * 1.5, s.plan.top + CELL * 1.5], [s.plan.right - CELL * 1.5, s.plan.bottom - CELL * 1.5]]) {
      [p.x, p.y] = [x, y];
      const spot = findFreeSpot(w, p.x, p.y)!;
      expect(inside(s, spot)).toBe(true);
    }
    partner.invulnerable = 0;
    hurtPlayer(w, partner, 500, { owner: -1, kind: 'enemy' });
    w.survival!.breakIn = 0.01;
    w.survival!.wave = 1;
    run(w, 0.1);
    expect(partner.alive).toBe(true);
    expect(inside(s, partner)).toBe(true);
  });

  it('las puertas dejan los caminos igual que si se calcularan desde cero', () => {
    const w = quiet();
    const costs = { barricade: 260, turret: 260, barrel: 500 };
    const kept = new FlowField(w.terrain, costs);
    for (const s of [...w.refuges, ...w.refuges]) {
      atDoor(w, s, false);
      press(w);
      run(w, 0.5);
      kept.update(s.plan.hall.x, s.plan.hall.y);
      // Otro terreno, que tiene las mismas puertas cerradas desde antes de calcular nada.
      const terrain = new Terrain(w.map);
      for (const b of w.map.barrels) terrain.add('barrel', b.cx, b.cy, 1, -1, 0);
      for (const c of w.map.cars) terrain.park(c);
      for (const { doorway, open } of w.refuges) if (!open) terrain.setTiles(doorway, Tile.Wall);
      const fresh = new FlowField(terrain, costs);
      fresh.update(s.plan.hall.x, s.plan.hall.y);
      expect(kept.dist).toEqual(fresh.dist);
      expect(kept.next).toEqual(fresh.next);
      const [start] = w.map.spawns;
      expect(Number.isFinite(kept.distanceAt(start.x, start.y))).toBe(s.open);
    }
  });

  it('la misma semilla repite la misma partida, con puertas y todo', () => {
    const play = (): string => {
      const w = makeWorld({ map: CUARENTENA, seed: 12, rules: { difficulty: 'expert' } });
      lockIn(w, w.refuges[0]);
      run(w, 20);
      return JSON.stringify(enemies(w).map((e) => [e.x, e.y, e.roaming, e.spotX]));
    };
    expect(play()).toBe(play());
  });
});
