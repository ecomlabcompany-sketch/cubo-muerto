/**
 * Casilla de las monedas con las que se empieza. Se escribe la cifra: un clic o Intro la abre con lo que tenía marcado, así que el primer
 * número lo reemplaza. Con ella enfocada basta con empezar a escribir. Los miles se separan solos.
 */
import { MONEY } from '../config/balance';
import { INK, ORANGE } from '../config/palette';
import { blockText, blockTextWidth } from '../render/font';
import { grouped } from '../render/coin';
import { focusRing, Widget } from './widgets';

const DIGITS = String(MONEY.max).length;
const SIZE = 12.5;

export class MoneyField extends Widget {
  /** Lo que lleva escrito, o null si no se está escribiendo. */
  private draft: string | null = null;
  /** Lo escrito sigue marcado: la siguiente tecla lo reemplaza. */
  private marked = false;
  private readonly now: () => number;
  private refusedAt = -9;
  private touchedAt = 0;

  constructor(x: number, y: number, w: number, h: number, private readonly get: () => number, private readonly set: (value: number) => void, now: () => number) {
    super(x, y, w, h);
    this.now = now;
  }

  get editing(): boolean {
    return this.draft !== null;
  }

  activate(): void {
    if (this.editing) this.marked = false;
    else {
      this.draft = String(this.get());
      this.marked = true;
    }
    this.touchedAt = this.now();
  }

  /** Deja de escribir. Vacía, o si se cancela, se queda con lo que tenía. */
  finish(keep = true): void {
    if (keep && this.draft) this.set(Number(this.draft));
    this.draft = null;
  }

  /** Una tecla. Devuelve qué pasó con ella: `ignored` si no es para escribir. */
  type(key: string): 'written' | 'refused' | 'ignored' {
    const digit = /^\d$/.test(key);
    const erase = key === 'Backspace' || key === 'Delete';
    if (!digit && !(erase && this.editing)) return 'ignored';
    if (!this.editing) this.activate();
    const { marked } = this;
    this.marked = false;
    this.touchedAt = this.now();
    if (erase) {
      this.draft = marked || key === 'Delete' ? '' : this.draft!.slice(0, -1);
      return 'written';
    }
    // Un cero a la izquierda no cuenta.
    const next = marked || this.draft === '0' ? key : this.draft! + key;
    if (next.length > DIGITS) {
      this.refusedAt = this.now();
      return 'refused';
    }
    this.draft = next;
    return 'written';
  }

  /** Lo que se lee en ella. */
  get text(): string {
    return this.draft === '' ? '' : grouped(Number(this.draft ?? this.get()));
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.enabled) return;
    const { x, y, w, h, editing, text } = this;
    // Si ya no caben más cifras, se sacude.
    const refused = Math.max(0, 1 - (this.now() - this.refusedAt) * 4);
    const right = x + w - 9 + Math.sin(refused * 22) * refused * 3;
    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = editing || this.active ? ORANGE : INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.fill();
    ctx.stroke();
    const base = y + h / 2 + SIZE / 2;
    const width = blockTextWidth(text, SIZE);
    if (editing && this.marked) {
      ctx.fillStyle = '#ffcf4a';
      ctx.fillRect(right - width - 3, y + 4, width + 6, h - 8);
    }
    blockText(ctx, text, right, base, SIZE, { align: 'right', color: INK });
    if (editing && !this.marked && (this.now() - this.touchedAt) % 1 < 0.55) {
      ctx.fillStyle = INK;
      ctx.fillRect(right + 2, y + 5, 1.6, h - 10);
    }
    if (this.focused && !editing) focusRing(ctx, this);
  }
}
