/** Cuarentena: las decisiones del mapa de ciudad que no deben perderse al retocarlo. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CELL } from '../src/config/balance';
import { hurtPlayer } from '../src/entities/players';
import { type CityPiece, LOOKS, RISE } from '../src/render/city/structures';
import { CAR_LOOKS } from '../src/render/city/vehicles';
import { stateOf } from '../src/render/villa/trees';
import { splitWalls } from '../src/render/walls';
import { parseMap } from '../src/world/map';
import { MAPS } from '../src/world/maps';
import { infoOf } from '../src/world/pieces';
import { makeWorld } from './helpers';

const CITY = MAPS.find((m) => m.id === 'cuarentena')!;
/** La otra ciudad tiene sus propias pruebas en villa.test.ts. */
const VILLA = MAPS.find((m) => m.id === 'villa-guayacan')!;

describe('Cuarentena', () => {
  it('tiene el doble de superficie que el mayor de los mapas de tapete, y minimapa', () => {
    const area = (m: { cols: number; rows: number }): number => m.cols * m.rows;
    expect(area(CITY)).toBe(2 * Math.max(...MAPS.filter((m) => m !== CITY && m !== VILLA).map(area)));
    expect(MAPS.filter((m) => m.minimap)).toEqual([CITY, VILLA]);
  });

  it('los zombies entran solo por las orillas', () => {
    for (const g of CITY.gates) expect(g.cx === 0 || g.cy === 0 || g.cx === CITY.cols - 1 || g.cy === CITY.rows - 1).toBe(true);
  });

  it('en Duelo se reaparece lejos del rival, pero no en la otra punta', () => {
    const w = makeWorld({ map: CITY, mode: 'duel' });
    const [p, rival] = w.players;
    p.invulnerable = 0;
    hurtPlayer(w, p, 500, { owner: 1, kind: 'bullet' });
    for (let t = 0; t < 60 * 3; t++) w.step([]);
    expect(p.alive).toBe(true);
    const flow = w.flows[1].zombie;
    flow.update(rival.x, rival.y);
    const d = flow.distanceAt(p.x, p.y) / CELL;
    expect(d).toBeGreaterThan(25);
    expect(d).toBeLessThanOrEqual(CITY.duelReach + 1);
  });
});

describe('Cuarentena con el dibujo de Villa Guayacán', () => {
  const source = readFileSync(new URL('../src/world/maps/19-cuarentena.txt', import.meta.url), 'utf8').replace(/\r/g, '');
  /** Todo lo que cuenta para jugar. El color de un auto y la flor de un árbol solo se ven. */
  const played = ({ cols, rows, tiles, floors, spawns, gates, crates, barrels, structures, cars, duelReach }: typeof CITY): unknown => ({
    cols, rows, tiles, floors, spawns, gates, crates, barrels, duelReach,
    structures: structures.map(({ kind, cx, cy, w, h }) => [kind, cx, cy, w, h]), cars: cars.map(({ kind, dir, cells }) => [kind, dir, cells]),
  });

  it('cambió el dibujo y no el mapa: lo que lleva en el piso va pintado, dentro de sus muros, y no estorba', () => {
    expect(CITY.real).toBe(true);
    expect(CITY.pieces.length).toBeGreaterThan(100);
    for (const { kind, cx, cy, w, h } of CITY.pieces) {
      expect(infoOf(kind).flat, `${kind} ${cx},${cy}`).toBe(true);
      expect(cx > 0 && cy > 0 && cx + w < CITY.cols && cy + h < CITY.rows, `${kind} ${cx},${cy}`).toBe(true);
    }
    const plan = parseMap('cuarentena', source.split('\n---\n').slice(0, 2).join('\n---\n'));
    expect(played(CITY)).toEqual(played(plan));
  });

  it('cada construcción, incluido el muro, sube lo mismo que subía en la maqueta', () => {
    const blocks = splitWalls(CITY).filter((p) => p.style in RISE);
    expect(blocks.length).toBeGreaterThan(200);
    for (const p of blocks) expect(p.rise, `${p.style} ${p.cx},${p.cy}`).toBe(RISE[p.style as CityPiece]);
  });

  it('sus árboles están verdes o en flor: ninguno seco ni quemado', () => {
    const trees = splitWalls(CITY).filter((p) => p.style === 'arbol').map((p) => ({ at: `${p.cx},${p.cy}`, state: stateOf((p.look % LOOKS.arbol!) >> 1) }));
    expect(trees.filter((t) => t.state === 'seco' || t.state === 'quemado')).toEqual([]);
    expect(trees.filter((t) => t.state === 'flor')).toHaveLength(CITY.structures.filter((s) => s.bloom).length);
  });

  it('dos autos, árboles o carpas idénticos nunca quedan uno al lado del otro: de eso se encarga `variedad`', () => {
    const things = [
      ...CITY.cars.map((c) => ({ name: `${c.kind} ${c.look! % CAR_LOOKS}`, cx: c.cells[0].cx, cy: c.cells[0].cy })),
      ...splitWalls(CITY).filter((p) => ['arbol', 'carpa', 'contenedor', 'torre', 'camion'].includes(p.style)).map((p) => ({ name: `${p.style} ${p.w}x${p.h} ${p.look}`, cx: p.cx, cy: p.cy })),
    ];
    const twins = things.flatMap((a, i) => things.slice(i + 1).filter((b) => a.name === b.name && Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy) < 8).map((b) => `${a.name}: ${a.cx},${a.cy} y ${b.cx},${b.cy}`));
    expect(twins).toEqual([]);
  });

  it('lo que pide distinto en el encabezado es solo suyo: Villa Guayacán y los demás siguen con lo normal', () => {
    const asks = ({ wallRise, doubleLine, variety, loadsAll, ahead }: typeof CITY): unknown => [wallRise, doubleLine, variety > 0, loadsAll, ahead];
    expect(asks(CITY)).toEqual([RISE.muro, 5, true, true, 5]);
    for (const m of MAPS) if (m !== CITY) expect(asks(m), m.name).toEqual([null, null, false, false, 0]);
  });

  it('avisa si se le pide flor a algo que no es un árbol, o de un color que no hay', () => {
    const add = (line: string) => () => parseMap('cuarentena', `${source}\n${line}\n`);
    expect(add('florece rosa 23,9')).not.toThrow();
    expect(add('florece rosa 60,41')).toThrow('no hay ningún árbol en 60,41');
    expect(add('florece azul 23,9')).toThrow(/línea \d+/);
  });
});
