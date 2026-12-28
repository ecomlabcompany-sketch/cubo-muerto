import { describe, expect, it } from 'vitest';
import { CELL, DIFFICULTY, WEAPONS } from '../src/config/balance';
import { MILESTONES, milestoneLabel, milestoneMessage } from '../src/config/milestones';
import type { DifficultyId } from '../src/config/types';
import { computeStats, Unlocks } from '../src/systems/unlocks';
import { makeWorld } from './helpers';

/** Copia independiente de la lista pedida: número y texto de cada hito. */
const EXPECTED = `2 UZI|3 Pistola+ Fuego veloz|5 AK-47|7 UZI+ Fuego rápido|8 Pistola+ Daño doble|10 ESCOPETA|12 UZI+ Largo alcance|13 AK-47+ Fuego rápido|15 BARRIL
17 AK-47+ Munición doble|18 Escopeta+ Fuego veloz|19 UZI+ Daño doble|20 GRANADA|21 Escopeta+ Munición doble|23 AK-47+ Largo alcance
25 TORRETA|26 Barril+ Munición doble|28 REFUERZOS FBI|30 BARRICADA|31 Escopeta+ Disparo ancho|32 Barril+ Gran explosión
33 Granada+ Explosión en racimo|34 Torreta+ Fuego veloz|35 Escopeta+ Largo alcance|36 Barril+ Munición cuádruple
37 Barricada+ Reforzada|39 AK-47+ Munición cuádruple|40 MINA CLAYMORE|41 Escopeta+ Munición cuádruple
42 Granada+ Munición doble|43 Escopeta+ Fuego rápido|44 Barril+ Explosión mayor|45 Granada+ Gran explosión|46 REFUERZOS MILITARES
47 Claymore+ Explosión en racimo|48 AK-47+ Daño doble|49 Torreta+ Daño doble|50 COHETE|51 Escopeta+ Disparo más ancho
52 Granada+ Munición cuádruple|53 Barricada+ Blindada|54 Claymore+ Munición doble|55 CARGA REMOTA
56 Escopeta+ Daño doble|57 Granada+ Explosión mayor|58 Claymore+ Gran explosión|59 Cohete+ Fuego veloz|60 MORTERO
61 AK-47+ Alcance infinito|62 Claymore+ Explosión mayor|63 Carga+ Explosión en racimo
64 Claymore+ Munición cuádruple|65 Torreta+ Largo alcance|66 Cohete+ Munición doble|67 Mortero+ Fuego veloz
68 Carga+ Munición doble|70 CAÑÓN DE RIEL|72 Cohete+ Gran explosión|73 LANZALLAMAS|74 Carga+ Gran explosión|75 LANZACOHETES
76 Carga+ Munición cuádruple|77 Mortero+ Gran explosión|78 Riel+ Fuego veloz|80 Riel+ Munición doble
82 Torreta+ Fuego rápido|83 Lanzallamas+ Daño doble|85 Cohete+ Munición cuádruple|87 Lanzacohetes+ Fuego veloz|88 Lanzallamas+ Llama ancha|90 AK-47+ Daño cuádruple
92 Mortero+ Largo alcance|93 MINIGUN|94 Lanzallamas+ Largo alcance|95 Carga+ Explosión mayor|97 Lanzacohetes+ Gran explosión|99 JUGGERNAUT|100 Riel+ Fuego rápido|101 Minigun+ Largo alcance
102 Lanzallamas+ Fuego persistente|103 Mortero+ Explosión en racimo|105 Cohete+ Explosión mayor|107 Minigun+ Daño doble|108 Lanzacohetes+ Salva doble|110 Riel+ Munición cuádruple
112 Lanzallamas+ Daño cuádruple|115 Mortero+ Explosión mayor|118 Torreta+ Daño cuádruple|120 Cohete+ Fuego rápido|122 Lanzacohetes+ Fuego rápido
125 Riel+ Largo alcance`.split(/[|\n]/);

describe('hitos', () => {
  it('son los 91 pedidos: 18 armas y 73 mejoras, en su número exacto', () => {
    expect(MILESTONES.map((m) => `${m.at} ${milestoneLabel(m)}`)).toEqual(EXPECTED);
    expect(MILESTONES).toHaveLength(91);
    expect(MILESTONES.filter((m) => !m.upgrade)).toHaveLength(18);
    expect(MILESTONES.filter((m) => m.upgrade)).toHaveLength(73);
  });

  it('cada uno llega justo en su número, ni antes ni después', () => {
    const u = new Unlocks();
    for (let m = 1; m <= 130; m++) {
      const gained = u.advance(m);
      expect(gained).toEqual(MILESTONES.filter((x) => x.at === m));
    }
    expect(u.reached).toHaveLength(91);
  });

  it('son permanentes: bajar el combo no quita nada ni los repite', () => {
    const w = makeWorld();
    w.combo.set(20);
    w.unlocks.advance(w.combo.multiplier);
    const before = w.unlocks.reached.length;
    w.combo.set(1);
    expect(w.unlocks.advance(w.combo.multiplier)).toEqual([]);
    expect(w.unlocks.reached).toHaveLength(before);
    expect(w.unlocks.weapons.has('grenade')).toBe(true);
    expect(w.unlocks.advance(20)).toEqual([]);
  });

  it('avisa con el texto pedido', () => {
    expect(milestoneMessage(MILESTONES[0])).toBe('Nueva arma: UZI');
    expect(milestoneMessage(MILESTONES[3])).toBe('UZI+: Fuego rápido');
  });
});

describe('mejoras', () => {
  const at = (n: number) => MILESTONES.filter((m) => m.at <= n);

  it('reemplazan a la anterior de su familia, no se acumulan', () => {
    expect(computeStats('ak47', at(48)).damage).toBe(48);
    expect(computeStats('ak47', at(90)).damage).toBe(96);
    expect(computeStats('shotgun', at(18)).rate).toBeCloseTo(1.4 * 1.5);
    expect(computeStats('shotgun', at(43)).rate).toBeCloseTo(1.4 * 2.25);
    expect(computeStats('shotgun', at(31)).spread).toBe(40);
    expect(computeStats('shotgun', at(51)).spread).toBe(60);
    expect(computeStats('rocket', at(72)).blastRadius).toBeCloseTo(WEAPONS.rocket.blastRadius * 1.35);
    expect(computeStats('rocket', at(105)).blastRadius).toBeCloseTo(WEAPONS.rocket.blastRadius * 1.75);
  });

  it('la barricada mejora su resistencia y el lanzacohetes, los cohetes por salva', () => {
    expect([30, 37, 53].map((n) => computeStats('barricade', at(n)).health)).toEqual([300, 600, 1200]);
    expect([75, 108].map((n) => computeStats('launcher', at(n)).pellets)).toEqual([1, 2]);
  });

  it('el lanzallamas gana daño, apertura, alcance y duración, cada uno en su número', () => {
    const base = WEAPONS.flamethrower;
    const s = (n: number) => computeStats('flamethrower', at(n));
    expect(s(73)).toMatchObject({ damage: base.damage, spread: base.spread, range: 4 * CELL, burn: base.burn });
    expect(s(83).damage).toBe(base.damage * 2);
    expect(s(88).spread).toBeGreaterThan(base.spread);
    expect(s(94).range).toBe(6 * CELL);
    expect(s(102).burn).toBe(base.burn * 2);
    expect(s(112).damage).toBe(base.damage * 4);
  });

  it('el riel pasa a alcance infinito con «largo alcance»', () => {
    expect(computeStats('rail', at(124)).range).toBe(WEAPONS.rail.range);
    expect(computeStats('rail', at(125)).range).toBe(Infinity);
    expect(computeStats('ak47', at(23)).range).toBeCloseTo(WEAPONS.ak47.range * 1.5);
    expect(computeStats('ak47', at(61)).range).toBe(Infinity);
  });
});

describe('inicio según la dificultad', () => {
  const cases: [DifficultyId, number, number][] = [
    ['beginner', 1, 0], ['intermediate', 10, 6], ['expert', 30, 19], ['nightmare', 50, 38],
  ];
  it.each(cases)('%s empieza en x%i con %i hitos y solo la pistola', (difficulty, multiplier, count) => {
    expect(DIFFICULTY[difficulty].multiplier).toBe(multiplier);
    const w = makeWorld({ rules: { difficulty } });
    expect(w.combo.multiplier).toBe(multiplier);
    expect(w.unlocks.reached).toHaveLength(count);
    expect(MILESTONES.filter((m) => m.at <= multiplier)).toHaveLength(count);
    const { ammo, current } = w.players[0].arsenal;
    expect(current).toBe('pistol');
    expect(Object.entries(ammo).filter(([, n]) => n > 0).map(([id]) => id)).toEqual(['pistol']);
  });
});
