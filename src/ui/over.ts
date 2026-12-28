/** Pantallas finales: la de supervivencia, con récords, y la del Duelo. */
import { CHARACTERS } from '../config/characters';
import { BONE, INK, PLAYER_COLORS, RED } from '../config/palette';
import { clamp, TAU } from '../core/math';
import { VIEW_W } from '../core/screen';
import { countsForRecord, DIFFICULTIES, type RecordMode } from '../core/storage';
import { drawPosed } from '../render/raster';
import { alpha } from '../render/color';
import { character, STANDING } from '../render/figures';
import { blockText } from '../render/font';
import type { App } from './app';
import { cubeSkull, paintBackdrop } from './art';
import type { Match } from './match';
import { NameInput } from './name-input';
import { RecordsScreen } from './records';
import { UiScreen } from './screen';
import { SelectScreen } from './select';
import { Button, label, sticker } from './widgets';

abstract class EndScreen extends UiScreen {
  constructor(app: App, protected readonly match: Match) {
    super(app);
  }

  protected chooseLevel(): void {
    const { mode } = this.match.setup;
    this.app.endMatch();
    this.app.backToSelect(new SelectScreen(this.app, mode));
  }

  back(): void {
    this.chooseLevel();
  }
}

export class GameOverScreen extends EndScreen {
  private readonly input: NameInput;
  private readonly save: Button;
  private readonly eligible: boolean;
  /** Puesto en la tabla, desde 0; -1 si no entra. */
  private rank: number;
  private saved = false;

  constructor(app: App, match: Match) {
    super(app, match);
    const { world, setup } = match;
    const { store } = app;
    this.eligible = countsForRecord(setup.mode, store.options) && !match.tampered;
    this.rank = this.eligible ? store.rank(setup.mode as RecordMode, setup.map.id, setup.rules.difficulty, world.score) : -1;
    this.save = new Button(394, 312, 156, 34, 'Guardar puntaje', () => this.store(), { primary: true });
    this.save.enabled = this.rank >= 0;
    this.input = new NameInput(app.screen, { x: 90, y: 312, w: 290, h: 34 }, store.prefs.names[0], () => this.store());
    const y = 392;
    const retry = new Button(24, y, 186, 38, 'Reintentar', () => match.retry(), { primary: true, size: 14 });
    this.widgets = [
      this.save, retry,
      new Button(226, y, 186, 38, 'Elegir otro nivel', () => this.chooseLevel()),
      new Button(428, y, 186, 38, 'Ver récords', () => this.openRecords()),
    ];
    if (this.rank < 0) this.setFocus(retry);
  }

  enter(): void {
    if (this.rank >= 0 && !this.saved) this.input.show();
    if (this.time === 0) this.app.audio.play('gameOver');
  }

  leave(): void {
    this.input.hide();
  }

  private openRecords(): void {
    const { setup } = this.match;
    this.input.hide();
    this.app.push(new RecordsScreen(this.app, setup.mode as RecordMode, setup.map.id, setup.rules.difficulty, this.saved ? this.rank : -1));
  }

  private store(): void {
    if (this.saved || this.rank < 0) return;
    const { store } = this.app;
    const { world, setup } = this.match;
    const name = this.input.value.trim() || 'Anónimo';
    store.prefs.names[0] = this.input.value.trim();
    store.savePrefs();
    this.rank = store.addRecord(setup.mode as RecordMode, setup.map.id, setup.rules.difficulty, {
      name, score: world.score, wave: world.survival!.wave, combo: world.combo.best,
    });
    this.saved = true;
    this.save.enabled = false;
    this.input.hide();
    this.app.audio.play('upgrade');
    this.openRecords();
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    const { world, setup } = this.match;
    paintBackdrop(ctx, this.app.screen);
    ctx.save();
    ctx.translate(VIEW_W / 2, 176);
    ctx.fillStyle = alpha(RED, 0.2);
    cubeSkull(ctx, 268);
    ctx.restore();

    blockText(ctx, 'Fin de la partida', VIEW_W / 2, 60, 21, { align: 'center', color: INK });
    label(ctx, `${setup.map.name} · ${setup.mode === 'coop' ? 'Cooperativo' : 'Un jugador'} · ${DIFFICULTIES.find((d) => d.id === setup.rules.difficulty)!.label}`,
      VIEW_W / 2, 82, 13, '#5a3a20', 'center', 600);

    // El puntaje sube corriendo hasta su valor.
    const k = 1 - (1 - clamp(this.time / 1.1, 0, 1)) ** 3;
    const digits = String(Math.floor(world.score * k)).padStart(12, '0');
    blockText(ctx, digits, VIEW_W / 2, 186, 44, { align: 'center', color: INK, stroke: BONE, strokeWidth: 7 });

    const stats: [string, string][] = [
      ['Oleada', String(world.survival!.wave)], ['Bajas', String(world.kills)], ['Mejor combo', `×${world.combo.best}`],
      ['Hitos', `${world.milestones.filter((m) => world.unlocks.has(m)).length}/${world.milestones.length}`],
    ];
    stats.forEach(([name, value], i) => {
      const x = 98 + i * 148;
      blockText(ctx, value, x, 240, 19, { align: 'center', color: RED });
      label(ctx, name, x, 258, 12.5, INK, 'center', 700);
    });

    sticker(ctx, 74, 280, 492, 82);
    let message: string;
    if (this.saved) message = `Guardado en el puesto ${this.rank + 1}`;
    else if (!this.eligible) message = this.match.tampered ? 'Récord anulado: se usó el modo depuración' : 'Récord anulado por las opciones elegidas';
    else if (this.rank < 0) message = 'No entra entre los diez mejores de este mapa';
    else message = this.rank === 0 ? '¡Nuevo récord! Escribe tu nombre' : `Puesto ${this.rank + 1} de la tabla. Escribe tu nombre`;
    label(ctx, message, 90, 301, 13.5, this.eligible ? INK : '#9c1410', 'left', 700);
    if (!this.input.visible) {
      ctx.fillStyle = '#ded0b2';
      ctx.fillRect(90, 312, 290, 34);
      label(ctx, this.saved ? this.input.value.trim() || 'Anónimo' : '—', 102, 334, 16, INK, 'left', 700);
    }
  }
}

export class DuelOverScreen extends EndScreen {
  constructor(app: App, match: Match) {
    super(app, match);
    const retry = new Button(120, 392, 190, 40, 'Reintentar', () => match.retry(), { primary: true, size: 14 });
    this.widgets = [retry, new Button(330, 392, 190, 40, 'Elegir otro nivel', () => this.chooseLevel())];
    this.setFocus(retry);
  }

  enter(): void {
    if (this.time === 0) this.app.audio.play('win');
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    const { world } = this.match;
    const winner = world.duel!.winner;
    paintBackdrop(ctx, this.app.screen);
    blockText(ctx, `Gana el Jugador ${winner + 1}`, VIEW_W / 2, 74, 30, { align: 'center', color: INK });
    label(ctx, `${this.match.setup.map.name} · a ${world.duel!.goal} bajas`, VIEW_W / 2, 98, 13.5, '#5a3a20', 'center');
    // Mismo orden que la pantalla dividida.
    const order = this.match.view.hud.duelSwapped ? [0, 1] : [1, 0];
    order.forEach((index, i) => {
      const p = world.players[index];
      const won = index === winner;
      const x = 76 + i * 252;
      sticker(ctx, x, 118, 236, 250, won ? BONE : '#d8c9a8');
      ctx.fillStyle = PLAYER_COLORS[index];
      ctx.fillRect(x, 118, 236, 7);
      const cx = x + 74;
      const cy = 270;
      ctx.fillStyle = 'rgba(40,22,8,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx - 8, cy + 4, 40, 22, 0, 0, TAU);
      ctx.fill();
      drawPosed(ctx, `${p.character}${won}`, () => character(p.character, 'pistol', STANDING), won ? cx : cx + 44, won ? cy - Math.abs(Math.sin(this.time * 5)) * 9 : cy, won ? TAU / 4 : 0, { scale: 2.7, fall: won ? 0 : 1 });
      blockText(ctx, String(p.kills).padStart(2, '0'), x + 184, 238, 42, { align: 'center', color: won ? RED : '#7a6d58' });
      label(ctx, 'bajas', x + 184, 258, 13, INK, 'center');
      blockText(ctx, `Jugador ${index + 1}`, x + 118, 326, 15, { align: 'center', color: INK });
      label(ctx, CHARACTERS.find((c) => c.id === p.character)!.name, x + 118, 348, 13, '#5a3a20', 'center', 700);
    });
  }
}
