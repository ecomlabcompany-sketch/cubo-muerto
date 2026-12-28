import type { WeaponId } from '../config/types';
import { WEAPON_INFO } from '../config/weapons';

/**
 * Nombre visible de cada tecla. El juego guarda la posición física (event.code), pero en pantalla
 * muestra lo que la tecla tiene escrito en el teclado del usuario.
 */
const FIXED: Readonly<Record<string, string>> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espacio', Enter: 'Intro', Tab: 'Tab',
  Backspace: 'Retroceso', Delete: 'Supr', Insert: 'Ins', Home: 'Inicio', End: 'Fin', PageUp: 'Re Pág', PageDown: 'Av Pág',
  ShiftLeft: 'Mayús izq', ShiftRight: 'Mayús der', ControlLeft: 'Ctrl izq', ControlRight: 'Ctrl der', AltLeft: 'Alt',
  AltRight: 'Alt Gr', CapsLock: 'Bloq Mayús', NumpadEnter: 'Intro num', NumpadAdd: 'Num +', NumpadSubtract: 'Num -',
  NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
};

/** Etiquetas de un teclado estadounidense: solo se usan si no hay información mejor. */
const FALLBACK: Readonly<Record<string, string>> = {
  Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '<',
};

interface KeyboardLayout { get(code: string): string | undefined }

export class KeyLabels {
  private layout: KeyboardLayout | null = null;

  /** `learned` se comparte con las preferencias guardadas. */
  constructor(private readonly learned: Record<string, string>, private readonly onLearn: () => void) {
    const keyboard = (navigator as Navigator & { keyboard?: { getLayoutMap?(): Promise<KeyboardLayout> } }).keyboard;
    keyboard?.getLayoutMap?.().then((map) => { this.layout = map; }, () => { /* no disponible: se aprende al pulsar */ });
  }

  /** Aprende la etiqueta real cuando la tecla se pulsa sola. */
  observe(e: KeyboardEvent): void {
    if (e.key.length !== 1 || e.key === ' ' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.getModifierState('CapsLock') && e.code.startsWith('Key') === false) return;
    if (this.learned[e.code] === e.key) return;
    this.learned[e.code] = e.key;
    this.onLearn();
  }

  /** La que elige un arma, o nada si no tiene. */
  ofWeapon(id: WeaponId): string {
    const { key } = WEAPON_INFO[id];
    return key ? this.get(key) : '';
  }

  get(code: string): string {
    if (FIXED[code]) return FIXED[code];
    const real = this.layout?.get(code) ?? this.learned[code];
    if (real && !code.startsWith('Numpad')) return real.toLocaleUpperCase('es');
    if (FALLBACK[code]) return FALLBACK[code];
    return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
  }
}
