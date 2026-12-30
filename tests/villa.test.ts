/** Villa Guayacán: las decisiones de la ciudad que no deben perderse al retocarla, y lo que solo ella tiene. */
import { describe, expect, it } from 'vitest';
import { boomOf, CELL, GAS } from '../src/config/balance';
import { hurtPlayer } from '../src/entities/players';
import { splitWalls } from '../src/render/walls';
import { workshop } from '../src/render/workshop';
import { ignite } from '../src/weapons/blasts';
import { Floor, parseMap, Tile, tileAt } from '../src/world/map';
import { MAPS } from '../src/world/maps';
import type { Obstacle } from '../src/world/terrain';
import { makeWorld } from './helpers';
import { deadEnds, hidden, narrowPockets, stadiumDoors } from './layout';

const CITY = MAPS.find((m) => m.id === 'villa-guayacan')!;
const QUARANTINE = MAPS.find((m) => m.id === 'cuarentena')!;
const isGas = (o: Obstacle): boolean => o.car?.kind === 'surtidor' || o.car?.kind === 'tanque';

describe('Villa Guayacán', () => {
  it('es el mapa 20, con el doble de superficie que Cuarentena, minimapa y dibujo realista, como las dos ciudades y nadie más', () => {
    expect(MAPS.indexOf(CITY)).toBe(19);
    expect(CITY.cols * CITY.rows).toBe(2 * QUARANTINE.cols * QUARANTINE.rows);
    expect(CITY.minimap).toBe(true);
    expect(MAPS.filter((m) => m.real).map((m) => m.id)).toEqual([QUARANTINE.id, CITY.id]);
  });

  it('los zombies entran solo por las orillas, y por los cuatro lados', () => {
    const sides = new Set(CITY.gates.map((g) => (g.cy === 0 ? 'norte' : g.cy === CITY.rows - 1 ? 'sur' : g.cx === 0 ? 'oeste' : g.cx === CITY.cols - 1 ? 'este' : 'adentro')));
    expect([...sides].sort()).toEqual(['este', 'norte', 'oeste', 'sur']);
  });

  it('el estadio es grande, con la cancha despejada y solo dos puertas', () => {
    const fields = CITY.pieces.filter((p) => p.kind === 'cancha' && (p.o.tipo ?? 'futbol') === 'futbol');
    expect(fields).toHaveLength(1);
    const { cx, cy, w, h } = fields[0];
    expect(w * h).toBeGreaterThanOrEqual(600);
    const inside = (s: { cx: number; cy: number }): boolean => s.cx >= cx && s.cx < cx + w && s.cy >= cy && s.cy < cy + h;
    for (let y = cy; y < cy + h; y++) for (let x = cx; x < cx + w; x++) expect(tileAt(CITY, x, y)).toBe(Tile.Floor);
    expect(CITY.barrels.filter(inside)).toEqual([]);
    expect(CITY.cars.filter((c) => c.cells.some(inside))).toEqual([]);
    expect(stadiumDoors(CITY)).toHaveLength(2);
  });

  it('ningún callejón queda sin salida ni hay zonas detrás de un paso de una casilla', () => {
    expect(deadEnds(CITY).map((d) => `${d.cx},${d.cy}`)).toEqual([]);
    expect(narrowPockets(CITY).filter((p) => p.size > 5).map((p) => `${p.cx},${p.cy}`)).toEqual([]);
  });

  it('ninguna caja, barril ni aparición queda escondida detrás de un edificio', () => expect(hidden(CITY)).toEqual([]));

  it('no tiene metro: se quitó a pedido', () => {
    expect(CITY.pieces.filter((p) => ['viaducto', 'columna', 'estacion', 'tren'].includes(p.kind))).toEqual([]);
  });

  it('en Duelo se reaparece lejos del rival, pero no en la otra punta, y donde se había anunciado', () => {
    const w = makeWorld({ map: CITY, mode: 'duel' });
    const [p, rival] = w.players;
    p.invulnerable = 0;
    hurtPlayer(w, p, 500, { owner: 1, kind: 'bullet' });
    // El taller dibuja ese lugar mientras se espera: preguntar por él no debe cambiar nada.
    const announced = w.duel!.farthestSpot(rival);
    for (let t = 0; t < 60 * 3; t++) w.step([]);
    expect(p.alive).toBe(true);
    expect([p.x, p.y]).toEqual([announced.x, announced.y]);
    const flow = w.flows[1].zombie;
    flow.update(rival.x, rival.y);
    const d = flow.distanceAt(p.x, p.y) / CELL;
    expect(d).toBeGreaterThan(25);
    expect(d).toBeLessThanOrEqual(CITY.duelReach + 1);
  });

  it('sus construcciones salen siempre en el mismo orden: los hilos que las dibujan las piden por número', () => {
    expect(splitWalls(CITY)).toEqual(splitWalls(CITY));
  });

  it('sin navegador no hay taller, y nadie cuenta con él', () => {
    expect(workshop.open).toBe(false);
  });
});

describe('gasolinera', () => {
  it('los surtidores y el tanque quedan a la vista, nunca debajo del techo', () => {
    const roof = CITY.pieces.find((p) => p.kind === 'gasolinera')!;
    const pumps = CITY.cars.filter((c) => c.kind === 'surtidor' || c.kind === 'tanque');
    expect(pumps.map((c) => c.kind).sort()).toEqual(['surtidor', 'surtidor', 'surtidor', 'tanque']);
    for (const c of pumps) for (const s of c.cells) expect(s.cy >= roof.cy + roof.h + 1 || s.cx < roof.cx || s.cx >= roof.cx + roof.w).toBe(true);
  });

  it('la del tanque es la explosión más grande: bastante mayor que la de un auto', () => {
    expect(boomOf('tanque')).toBe(GAS.tanque);
    expect(boomOf('tanque').blastRadius).toBeGreaterThan(boomOf('auto').blastRadius * 1.5);
    expect(boomOf('surtidor').blastRadius).toBeGreaterThan(boomOf('auto').blastRadius);
  });

  it('con un surtidor vuela todo en cadena, cada uno una sola vez, y lo quemado sigue estorbando', () => {
    const w = makeWorld({ map: CITY, seed: 5, rules: { devils: false } });
    w.invulnerable = true;
    const gas = w.terrain.obstacles.filter(isGas);
    expect(gas).toHaveLength(4);
    let tank = 0;
    ignite(w, gas.find((o) => o.car!.kind === 'surtidor')!, 0);
    for (let i = 0; i < 60 * 12; i++) {
      w.step([]);
      tank += w.drainEvents().filter((e) => e.type === 'explosion' && e.source === 'tank').length;
    }
    expect(gas.every((o) => o.car!.wreck)).toBe(true);
    expect(tank).toBe(1);
    for (const o of gas) for (const cell of o.cells) expect(w.terrain.grid[cell]).toBe(o);
  });
});

describe('segunda sección de un mapa', () => {
  const block = (pieces: string, header = 'tema: ciudad\nestilo: real'): ReturnType<typeof parseMap> => parseMap('cuadra', `nombre: Cuadra\n${header}\n---
########E########
#...............#
#.+...........+.#
#...............#
#..1.........2..#
#........''''''.#
#.*......''''''.#
#........''''''.#
########E########
---
${pieces}`);

  it('levanta construcciones, estaciona autos torcidos y deja caminar sobre lo pintado', () => {
    const map = block('barrio Q1 "Barrio de prueba" suelo=ladera 1,1 15x7\ncasas 2,5 5x3 n=1\ncancha 9,5 6x3 tipo=micro\ntaxi 8,1 mira=arriba giro=14 n=6');
    expect(map.real).toBe(true);
    expect(map.zones.map((z) => [z.code, z.name])).toEqual([['Q1', 'Barrio de prueba']]);
    for (let y = 5; y < 8; y++) for (let x = 2; x < 7; x++) expect(tileAt(map, x, y)).toBe(Tile.Wall);
    expect(map.floors[6 * map.cols + 10]).toBe(Floor.Pitch);
    for (let y = 5; y < 8; y++) for (let x = 9; x < 15; x++) expect(tileAt(map, x, y)).toBe(Tile.Floor);
    expect(map.cars).toHaveLength(1);
    expect(map.cars[0].dir % 2).not.toBe(0);
  });

  it('avisa el renglón de lo que está mal escrito o se encima', () => {
    expect(() => block('casas 2,5 5x3\nnave 9,5 2x2')).toThrow(/línea 16/);
    expect(() => block('casas 1,3 5x3')).toThrow('tapa una caja, un barril o una aparición');
    expect(() => block('casas 2,5 5x3\ncasas 4,6 5x2')).toThrow('choca con otra construcción');
    expect(() => block('casas 13,5 5x3')).toThrow();
  });
});
