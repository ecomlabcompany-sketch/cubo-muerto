/** Cuarentena: las decisiones del mapa de ciudad que no deben perderse al retocarlo. */
import { describe, expect, it } from 'vitest';
import { CELL } from '../src/config/balance';
import { hurtPlayer } from '../src/entities/players';
import { MAPS } from '../src/world/maps';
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
