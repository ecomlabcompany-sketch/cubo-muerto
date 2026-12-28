/**
 * Campo de nombre. Es un <input> real colocado sobre el lienzo para que funcionen
 * los acentos, la ñ y el resto de la escritura normal.
 */
import type { Screen } from '../core/screen';

export class NameInput {
  private readonly element: HTMLInputElement;
  private readonly place = (): void => this.fit();
  visible = false;

  constructor(
    private readonly screen: Screen, private readonly rect: { x: number; y: number; w: number; h: number },
    initial: string, onEnter: () => void,
  ) {
    const el = document.createElement('input');
    el.type = 'text';
    el.maxLength = 14;
    el.value = initial;
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.placeholder = 'Tu nombre';
    el.setAttribute('aria-label', 'Tu nombre');
    el.className = 'name-input';
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        onEnter();
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        el.blur();
      }
    });
    this.element = el;
  }

  get value(): string {
    return this.element.value;
  }

  show(): void {
    if (this.visible) return;
    this.visible = true;
    document.body.appendChild(this.element);
    this.fit();
    window.addEventListener('resize', this.place);
    this.element.focus();
    this.element.select();
  }

  hide(): void {
    if (!this.visible) return;
    this.visible = false;
    window.removeEventListener('resize', this.place);
    this.element.remove();
  }

  private fit(): void {
    this.screen.fit();
    const canvas = this.screen.canvas.getBoundingClientRect();
    const k = canvas.width / this.screen.w;
    const { w, h } = this.rect;
    const x = this.screen.left + this.rect.x;
    const y = this.screen.top + this.rect.y;
    Object.assign(this.element.style, {
      left: `${canvas.left + x * k}px`, top: `${canvas.top + y * k}px`, width: `${w * k}px`, height: `${h * k}px`, fontSize: `${17 * k}px`,
    });
  }
}
