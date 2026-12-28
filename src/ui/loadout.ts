/** Qué va en cada tecla del 1 al 0. Se abre desde la pausa, en los mapas donde el jugador lo escoge. */
import { BONE, PLAYER_COLORS } from '../config/palette';
import type { SmokeId, WeaponId } from '../config/types';
import { DEFENSE_IDS, isSmoke, KEY_CODES, SMOKE_IDS, WEAPON_INFO } from '../config/weapons';
import { VIEW_W } from '../core/screen';
import type { Player } from '../entities/entities';
import { blockText } from '../render/font';
import { drawGear } from '../render/gear';
import type { App } from './app';
import { paintCell, unitsOf } from './counter';
import type { Match } from './match';
import { UiScreen } from './screen';
import { Button, label, Widget } from './widgets';

const GAP = 4;
/** Entre las defensas y los refuerzos. */
const BETWEEN = 26;
const SOFT = '#b9ad98';
/** Los refuerzos, bajo su propio título: sin repetir la palabra en cada uno. */
export const CREW: Readonly<Record<SmokeId, string>> = { smoke: 'FBI', armySmoke: 'Militares', juggernaut: 'Juggernaut' };

export class LoadoutScreen extends UiScreen {
  override readonly overlay = true;
  /** Lugar del que levantaron un arma para ponerla en otro. */
  held: KeySlot | null = null;
  private readonly exit: Button;
  private readonly alone: boolean;

  constructor(app: App, private readonly match: Match) {
    super(app);
    this.alone = match.world.players.length === 1;
    this.exit = new Button(VIEW_W / 2 - 80, 432, 160, 32, 'Volver', () => this.back(), { primary: true });
    this.build();
    this.setFocus(this.widgets.find((w) => w.enabled) ?? null);
  }

  /** Alto de la franja de cada jugador y tamaño de sus teclas. */
  private get size(): { top: number; step: number; w: number; h: number } {
    return this.alone ? { top: 118, step: 0, w: 55, h: 62 } : { top: 90, step: 170, w: 50, h: 50 };
  }

  /** Vuelve a poner los lugares: lo guardado cambia al acomodar algo. */
  private build(): void {
    const { top, step, w, h } = this.size;
    const left = (VIEW_W - KEY_CODES.length * w - (KEY_CODES.length - 1) * GAP) / 2;
    this.widgets = [
      ...this.match.world.players.flatMap((p) => p.arsenal.cells().map((id, i) => {
        const row = Math.floor(i / KEY_CODES.length);
        return new KeySlot(this, p, i, id, left + (i % KEY_CODES.length) * (w + GAP), top + p.index * step + row * (h + 31), w, h);
      })),
      this.exit,
    ];
  }

  /** Lo que tiene escrito una tecla, contada desde 0. */
  nameOf(key: number): string {
    return this.app.keys.get(KEY_CODES[key]);
  }

  back(): void {
    this.app.pop();
  }

  /** Levanta un arma o, si ya hay una levantada, la deja en ese lugar. */
  press(slot: KeySlot): void {
    const { held } = this;
    this.held = null;
    if (!held || held.player !== slot.player) {
      if (slot.weapon) this.held = slot;
      else this.app.audio.play('empty');
    } else if (held.index !== slot.index) this.settle(slot, slot.player.arsenal.swap(held.index, slot.index));
  }

  private settle(slot: KeySlot, changed: boolean): void {
    this.held = null;
    this.app.audio.play(changed ? 'placeTrap' : 'empty');
    this.build();
    const slots = this.widgets.filter((w): w is KeySlot => w instanceof KeySlot && w.player === slot.player);
    this.setFocus(slots[Math.min(slot.index, slots.length - 1)]);
  }

  key(e: KeyboardEvent): boolean {
    // Un número pone ahí el arma señalada. En Cooperativo los números no eligen arma: no hacen nada.
    const key = KEY_CODES.indexOf(e.code.replace('Numpad', 'Digit'));
    if (key < 0) return super.key(e);
    const slot = this.held ?? this.widgets.find((w): w is KeySlot => w instanceof KeySlot && w.active);
    if (this.alone && !e.repeat && slot?.weapon) this.settle(slot, slot.player.arsenal.assign(slot.weapon, key));
    return true;
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    const { screen } = this.app;
    ctx.fillStyle = 'rgba(16,12,10,0.93)';
    ctx.fillRect(-screen.left, -screen.top, screen.w, screen.h);
    blockText(ctx, this.alone ? 'Teclas' : 'Armas', VIEW_W / 2, 44, 28, { align: 'center', color: BONE });
    const how = this.held ? `Escoge dónde va: ${WEAPON_INFO[this.held.weapon!].name}` : this.alone ? 'Escoge un arma y luego su tecla, o señálala y pulsa el número' : 'Escoge un arma y luego su lugar';
    label(ctx, how, VIEW_W / 2, 64, 12.5, this.held ? '#ffcf4a' : SOFT, 'center');
    const { top, step, h } = this.size;
    for (const { index, arsenal } of this.match.world.players) {
      const y = top + index * step;
      if (!this.alone) {
        ctx.fillStyle = PLAYER_COLORS[index];
        ctx.fillRect(52, y - 17, 5, 12);
        blockText(ctx, `Jugador ${index + 1}`, 63, y - 6, 10, { color: BONE });
      }
      this.fixed(ctx, this.match.world.players[index], y);
      if (arsenal.loose().length > 0) label(ctx, this.alone ? 'Sin tecla' : 'Guardado', this.widgets[0].x, y + h + 26, 11, SOFT, 'left', 700);
    }
    const note = this.alone ? 'Las defensas y los refuerzos conservan su tecla.' : 'Con arma siguiente y anterior se recorren en este orden y, después, las defensas y los refuerzos.';
    label(ctx, note, VIEW_W / 2, 420, 12, SOFT, 'center');
  }

  /**
   * Cuántas defensas y llamadas de refuerzos le quedan. Solo se miran: conservan su tecla. En Cooperativo no hay teclas que mostrar y van en
   * un renglón arriba de sus lugares y otro abajo.
   */
  private fixed(ctx: CanvasRenderingContext2D, p: Player, y: number): void {
    const { w, h } = this.size;
    const nameOf = (id: WeaponId): string => (isSmoke(id) ? CREW[id] : WEAPON_INFO[id].short);
    const groups: [string, readonly WeaponId[]][] = [['Defensas', DEFENSE_IDS], ['Refuerzos', SMOKE_IDS]];
    if (!this.alone) {
      const last = this.widgets.findLast((s) => s instanceof KeySlot && s.player === p && s.index < KEY_CODES.length)!;
      groups.forEach(([title, ids], i) => {
        const list = ids.filter((id) => p.arsenal.usable(id)).map((id) => `${nameOf(id)} ${p.arsenal.ammo[id]}`).join(' · ');
        label(ctx, list && `${title}: ${list}`, last.x + last.w, i === 0 ? y - 7 : y + h + 26, 11, SOFT, 'right', 700);
      });
      return;
    }
    const widthOf = (n: number): number => n * w + (n - 1) * GAP;
    let left = (VIEW_W - widthOf(DEFENSE_IDS.length) - BETWEEN - widthOf(SMOKE_IDS.length)) / 2;
    for (const [title, ids] of groups) {
      label(ctx, title, left, 321, 11, SOFT, 'left', 700);
      ids.forEach((id, i) => {
        const x = left + i * (w + GAP);
        const own = p.arsenal.usable(id);
        paintCell(ctx, { x, y: 327, w, h: 54 }, this.app.keys.ofWeapon(id), own ? id : null, { on: false, faded: false, units: own ? unitsOf(p, id) : null });
        label(ctx, nameOf(id), x + w / 2, 393, 10.5, own ? BONE : SOFT, 'center', 700, w + 2);
      });
      left += widthOf(ids.length) + BETWEEN;
    }
  }

  protected override paintOver(ctx: CanvasRenderingContext2D): void {
    const target = this.widgets.find((w): w is KeySlot => w instanceof KeySlot && w.active);
    if (this.held && target) drawGear(ctx, this.held.weapon!, target.x + target.w / 2 + 2, target.y - 4, target.w * 1.15, 34, 2.2);
  }
}

/** Un lugar: una tecla o algo guardado. La pistola no se mueve de la 1. */
class KeySlot extends Widget {
  constructor(
    private readonly screen: LoadoutScreen, readonly player: Player, readonly index: number, readonly weapon: WeaponId | null,
    x: number, y: number, w: number, h: number,
  ) {
    super(x, y, w, h);
    this.enabled = weapon !== 'pistol';
  }

  activate(): void {
    this.screen.press(this);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const { weapon, x, y, w, h } = this;
    const key = this.index < KEY_CODES.length ? this.screen.nameOf(this.index) : '';
    paintCell(ctx, this, key, weapon, { on: this.active, faded: this.screen.held === this, units: unitsOf(this.player, weapon) });
    if (weapon) label(ctx, WEAPON_INFO[weapon].short, x + w / 2, y + h + 12, 10.5, this.enabled ? BONE : SOFT, 'center', 700, w + 2);
  }
}
