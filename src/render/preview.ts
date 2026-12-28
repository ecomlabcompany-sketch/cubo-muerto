/** Vista previa de un mapa: el mapa real dibujado en miniatura, con sus barriles, cajas, autos y accesos. */
import { CELL } from '../config/balance';
import { PLAYER_COLORS, THEMES } from '../config/palette';
import { makeCanvas, sparingGraphics } from '../core/screen';
import type { GameMap } from '../world/map';
import { CAR_LOOKS } from './city/vehicles';
import { CHUNK, Ground } from './ground';
import { Props } from './props';
import { OUTSIDE } from './refuge/parts';
import { splitWalls, WallArt } from './walls';

/** Piezas que se dibujan entre una mirada al reloj y la siguiente. */
const BATCH = 4;

/** Dibuja el mapa entero para que quepa en `maxW × maxH` píxeles. Se puede hacer por partes, sin trabar la pantalla. */
export class MapPreview {
  readonly canvas: HTMLCanvasElement;
  private readonly work: Generator<void, void>;
  done = false;
  /** ¿Es una ciudad? Son cientos de dibujos. */
  private readonly heavy: boolean;

  constructor(map: GameMap, maxW: number, maxH: number) {
    const k = Math.min(maxW / map.width, maxH / map.height);
    this.heavy = map.structures.length > 0;
    const make = (): ReturnType<typeof makeCanvas> => makeCanvas(map.width * k, map.height * k);
    const [canvas, ctx] = this.heavy ? sparingGraphics(make) : make();
    this.canvas = canvas;
    this.work = paint(ctx, map, k);
  }

  /** Sigue dibujando hasta gastar ese tiempo, en milisegundos. */
  advance(budget: number): void {
    const end = performance.now() + budget;
    const go = (): void => { while (!this.done && performance.now() < end) this.done = this.work.next().done ?? false; };
    if (this.heavy) sparingGraphics(go);
    else go();
  }
}

function* paint(ctx: CanvasRenderingContext2D, map: GameMap, k: number): Generator<void, void> {
  // Se dibuja con algo más de detalle y se reduce: las líneas finas quedan limpias.
  const detail = Math.min(1, k * 2);
  const pieces = splitWalls(map);
  const walls = new WallArt(THEMES[map.theme], detail, map.real);
  const props = new Props(detail);
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const ground = new Ground(map, pieces, detail);
  for (let y = 0; y < map.height; y += CHUNK) {
    for (let x = 0; x < map.width; x += CHUNK) {
      ground.draw(ctx, { x, y, w: CHUNK, h: CHUNK });
      yield;
    }
  }

  const items = [
    // De un refugio, solo lo de afuera: tiene el techo puesto y la puerta cerrada.
    ...pieces.filter((p) => !p.refuge || (OUTSIDE as readonly string[]).includes(p.refuge.part)).map((p) => ({ y: p.baseY, sprite: () => walls.sprite(p), x: p.cx * CELL, at: p.cy * CELL })),
    ...map.barrels.map((b) => ({ y: b.y + 8, sprite: () => props.barrel(false), x: b.x, at: b.y })),
    ...map.crates.map((c) => ({ y: c.y + 8, sprite: () => props.crate(), x: c.x, at: c.y })),
    ...map.cars.map(({ kind, dir, cells, look: own }) => {
      const look = (own ?? (cells[0].cy * map.cols + cells[0].cx) * 7) % CAR_LOOKS;
      const middle = (axis: 'x' | 'y'): number => cells.reduce((sum, c) => sum + c[axis], 0) / cells.length;
      return {
        y: Math.max(...cells.map((c) => c.y)) + 14, x: middle('x'), at: middle('y'),
        sprite: () => props.car(kind, look, kind === 'quemado' ? 2 : 0, dir, -1, false, map.real),
      };
    }),
  ].sort((a, b) => a.y - b.y);
  for (const [i, { sprite, x, at }] of items.entries()) {
    const s = sprite();
    ctx.drawImage(s.image, x - s.ax, at - s.ay, s.w, s.h);
    if (i % BATCH === 0) yield;
  }

  map.spawns.forEach((s, i) => {
    ctx.fillStyle = PLAYER_COLORS[i];
    ctx.strokeStyle = '#1b1714';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 15, 0, 7);
    ctx.stroke();
    ctx.fill();
  });
}
