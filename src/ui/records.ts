/** Tabla de los diez mejores por mapa, modo y dificultad. */
import { GREY, INK, RED } from '../config/palette';
import { DIFFICULTIES, MAX_RECORDS, type RecordMode } from '../core/storage';
import type { DifficultyId } from '../config/types';
import { blockText } from '../render/font';
import { MAPS } from '../world/maps';
import type { App } from './app';
import { paintBackdrop } from './art';
import { UiScreen } from './screen';
import { ArrowButton, Button, Choices, label, sticker } from './widgets';

export class RecordsScreen extends UiScreen {
  private map: number;
  private difficulty: DifficultyId;

  constructor(
    app: App, private mode: RecordMode, mapId: string, difficulty?: DifficultyId, private readonly highlight = -1,
  ) {
    super(app);
    this.map = Math.max(0, MAPS.findIndex((m) => m.id === mapId));
    this.difficulty = difficulty ?? app.store.options.difficulty;
    const move = (step: number) => (): void => { this.map = (this.map + step + MAPS.length) % MAPS.length; };
    this.widgets = [
      new ArrowButton(24, 64, 28, -1, move(-1)),
      new ArrowButton(272, 64, 28, 1, move(1)),
      new Choices(316, 65, 300, 26, [{ value: 'single', label: 'Un jugador' }, { value: 'coop', label: 'Cooperativo' }],
        () => this.mode, (v: RecordMode) => { this.mode = v; }),
      new Choices(24, 100, 592, 26, DIFFICULTIES.map((d) => ({ value: d.id, label: d.label })),
        () => this.difficulty, (v) => { this.difficulty = v; }),
      new Button(486, 414, 130, 34, 'Volver', () => this.back(), { primary: true }),
    ];
    this.setFocus(this.widgets[this.widgets.length - 1]);
  }

  back(): void {
    this.app.pop();
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    paintBackdrop(ctx, this.app.screen);
    blockText(ctx, 'Récords', 24, 50, 24, { color: INK });
    sticker(ctx, 58, 64, 208, 28);
    const map = MAPS[this.map];
    blockText(ctx, map.name, 162, 84, 12.5, { align: 'center', color: INK, maxWidth: 190 });

    sticker(ctx, 24, 138, 592, 264);
    const columns = { name: 74, score: 372, wave: 470, combo: 590 };
    label(ctx, 'Nombre', columns.name, 157, 11.5, GREY);
    label(ctx, 'Puntaje', columns.score, 157, 11.5, GREY, 'right');
    label(ctx, 'Oleada', columns.wave, 157, 11.5, GREY, 'right');
    label(ctx, 'Mejor combo', columns.combo, 157, 11.5, GREY, 'right');
    const list = this.app.store.top(this.mode, map.id, this.difficulty);
    for (let i = 0; i < MAX_RECORDS; i++) {
      const y = 180 + i * 23;
      const r = list[i];
      if (i === this.highlight && r) {
        ctx.fillStyle = 'rgba(244,73,28,0.18)';
        ctx.fillRect(32, y - 15, 576, 22);
      }
      ctx.fillStyle = 'rgba(27,23,20,0.1)';
      ctx.fillRect(38, y + 7, 564, 1);
      blockText(ctx, String(i + 1), 58, y + 1, 11, { align: 'right', color: r ? RED : '#cbbd9f' });
      if (!r) {
        label(ctx, '—', columns.name, y, 13, '#bcae90');
        continue;
      }
      label(ctx, r.name || 'Sin nombre', columns.name, y, 14, INK, 'left', 700, 170);
      blockText(ctx, r.score.toLocaleString('es').replace(/\s/g, '.'), columns.score, y + 1, 11.5, { align: 'right', color: INK, maxWidth: 150 });
      label(ctx, String(r.wave), columns.wave, y, 14, INK, 'right');
      label(ctx, `×${r.combo}`, columns.combo, y, 14, INK, 'right');
    }
    label(ctx, 'Se guardan solo en este navegador.', 24, 436, 12, '#5a3a20');
  }
}
