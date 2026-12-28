/** Base de todas las pantallas: reparte ratón, teclado y foco entre sus controles. */
import type { ModeId } from '../config/types';
import type { App } from './app';
import type { Widget } from './widgets';

export abstract class UiScreen {
  widgets: Widget[] = [];
  protected focus: Widget | null = null;
  private pressed: Widget | null = null;
  protected time = 0;

  constructor(protected readonly app: App) {}

  /** Se dibuja sobre la partida congelada en lugar de tapar toda la pantalla. */
  readonly overlay: boolean = false;
  /** Modo que se está por jugar, si ya se eligió. */
  readonly playMode: ModeId | null = null;
  /** Está esperando una tecla: no la uses como atajo. */
  capturing = false;

  enter(): void {}
  leave(): void {}
  /** Escape o «volver». */
  back(): void {}
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  update(dt: number): void {
    this.time += dt;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.paint(ctx);
    for (const w of this.widgets) w.draw(ctx);
    this.paintOver(ctx);
  }

  /** Detalles que van por encima de los controles. */
  protected paintOver(_ctx: CanvasRenderingContext2D): void {}

  setFocus(w: Widget | null): void {
    if (this.focus) this.focus.focused = false;
    this.focus = w;
    if (w) w.focused = true;
  }

  pointerMove(x: number, y: number): boolean {
    this.pressed?.drag(x);
    let over = false;
    for (const w of this.widgets) {
      const inside = w.enabled && w.contains(x, y);
      if (inside && !w.hover) {
        this.app.audio.ui('hover');
        this.setFocus(null);
      }
      w.hover = inside;
      over ||= inside;
    }
    return over;
  }

  pointerDown(x: number, y: number): void {
    const w = this.widgets.findLast((item) => item.enabled && item.contains(x, y));
    if (!w) return;
    this.pressed = w;
    this.app.audio.ui('click');
    w.activate(x, y);
  }

  pointerUp(): void {
    this.pressed = null;
  }

  /** Devuelve true si la pantalla usó la tecla. */
  key(e: KeyboardEvent): boolean {
    switch (e.code) {
      case 'Escape':
        this.app.audio.ui('back');
        this.back();
        return true;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space':
        if (!this.focus) return e.code === 'Space';
        this.app.audio.ui('click');
        this.focus.activate();
        return true;
      case 'ArrowLeft':
      case 'ArrowRight': {
        const step = e.code === 'ArrowLeft' ? -1 : 1;
        if (this.focus?.adjust(step)) this.app.audio.ui('hover');
        else this.moveFocus(step, 0);
        return true;
      }
      case 'ArrowUp': this.moveFocus(0, -1); return true;
      case 'ArrowDown': this.moveFocus(0, 1); return true;
      case 'Tab': this.cycleFocus(e.shiftKey ? -1 : 1); return true;
      default: return false;
    }
  }

  private cycleFocus(step: number): void {
    const list = this.widgets.filter((w) => w.enabled);
    if (list.length === 0) return;
    const i = this.focus ? list.indexOf(this.focus) : step > 0 ? -1 : 0;
    this.setFocus(list[(i + step + list.length) % list.length]);
    this.app.audio.ui('hover');
  }

  /** Salta al control más cercano en esa dirección. */
  private moveFocus(dx: number, dy: number): void {
    const list = this.widgets.filter((w) => w.enabled && w !== this.focus);
    if (!this.focus) {
      this.setFocus(this.widgets.find((w) => w.enabled) ?? null);
      return;
    }
    const f = this.focus;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;
    let best: Widget | null = null;
    let bestCost = Infinity;
    for (const w of list) {
      const x = w.x + w.w / 2 - cx;
      const y = w.y + w.h / 2 - cy;
      const along = x * dx + y * dy;
      if (along < 4) continue;
      // Lo que queda fuera de línea pesa más que la distancia.
      const gapX = Math.max(0, Math.abs(x) - (w.w + f.w) / 2);
      const gapY = Math.max(0, Math.abs(y) - (w.h + f.h) / 2);
      const across = dx !== 0 ? gapY : gapX;
      const cost = along + across * 3 + (dx !== 0 ? Math.abs(y) : Math.abs(x)) * 0.2;
      if (cost < bestCost) {
        bestCost = cost;
        best = w;
      }
    }
    if (!best) return;
    this.setFocus(best);
    this.app.audio.ui('hover');
  }
}
