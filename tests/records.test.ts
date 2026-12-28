import { describe, expect, it } from 'vitest';
import { countsForRecord, defaultOptions, MAX_RECORDS, readBindings, readOptions, RECORD_OPTIONS, Store } from '../src/core/storage';
import { defaultBindings } from '../src/core/input';

const memory = (): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); } };
};
const entry = (score: number, name = 'Ana') => ({ name, score, wave: 3, combo: 12 });

describe('anulación de récords', () => {
  it('con las opciones por defecto, la partida cuenta', () => {
    expect(countsForRecord('single', defaultOptions())).toBe(true);
    expect(countsForRecord('coop', defaultOptions())).toBe(true);
  });

  it.each(RECORD_OPTIONS)('cambiar «%s» la anula', (key) => {
    expect(countsForRecord('single', { ...defaultOptions(), [key]: false })).toBe(false);
  });

  it('dificultad, velocidad y meta del duelo no la anulan; el duelo nunca cuenta', () => {
    expect(countsForRecord('single', { ...defaultOptions(), difficulty: 'nightmare', speed: 'slow', duelGoal: 50 })).toBe(true);
    expect(countsForRecord('duel', defaultOptions())).toBe(false);
  });
});

describe('tabla de récords', () => {
  it('guarda los diez mejores en orden, por mapa, modo y dificultad', () => {
    const backend = memory();
    const store = new Store(backend);
    for (let i = 1; i <= 14; i++) store.addRecord('single', 'la-mesa', 'beginner', entry(i * 100));
    const list = store.top('single', 'la-mesa', 'beginner');
    expect(list).toHaveLength(MAX_RECORDS);
    expect(list[0].score).toBe(1400);
    expect(list[9].score).toBe(500);
    expect(store.rank('single', 'la-mesa', 'beginner', 450)).toBe(-1);
    expect(store.rank('single', 'la-mesa', 'beginner', 1350)).toBe(1);
    expect(store.top('coop', 'la-mesa', 'beginner')).toHaveLength(0);
    expect(store.top('single', 'la-mesa', 'expert')).toHaveLength(0);
    expect(new Store(backend).top('single', 'la-mesa', 'beginner')).toEqual(list);
  });

  it('un puntaje de cero no entra', () => {
    expect(new Store(memory()).rank('single', 'x', 'beginner', 0)).toBe(-1);
  });
});

describe('datos guardados', () => {
  it('recupera opciones y controles, y repara los dañados', () => {
    const backend = memory();
    const store = new Store(backend);
    store.options.difficulty = 'expert';
    store.saveOptions();
    store.bindings[0].fire = 'KeyJ';
    store.saveBindings();
    const again = new Store(backend);
    expect(again.options.difficulty).toBe('expert');
    expect(again.bindings[0].fire).toBe('KeyJ');

    expect(readOptions({ difficulty: 'imposible', collision: 'no', duelGoal: 7 })).toEqual(defaultOptions());
    expect(readBindings([{ up: 'KeyW' }, {}])).toEqual(defaultBindings());
    // Las opciones guardadas por una versión anterior traían «fuego amigo»: se ignora y no anula récords.
    const old = readOptions({ ...defaultOptions(), friendlyFire: false });
    expect(old).toEqual(defaultOptions());
    expect(countsForRecord('single', old)).toBe(true);
    const repeated = defaultBindings();
    repeated[0].fire = repeated[1].fire;
    expect(readBindings(repeated)).toEqual(defaultBindings());
    for (const key of backend.data.keys()) backend.data.set(key, '{roto');
    expect(new Store(backend).options).toEqual(defaultOptions());
  });

  it('funciona aunque el navegador no permita guardar', () => {
    const store = new Store(null);
    expect(store.persistent).toBe(false);
    expect(store.addRecord('single', 'a', 'beginner', entry(500))).toBe(0);
    expect(store.top('single', 'a', 'beginner')).toHaveLength(1);
  });
});
