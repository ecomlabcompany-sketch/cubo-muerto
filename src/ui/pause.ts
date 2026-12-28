/** Pausa: rótulo, salida y la lista completa de hitos en tres columnas. */
import { milestoneLabel } from '../config/milestones';
import { BONE, GREEN } from '../config/palette';
import { VIEW_W } from '../core/screen';
import { blockText, textFont } from '../render/font';
import type { App } from './app';
import { LoadoutScreen } from './loadout';
import type { Match } from './match';
import { UiScreen } from './screen';
import { SelectScreen } from './select';
import { Button, label } from './widgets';

const COLUMNS = 3;
/** Altura del primer renglón de la lista y del último que cabe sobre los botones. */
const FIRST_ROW = 84;
const LAST_ROW = 421;

export class PauseScreen extends UiScreen {
  override readonly overlay = true;
  private readonly resume: Button;
  private readonly exit: Button;
  private readonly yes: Button;
  private readonly no: Button;
  /** Para acomodar las teclas del 1 al 0, donde el jugador las escoge. */
  private readonly keys: Button | null;

  constructor(app: App, private readonly match: Match) {
    super(app);
    const y = 432;
    const { economy } = match.world;
    // Con el botón de las teclas son tres, un poco más angostos.
    const [w, first, last] = economy ? [138, 97, 405] : [160, 152, 328];
    this.resume = new Button(first, y, w, 32, 'Continuar', () => this.back(), { primary: true });
    this.exit = new Button(last, y, w, 32, '¿Salir?', () => this.ask(true), { dark: true });
    this.keys = economy ? new Button(251, y, w, 32, match.world.players.length > 1 ? 'Armas' : 'Teclas', () => app.push(new LoadoutScreen(app, match)), { dark: true }) : null;
    this.yes = new Button(328, y, 120, 32, 'Sí, salir', () => this.quit(), { primary: true });
    this.no = new Button(462, y, 90, 32, 'No', () => this.ask(false), { dark: true });
    this.ask(false);
  }

  /** Pide confirmación antes de abandonar la partida. */
  private ask(asking: boolean): void {
    for (const w of this.widgets) w.hover = false;
    this.widgets = asking ? [this.yes, this.no] : [this.resume, ...(this.keys ? [this.keys] : []), this.exit];
    this.setFocus(asking ? this.no : this.resume);
  }

  back(): void {
    if (this.widgets.includes(this.no)) this.ask(false);
    else this.app.pop();
  }

  private quit(): void {
    const { mode } = this.match.setup;
    this.app.endMatch();
    this.app.backToSelect(new SelectScreen(this.app, mode));
  }

  key(e: KeyboardEvent): boolean {
    if (e.code === 'KeyP') {
      if (!e.repeat) this.app.pop();
      return true;
    }
    return super.key(e);
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(16,12,10,0.93)';
    const { screen } = this.app;
    ctx.fillRect(-screen.left, -screen.top, screen.w, screen.h);
    blockText(ctx, 'Pausa', VIEW_W / 2, 44, 28, { align: 'center', color: BONE });

    const { unlocks, milestones, economy } = this.match.world;
    const reached = milestones.filter((m) => unlocks.has(m)).length;
    const rows = Math.ceil(milestones.length / COLUMNS);
    const step = (LAST_ROW - FIRST_ROW) / (rows - 1);
    // Con la lista completa los renglones van más juntos: la letra se achica un poco.
    const size = step < 12 ? 10.8 : 11.5;
    label(ctx, `${reached} de ${milestones.length} conseguidos`, VIEW_W / 2, 62, 12, '#b9ad98', 'center');
    milestones.forEach((m, i) => {
      const x = 22 + Math.floor(i / rows) * 204;
      const y = FIRST_ROW + (i % rows) * step;
      const got = i < reached;
      const weapon = !m.upgrade;
      ctx.globalAlpha = got ? 1 : 0.42;
      ctx.font = textFont(size, 700);
      ctx.textAlign = 'right';
      ctx.fillStyle = got ? '#ffcf4a' : '#a99d89';
      ctx.fillText(String(m.at), x + 24, y);
      ctx.textAlign = 'left';
      ctx.font = textFont(size, weapon ? 800 : 600);
      ctx.fillStyle = weapon ? GREEN : got ? '#fffaf0' : '#a99d89';
      ctx.fillText(milestoneLabel(m, economy !== null), x + 32, y, 166);
    });
    ctx.globalAlpha = 1;
    if (this.widgets.includes(this.no)) label(ctx, 'Se pierde la partida. ¿Salir?', 316, 452, 13, BONE, 'right', 700);
  }
}
