/** Con cuántas monedas se empieza: la casilla donde se escribe y lo que llega a la partida. */
import { describe, expect, it } from 'vitest';
import { MONEY } from '../src/config/balance';
import type { ModeId } from '../src/config/types';
import { countsForRecord, defaultOptions, Store } from '../src/core/storage';
import { World } from '../src/modes/world';
import { MoneyField } from '../src/ui/money-field';
import { MAPS } from '../src/world/maps';
import { RULES } from './helpers';

const CITIES = MAPS.filter((m) => m.sheltered !== null);
const play = (money?: number, mode: ModeId = 'single', map = CITIES[0]): World => new World({ map, mode, rules: RULES, characters: ['tito', 'nina'], seed: 1, money });

function field(start: number = MONEY.start): { box: MoneyField; value: () => number; keys: (...list: string[]) => string[] } {
  let value = start;
  const box = new MoneyField(0, 0, 100, 25, () => value, (v) => { value = v; }, () => 0);
  return { box, value: () => value, keys: (...list) => list.map((k) => box.type(k)) };
}

describe('la partida', () => {
  it('empieza con lo que se escogió, en las dos ciudades; sin escoger, con 500', () => {
    for (const map of CITIES) {
      expect(play(undefined, 'single', map).players[0].money).toBe(500);
      for (const money of [0, 1, 3750, 999_999]) expect(play(money, 'single', map).players[0].money).toBe(money);
    }
  });

  it('en Cooperativo cada uno empieza con la cantidad completa', () => {
    expect(play(5000, 'coop').players.map((p) => p.money)).toEqual([5000, 5000]);
  });

  it('donde no se compra no hay monedas, se escoja lo que se escoja', () => {
    expect(play(5000, 'duel').economy).toBeNull();
    for (const map of MAPS.filter((m) => m.sheltered === null)) {
      const w = play(5000, 'single', map);
      expect([w.economy, w.players[0].money]).toEqual([null, 0]);
    }
  });

  it('nunca pasa de 999.999 ni baja de 0', () => {
    expect(MONEY.max).toBe(999_999);
    expect(play(1e9).players[0].money).toBe(999_999);
    expect(play(-5).players[0].money).toBe(0);
  });
});

describe('la casilla', () => {
  it('el primer número reemplaza lo que había, y los miles se separan solos', () => {
    const f = field();
    expect(f.box.text).toBe('500');
    f.box.activate();
    expect(f.box.text).toBe('500');
    f.keys('2', '5', '0', '0', '0');
    expect(f.box.text).toBe('25.000');
    expect(f.value()).toBe(500);
    f.box.finish();
    expect([f.value(), f.box.editing, f.box.text]).toEqual([25_000, false, '25.000']);
  });

  it('enfocada, basta con empezar a escribir', () => {
    const f = field();
    expect(f.keys('7', '0')).toEqual(['written', 'written']);
    f.box.finish();
    expect(f.value()).toBe(70);
  });

  it('un segundo clic deja seguir desde lo que había', () => {
    const f = field();
    f.box.activate();
    f.box.activate();
    f.keys('0');
    expect(f.box.text).toBe('5.000');
  });

  it('borra de a una, y marcada la borra toda', () => {
    const f = field(1234);
    f.box.activate();
    f.box.activate();
    f.keys('Backspace');
    expect(f.box.text).toBe('123');
    f.box.finish();
    f.box.activate();
    f.keys('Backspace');
    expect(f.box.text).toBe('');
  });

  it('vacía o cancelada, se queda con lo que tenía', () => {
    const f = field(1234);
    f.box.activate();
    f.keys('Delete');
    f.box.finish();
    expect(f.value()).toBe(1234);
    f.keys('9', '9');
    f.box.finish(false);
    expect([f.value(), f.box.text]).toEqual([1234, '1.234']);
  });

  it('no deja pasar de seis cifras, ni cuenta los ceros de la izquierda', () => {
    const f = field();
    expect(f.keys(...'9999999')).toEqual([...Array(6).fill('written'), 'refused']);
    expect(f.box.text).toBe('999.999');
    f.box.finish();
    expect(f.value()).toBe(MONEY.max);
    f.keys('0', '0', '4');
    expect(f.box.text).toBe('4');
    f.keys('Delete', '0');
    f.box.finish();
    expect(f.value()).toBe(0);
  });

  it('lo que no es un número no se escribe', () => {
    const f = field();
    expect(f.keys('a', '-', '.', ',', 'e', ' ', 'Enter', 'Backspace')).toEqual(Array(8).fill('ignored'));
    expect(f.box.editing).toBe(false);
  });
});

describe('lo demás', () => {
  it('al abrir el juego vuelve a 500: no se guarda', () => {
    const saved = new Map<string, string>();
    const backend = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
    const store = new Store(backend);
    store.startMoney = 80_000;
    store.savePrefs();
    store.saveOptions();
    expect([...saved.values()].join()).not.toContain('80000');
    expect(new Store(backend).startMoney).toBe(500);
  });

  it('el récord cuenta con cualquier cantidad', () => {
    expect(countsForRecord('single', defaultOptions())).toBe(true);
  });
});
