/** Vista de una partida: cámara, escenario y marcador, en toda la ventana o dividida en dos mitades. */
import { BONE, INK, RED } from '../config/palette';
import type { Screen } from '../core/screen';
import type { World } from '../modes/world';
import { focusOf, frame, SmoothFocus, zoomFor } from './camera';
import { blockText } from './font';
import type { View } from './ground';
import { Hud } from './hud';
import { MiniMap } from './minimap';
import { Scene, type Viewport } from './scene';
import { workshop } from './workshop';

/** Alto de la sombra que hace legible el marcador. */
const SHADE = 62;
/** Espacio que el minimapa deja abajo en Duelo, para la meta. */
const GOAL = 32;
/** Cuadros entre una mirada y otra a lo que falta por dibujar de la ciudad. */
const LOOK_EVERY = 4;

export class MatchView {
  readonly scene: Scene;
  readonly hud = new Hud();
  readonly debug = { collisions: false, flow: false };
  private readonly focus: SmoothFocus[];
  private readonly minimap: MiniMap | null;
  /** Una ciudad realista espera a que el taller tenga listo lo que se ve, al empezar o al cambiar de tamaño. Mientras, la partida no corre. */
  opening: boolean;
  private scale = 0;
  /** Dibujos que faltaban al empezar a esperar. */
  private toOpen = 1;
  private frame = 0;
  /** Dónde reaparecería cada jugador caído, y en qué momento se miró. */
  private readonly returning: { turn: number; view: View }[] = [];

  constructor(readonly world: World) {
    this.scene = new Scene(world);
    this.focus = [new SmoothFocus(), new SmoothFocus()];
    this.minimap = world.map.minimap ? new MiniMap(world.map) : null;
    this.opening = this.scene.scout?.on ?? false;
  }

  /** Avanza lo que solo se ve: partículas, avisos y animaciones del marcador. */
  update(dt: number): void {
    const events = this.world.drainEvents();
    if (events.length > 0) {
      this.scene.fx.consume(events);
      this.scene.support.consume(events);
      this.hud.consume(events, this.world.economy !== null);
      this.onEvents?.(events);
    }
    this.scene.update(dt);
    this.hud.update(dt, this.world);
  }

  /** Otros interesados en los avisos (el sonido). */
  onEvents: ((events: ReturnType<World['drainEvents']>) => void) | null = null;

  /** Encuadres del último cuadro, para situar los sonidos. */
  viewports: Viewport[] = [];

  /** Ajusta la escena a la pantalla: lo que muestra cada vista queda en `world.view`, en unidades de mundo. */
  private fit(screen: Screen): void {
    const { world } = this;
    const sides = world.duel ? 2 : 1;
    const zoom = zoomFor(world.map, screen.w / sides, screen.h, sides);
    world.view.w = screen.w / sides / zoom;
    world.view.h = screen.h / zoom;
    const scale = screen.scale * zoom;
    this.scene.prepare(scale, screen.epoch);
    if (scale === this.scale) return;
    this.scale = scale;
    this.opening = this.scene.scout?.on ?? false;
    this.toOpen = 1;
  }

  draw(screen: Screen, alpha: number, dt: number): void {
    const { ctx, w: width, h: height } = screen;
    const { world, scene } = this;
    this.fit(screen);
    const { w, h } = world.view;
    screen.reset();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    if (this.opening && !this.open(ctx, width, height)) return;

    const shake = scene.fx.shake;
    const shift = (): number => (Math.random() * 2 - 1) * shake;
    this.viewports = [];
    if (world.duel) {
      for (const side of [0, 1]) {
        const index = (side === 0) !== this.hud.duelSwapped ? 1 : 0;
        const at = this.focus[index].update(focusOf([world.players[index]], alpha), dt);
        const v = frame(world.map, at.x + shift(), at.y + shift(), side * w, 0, w, h);
        scene.draw(ctx, v, alpha);
        if (this.debug.collisions || this.debug.flow) scene.drawDebug(ctx, v, this.debug);
        this.viewports.push(v);
      }
      screen.reset();
      ctx.fillStyle = '#000';
      ctx.fillRect(width / 2 - 1, 0, 2, height);
    } else {
      const at = this.focus[0].update(focusOf(world.players, alpha), dt, world.economy ? w : Infinity);
      const v = frame(world.map, at.x + shift(), at.y + shift(), 0, 0, w, h);
      scene.draw(ctx, v, alpha);
      if (this.debug.collisions || this.debug.flow) scene.drawDebug(ctx, v, this.debug);
      this.viewports.push(v);
    }
    scene.support.watch(this.viewports);
    // Basta con mirar unas quince veces por segundo: recorrer toda la ciudad en cada cuadro le quitaba tiempo a la partida.
    if (++this.frame % LOOK_EVERY === 0) scene.scout?.order([...this.viewports, ...this.comebacks(w, h)]);
    screen.reset();
    // Franja oscura suave detrás del marcador para que siempre se lea.
    const g = ctx.createLinearGradient(0, 0, 0, SHADE);
    g.addColorStop(0, 'rgba(27,23,20,0.62)');
    g.addColorStop(1, 'rgba(27,23,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, SHADE);
    screen.reset();
    ctx.strokeStyle = INK;
    this.hud.draw(ctx, world, width, height);
    this.drawMiniMap(ctx, width, height, dt);
  }

  /** Lo que muestra cada vista con los jugadores donde están. */
  private startViews(): View[] {
    const { world } = this;
    return (world.duel ? world.players.map((p) => [p]) : [world.players]).map((group) => {
      const { x, y } = focusOf(group, 1);
      return frame(world.map, x, y, 0, 0, world.view.w, world.view.h);
    });
  }

  /**
   * Va dibujando la salida sin mostrar nada. Lo usan los menús: así la partida empieza casi sin espera. Devuelve true cuando ya está
   * todo lo que se verá al empezar.
   */
  rehearse(screen: Screen): boolean {
    this.fit(screen);
    const { scout } = this.scene;
    if (!scout?.helps) return true;
    const views = this.startViews();
    scout.order(views, true);
    return scout.pendingIn(views) === 0;
  }

  /** Encarga lo que se verá al empezar y muestra cuánto falta. Devuelve true cuando ya está todo. */
  private open(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
    const { scout } = this.scene;
    const views = this.startViews();
    const left = scout?.on ? scout.pendingIn(views) : 0;
    if (left === 0) {
      this.opening = false;
      return true;
    }
    scout!.order(views, true);
    this.toOpen = Math.max(this.toOpen, left);
    const [x, y, w] = [width / 2 - 110, height / 2 + 14, 220];
    blockText(ctx, this.world.map.name, width / 2, y - 18, 26, { align: 'center', color: BONE });
    ctx.fillStyle = '#3a332d';
    ctx.fillRect(x, y, w, 7);
    ctx.fillStyle = RED;
    ctx.fillRect(x, y, w * (workshop.ready * 0.4 + (1 - left / this.toOpen) * 0.6), 7);
    return false;
  }

  /**
   * Lo que verá quien cayó cuando reaparezca, para irlo dibujando durante la espera: en Duelo o, contra zombies, con la botella de revivir,
   * si no queda nadie en pie. El rival se mueve y el lugar puede cambiar: se vuelve a mirar cuatro veces por segundo.
   */
  private comebacks(w: number, h: number): View[] {
    const { duel, survival, players, map } = this.world;
    const { scout } = this.scene;
    if (duel ? !scout?.on : !scout?.helps || players.some((p) => p.alive)) return [];
    return players.flatMap((p) => {
      if (p.alive || p.respawnIn <= 0) return [];
      const turn = Math.ceil(p.respawnIn * 4);
      let next = this.returning[p.index];
      if (next?.turn !== turn) {
        const { x, y } = duel ? duel.farthestSpot(players[1 - p.index]) : survival!.returnSpot();
        this.returning[p.index] = next = { turn, view: frame(map, x, y, 0, 0, w, h) };
      }
      return [next.view];
    });
  }

  /** Arriba a la derecha; en Duelo, abajo al centro, a la vista de los dos. */
  private drawMiniMap(ctx: CanvasRenderingContext2D, width: number, height: number, dt: number): void {
    const { minimap, world } = this;
    if (!minimap) return;
    const size = world.duel ? 0.8 : 1;
    const x = world.duel ? (width - minimap.w * size) / 2 : width - minimap.w - 9;
    const y = world.duel ? height - GOAL - minimap.h * size - 7 : 9;
    minimap.draw(ctx, world, x, y, size, this.viewports, dt);
  }
}
