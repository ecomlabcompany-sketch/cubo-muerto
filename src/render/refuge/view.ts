/**
 * Los refugios en pantalla. Mientras alguno de los jugadores esté adentro, el techo se quita y se ve el cuarto; el resto del mapa se
 * sigue viendo igual. Las hojas de la puerta corren hacia los lados, y se marca la puerta o la caja que alguien tiene al lado.
 */
import { clamp } from '../../core/math';
import type { World } from '../../modes/world';
import { doorBeside } from '../../systems/refuges';
import { chestBeside } from '../../systems/shop';
import { refugeAt } from '../../world/refuges';
import type { WallPiece } from '../walls';
import { CHEST } from './goods';
import type { RefugePart } from './parts';
import { ENTRY, SLIDE } from './room';

/** Segundos que tarda un techo en quitarse o en volver. */
const FADE = 0.22;

export class RefugeView {
  /** Cuánto se ve el techo de cada uno: 1 puesto, 0 quitado. */
  private readonly roofs: number[];
  /** Las partes de cada uno. */
  private readonly parts: readonly ReadonlyMap<RefugePart, WallPiece>[];

  constructor(private readonly world: World, pieces: readonly WallPiece[]) {
    this.parts = world.map.refuges.map((plan) => new Map(pieces.filter((p) => p.refuge?.plan === plan).map((p) => [p.refuge!.part, p])));
    this.roofs = this.parts.map((_, i) => this.wanted(i));
  }

  /** Cuánto techo debe tener. También cuenta quien cayó adentro. */
  private wanted(i: number): number {
    return this.world.players.some((p) => refugeAt(this.world.map, p.x, p.y) === i) ? 0 : 1;
  }

  update(dt: number): void {
    const step = dt / FADE;
    for (let i = 0; i < this.roofs.length; i++) this.roofs[i] = clamp(this.wanted(i), this.roofs[i] - step, this.roofs[i] + step);
  }

  /** ¿Ese punto está tapado por un techo? */
  hides(x: number, y: number): boolean {
    return (this.roofs[refugeAt(this.world.map, x, y)] ?? 0) > 0.5;
  }

  /** ¿Va en la lista de profundidad? Solo el fondo y el edificio: el resto se dibuja junto con ellos. */
  static leads = ({ refuge }: WallPiece): boolean => refuge === undefined || refuge.part === 'fondo' || refuge.part === 'casa';

  /** Dibuja todo lo que va a la profundidad de `p`. `paint` pone una parte, corrida `dx` unidades. */
  draw(ctx: CanvasRenderingContext2D, { refuge }: WallPiece, paint: (p: WallPiece, dx: number) => void): void {
    const i = this.world.map.refuges.indexOf(refuge!.plan);
    const roof = this.roofs[i];
    const slide = this.world.refuges[i].swing * SLIDE;
    const put = (...list: RefugePart[]): void => {
      for (const part of list) paint(this.parts[i].get(part)!, part === 'hoja0' || part === 'baja0' ? -slide : part === 'hoja1' || part === 'baja1' ? slide : 0);
    };
    if (refuge!.part === 'fondo') {
      if (roof < 1) put('fondo', 'baul');
      return;
    }
    if (roof < 1) put('baja0', 'baja1', 'frente');
    if (roof === 0) return;
    ctx.globalAlpha = roof;
    put('hoja0', 'hoja1', 'casa');
    ctx.globalAlpha = 1;
  }

  /** Marca lo que cada jugador puede usar con el botón de disparo: la puerta que tiene al lado o la caja. */
  drawMarks(ctx: CanvasRenderingContext2D, time: number): void {
    for (const p of this.world.players) {
      const plan = doorBeside(this.world, p)?.plan;
      const chest = plan || p.counter ? null : chestBeside(this.world, p)?.chest;
      if (!plan && !chest) continue;
      const [x, y, w, h, arm] = plan ? [plan.doorLeft - 4, plan.bottom - ENTRY - 4, plan.doorRight - plan.doorLeft + 8, ENTRY + 8, 9]
        : [chest!.x - CHEST.w / 2 - 5, chest!.y - 37, CHEST.w + 10, 41, 9];
      ctx.strokeStyle = '#fff8e8';
      ctx.globalAlpha = 0.72 + 0.2 * Math.sin(time * 6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        ctx.moveTo(px + dx * arm, py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py + dy * arm);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
