import { describe, expect, it } from 'vitest';
import { REFUGE_ONLY, WEAPON_IDS, WEAPON_LIST } from '../src/config/weapons';
import { defaultBindings, Input } from '../src/core/input';

const make = (): Input => new Input(defaultBindings());

describe('teclado', () => {
  it('los dos jugadores se mueven y disparan a la vez sin interferirse', () => {
    const input = make();
    for (const code of ['ArrowRight', 'ArrowUp', 'Slash', 'KeyA', 'KeyS', 'Space']) input.down(code);
    const [one, two] = input.read(2);
    expect(one).toMatchObject({ x: 1, y: -1, fire: true, firePressed: true });
    expect(two).toMatchObject({ x: -1, y: 1, fire: true, firePressed: true });
    expect(input.read(2)[0]).toMatchObject({ x: 1, fire: true, firePressed: false });
  });

  it('en Un jugador valen los dos esquemas y los números eligen arma', () => {
    const input = make();
    input.down('KeyD');
    input.down('Slash');
    input.down('Digit7');
    expect(input.read(1)).toEqual([expect.objectContaining({ x: 1, fire: true, select: 'flamethrower' })]);
    input.down('Digit4');
    expect(input.read(2)[0].select).toBeNull();
  });

  /** Copia independiente de la lista pedida. */
  const KEYS = [
    ['Digit1', 'pistol'], ['Digit2', 'uzi'], ['Digit3', 'shotgun'], ['Digit4', 'ak47'], ['Digit5', 'grenade'], ['Digit6', 'claymore'],
    ['Digit7', 'flamethrower'], ['Digit8', 'rocket'], ['Digit9', 'minigun'], ['Digit0', 'rail'],
    ['KeyZ', 'barrel'], ['KeyX', 'barricade'], ['KeyC', 'sentry'], ['KeyV', 'mortar'], ['KeyB', 'launcher'],
    ['KeyF', 'smoke'], ['KeyG', 'armySmoke'], ['KeyH', 'juggernaut'],
  ] as const;

  it('cada tecla elige lo suyo: armas en los números, defensas de la Z a la B y refuerzos en F, G y H', () => {
    const input = make();
    for (const [code, weapon] of KEYS) {
      for (const key of [code, code.replace('Digit', 'Numpad')]) {
        input.down(key);
        expect(input.read(1)[0].select).toBe(weapon);
        input.up(key);
      }
    }
  });

  it('solo la carga remota y lo que se compra en los refugios se quedan sin tecla propia, y el recorrido de armas sigue el orden del teclado', () => {
    expect(WEAPON_LIST.filter((w) => !w.key).map((w) => w.id)).toEqual(['m16', 'molotov', 'decoy', 'charge']);
    expect(WEAPON_IDS.filter((id) => id !== 'charge' && !REFUGE_ONLY.includes(id))).toEqual(KEYS.map(([, id]) => id));
    expect(WEAPON_IDS.indexOf('charge')).toBe(WEAPON_IDS.indexOf('rail') + 1);
  });

  it('ninguna tecla de arma se usa para moverse, disparar, pausar o silenciar, y si se asigna a otra acción manda esa acción', () => {
    const taken = [...defaultBindings().flatMap((b) => Object.values(b)), 'KeyP', 'KeyM', 'Escape'];
    for (const [code] of KEYS) expect(taken).not.toContain(code);
    const custom = defaultBindings();
    custom[1].next = 'KeyX';
    const other = new Input(custom);
    other.down('KeyX');
    expect(other.read(1)[0]).toMatchObject({ select: null, cycle: 1 });
  });

  it('F, G y H sacan su granada de humo; con Ctrl le dan la orden a ese equipo y no cambian de arma', () => {
    const input = make();
    for (const [code, select, order] of [['KeyF', 'smoke', 'fbi'], ['KeyG', 'armySmoke', 'army'], ['KeyH', 'juggernaut', 'heavy']] as const) {
      input.down(code);
      expect(input.read(1)[0]).toMatchObject({ select, order: null });
      input.up(code);
      input.down(code, true);
      expect(input.read(1)[0]).toMatchObject({ select: null, order });
      // Una pulsación es una sola orden, aunque se mantenga.
      input.down(code, true);
      expect(input.read(1)[0]).toMatchObject({ select: null, order: null });
      input.up(code);
    }
  });

  it('Ctrl con otra tecla no cambia nada: se sigue moviendo, disparando y eligiendo arma', () => {
    const input = make();
    for (const code of ['KeyD', 'Space', 'KeyZ']) input.down(code, true);
    expect(input.read(1)[0]).toMatchObject({ x: 1, fire: true, firePressed: true, select: 'barrel', order: null });
  });

  it('la orden es solo de Un jugador', () => {
    const input = make();
    input.down('KeyG', true);
    expect(input.read(2).map((c) => c.order)).toEqual([null, null]);
    expect(input.read(1)[0].order).toBeNull();
  });

  it('si G o Ctrl se asignaron a otra acción, manda esa acción', () => {
    const custom = defaultBindings();
    custom[1].next = 'KeyG';
    custom[1].fire = 'ControlLeft';
    const input = new Input(custom);
    input.down('KeyG', true);
    expect(input.read(1)[0]).toMatchObject({ cycle: 1, select: null, order: null });
    // Dispara con el Ctrl izquierdo y, sin soltarlo, saca la granada del FBI.
    input.down('ControlLeft', true);
    input.down('KeyF', true);
    expect(input.read(1)[0]).toMatchObject({ fire: true, select: 'smoke', order: null });
    input.up('ControlLeft');
    input.up('KeyF');
    // Con el otro Ctrl sí da la orden.
    input.down('KeyF', true);
    expect(input.read(1)[0]).toMatchObject({ select: null, order: 'fbi' });
  });

  it('con dos direcciones opuestas manda la última y al soltarla vuelve la otra', () => {
    const input = make();
    input.down('ArrowLeft');
    input.down('ArrowRight');
    expect(input.read(1)[0].x).toBe(1);
    input.up('ArrowRight');
    expect(input.read(1)[0].x).toBe(-1);
  });

  it('no pierde un toque más corto que un tick', () => {
    const input = make();
    input.down('Space');
    input.up('Space');
    expect(input.read(1)[0]).toMatchObject({ fire: true, firePressed: true });
    expect(input.read(1)[0].fire).toBe(false);
  });

  it('al perder el foco suelta todo', () => {
    const input = make();
    input.down('ArrowLeft');
    input.clear();
    expect(input.read(1)[0].x).toBe(0);
  });
});
