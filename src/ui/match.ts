/** Una partida en pantalla: la simulación, su vista, sus sonidos y lo que pasa al pausar o terminar. */
import { BONE, INK } from '../config/palette';
import type { Screen } from '../core/screen';
import { type MatchSetup, World } from '../modes/world';
import { MatchView } from '../render/view';
import type { App } from './app';
import { CounterView } from './counter';
import { DuelOverScreen, GameOverScreen } from './over';
import { MatchSound } from './match-sound';
import { PauseScreen } from './pause';

/** Botón ⇄, arriba en el centro de la pantalla. */
const SWAP = { y: 7, w: 34, h: 24 };

export class Match {
  readonly world: World;
  readonly view: MatchView;
  private readonly sound: MatchSound;
  /** Las cajas abiertas. null donde no hay refugios. */
  private readonly counters: CounterView | null;
  private finished = false;
  private swapHover = false;
  /** Partida tocada por el modo depuración: no cuenta para récords. */
  tampered = false;

  constructor(private readonly app: App, readonly setup: MatchSetup) {
    this.world = new World(setup);
    this.view = new MatchView(this.world);
    this.view.hud.duelSwapped = app.store.prefs.duelSwapped;
    this.sound = new MatchSound(app.audio, this.world);
    this.counters = this.world.economy ? new CounterView(app, this.world) : null;
    this.view.onEvents = (events) => {
      this.sound.consume(events, this.view.viewports);
      this.counters?.consume(events);
    };
  }

  step(): void {
    if (this.view.opening) return;
    this.world.step(this.app.input.read(this.setup.mode === 'single' ? 1 : 2));
  }

  /** Avanza lo visual en tiempo de juego, para que también siga la velocidad elegida. */
  update(dt: number): void {
    if (this.view.opening) return;
    const scaled = dt * this.app.loop.speed;
    this.view.update(scaled);
    this.sound.update(scaled, this.view.viewports);
    if (this.world.over && !this.finished) {
      this.finished = true;
      this.app.push(this.world.duel ? new DuelOverScreen(this.app, this) : new GameOverScreen(this.app, this));
    }
  }

  draw(screen: Screen, alpha: number, dt: number): void {
    this.view.draw(screen, alpha, dt * this.app.loop.speed);
    if (this.view.opening) return;
    if (this.world.duel) this.drawSwap(screen.ctx);
    this.counters?.draw(screen, this.view.viewports[0], dt * this.app.loop.speed);
  }

  pause(): void {
    if (this.finished) return;
    this.app.audio.ui('pause');
    this.app.push(new PauseScreen(this.app, this));
  }

  /** Vuelve a empezar con el mismo mapa y las mismas opciones. */
  retry(): void {
    this.app.startMatch(this.setup.mode, this.setup.map);
  }

  // ───────────── Botón ⇄ del Duelo ─────────────

  private get swapX(): number {
    return (this.app.screen.w - SWAP.w) / 2;
  }

  private overSwap(x: number, y: number): boolean {
    return this.world.duel !== null && x >= this.swapX && x < this.swapX + SWAP.w && y >= SWAP.y && y < SWAP.y + SWAP.h;
  }

  pointerMove(x: number, y: number): boolean {
    this.swapHover = this.overSwap(x, y);
    return this.swapHover;
  }

  pointerDown(x: number, y: number): void {
    if (!this.overSwap(x, y)) return;
    const { hud } = this.view;
    hud.duelSwapped = !hud.duelSwapped;
    this.app.store.prefs.duelSwapped = hud.duelSwapped;
    this.app.store.savePrefs();
    this.app.audio.ui('click');
  }

  private drawSwap(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = this.swapHover ? '#f4491c' : '#3a332d';
    ctx.beginPath();
    ctx.roundRect(this.swapX, SWAP.y, SWAP.w, SWAP.h, 4);
    ctx.fill();
    ctx.fillStyle = ctx.strokeStyle = BONE;
    ctx.lineWidth = 2;
    const cx = this.swapX + SWAP.w / 2;
    for (const [dy, dir] of [[-4, 1], [4, -1]]) {
      const y = SWAP.y + SWAP.h / 2 + dy;
      ctx.beginPath();
      ctx.moveTo(cx - 9 * dir, y);
      ctx.lineTo(cx + 6 * dir, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 10 * dir, y);
      ctx.lineTo(cx + 4.5 * dir, y - 3.6);
      ctx.lineTo(cx + 4.5 * dir, y + 3.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = INK;
  }
}
