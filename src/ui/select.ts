/** Selección de personaje y mapa. */
import { CHARACTERS } from '../config/characters';
import { BONE, GREY, INK, PLAYER_COLORS, RED } from '../config/palette';
import type { ModeId } from '../config/types';
import { TAU } from '../core/math';
import { changesRecord, DIFFICULTIES, SPEEDS } from '../core/storage';
import { drawFigure } from '../render/raster';
import { character } from '../render/figures';
import { blockText, blockTextWidth } from '../render/font';
import { MapPreview } from '../render/preview';
import { drawCoin } from '../render/coin';
import { DistantPreview, workshop } from '../render/workshop';
import type { GameMap } from '../world/map';
import { MAPS, nameOf } from '../world/maps';
import { playedOn } from '../world/refuges';
import type { App } from './app';
import { matPatch, paintBackdrop } from './art';
import { ControlsScreen } from './controls';
import { MoneyField } from './money-field';
import { OptionsScreen } from './options';
import { RecordsScreen } from './records';
import { UiScreen } from './screen';
import { ArrowButton, Button, focusRing, label, sticker, Widget } from './widgets';

const MODE_NAMES: Record<ModeId, string> = { single: 'Un jugador', coop: 'Cooperativo', duel: 'Duelo' };

export class SelectScreen extends UiScreen {
  private mapIndex: number;
  private readonly previews = new Map<string, MapPreview | DistantPreview>();

  override readonly playMode: ModeId;
  private readonly start: PreviewButton;
  /** Con cuántas monedas se empieza. Solo se ve en los mapas donde se compra. */
  private readonly money: MoneyField;

  constructor(app: App, readonly mode: ModeId) {
    super(app);
    this.playMode = mode;
    this.mapIndex = Math.max(0, MAPS.findIndex((m) => m.id === app.store.prefs.map));
    // Con dos jugadores, el 2 va a la izquierda y el 1 a la derecha, como en el teclado y en el duelo.
    const panels = mode === 'single'
      ? [new CharacterPanel(app, 0, 22, 64, 200, 312)]
      : [new CharacterPanel(app, 1, 22, 64, 200, 151), new CharacterPanel(app, 0, 22, 225, 200, 151)];
    const preview = (this.start = new PreviewButton(() => this.preview(), () => this.play()));
    const { store } = app;
    this.money = new MoneyField(COINS.x, COINS.y, COINS.w, COINS.h, () => store.startMoney, (value) => { store.startMoney = value; }, () => this.time);
    const row = 398;
    const w = 141;
    this.widgets = [
      preview,
      ...panels.flatMap((p) => p.widgets),
      new ArrowButton(246, 170, 30, -1, () => this.move(-1)),
      new ArrowButton(578, 170, 30, 1, () => this.move(1)),
      this.money,
      new Button(22, row, w, 34, 'Opciones', () => app.push(new OptionsScreen(app))),
      new Button(22 + 152, row, w, 34, 'Controles', () => app.push(new ControlsScreen(app))),
      new Button(22 + 304, row, w, 34, 'Ver récords', () => app.push(new RecordsScreen(app, mode === 'coop' ? 'coop' : 'single', this.map.id))),
      new Button(22 + 456, row, w, 34, 'Volver al menú', () => this.back()),
    ];
    this.panels = panels;
    this.setFocus(preview);
    this.arrange();
  }

  private readonly panels: CharacterPanel[];

  private get map(): GameMap {
    return MAPS[this.mapIndex];
  }

  back(): void {
    this.app.pop();
  }

  override leave(): void {
    workshop.dropPreviews();
  }

  private move(step: number): void {
    this.mapIndex = (this.mapIndex + step + MAPS.length) % MAPS.length;
    this.app.store.prefs.map = this.map.id;
    this.app.store.savePrefs();
    this.arrange();
  }

  /** Donde se compra, la vista previa se encoge para hacerle lugar a las monedas. */
  private arrange(): void {
    const buys = playedOn(this.map, this.mode).refuges.length > 0;
    this.money.enabled = buys;
    this.start.h = PREVIEW.h - (buys ? COINS.room : 0);
    if (!buys && this.focus === this.money) this.setFocus(this.start);
  }

  private stopTyping(keep = true): void {
    this.money.finish(keep);
    this.capturing = false;
  }

  /** Un clic en cualquier otra parte da por buena la cantidad escrita. */
  override pointerDown(x: number, y: number): void {
    if (this.money.editing && !this.money.contains(x, y)) this.stopTyping();
    super.pointerDown(x, y);
    this.capturing = this.money.editing;
  }

  private play(): void {
    this.app.startMatch(this.mode, this.map);
  }

  key(e: KeyboardEvent): boolean {
    if (this.money.editing || this.focus === this.money) {
      const typed = this.money.type(e.key);
      if (typed !== 'ignored') {
        this.capturing = true;
        this.setFocus(this.money);
        this.app.audio.ui(typed === 'written' ? 'hover' : 'back');
        return true;
      }
      if (this.money.editing) return this.closeTyping(e);
    }
    // De la vista previa a las monedas y de vuelta: sin esto, las flechas de los lados quedan más cerca.
    const next = this.focus === this.start && e.code === 'ArrowDown' ? this.money : this.focus === this.money && e.code === 'ArrowUp' ? this.start : null;
    if (next && this.money.enabled) {
      this.setFocus(next);
      this.app.audio.ui('hover');
      return true;
    }
    // Con la vista previa enfocada, las flechas cambian de mapa.
    if (this.focus instanceof PreviewButton && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      this.move(e.code === 'ArrowLeft' ? -1 : 1);
      this.app.audio.ui('hover');
      return true;
    }
    return super.key(e);
  }

  /** Se está escribiendo y llegó una tecla que no es un número. */
  private closeTyping(e: KeyboardEvent): boolean {
    switch (e.code) {
      case 'Escape':
        this.stopTyping(false);
        this.app.audio.ui('back');
        return true;
      case 'Enter':
      case 'NumpadEnter':
        // Queda sobre «Jugar»: otro Intro empieza la partida.
        this.stopTyping();
        this.setFocus(this.start);
        this.app.audio.ui('click');
        return true;
      case 'Tab':
      case 'ArrowUp':
      case 'ArrowDown':
        this.stopTyping();
        this.setFocus(this.money);
        return this.key(e);
      default: return true;
    }
  }

  private preview(): HTMLCanvasElement {
    const { scale } = this.app.screen;
    // Las ciudades realistas las dibuja el taller, en otros hilos.
    const distant = this.map.real && workshop.open;
    // Contra zombies, las ciudades tienen refugios.
    const map = playedOn(this.map, this.mode);
    const key = `${nameOf(map)}@${scale}`;
    let preview = this.previews.get(key);
    if (!preview) {
      const Preview = distant ? DistantPreview : MapPreview;
      this.previews.set(key, (preview = new Preview(map, PREVIEW.w * scale, PREVIEW.h * scale)));
    }
    // La ciudad tarda cerca de un segundo: se va armando a la vista para no trabar el menú.
    preview.advance(this.map.structures.length > 0 ? 12 : Infinity);
    return preview.canvas;
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    const { app } = this;
    paintBackdrop(ctx, app.screen);
    blockText(ctx, this.mode === 'duel' ? 'Objetivo: matarse entre sí' : 'Objetivo: matar zombies', 24, 48, 23, {
      color: INK, maxWidth: 470,
    });
    label(ctx, MODE_NAMES[this.mode], 616, 46, 15, '#5a3a20', 'right', 700);
    for (const p of this.panels) p.paint(ctx, this.time);

    sticker(ctx, 236, 64, 382, 312);
    ctx.fillStyle = '#17110d';
    ctx.fillRect(PREVIEW.x, PREVIEW.y, PREVIEW.w, this.start.h);
  }

  protected paintOver(ctx: CanvasRenderingContext2D): void {
    const { options } = this.app.store;
    const below = PREVIEW.y + this.start.h;
    blockText(ctx, this.map.name, 250, below + 25, 19, { color: INK, maxWidth: 270 });
    blockText(ctx, `${this.mapIndex + 1}/${MAPS.length}`, 604, below + 25, 15, { color: RED, align: 'right' });
    let detail: string;
    if (this.mode === 'duel') detail = `Gana quien llegue a ${options.duelGoal} bajas`;
    else {
      const best = this.app.store.top(this.mode, this.map.id, options.difficulty)[0];
      detail = `${DIFFICULTIES.find((d) => d.id === options.difficulty)!.label} · ${best ? `Récord: ${best.score.toLocaleString('es')} (${best.name})` : 'Sin récord todavía'}`;
    }
    if (options.speed !== 'normal') detail += ` · ${SPEEDS.find((s) => s.id === options.speed)!.label}`;
    label(ctx, detail, 250, below + 45, 12.5, GREY, 'left', 600, 350);
    if (this.money.enabled) {
      const middle = COINS.y + COINS.h / 2;
      drawCoin(ctx, 259, middle, 9);
      blockText(ctx, 'Monedas iniciales', 273, middle + 5, 10, { color: INK });
      if (this.mode === 'coop') label(ctx, 'cada uno', COINS.x - 8, middle + 4.5, 12, GREY, 'right', 600);
    }
    if (this.mode !== 'duel' && changesRecord(options)) {
      label(ctx, 'Récord anulado por las opciones elegidas', 320, 450, 13, '#9c1410', 'center', 700);
    }
  }
}

const PREVIEW = { x: 246, y: 74, w: 362, h: 244 };
/** La casilla de las monedas, y cuánto le cede la vista previa. */
const COINS = { x: 500, y: 344, w: 104, h: 25, room: 31 };

/** Vista previa del mapa: un clic empieza la partida. */
class PreviewButton extends Widget {
  constructor(private readonly image: () => HTMLCanvasElement, private readonly play: () => void) {
    super(PREVIEW.x, PREVIEW.y, PREVIEW.w, PREVIEW.h);
  }

  activate(): void {
    this.play();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const image = this.image();
    const k = Math.min(this.w / image.width, this.h / image.height);
    const w = image.width * k;
    const h = image.height * k;
    ctx.drawImage(image, this.x + (this.w - w) / 2, this.y + (this.h - h) / 2, w, h);
    const lift = this.active ? 1 : 0;
    const bw = 112;
    const bx = this.x + this.w / 2 - bw / 2;
    const by = this.y + this.h - 40;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx - 2, by + 3, bw, 30);
    ctx.fillStyle = lift ? '#f4491c' : RED;
    ctx.fillRect(bx + lift * 2, by - lift * 2, bw, 30);
    blockText(ctx, 'Jugar', bx + bw / 2 + 8 + lift * 2, by + 22 - lift * 2, 14, { align: 'center', color: BONE });
    ctx.fillStyle = BONE;
    ctx.beginPath();
    ctx.moveTo(bx + 16 + lift * 2, by + 8 - lift * 2);
    ctx.lineTo(bx + 27 + lift * 2, by + 15 - lift * 2);
    ctx.lineTo(bx + 16 + lift * 2, by + 22 - lift * 2);
    ctx.closePath();
    ctx.fill();
    if (this.active) focusRing(ctx, this);
  }
}

class CharacterPanel {
  readonly widgets: Widget[];
  private changedAt = -9;
  private now = 0;

  constructor(
    private readonly app: App, private readonly player: 0 | 1,
    private readonly x: number, private readonly y: number, private readonly w: number, private readonly h: number,
  ) {
    const tall = h > 200;
    const ay = tall ? y + 118 : y + 52;
    this.widgets = [
      new ArrowButton(x + 10, ay, 28, -1, () => this.move(-1)),
      new ArrowButton(x + w - 38, ay, 28, 1, () => this.move(1)),
    ];
  }

  private move(step: number): void {
    const { prefs } = this.app.store;
    const i = CHARACTERS.findIndex((c) => c.id === prefs.characters[this.player]);
    prefs.characters[this.player] = CHARACTERS[(i + step + CHARACTERS.length) % CHARACTERS.length].id;
    this.app.store.savePrefs();
    this.changedAt = this.now;
  }

  paint(ctx: CanvasRenderingContext2D, time: number): void {
    this.now = time;
    const { x, y, w, h } = this;
    const tall = h > 200;
    const info = CHARACTERS.find((c) => c.id === this.app.store.prefs.characters[this.player])!;
    sticker(ctx, x, y, w, h);
    const matH = tall ? 214 : 96;
    matPatch(ctx, x + 8, y + 10, w - 16, matH, '#3a6791', tall ? 24 : 16);
    const hop = Math.max(0, 1 - (time - this.changedAt) * 4);
    const cx = x + w / 2;
    const cy = y + (tall ? 176 : 86) - Math.sin(hop * Math.PI) * 10;
    const scale = tall ? 4.1 : 2.15;
    ctx.fillStyle = 'rgba(8,12,14,0.34)';
    ctx.beginPath();
    ctx.ellipse(cx - 5 * scale * 0.7, cy + 3 * scale * 0.5, 14 * scale, 8.5 * scale, 0, 0, TAU);
    ctx.fill();
    // Gira despacio para que se vea por todos lados.
    const angle = Math.PI / 2 + Math.sin(time * 0.9) * 0.85;
    drawFigure(ctx, character(info.id, 'pistol', { step: time * 5, moving: false, recoil: 0, swing: 0, cast: 0 }), cx, cy, angle, { scale, outline: 1.1 });

    const by = y + (tall ? 252 : 127);
    ctx.fillStyle = PLAYER_COLORS[this.player];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 12, by - 13, 6, tall ? 34 : 28, 2);
    ctx.fill();
    ctx.stroke();
    const size = tall ? 18 : 14;
    const below = by + (tall ? 21 : 17);
    blockText(ctx, info.name, x + 26, by + 2, size, { color: INK });
    label(ctx, info.role, x + 26, below, 12, GREY);
    // Con un nombre largo, el número de jugador baja al renglón del oficio.
    const crowded = blockTextWidth(info.name, size) > w - 96;
    label(ctx, `Jugador ${this.player + 1}`, x + w - 12, crowded ? below : by + 2, 12, '#5a3a20', 'right', 700);
  }
}
