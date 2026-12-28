/** Controles de la interfaz, dibujados en el lienzo y manejables con ratón o teclado. */
import { BONE, GREY, INK, ORANGE, RED } from '../config/palette';
import { clamp } from '../core/math';
import { blockText, textFont } from '../render/font';

export abstract class Widget {
  focused = false;
  hover = false;
  enabled = true;

  constructor(public x: number, public y: number, public w: number, public h: number) {}

  get active(): boolean {
    return this.enabled && (this.focused || this.hover);
  }

  contains(px: number, py: number): boolean {
    return px >= this.x && px < this.x + this.w && py >= this.y && py < this.y + this.h;
  }

  abstract draw(ctx: CanvasRenderingContext2D): void;
  /** Clic (con posición) o Intro (sin posición). */
  activate(_px?: number, _py?: number): void {}
  /** Izquierda o derecha con el control enfocado. Devuelve false si no lo usa. */
  adjust(_step: -1 | 1): boolean { return false; }
  /** Arrastre con el botón del ratón apretado. */
  drag(_px: number): void {}
}

/** Papel pegado sobre el cartón. */
export function sticker(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = BONE): void {
  ctx.fillStyle = 'rgba(40,22,8,0.34)';
  ctx.beginPath();
  ctx.roundRect(x - 2.5, y + 3, w, h, 3);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
}

export class Button extends Widget {
  constructor(
    x: number, y: number, w: number, h: number, public label: string, private readonly action: () => void,
    private readonly options: { size?: number; primary?: boolean; dark?: boolean } = {},
  ) {
    super(x, y, w, h);
  }

  activate(): void {
    if (this.enabled) this.action();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const { size = 13, primary = false, dark = false } = this.options;
    const lift = this.active ? 2 : 0;
    const x = this.x + lift;
    const y = this.y - lift;
    ctx.save();
    if (!this.enabled) ctx.globalAlpha = 0.45;
    ctx.fillStyle = dark ? 'rgba(0,0,0,0.5)' : 'rgba(40,22,8,0.4)';
    ctx.beginPath();
    ctx.roundRect(this.x - 2 - lift, this.y + 3 + lift, this.w, this.h, 3);
    ctx.fill();
    ctx.fillStyle = this.active ? ORANGE : primary ? RED : dark ? '#3a332d' : BONE;
    ctx.beginPath();
    ctx.roundRect(x, y, this.w, this.h, 3);
    ctx.fill();
    ctx.strokeStyle = this.active || primary ? 'rgba(255,255,255,0.4)' : dark ? 'rgba(255,255,255,0.18)' : 'rgba(27,23,20,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, this.w - 6, this.h - 6, 1.5);
    ctx.stroke();
    blockText(ctx, this.label, x + this.w / 2, y + this.h / 2 + size / 2, size, {
      align: 'center', maxWidth: this.w - 18, color: this.active || primary || dark ? '#fff8e8' : INK,
    });
    ctx.restore();
  }
}

/** Flecha para pasar al anterior o al siguiente. */
export class ArrowButton extends Widget {
  constructor(x: number, y: number, size: number, private readonly step: -1 | 1, private readonly action: () => void) {
    super(x, y, size, size);
  }

  activate(): void {
    this.action();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const r = this.w / 2;
    ctx.fillStyle = this.active ? ORANGE : INK;
    ctx.beginPath();
    ctx.roundRect(this.x, this.y, this.w, this.h, 4);
    ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath();
    ctx.moveTo(cx + this.step * r * 0.42, cy);
    ctx.lineTo(cx - this.step * r * 0.34, cy - r * 0.52);
    ctx.lineTo(cx - this.step * r * 0.34, cy + r * 0.52);
    ctx.closePath();
    ctx.fill();
  }
}

export interface Choice<T> {
  value: T;
  label: string;
}

/** Fila de opciones con todos los valores a la vista. */
export class Choices<T> extends Widget {
  private readonly edges: number[];

  constructor(
    x: number, y: number, w: number, h: number, private readonly choices: readonly Choice<T>[],
    private readonly get: () => T, private readonly set: (value: T) => void,
  ) {
    super(x, y, w, h);
    // El ancho de cada casilla sigue al largo de su texto.
    const weights = choices.map((c) => c.label.length + 3);
    const total = weights.reduce((a, b) => a + b, 0);
    this.edges = [0];
    let sum = 0;
    for (const v of weights) this.edges.push(((sum += v) / total) * w);
  }

  private index(): number {
    return this.choices.findIndex((c) => c.value === this.get());
  }

  activate(px?: number): void {
    const n = this.choices.length;
    const i = px === undefined ? (this.index() + 1) % n : clamp(this.edges.findIndex((e) => px - this.x < e) - 1, 0, n - 1);
    this.set(this.choices[i].value);
  }

  adjust(step: -1 | 1): boolean {
    const i = clamp(this.index() + step, 0, this.choices.length - 1);
    this.set(this.choices[i].value);
    return true;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#d9caa9';
    ctx.beginPath();
    ctx.roundRect(this.x, this.y, this.w, this.h, 3);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = textFont(12.5, 600);
    const chosen = this.index();
    this.choices.forEach((c, i) => {
      const x0 = this.x + this.edges[i];
      const w = this.edges[i + 1] - this.edges[i];
      if (i === chosen) {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.roundRect(x0 + 1.5, this.y + 1.5, w - 3, this.h - 3, 2.5);
        ctx.fill();
      }
      ctx.fillStyle = i === chosen ? '#fff8e8' : '#5d5344';
      ctx.fillText(c.label, x0 + w / 2, this.y + this.h / 2 + 4.4, w - 6);
    });
    ctx.textAlign = 'left';
    if (this.active) focusRing(ctx, this);
  }
}

export class Slider extends Widget {
  constructor(
    x: number, y: number, w: number, h: number, private readonly get: () => number, private readonly set: (v: number) => void,
  ) {
    super(x, y, w, h);
  }

  activate(px?: number): void {
    if (px !== undefined) this.drag(px);
  }

  drag(px: number): void {
    this.set(clamp(Math.round(((px - this.x - 8) / (this.w - 16)) * 20) / 20, 0, 1));
  }

  adjust(step: -1 | 1): boolean {
    this.set(clamp(Math.round((this.get() + step * 0.05) * 20) / 20, 0, 1));
    return true;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const v = this.get();
    const cy = this.y + this.h / 2;
    const w = this.w - 16;
    ctx.fillStyle = '#d9caa9';
    ctx.beginPath();
    ctx.roundRect(this.x + 8, cy - 4, w, 8, 4);
    ctx.fill();
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.roundRect(this.x + 8, cy - 4, Math.max(8, w * v), 8, 4);
    ctx.fill();
    ctx.fillStyle = this.active ? ORANGE : INK;
    ctx.beginPath();
    ctx.roundRect(this.x + 8 + w * v - 7, cy - 9, 14, 18, 3);
    ctx.fill();
    if (this.focused) focusRing(ctx, this);
  }
}

/** Recuadro con una tecla. */
export function keycap(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, w: number, h: number, on = false): void {
  ctx.fillStyle = on ? DARK_KEY_ON : '#b9a988';
  ctx.beginPath();
  ctx.roundRect(x, y + 2, w, h, 4);
  ctx.fill();
  ctx.fillStyle = on ? ORANGE : '#fffaf0';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h - 1, 4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = on ? '#ffffff' : INK;
  ctx.font = textFont(Math.min(13, h * 0.62), 700);
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 4, w - 6);
  ctx.textAlign = 'left';
}

const DARK_KEY_ON = '#8f1713';

export function focusRing(ctx: CanvasRenderingContext2D, w: Widget): void {
  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(w.x - 2.5, w.y - 2.5, w.w + 5, w.h + 5, 5);
  ctx.stroke();
}

/** Texto corrido con corte de línea. Devuelve la y siguiente. */
export function paragraph(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, size = 12.5, color = INK, leading = 1.32, weight = 500,
): number {
  ctx.font = textFont(size, weight);
  ctx.fillStyle = color;
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      ctx.fillText(line, x, y);
      y += size * leading;
      line = word;
    } else line = next;
  }
  ctx.fillText(line, x, y);
  return y + size * leading;
}

export function label(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size = 12.5, color: string = GREY,
  align: CanvasTextAlign = 'left', weight = 600, maxWidth?: number,
): void {
  ctx.font = textFont(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}
