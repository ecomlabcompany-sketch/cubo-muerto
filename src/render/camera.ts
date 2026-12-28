/** Cámaras: siguen a los jugadores y se detienen en los bordes del mapa. */
import { clamp, lerp } from '../core/math';
import type { Player } from '../entities/entities';
import type { GameMap } from '../world/map';
import type { Viewport } from './scene';

/** Lo más que se ve del mundo, a lo ancho o a lo alto, en toda la pantalla. En ventanas todavía más estiradas la cámara se acerca. */
const MOST = 1200;

/**
 * Aumento con el que una vista de w×h llena la pantalla: 1 es el tamaño de siempre. Solo se acerca si el mapa es más
 * chico que la vista, para que no asome un borde vacío. `views` es cuántas vistas hay lado a lado.
 */
export function zoomFor(map: Pick<GameMap, 'width' | 'height'>, w: number, h: number, views = 1): number {
  return Math.max(1, w / map.width, h / map.height, (w * views) / MOST, h / MOST);
}

/** Centra una vista en un punto sin mostrar el exterior; si el mapa es más chico, lo centra. */
export function frame(
  map: GameMap, x: number, y: number, screenX: number, screenY: number, w: number, h: number,
): Viewport {
  const fit = (center: number, view: number, size: number): number =>
    (size <= view ? (size - view) / 2 : clamp(center - view / 2, 0, size - view));
  return { screenX, screenY, w, h, x: fit(x, w, map.width), y: fit(y, h, map.height) };
}

/** Punto que mira la cámara: un jugador, o el medio entre los que siguen en pie. */
export function focusOf(players: readonly Player[], alpha: number): { x: number; y: number } {
  const living = players.filter((p) => p.alive);
  const shown = living.length > 0 ? living : players;
  let x = 0;
  let y = 0;
  for (const p of shown) {
    x += lerp(p.px, p.x, alpha);
    y += lerp(p.py, p.y, alpha);
  }
  return { x: x / shown.length, y: y / shown.length };
}

/** Suaviza los saltos (cuando un compañero cae o vuelve) sin añadir retraso al movimiento normal. */
export class SmoothFocus {
  private x = 0;
  private y = 0;
  private offX = 0;
  private offY = 0;
  private started = false;

  /** Un salto más largo que `cut` no se suaviza: pasa de una vez al otro lugar, sin barrer el mapa. */
  update(target: { x: number; y: number }, dt: number, cut = Infinity): { x: number; y: number } {
    const jump = Math.hypot(target.x - this.x, target.y - this.y);
    if (this.started && jump > cut) this.offX = this.offY = 0;
    else if (this.started && jump > 30) {
      this.offX += this.x - target.x;
      this.offY += this.y - target.y;
    }
    this.started = true;
    this.x = target.x;
    this.y = target.y;
    const fade = Math.exp(-5 * dt);
    this.offX *= fade;
    this.offY *= fade;
    return { x: target.x + this.offX, y: target.y + this.offY };
  }
}
