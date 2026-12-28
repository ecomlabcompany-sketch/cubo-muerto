/** Opciones de la partida y volumen. */
import { GREY, INK, RED } from '../config/palette';
import {
  defaultOptions, DIFFICULTIES, GOALS, type Options, RECORD_OPTIONS, SPEEDS,
} from '../core/storage';
import { blockText } from '../render/font';
import type { App } from './app';
import { paintBackdrop } from './art';
import { UiScreen } from './screen';
import { Button, Choices, label, Slider, sticker } from './widgets';

const YES_NO = [{ value: false, label: 'No' }, { value: true, label: 'Sí' }] as const;
const ROW = 51;
const TOP = 78;
const CONTROL_X = 328;
const CONTROL_W = 276;

const ROWS: readonly { key: keyof Options | 'volume'; title: string; note: string }[] = [
  { key: 'difficulty', title: 'Dificultad', note: 'Combo inicial ×1, ×10, ×30 o ×50' },
  { key: 'collision', title: 'Colisión con objetos', note: 'Zombies y obstáculos' },
  { key: 'devils', title: 'Diablos', note: '' },
  { key: 'speed', title: 'Velocidad del juego', note: '' },
  { key: 'duelGoal', title: 'Bajas para ganar', note: 'Solo en Duelo' },
  { key: 'volume', title: 'Volumen', note: 'M silencia en cualquier momento' },
];

export class OptionsScreen extends UiScreen {
  constructor(app: App) {
    super(app);
    const { store } = app;
    const field = <K extends keyof Options>(row: number, key: K, choices: readonly { value: Options[K]; label: string }[]): Choices<Options[K]> =>
      new Choices(CONTROL_X, TOP + row * ROW + 8, CONTROL_W, 27, choices, () => store.options[key], (value) => {
        store.options[key] = value;
        store.saveOptions();
      });
    this.widgets = [
      field(0, 'difficulty', DIFFICULTIES.map((d) => ({ value: d.id, label: d.label }))),
      field(1, 'collision', YES_NO),
      field(2, 'devils', YES_NO),
      field(3, 'speed', SPEEDS.map((s) => ({ value: s.id, label: s.label }))),
      field(4, 'duelGoal', GOALS.map((g) => ({ value: g, label: String(g) }))),
      new Slider(CONTROL_X, TOP + 5 * ROW + 8, CONTROL_W - 46, 27, () => store.prefs.volume, (v) => {
        store.prefs.volume = v;
        store.prefs.muted = false;
        store.savePrefs();
        app.applySound();
        app.audio.ui('click');
      }),
      new Button(328, 402, 132, 34, 'Restablecer', () => {
        store.options = defaultOptions();
        store.saveOptions();
      }),
      new Button(472, 402, 132, 34, 'Cerrar', () => this.back(), { primary: true }),
    ];
    this.setFocus(this.widgets[0]);
  }

  back(): void {
    this.app.pop();
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    const { options, prefs } = this.app.store;
    paintBackdrop(ctx, this.app.screen);
    blockText(ctx, 'Opciones', 24, 50, 24, { color: INK });
    sticker(ctx, 20, 64, 600, ROWS.length * ROW + 22);
    const base = defaultOptions();
    ROWS.forEach(({ key, title, note }, i) => {
      const y = TOP + i * ROW;
      if (i > 0) {
        ctx.fillStyle = 'rgba(27,23,20,0.14)';
        ctx.fillRect(34, y - 1, 572, 1);
      }
      blockText(ctx, title, 36, y + 20, 12, { color: INK, maxWidth: 270 });
      const affects = (RECORD_OPTIONS as readonly string[]).includes(key);
      if (!affects) label(ctx, note, 36, y + 35, 11.5, GREY);
      else {
        const changed = options[key as keyof Options] !== base[key as keyof Options];
        const start = note ? `${note}. ` : '';
        label(ctx, start, 36, y + 35, 11.5, GREY);
        const x = 36 + ctx.measureText(start).width;
        // El ancho máximo evita que el aviso quede tapado por el control, sea cual sea la fuente instalada.
        label(ctx, changed ? 'RÉCORD ANULADO' : 'Cambiarla anula el récord', x, y + 35, 11.5, RED, 'left', changed ? 800 : 600, CONTROL_X - 8 - x);
      }
    });
    label(ctx, prefs.muted ? 'Silencio' : `${Math.round(prefs.volume * 100)} %`, 606, TOP + 5 * ROW + 26, 13, prefs.muted ? RED : INK, 'right', 700);
  }
}
