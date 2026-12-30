/** Dirige las pantallas: menús apilados sobre una partida opcional. */
import { GAME_SPEED } from '../config/balance';
import type { ModeId } from '../config/types';
import { Audio } from '../core/audio';
import { Input } from '../core/input';
import { KeyLabels } from '../core/keys';
import { Loop } from '../core/loop';
import type { Screen } from '../core/screen';
import { Store } from '../core/storage';
import { World } from '../modes/world';
import { zoomFor } from '../render/camera';
import { rehearseAhead } from '../render/convict';
import { warmCast } from '../render/scene';
import { MatchView } from '../render/view';
import { workshop } from '../render/workshop';
import type { GameMap } from '../world/map';
import { MAPS } from '../world/maps';
import { Match } from './match';
import { MenuScreen } from './menu';
import type { UiScreen } from './screen';

export class App {
  readonly store = new Store();
  readonly audio = new Audio();
  readonly input: Input;
  readonly keys: KeyLabels;
  readonly loop: Loop;
  match: Match | null = null;
  /** Semilla fija del modo depuración, para repetir la misma partida. */
  fixedSeed: number | null = null;
  private readonly stack: UiScreen[] = [];
  /** ¿Está pulsada la tecla Ctrl? */
  private ctrl = false;
  /** Partida de ensayo en una ciudad, que nadie ve: con ella el taller dibuja la salida mientras se pasa por los menús. */
  private rehearsal: MatchView | null = null;
  /** El mapa elegido y desde cuándo. */
  private chosen: GameMap | null = null;
  private chosenAt = 0;
  /** Aviso para el modo depuración cada vez que empieza una partida. */
  onMatch: ((match: Match) => void) | null = null;

  constructor(readonly screen: Screen) {
    this.input = new Input(this.store.bindings);
    this.keys = new KeyLabels(this.store.prefs.keyLabels, () => this.store.savePrefs());
    this.loop = new Loop(() => this.step(), (alpha, dt) => this.render(alpha, dt));
    this.applySound();
    this.listen();
    this.show(new MenuScreen(this));
    // Si lo último que se jugó fue una ciudad realista, sus materiales se adelantan mientras se pasa por los menús.
    if (MAPS.find((m) => m.id === this.store.prefs.map)?.real) workshop.gather();
  }

  // ───────────────────────────── Pantallas ─────────────────────────────

  get top(): UiScreen | null {
    return this.stack[this.stack.length - 1] ?? null;
  }

  /** Reemplaza todo por una pantalla. */
  show(screen: UiScreen): void {
    this.closeAll();
    this.push(screen);
  }

  push(screen: UiScreen): void {
    this.stack.push(screen);
    this.input.clear();
    screen.enter();
  }

  pop(): void {
    this.stack.pop()?.leave();
    this.input.clear();
    this.top?.enter();
  }

  closeAll(): void {
    while (this.stack.length > 0) this.stack.pop()!.leave();
    this.input.clear();
  }

  // ───────────────────────────── Partida ─────────────────────────────

  startMatch(mode: ModeId, map: GameMap, seed = this.fixedSeed ?? (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0): Match {
    this.closeAll();
    const { options, prefs, startMoney } = this.store;
    this.match = new Match(this, { map, mode, seed, characters: prefs.characters, rules: { ...options }, money: startMoney });
    this.rehearsal = null;
    this.loop.speed = GAME_SPEED[options.speed];
    this.onMatch?.(this.match);
    return this.match;
  }

  /** De la partida a la selección, con el menú principal debajo para poder volver. */
  backToSelect(select: UiScreen): void {
    this.closeAll();
    this.stack.push(new MenuScreen(this));
    this.push(select);
  }

  endMatch(): void {
    this.match = null;
    this.loop.speed = 1;
  }

  /** La partida corre solo si no hay ninguna pantalla encima. */
  get playing(): boolean {
    return this.match !== null && this.stack.length === 0;
  }

  // ───────────────────────────── Cuadro ─────────────────────────────

  private step(): void {
    if (this.playing) this.match!.step();
  }

  private render(alpha: number, dt: number): void {
    const { screen } = this;
    screen.fit();
    const { ctx } = screen;
    const top = this.top;
    if (this.playing) this.match!.update(dt);
    // Durante la pausa se conserva el último cuadro, sin avanzar la interpolación.
    if (this.match && (!top || top.overlay)) this.match.draw(screen, this.playing ? alpha : 1, this.playing ? dt : 0);
    if (top) {
      top.update(dt);
      screen.resetToBox();
      top.draw(ctx);
    }
    if (!this.match) this.prepareAhead();
  }

  /**
   * Mientras se pasa por los menús, el preso gigante ensaya sus movimientos y otros hilos dibujan lo que se verá al empezar. En una
   * ciudad, primero la salida: los zombies tardan en llegar.
   */
  private prepareAhead(): void {
    rehearseAhead();
    if (!workshop.open) return;
    const { screen, store: { options, prefs } } = this;
    const map = MAPS.find((m) => m.id === prefs.map) ?? MAPS[0];
    const mode = this.top?.playMode ?? this.rehearsal?.world.mode ?? 'single';
    if (map !== this.chosen) {
      this.chosen = map;
      this.chosenAt = performance.now();
    }
    if (performance.now() - this.chosenAt < 400) return; // quien va de paso no lo necesita
    if (map.theme === 'ciudad') {
      if (this.rehearsal?.world.setup.map !== map || this.rehearsal.world.mode !== mode) {
        this.rehearsal = new MatchView(new World({ map, mode, seed: 1, characters: prefs.characters, rules: { ...options } }));
      }
      if (!this.rehearsal.rehearse(screen)) return;
    }
    if (mode !== 'duel') warmCast(screen.scale * zoomFor(map, screen.w, screen.h));
  }

  applySound(): void {
    this.audio.setVolume(this.store.prefs.volume, this.store.prefs.muted);
  }

  toggleMute(): void {
    const { prefs } = this.store;
    prefs.muted = !prefs.muted;
    this.store.savePrefs();
    this.applySound();
  }

  // ───────────────────────────── Entrada ─────────────────────────────

  private listen(): void {
    const { canvas } = this.screen;
    /** Las pantallas viven en su caja centrada; la partida ocupa todo. */
    const at = (e: PointerEvent): { x: number; y: number } => {
      const { x, y } = this.screen.toLogical(e.clientX, e.clientY);
      return this.top ? { x: x - this.screen.left, y: y - this.screen.top } : { x, y };
    };

    window.addEventListener('keydown', (e) => {
      this.ctrl = e.ctrlKey;
      this.audio.unlock();
      this.keys.observe(e);
      if (e.target instanceof HTMLInputElement) return; // se está escribiendo un nombre
      const shortcut = e.ctrlKey || e.metaKey;
      if (shortcut && !this.input.isGameKey(e.code)) return;
      if (e.code === 'KeyM' && !e.repeat && !this.top?.capturing) {
        this.toggleMute();
        e.preventDefault();
        return;
      }
      if (this.top) {
        if (this.top.key(e) || this.input.isGameKey(e.code)) e.preventDefault();
        return;
      }
      if (!this.match) return;
      if (this.input.isGameKey(e.code) || e.code === 'Tab') e.preventDefault();
      if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) this.match.pause();
      else if (!e.repeat) this.input.down(e.code, e.ctrlKey && !e.altKey, e.timeStamp);
    });
    window.addEventListener('keyup', (e) => {
      this.ctrl = e.ctrlKey;
      this.input.up(e.code);
    });
    // Ctrl + W cierra la pestaña y ninguna página lo puede impedir. Como Ctrl también manda a los equipos de apoyo, en
    // plena partida el navegador pregunta antes; cerrarla de cualquier otra forma sigue igual.
    window.addEventListener('beforeunload', (e) => { if (this.ctrl && this.match && !this.match.world.over) e.preventDefault(); });

    canvas.addEventListener('pointermove', (e) => {
      this.ctrl = e.ctrlKey;
      const { x, y } = at(e);
      const over = this.top ? this.top.pointerMove(x, y) : this.match?.pointerMove(x, y) ?? false;
      canvas.style.cursor = over ? 'pointer' : 'default';
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.audio.unlock();
      const { x, y } = at(e);
      if (this.top) this.top.pointerDown(x, y);
      else this.match?.pointerDown(x, y);
    });
    window.addEventListener('pointerup', () => this.top?.pointerUp());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Al perder el foco se sueltan las teclas y se pausa la partida.
    const away = (): void => {
      this.ctrl = false;
      this.input.clear();
      if (this.playing) this.match!.pause();
    };
    window.addEventListener('blur', away);
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  }
}
