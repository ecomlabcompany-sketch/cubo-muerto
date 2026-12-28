/**
 * Refugios de las ciudades: tres edificios en los que se entra, cada uno con su caja. Solo existen contra zombies. Por eso no van en el
 * mapa que se lee del archivo, que es el de Duelo, sino en una variante suya (`sheltered`) con todo lo demás igual.
 *
 * En la segunda sección del archivo de un mapa:
 *   refugio armas 9,2 8x7      qué guarda, su esquina y su tamaño. La puerta queda en medio de la pared de abajo.
 *   inicio 58,40 60,41         dónde empieza cada jugador cuando hay refugios.
 */
import { CELL } from '../config/balance';
import type { ModeId, RefugeKind } from '../config/types';
import { type GameMap, spotAt, Tile, tileAt } from './map';
import { infoOf, occupies } from './pieces';

export const REFUGE_KINDS: readonly RefugeKind[] = ['armas', 'explosivos', 'apoyo'];
/** Casillas de ancho de una puerta, y las que se dejan libres delante de ella. */
export const DOOR = 2;
const PORCH = 3;

/** Lo que dice el renglón de un refugio. */
export interface RefugePlan { kind: RefugeKind; cx: number; cy: number; w: number; h: number; line: number }
interface Point { x: number; y: number }

export interface Refuge extends Omit<RefugePlan, 'line'> {
  /** Primera de las dos casillas de su puerta. */
  door: { cx: number; cy: number };
  /** Sus cuatro orillas y las de su puerta, en unidades de mundo. */
  left: number;
  top: number;
  right: number;
  bottom: number;
  doorLeft: number;
  doorRight: number;
  /** Frente de su caja, a ras de suelo. Va arrimada a la pared del fondo y no quita piso libre. */
  chest: Point;
  /** Frente a la puerta, por fuera y por dentro. */
  porch: Point;
  hall: Point;
}

function build({ kind, cx, cy, w, h }: RefugePlan): Refuge {
  const door = { cx: cx + Math.floor((w - DOOR) / 2), cy: cy + h - 1 };
  const [left, top, right, bottom] = [cx * CELL, cy * CELL, (cx + w) * CELL, (cy + h) * CELL];
  const middle = (door.cx + DOOR / 2) * CELL;
  return {
    kind, cx, cy, w, h, door, left, top, right, bottom, doorLeft: door.cx * CELL, doorRight: (door.cx + DOOR) * CELL,
    chest: { x: (left + right) / 2, y: top + CELL }, porch: { x: middle, y: bottom + CELL / 2 }, hall: { x: middle, y: bottom - CELL * 1.5 },
  };
}

/** Qué refugio hay en un punto, contando sus paredes y su puerta: su lugar en la lista, o -1 si es a cielo abierto. */
export function refugeAt({ refuges }: Pick<GameMap, 'refuges'>, x: number, y: number): number {
  for (let i = 0; i < refuges.length; i++) {
    const r = refuges[i];
    if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return i;
  }
  return -1;
}

/** El mapa en el que se juega un modo: contra zombies, el que tiene refugios si los hay. */
export const playedOn = (map: GameMap, mode: ModeId): GameMap => (mode === 'duel' ? map : map.sheltered ?? map);

/**
 * El mismo mapa con sus refugios levantados. Lo que estorbaba en su lugar o delante de su puerta se quita entero; las cajas sueltas no
 * se pueden tapar, porque siguen todas en el mapa.
 */
export function shelter(map: GameMap, plans: readonly RefugePlan[], start: readonly { cx: number; cy: number }[]): GameMap {
  const { cols } = map;
  const refuges = plans.map(build);
  const taken = (cx: number, cy: number): boolean => refuges.some((r) => (cx >= r.cx && cx < r.cx + r.w && cy >= r.cy && cy < r.cy + r.h)
    || (cx >= r.door.cx && cx < r.door.cx + DOOR && cy > r.door.cy && cy <= r.door.cy + PORCH));
  const tiles = map.tiles.slice();
  /** ¿Se conserva algo que ocupa esas casillas? Si no, quedan libres. */
  const stays = (cells: readonly { cx: number; cy: number }[]): boolean => {
    if (!cells.some((c) => taken(c.cx, c.cy))) return true;
    for (const c of cells) if (tiles[c.cy * cols + c.cx] === Tile.Wall) tiles[c.cy * cols + c.cx] = Tile.Floor;
    return false;
  };
  const block = (cx: number, cy: number, w: number, h: number): { cx: number; cy: number }[] =>
    Array.from({ length: w * h }, (_, i) => ({ cx: cx + (i % w), cy: cy + Math.floor(i / w) }));

  const hidden = map.crates.find((c) => taken(c.cx, c.cy));
  if (hidden) throw new Error(`Mapa ${map.id}: un refugio tapa la caja de ${hidden.cx},${hidden.cy}`);
  const sheltered: GameMap = {
    ...map, tiles, refuges, sheltered: null,
    structures: map.structures.filter((s) => stays(block(s.cx, s.cy, s.w, s.h))),
    // Lo pintado en el suelo no estorba: se queda.
    pieces: map.pieces.filter((p) => infoOf(p.kind).flat || stays(block(p.cx, p.cy, p.w, p.h).filter((c) => occupies(p, c.cx - p.cx, c.cy - p.cy)))),
    cars: map.cars.filter((c) => stays(c.cells)),
    barrels: map.barrels.filter((b) => stays([b])),
    spawns: start.map((s) => spotAt(s.cx, s.cy)),
  };
  for (const r of refuges) {
    for (const { cx, cy } of block(r.cx, r.cy, r.w, r.h)) {
      // Lo que se podía quitar ya no está: si queda algo es el muro del mapa, una entrada u otro refugio.
      if (tileAt(sheltered, cx, cy) !== Tile.Floor) throw new Error(`Mapa ${map.id}: un refugio no cabe en ${cx},${cy}`);
      const edge = cx === r.cx || cy === r.cy || cx === r.cx + r.w - 1 || cy === r.door.cy;
      const door = cy === r.door.cy && cx >= r.door.cx && cx < r.door.cx + DOOR;
      tiles[cy * cols + cx] = edge && !door ? Tile.Wall : Tile.Floor;
    }
  }
  return sheltered;
}
