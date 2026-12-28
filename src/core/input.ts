/** Teclado: qué tecla hace qué, y las órdenes de cada jugador en cada tick. */
import { SODA } from '../config/balance';
import type { SquadId, WeaponId } from '../config/types';
import { KEY_CODES, SMOKE_IDS, SQUAD_OF, WEAPON_INFO, WEAPON_LIST } from '../config/weapons';
import type { Command } from '../entities/entities';

export type Action = 'up' | 'down' | 'left' | 'right' | 'fire' | 'next' | 'prev' | 'reload';
export type Binding = Record<Action, string>;
/** Teclas del jugador 1 y del jugador 2, por posición física. */
export type Bindings = [Binding, Binding];

export const ACTIONS: readonly { id: Action; label: string }[] = [
  { id: 'up', label: 'Arriba' },
  { id: 'down', label: 'Abajo' },
  { id: 'left', label: 'Izquierda' },
  { id: 'right', label: 'Derecha' },
  { id: 'fire', label: 'Disparar / usar' },
  { id: 'next', label: 'Arma siguiente' },
  { id: 'prev', label: 'Arma anterior' },
  { id: 'reload', label: 'Recargar' },
];

export const defaultBindings = (): Bindings => [
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', fire: 'Slash', next: 'Period', prev: 'Comma', reload: 'ShiftRight' },
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', fire: 'Space', next: 'KeyE', prev: 'KeyQ', reload: 'KeyR' },
];

/** Teclas con un uso fijo: no se pueden reasignar. */
export const RESERVED: Readonly<Record<string, string>> = {
  KeyP: 'Pausa', KeyM: 'Silenciar', Escape: 'Pausa',
  ...Object.fromEntries(WEAPON_LIST.filter((w) => w.key?.startsWith('Digit')).map((w) => [w.key, 'Elegir arma'])),
};

/** Teclas que eligen un arma directamente. Los números también valen en el teclado numérico. */
const DIRECT = new Map<string, WeaponId>(WEAPON_LIST.flatMap(({ id, key }) => (key ? [
  [key, id], [key.replace('Digit', 'Numpad'), id],
] : [])));

/** Qué número de tecla es cada una, contado desde 0: donde el jugador escoge qué lleva en cada número, eso es lo que cuenta. */
const KEYS = new Map(KEY_CODES.flatMap((code, i): [string, number][] => [[code, i], [code.replace('Digit', 'Numpad'), i]]));

/** Con Ctrl, la tecla de una granada de humo no la saca: le da una orden a su equipo. */
const ORDERS = new Map<string, SquadId>(SMOKE_IDS.map((id) => [WEAPON_INFO[id].key!, SQUAD_OF[id]]));
const CTRL_KEYS = ['ControlLeft', 'ControlRight'] as const;

export class Input {
  private readonly held = new Set<string>();
  /** Teclas pulsadas desde el último tick, para no perder toques muy cortos. */
  private pressed = new Set<string>();
  /** Equipo que recibió una orden desde el último tick. */
  private order: SquadId | null = null;
  /** Teclas que se tocaron dos veces seguidas desde el último tick, y la última que se pulsó, con su hora en milisegundos. */
  private doubled = new Set<string>();
  private last = { code: '', time: -Infinity };
  /** Turno en que se pulsó cada tecla: con dos opuestas manda la última. */
  private readonly turns = new Map<string, number>();
  private clock = 0;

  constructor(public bindings: Bindings) {}

  /** ¿La usa alguna acción del juego? Sirve para bloquear su función en el navegador. */
  isGameKey(code: string): boolean {
    return code in RESERVED || DIRECT.has(code) || this.isBound(code);
  }

  private isBound(code: string): boolean {
    return this.bindings.some((b) => Object.values(b).includes(code));
  }

  /** `ctrl`: se pulsó con Ctrl. `now`: la hora, en milisegundos. */
  down(code: string, ctrl = false, now = performance.now()): void {
    if (!this.held.has(code)) {
      const squad = ctrl && !this.isBound(code) && !this.ctrlIsBusy() ? ORDERS.get(code) : undefined;
      if (squad) this.order = squad;
      else {
        this.pressed.add(code);
        if (code === this.last.code && now - this.last.time <= SODA.taps * 1000) this.doubled.add(code);
        this.last = { code, time: now };
        this.turns.set(code, ++this.clock);
      }
    }
    this.held.add(code);
  }

  /** ¿Está usando Ctrl para otra acción? Quien dispara con Ctrl no debe dar órdenes al cambiar de arma. */
  private ctrlIsBusy(): boolean {
    return CTRL_KEYS.some((code) => this.isBound(code) && this.held.has(code));
  }

  up(code: string): void {
    this.held.delete(code);
  }

  clear(): void {
    this.held.clear();
    this.pressed.clear();
    this.doubled.clear();
    this.last = { code: '', time: -Infinity };
    this.order = null;
  }

  /**
   * Órdenes para el siguiente tick. En Un jugador valen los dos esquemas de teclas a la vez y hay teclas para
   * elegir cada arma y para mandar a los equipos de apoyo. Si una de ellas se asignó a otra acción, manda esa acción.
   */
  read(players: 1 | 2): Command[] {
    const commands = players === 1
      ? [this.command(this.bindings)]
      : this.bindings.map((b) => this.command([b]));
    if (players === 1) {
      for (const code of this.pressed) {
        if (this.isBound(code)) continue;
        commands[0].select = DIRECT.get(code) ?? commands[0].select;
        commands[0].key = KEYS.get(code) ?? commands[0].key;
      }
      commands[0].order = this.order;
    }
    this.pressed = new Set();
    this.doubled = new Set();
    this.order = null;
    return commands;
  }

  private command(schemes: readonly Binding[]): Command {
    const newest = (action: Action): number => {
      let latest = 0;
      for (const b of schemes) {
        const code = b[action];
        if (this.held.has(code) || this.pressed.has(code)) latest = Math.max(latest, this.turns.get(code) ?? 0);
      }
      return latest;
    };
    const axis = (minus: Action, plus: Action): -1 | 0 | 1 => {
      const a = newest(minus);
      const b = newest(plus);
      return a === b ? 0 : b > a ? 1 : -1;
    };
    const hit = (action: Action): boolean => schemes.some((b) => this.pressed.has(b[action]));
    return {
      x: axis('left', 'right'),
      y: axis('up', 'down'),
      dash: schemes.some((b) => (['up', 'down', 'left', 'right'] as const).some((action) => this.doubled.has(b[action]))),
      fire: newest('fire') > 0,
      firePressed: hit('fire'),
      cycle: hit('next') ? 1 : hit('prev') ? -1 : 0,
      reload: hit('reload'),
      select: null,
      key: null,
      order: null,
    };
  }
}
