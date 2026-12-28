/** Medidas con que se dibuja un refugio. Todo se cuenta desde la esquina de arriba a la izquierda de su base. */
import { CELL } from '../../config/balance';
import type { RefugeKind } from '../../config/types';
import type { Refuge } from '../../world/refuges';

/** Lo que hay que saber de un refugio para dibujarlo: qué guarda, su tamaño y dónde empieza su puerta y cuánto mide de ancho. */
export interface Room { kind: RefugeKind; w: number; h: number; door: number; wide: number }
export const roomOf = ({ kind, w, h, left, doorLeft, doorRight }: Refuge): Room => ({ kind, w: w * CELL, h: h * CELL, door: doorLeft - left, wide: doorRight - doorLeft });

/** Grosor de las paredes: ocupan menos que su casilla, y en lo que sobra por dentro van los muebles. */
export const WALL = 14;
/** Cuánto sube el edificio y a qué altura queda cortada, sin techo, la pared que da a la cámara. */
export const TALL = 29;
export const LOW = 8;
/** Alto de la puerta. */
export const ENTRY = 24;
/** Lo que se corre cada hoja al abrir. */
export const SLIDE = CELL;

/** Quien pinta un estilo: el de cartón de Cuarentena o el realista de Villa Guayacán. Cada función pinta una parte del refugio. */
export interface Painter {
  /** Piso, con las sombras y la luz de adentro. */
  floor(ctx: CanvasRenderingContext2D, room: Room): void;
  /** Sin techo: la pared del fondo, las de los lados y lo arrimado a ellas. */
  back(ctx: CanvasRenderingContext2D, room: Room): void;
  /** Sin techo: la pared de la puerta y una de sus hojas, cortadas a poca altura. */
  front(ctx: CanvasRenderingContext2D, room: Room): void;
  stump(ctx: CanvasRenderingContext2D, room: Room, side: 0 | 1): void;
  /** Con techo: el edificio, con el hueco de la puerta transparente, y una de las hojas que lo tapan. */
  shell(ctx: CanvasRenderingContext2D, room: Room): void;
  leaf(ctx: CanvasRenderingContext2D, room: Room, side: 0 | 1): void;
}
