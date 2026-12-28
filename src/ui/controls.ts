/** Reasignación de teclas para los dos jugadores. */
import { GREY, INK, PLAYER_COLORS, RED } from '../config/palette';
import type { WeaponId } from '../config/types';
import { DEFENSE_IDS, SMOKE_IDS } from '../config/weapons';
import { type Action, ACTIONS, defaultBindings, RESERVED } from '../core/input';
import { blockText } from '../render/font';
import type { App } from './app';
import { paintBackdrop } from './art';
import { UiScreen } from './screen';
import { Button, focusRing, keycap, label, sticker, Widget } from './widgets';

const PANEL_W = 292;
const ROW = 28.5;
const FIRST_ROW = 119;

export class ControlsScreen extends UiScreen {
  /** Tecla que se está cambiando. */
  editing: KeyField | null = null;
  private message = { text: '', bad: false };

  constructor(app: App) {
    super(app);
    const fields = [0, 1].flatMap((player) => ACTIONS.map(({ id }, row) => new KeyField(
      this, player as 0 | 1, id, 20 + player * 308 + 152, FIRST_ROW + row * ROW - 12, 126, 23,
    )));
    this.widgets = [
      ...fields,
      new Button(342, 414, 130, 34, 'Restablecer', () => {
        app.store.bindings = defaultBindings();
        this.commit();
        this.message = { text: 'Controles originales restablecidos', bad: false };
      }),
      new Button(486, 414, 130, 34, 'Cerrar', () => this.back(), { primary: true }),
    ];
    this.setFocus(fields[0]);
  }

  labelOf(player: 0 | 1, action: Action): string {
    return this.app.keys.get(this.app.store.bindings[player][action]);
  }

  edit(field: KeyField): void {
    this.editing = field;
    this.capturing = true;
    this.message = { text: `Pulsa la tecla para «${nameOf(field.action)}» del Jugador ${field.player + 1}. Esc cancela.`, bad: false };
  }

  back(): void {
    this.app.pop();
  }

  pointerDown(x: number, y: number): void {
    this.stopEditing();
    super.pointerDown(x, y);
  }

  key(e: KeyboardEvent): boolean {
    if (!this.editing) return super.key(e);
    if (e.repeat) return true;
    if (e.code === 'Escape') this.stopEditing('');
    else this.assign(this.editing, e.code);
    return true;
  }

  private stopEditing(text?: string): void {
    this.editing = null;
    this.capturing = false;
    if (text !== undefined) this.message = { text, bad: false };
  }

  private assign(field: KeyField, code: string): void {
    const { bindings } = this.app.store;
    const key = this.app.keys.get(code);
    if (!code) return;
    if (code in RESERVED) {
      this.message = { text: `«${key}» no se puede usar: está reservada para «${RESERVED[code]}».`, bad: true };
      this.app.audio.play('empty');
      return;
    }
    const mine = bindings[field.player];
    const old = mine[field.action];
    let text = `«${key}» asignada a «${nameOf(field.action)}» del Jugador ${field.player + 1}.`;
    // Si otra acción ya la usaba, las dos intercambian teclas: nunca queda una repetida ni una vacía.
    for (const player of [0, 1] as const) {
      for (const { id, label: name } of ACTIONS) {
        if (bindings[player][id] !== code || (player === field.player && id === field.action)) continue;
        bindings[player][id] = old;
        text = `«${key}» era «${name}» del Jugador ${player + 1}: ahora esa acción usa «${this.app.keys.get(old)}».`;
      }
    }
    mine[field.action] = code;
    this.commit();
    this.app.audio.ui('click');
    this.stopEditing(text);
  }

  private commit(): void {
    this.app.input.bindings = this.app.store.bindings;
    this.app.store.saveBindings();
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    paintBackdrop(ctx, this.app.screen);
    blockText(ctx, 'Controles', 24, 50, 24, { color: INK });
    label(ctx, 'Elige una acción y pulsa la tecla nueva', 616, 48, 13, '#5a3a20', 'right', 600);
    for (const player of [0, 1]) {
      const x = 20 + player * 308;
      sticker(ctx, x, 66, PANEL_W, 268);
      ctx.fillStyle = PLAYER_COLORS[player];
      ctx.fillRect(x + 14, 78, 6, 18);
      blockText(ctx, `Jugador ${player + 1}`, x + 28, 94, 14, { color: INK });
      ACTIONS.forEach(({ label: name }, row) => {
        const y = FIRST_ROW + row * ROW;
        if (row > 0) {
          ctx.fillStyle = 'rgba(27,23,20,0.12)';
          ctx.fillRect(x + 14, y - ROW / 2, PANEL_W - 28, 1);
        }
        label(ctx, name, x + 16, y + 4.5, 13, INK);
      });
    }
    sticker(ctx, 20, 344, 600, 61);
    const { text, bad } = this.message;
    if (text) label(ctx, text, 34, 364, 12.5, bad ? RED : INK, 'left', 700, 572);
    else label(ctx, 'En Un jugador funcionan los dos esquemas a la vez. Recargar solo se usa en los mapas con refugios.', 34, 364, 12.5, INK, 'left', 600);
    const { keys } = this.app;
    const list = (ids: readonly WeaponId[], and: string): string => ids.map((id) => keys.ofWeapon(id)).join(', ').replace(/, ([^,]*)$/, ` ${and} $1`);
    label(ctx, `Fijas en Un jugador: 1-9 y 0, armas · ${list(DEFENSE_IDS, 'y')}, defensas · ${list(SMOKE_IDS, 'y')}, refuerzos · P o Esc pausa · M silencia`, 34, 382, 12, GREY, 'left', 600, 572);
    label(ctx, `Ctrl + ${list(SMOKE_IDS, 'o')}: ese equipo de apoyo se queda en su lugar o vuelve a seguirte`, 34, 397, 12, GREY, 'left', 600, 572);
  }
}

const nameOf = (action: Action): string => ACTIONS.find((a) => a.id === action)!.label;

class KeyField extends Widget {
  constructor(
    private readonly screen: ControlsScreen, readonly player: 0 | 1, readonly action: Action,
    x: number, y: number, w: number, h: number,
  ) {
    super(x, y, w, h);
  }

  activate(): void {
    this.screen.edit(this);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const editing = this.screen.editing === this;
    keycap(ctx, editing ? 'Pulsa una tecla…' : this.screen.labelOf(this.player, this.action), this.x, this.y, this.w, this.h, editing);
    if (this.active && !editing) focusRing(ctx, this);
  }
}
