/**
 * Muros de la maqueta. Las casillas de muro se agrupan en piezas rectangulares y cada pieza
 * se dibuja como un objeto: cajas de cartón, fichas de dominó, dados y cubos con letras.
 */
import { CELL } from '../config/balance';
import { BONE, INK, RED, type Theme } from '../config/palette';
import { Rng } from '../core/rng';
import { makeCanvas, makeSprite, type Sprite } from '../core/screen';
import { Floor, type GameMap, type Structure, Tile, tileAt } from '../world/map';
import { BLOOMS, occupies, type Piece } from '../world/pieces';
import type { Refuge } from '../world/refuges';
import { corner } from './city/paint';
import { type CityPiece, LOOKS, OVERHANG, paintStructure, RISE, SHADE, WEARS } from './city/structures';
import { alpha, shade } from './color';
import { INSIDE, OUTSIDE, paintPart, type RefugePart } from './refuge/parts';
import { TALL } from './refuge/room';
import { artOf, BLOCK_RISE, castOf, paintBlock, stands, type Strip, stripsOf, variantOf as looksOf } from './villa/catalog';
import { rngOf } from './villa/flats';
import { BLOOMING } from './villa/trees';

/** Altura de los muros sobre la pantalla. */
export const WALL_RISE = 17;

/** Semilla de los colores y letreros de la ciudad, elegida para que los edificios vecinos no se repitan. */
const CITY_SEED = 1315841;

/** «pieza»: algo de la segunda sección del mapa. */
export type PieceStyle = 'box' | 'domino' | 'die' | 'toy' | 'pieza' | 'refugio' | CityPiece;

export interface WallPiece {
  cx: number;
  cy: number;
  w: number;
  h: number;
  style: PieceStyle;
  variant: number;
  /** Cuál de los dibujos de su clase le toca a una construcción de la ciudad. */
  look: number;
  /** Base de la pieza: decide el orden de dibujo. */
  baseY: number;
  /** Cuánto sube en pantalla y altura que cuenta para su sombra. */
  rise: number;
  shade: number;
  /** Tramo de una pieza de la segunda sección y radio de su sombra, si es redonda. */
  piece?: Piece;
  strip?: Strip;
  round?: number;
  /** Planta que proyecta la sombra, si no es un rectángulo. La lleva solo el primer tramo. */
  cast?: readonly (readonly (readonly [x: number, y: number])[])[];
  /** Parte de un refugio. Cuáles se ven depende de si tiene el techo puesto: lo decide `RefugeView`. */
  refuge?: { plan: Refuge; part: RefugePart };
}

/** Un dibujo terminado y la clave con que se guarda. */
export interface Drawing { key: string; sprite: Sprite }

const splits = new WeakMap<GameMap, readonly WallPiece[]>();
/** Reparte los muros en piezas. Siempre da el mismo resultado para el mismo mapa: se calcula una vez. */
export function splitWalls(map: GameMap): readonly WallPiece[] {
  let pieces = splits.get(map);
  if (!pieces) splits.set(map, (pieces = split(map)));
  return pieces;
}

function split(map: GameMap): WallPiece[] {
  const rng = new Rng(map.cols * 7919 + map.rows * 104729 + map.name.length);
  const taken = new Uint8Array(map.tiles.length);
  const isWall = (cx: number, cy: number): boolean => tileAt(map, cx, cy) === Tile.Wall;
  const free = (cx: number, cy: number): boolean => isWall(cx, cy) && !taken[cy * map.cols + cx];
  const pieces: WallPiece[] = [];

  const claim = (cx: number, cy: number, w: number, h: number, style: PieceStyle, variant = rng.int(1000), wear = 0): void => {
    for (let y = cy; y < cy + h; y++) for (let x = cx; x < cx + w; x++) taken[y * map.cols + x] = 1;
    const city = style in RISE;
    const looks = LOOKS[style as CityPiece] ?? 5040;
    pieces.push({
      cx, cy, w, h, style, variant, look: (variant % looks) + looks * wear, baseY: (cy + h) * CELL,
      rise: city ? (style === 'muro' && map.wallRise ? map.wallRise : map.real ? BLOCK_RISE[style as CityPiece] : undefined) ?? RISE[style as CityPiece] : WALL_RISE, shade: city ? SHADE[style as CityPiece] : WALL_RISE,
      cast: city && map.real ? castOf(style as CityPiece, w * CELL, h * CELL) : undefined,
    });
  };
  const walled = map.theme === 'ciudad';
  for (const s of map.structures) claim(s.cx, s.cy, s.w, s.h, s.kind, variantOf(map, s), s.kind in LOOKS ? wearOf(map, s) : 0);

  for (const p of map.pieces) {
    if (!stands(p)) continue;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (occupies(p, x, y)) taken[(p.cy + y) * map.cols + p.cx + x] = 1;
    const { rise, shade, round, over, cast } = artOf(p);
    const plan = cast?.(p.w * CELL, p.h * CELL);
    stripsOf(p, rise, over).forEach((strip, variant) => pieces.push({
      cx: p.cx + strip.x, cy: p.cy + strip.y, w: strip.w, h: strip.h, style: 'pieza', variant, look: 0, baseY: (p.cy + strip.y + strip.h) * CELL,
      rise: Math.max(rise, strip.above), shade: round !== undefined && variant > 0 ? 0 : shade, piece: p, strip,
      round: variant === 0 ? round : undefined,
      cast: plan ? (variant === 0 ? plan.map((ring) => ring.map(([x, y]) => [x - strip.x * CELL, y - strip.y * CELL] as const)) : []) : undefined,
    }));
  }

  for (const plan of map.refuges) {
    const { cx, cy, w, h } = plan;
    for (let y = cy; y < cy + h; y++) for (let x = cx; x < cx + w; x++) taken[y * map.cols + x] = 1;
    for (const part of [...INSIDE, ...OUTSIDE]) {
      pieces.push({ cx, cy, w, h, style: 'refugio', variant: 0, look: 0, baseY: part === 'fondo' || part === 'baul' ? plan.top + CELL : plan.bottom, rise: TALL, shade: part === 'casa' ? TALL : 0, refuge: { plan, part } });
    }
  }

  for (let cy = 0; cy < map.rows; cy++) {
    for (let cx = 0; cx < map.cols; cx++) {
      if (!free(cx, cy)) continue;
      const lone = walled ? null : loneShape(isWall, cx, cy);
      if (lone) {
        claim(cx, cy, lone.w, lone.h, lone.w * lone.h === 1 ? 'die' : lone.w === lone.h ? 'toy' : 'domino');
        continue;
      }
      let w = 1;
      while (w < 4 && free(cx + w, cy)) w++;
      let h = 1;
      const rowFree = (y: number): boolean => {
        for (let x = cx; x < cx + w; x++) if (!free(x, y)) return false;
        return true;
      };
      while (h < 4 && rowFree(cy + h)) h++;
      // Las tiras largas se cortan en tamaños variados para que parezcan cajas apiladas.
      if (h === 1 && w > 2) w = Math.min(w, 2 + rng.int(3));
      if (w === 1 && h > 2) h = Math.min(h, 2 + rng.int(2));
      if (w > 2 && h > 2 && rng.chance(0.35)) {
        if (rng.chance(0.5)) w = 2;
        else h = 2;
      }
      claim(cx, cy, w, h, walled ? 'muro' : 'box');
    }
  }
  return pieces.sort((a, b) => a.baseY - b.baseY);
}

/** Variante de una construcción. Depende solo de su lugar: mover una no cambia las demás. */
function variantOf(map: GameMap, { kind, cx, cy, bloom }: Structure): number {
  const rng = new Rng(placeOf(cx, cy) ^ CITY_SEED);
  const floor = map.floors[cy * map.cols + cx];
  // Las carpas de la plaza son médicas y las demás, militares. Los árboles van en maceta fuera del pasto.
  if (kind === 'carpa') return floor === Floor.Plaza ? 0 : 1;
  if (kind === 'arbol') return (bloom ? BLOOMING + BLOOMS.indexOf(bloom) : rng.int(9)) * 2 + (floor === Floor.Grass ? 0 : 1);
  return rng.int(5040);
}

const placeOf = (cx: number, cy: number): number => Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663);

/** En un mapa con `variedad`, qué desgaste le toca a una cosa pequeña. */
const wearOf = ({ variety }: GameMap, { cx, cy }: Structure): number => (variety ? new Rng(placeOf(cx, cy) ^ Math.imul(variety, 2246822519)).int(WEARS) : 0);

/** Tamaño de un muro suelto de 1×1, 2×1, 1×2 o 2×2; null si forma parte de algo mayor. */
function loneShape(isWall: (x: number, y: number) => boolean, cx: number, cy: number): { w: number; h: number } | null {
  const w = isWall(cx + 1, cy) ? 2 : 1;
  const h = isWall(cx, cy + 1) ? 2 : 1;
  for (let y = cy - 1; y <= cy + h; y++) {
    for (let x = cx - 1; x <= cx + w; x++) {
      const inside = x >= cx && x < cx + w && y >= cy && y < cy + h;
      if (isWall(x, y) !== inside) return null;
    }
  }
  return { w, h };
}

const PAD = 3;
/** Cuánto se redondean las esquinas de cada clase de muro. */
const CORNER = { box: 6, domino: 7.5, die: 9.5, toy: 7.5 } as const;
/** Lo redondas que se ven las esquinas de una pieza desde arriba. En la ciudad realista, apenas matadas; su muro es continuo. */
export const cornerOf = ({ style, w, h }: WallPiece, real = false): number => (
  style in CORNER ? CORNER[style as keyof typeof CORNER] : real ? (style === 'muro' ? 0 : 3.4) : style === 'muro' ? 4.6 : corner(w * CELL, h * CELL)
);

/** Píxeles de construcciones que se guardan a la vez: unos 100 MB. Las que llevan más tiempo sin verse se sueltan. */
const MAX_PIXELS = 26e6;

export class WallArt {
  private readonly cache = new Map<string, Sprite>();
  private pixels = 0;
  /** Claves de los tramos de las piezas y de las partes de los refugios: se piden en cada cuadro y armarlas cuesta. */
  private readonly keys = new WeakMap<WallPiece, string>();

  constructor(private readonly theme: Theme, private readonly scale: number, private readonly real = false) {}

  sprite(p: WallPiece): Sprite {
    if (p.piece || p.refuge || p.style in RISE) return this.building(p);
    const looks = p.style === 'box' ? 7 : p.style === 'toy' ? 8 : 6;
    const key = `${p.style}${p.w}x${p.h}:${p.variant % looks}`;
    let s = this.cache.get(key);
    if (!s) {
      const w = p.w * CELL;
      const h = p.h * CELL;
      s = makeSprite(w + PAD * 2, h + WALL_RISE + PAD * 2, PAD, WALL_RISE + PAD, this.scale, (ctx) => {
        this.draw(ctx, p, w, h, p.variant % looks);
      });
      this.cache.set(key, s);
    }
    return s;
  }

  /** Construcción de la ciudad. Las pequeñas se repiten; cada edificio es único. */
  private building(p: WallPiece): Sprite {
    const key = this.keyOf(p);
    if (!this.cache.has(key)) this.keep(this.make(p));
    const s = this.cache.get(key)!;
    this.cache.delete(key);
    this.cache.set(key, s); // al final: la recién usada es la última en soltarse
    return s;
  }

  /** Guarda dibujos ya hechos, aquí o en el taller, y suelta los más viejos si no caben. */
  keep(list: readonly Drawing[]): void {
    const area = ({ image }: Sprite): number => image.width * image.height;
    for (const { key, sprite } of list) {
      const old = this.cache.get(key);
      if (old) this.pixels -= area(old);
      this.cache.delete(key);
      this.pixels += area(sprite);
      this.cache.set(key, sprite);
    }
    const fresh = new Set(list.map((d) => d.key));
    for (const [key, s] of this.cache) {
      if (this.pixels <= MAX_PIXELS || fresh.has(key)) break;
      this.cache.delete(key);
      this.pixels -= area(s);
    }
  }

  /** Dibuja una construcción sin guardarla. Una pieza suelta se dibuja entera y sale recortada en todos sus tramos. */
  make(p: WallPiece): Drawing[] {
    if (p.piece) return this.strips(p.piece);
    if (p.refuge) return [{ key: this.keyOf(p), sprite: paintPart(p.refuge.plan, p.refuge.part, this.scale, this.real) }];
    const kind = p.style as CityPiece;
    const { look } = p;
    const w = p.w * CELL;
    const h = p.h * CELL;
    const sprite = makeSprite(w + OVERHANG * 2, h + p.rise + OVERHANG * 2, OVERHANG, p.rise + OVERHANG, Math.min(this.scale, 2.5), (ctx) => {
      const rng = new Rng(look * 977 + p.w * 31 + p.h * 57);
      if (this.real) paintBlock(kind, { ctx, w, h, rise: p.rise, look, rng });
      else paintStructure(ctx, kind, w, h, look, rng);
    });
    return [{ key: this.keyOf(p), sprite }];
  }

  private strips(piece: Piece): Drawing[] {
    const { paint, rise, over } = artOf(piece);
    const [w, h] = [piece.w * CELL, piece.h * CELL];
    const s = Math.min(this.scale, 2.5);
    const whole = makeSprite(w + over * 2, h + rise + over * 2, over, rise + over, s, (ctx) => {
      paint({ ctx, w, h, p: piece, o: piece.o, n: looksOf(piece), rng: rngOf(piece) });
    });
    const strips = stripsOf(piece, rise, over);
    if (strips.length === 1) return [{ key: this.stripKey(piece, 0), sprite: whole }];
    return strips.map((strip, i) => {
      // Recorte en píxeles enteros: dos tramos vecinos encajan sin rendija, y uno de más por la derecha la tapa al ampliar.
      const [x, y] = [strip.x * CELL, strip.y * CELL];
      const x0 = Math.round((x - strip.left + over) * s);
      const x1 = Math.round((x + strip.w * CELL + strip.right + over) * s) + (strip.right === 0 ? 1 : 0);
      const y0 = Math.max(0, Math.round((y - strip.above + rise + over) * s));
      const y1 = Math.round((y + strip.h * CELL + strip.below + rise + over) * s);
      const [image, ctx] = makeCanvas(x1 - x0, y1 - y0);
      ctx.drawImage(whole.image, -x0, -y0);
      return { key: this.stripKey(piece, i), sprite: { image, w: image.width / s, h: image.height / s, ax: x + over - x0 / s, ay: y + rise + over - y0 / s } };
    });
  }

  /** ¿Es una construcción que aún no se ha dibujado? */
  isPending(p: WallPiece): boolean {
    return (p.piece !== undefined || p.refuge !== undefined || p.style in RISE) && !this.cache.has(this.keyOf(p));
  }

  /** Dos cosas con la misma clave son el mismo dibujo. */
  private keyOf(p: WallPiece): string {
    if (!p.piece && !p.refuge) return `${p.style}${p.w}x${p.h}:${p.look}`;
    let key = this.keys.get(p);
    if (!key) this.keys.set(p, (key = p.piece ? this.stripKey(p.piece, p.variant) : `refugio ${p.refuge!.plan.kind}:${p.refuge!.part}`));
    return key;
  }

  /** Clave de un tramo de una pieza. */
  private stripKey({ kind, w, h, o }: Piece, strip: number): string {
    return `${kind}${w}x${h}:${strip}:${JSON.stringify(o)}`;
  }

  private draw(ctx: CanvasRenderingContext2D, p: WallPiece, w: number, h: number, look: number): void {
    const rng = new Rng(look * 977 + p.w * 31 + p.h * 57);
    switch (p.style) {
      case 'box': this.cardboard(ctx, w, h, look, rng); break;
      case 'domino': this.domino(ctx, w, h, look); break;
      case 'die': this.die(ctx, w, look); break;
      case 'toy': this.toy(ctx, w, h, look); break;
    }
  }

  /** Cuerpo común: cara frontal, cara superior y contorno. `r`: cuánto se redondean sus esquinas. */
  private slab(ctx: CanvasRenderingContext2D, w: number, h: number, top: string, front: string, line: string, r: number): void {
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.roundRect(0.6, -WALL_RISE + 0.6, w - 1.2, h + WALL_RISE - 1.2, r);
    ctx.fillStyle = front;
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(0.6, -WALL_RISE + 0.6, w - 1.2, h - 1, r);
    ctx.fillStyle = top;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  /**
   * La luz junto a las aristas, que es lo que las hace ver suaves: la cara de arriba se oscurece hacia el frente y hacia la izquierda, y
   * el frente se aclara junto a ella. `r` es lo redondas que son las esquinas.
   */
  private soften(ctx: CanvasRenderingContext2D, w: number, h: number, r: number): void {
    const [topY, faceY] = [-WALL_RISE, h - WALL_RISE];
    /** Un velo que se apaga de (x0, y0) a (x1, y1): rápido al principio y despacio al final. */
    const veil = (x0: number, y0: number, x1: number, y1: number, color: string, strength: number, path: () => void): void => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      for (const [at, part] of [[0, 1], [0.35, 0.42], [0.7, 0.09], [1, 0]]) g.addColorStop(at, alpha(color, strength * part));
      ctx.fillStyle = g;
      ctx.beginPath();
      path();
      ctx.fill();
    };
    const lid = (): void => { ctx.roundRect(1.4, topY + 1.4, w - 2.8, h - 2.6, r - 0.8); };
    veil(0, faceY, 0, faceY - r * 1.6, '#2a1206', 0.2, lid);
    veil(1, 0, 1 + r * 1.4, 0, '#2a1206', 0.16, lid);
    veil(0, faceY, 0, faceY + r * 1.1, '#ffeece', 0.2, () => { ctx.rect(1.4, faceY + 0.4, w - 2.8, r * 1.1); });
  }

  /** Filo de luz por dentro del borde de arriba y del de la derecha, siguiendo la esquina. */
  private rim(ctx: CanvasRenderingContext2D, w: number, h: number, r: number, color: string, width: number): void {
    const y = -WALL_RISE + 1.7;
    ctx.beginPath();
    ctx.moveTo(r + 1, y);
    ctx.lineTo(w - 1.8 - r, y);
    ctx.quadraticCurveTo(w - 1.8, y, w - 1.8, y + r);
    ctx.lineTo(w - 1.8, y + h - r - 3);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  private cardboard(ctx: CanvasRenderingContext2D, w: number, h: number, look: number, rng: Rng): void {
    const c = this.theme.box;
    const tone = 0.95 + (look % 4) * 0.03;
    this.slab(ctx, w, h, shade(c.top, tone), shade(c.front, tone), c.line, CORNER.box);
    const topY = -WALL_RISE;
    const faceY = h - WALL_RISE;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(1.4, topY + 1.4, w - 2.8, h + WALL_RISE - 2.8, CORNER.box - 0.8);
    ctx.clip();

    // Fibras del cartón.
    for (let i = 0; i < (w * h) / 60; i++) {
      const x = rng.range(0, w);
      const y = topY + rng.range(0, h);
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,240,210,0.10)' : 'rgba(70,40,15,0.10)';
      ctx.fillRect(x, y, rng.range(2, 9), 0.6);
    }
    // Canto corrugado del frente.
    ctx.fillStyle = 'rgba(40,22,8,0.13)';
    for (let x = 3; x < w; x += 4) ctx.fillRect(x, faceY, 1.1, WALL_RISE);
    const shadow = ctx.createLinearGradient(0, faceY, 0, h);
    shadow.addColorStop(0, 'rgba(30,14,4,0)');
    shadow.addColorStop(1, 'rgba(30,14,4,0.34)');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, faceY, w, WALL_RISE);
    this.rim(ctx, w, h, CORNER.box - 1, shade(c.light, 1.05), 1.2);

    // Junta de las solapas y cinta de embalar.
    const wide = w >= h;
    ctx.strokeStyle = 'rgba(50,28,10,0.5)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    if (wide) {
      ctx.moveTo(1, topY + h / 2);
      ctx.lineTo(w - 1, topY + h / 2);
    } else {
      ctx.moveTo(w / 2, topY + 1);
      ctx.lineTo(w / 2, topY + h);
    }
    ctx.stroke();
    ctx.fillStyle = c.tape;
    ctx.globalAlpha = 0.72;
    const tape = Math.min(11, Math.min(w, h) * 0.3);
    if (wide) ctx.fillRect(0, topY + h / 2 - tape / 2, w, tape);
    else ctx.fillRect(w / 2 - tape / 2, topY, tape, h + 7);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    if (wide) ctx.fillRect(0, topY + h / 2 - tape / 2, w, 1);
    else ctx.fillRect(w / 2 - tape / 2, topY, 1, h + 7);
    ctx.globalAlpha = 1;

    this.soften(ctx, w, h, CORNER.box);
    if (w >= 60) this.print(ctx, look, w, faceY, c.line);
    if (Math.min(w, h) >= 60) this.label(ctx, look, w, topY, h, rng);
    ctx.restore();
  }

  /** Símbolos de embalaje impresos en el frente. */
  private print(ctx: CanvasRenderingContext2D, look: number, w: number, y: number, color: string): void {
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 1.3;
    const m = y + WALL_RISE / 2;
    ctx.beginPath();
    if (look % 3 === 0) {
      // Este lado arriba.
      for (const x of [w - 22, w - 13]) {
        ctx.moveTo(x, m + 5);
        ctx.lineTo(x, m - 4);
        ctx.moveTo(x - 2.8, m - 1.4);
        ctx.lineTo(x, m - 4.6);
        ctx.lineTo(x + 2.8, m - 1.4);
      }
      ctx.moveTo(w - 27, m + 6);
      ctx.lineTo(w - 8, m + 6);
      ctx.stroke();
    } else if (look % 3 === 1) {
      // Copa: frágil.
      const x = 14;
      ctx.moveTo(x - 3.6, m - 5.4);
      ctx.lineTo(x + 3.6, m - 5.4);
      ctx.quadraticCurveTo(x + 3.2, m + 0.6, x, m + 0.8);
      ctx.quadraticCurveTo(x - 3.2, m + 0.6, x - 3.6, m - 5.4);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, m);
      ctx.lineTo(x, m + 5);
      ctx.moveTo(x - 3, m + 5.4);
      ctx.lineTo(x + 3, m + 5.4);
      ctx.stroke();
    } else {
      // Código de barras.
      for (let i = 0, x = w - 30; i < 11; i++) {
        const t = 0.8 + ((i * 7 + look) % 3) * 0.7;
        ctx.fillRect(x, m - 5, t, 10);
        x += t + 1.1;
      }
    }
    ctx.restore();
  }

  /** Etiqueta de envío pegada arriba. */
  private label(ctx: CanvasRenderingContext2D, look: number, w: number, topY: number, h: number, rng: Rng): void {
    if (look % 2 === 1) return;
    ctx.save();
    ctx.translate(w * rng.range(0.2, 0.3), topY + h * rng.range(0.2, 0.26));
    ctx.rotate(rng.range(-0.16, 0.16));
    ctx.fillStyle = BONE;
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 14, 1.6);
    ctx.fill();
    ctx.fillStyle = look % 4 === 0 ? RED : INK;
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 3.4, [1.6, 1.6, 0, 0]);
    ctx.fill();
    ctx.fillStyle = 'rgba(27,23,20,0.55)';
    ctx.fillRect(-8, -1.4, 13, 1.2);
    ctx.fillRect(-8, 1.2, 9, 1.2);
    ctx.fillRect(-8, 3.8, 11, 1.2);
    ctx.restore();
  }

  private pips(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, size: number, r: number, color: string): void {
    const q = size * 0.27;
    const spots: [number, number][] = [];
    if (n % 2 === 1) spots.push([0, 0]);
    if (n >= 2) spots.push([-q, -q], [q, q]);
    if (n >= 4) spots.push([q, -q], [-q, q]);
    if (n >= 6) spots.push([-q, 0], [q, 0]);
    ctx.fillStyle = color;
    for (const [dx, dy] of spots) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, 7);
      ctx.fill();
    }
  }

  private domino(ctx: CanvasRenderingContext2D, w: number, h: number, look: number): void {
    this.slab(ctx, w, h, '#efe4cb', '#b5a685', INK, CORNER.domino);
    this.soften(ctx, w, h, CORNER.domino);
    const mx = w / 2;
    const my = -WALL_RISE + h / 2;
    ctx.fillStyle = '#6a5f4f';
    const a = 1 + (look % 6);
    const b = 1 + ((look * 5 + 2) % 6);
    if (w > h) {
      ctx.fillRect(mx - 0.8, my - h * 0.34, 1.6, h * 0.68);
      this.pips(ctx, a, w * 0.25, my, 32, 2.9, INK);
      this.pips(ctx, b, w * 0.75, my, 32, 2.9, INK);
    } else {
      ctx.fillRect(mx - w * 0.34, my - 0.8, w * 0.68, 1.6);
      this.pips(ctx, a, mx, -WALL_RISE + h * 0.25, 32, 2.9, INK);
      this.pips(ctx, b, mx, -WALL_RISE + h * 0.75, 32, 2.9, INK);
    }
    this.gloss(ctx, w, h, CORNER.domino);
  }

  private die(ctx: CanvasRenderingContext2D, w: number, look: number): void {
    this.slab(ctx, w, w, '#f3ead6', '#bcae90', INK, CORNER.die);
    this.soften(ctx, w, w, CORNER.die);
    this.pips(ctx, 1 + look, w / 2, -WALL_RISE + w / 2, 34, 3, look === 0 ? RED : INK);
    // La cara de enfrente se ve achatada por la perspectiva.
    ctx.save();
    ctx.translate(w / 2, w - WALL_RISE / 2);
    ctx.scale(1, 0.5);
    this.pips(ctx, 1 + ((look + 3) % 6), 0, 0, 30, 2.8, 'rgba(27,23,20,0.75)');
    ctx.restore();
    this.gloss(ctx, w, w, CORNER.die);
  }

  private toy(ctx: CanvasRenderingContext2D, w: number, h: number, look: number): void {
    const wood = '#d9b27a';
    const tints = ['#3f7fb5', '#b8483a', '#4f8f56', '#8a62a8'];
    const tint = tints[look % 4];
    this.slab(ctx, w, h, wood, '#a27a47', INK, CORNER.toy);
    const top = -WALL_RISE;
    ctx.strokeStyle = tint;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.roundRect(6.4, top + 6.4, w - 12.8, h - 12.8, 3.4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(80,48,18,0.16)';
    for (let y = top + 12; y < top + h - 10; y += 6.5) ctx.fillRect(10, y, w - 20, 0.9);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.roundRect(8, h - WALL_RISE + 5.5, w - 16, 2.6, 1.3);
    ctx.fill();
    this.soften(ctx, w, h, CORNER.toy);
    ctx.save();
    ctx.translate(w / 2, top + h / 2);
    drawToyMark(ctx, look, shade(tint, 0.86), Math.min(w, h) * 0.5);
    ctx.restore();
    this.gloss(ctx, w, h, CORNER.toy);
  }

  /** Brillo pulido. */
  private gloss(ctx: CanvasRenderingContext2D, w: number, h: number, r: number): void {
    this.rim(ctx, w, h, r, 'rgba(255,255,255,0.45)', 1.2);
  }
}

/** Dibujos de los cubos de juguete: calavera cuadrada, estrella, letras simples… */
function drawToyMark(ctx: CanvasRenderingContext2D, look: number, color: string, size: number): void {
  const u = size / 10;
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = u * 2.1;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  const line = (...p: number[]): void => {
    ctx.beginPath();
    ctx.moveTo(p[0] * u, p[1] * u);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * u, p[i + 1] * u);
    ctx.stroke();
  };
  switch (look) {
    case 0: line(4, -4, -4, -4, -4, 4, 4, 4); break; // C
    case 1: line(-4, -5, -4, 4, 4, 4, 4, -5); break; // U
    case 2: line(-4, 5, -4, -4, 0, 1.4, 4, -4, 4, 5); break; // M
    case 3: // calavera cúbica
      for (const [x, y, w, h, r, hollow] of [[-5, -5, 10, 7.4, 1.8, 0], [-3, 1, 6, 4, 0.9, 0], [-3.6, -2.4, 2.6, 2.6, 0.8, 1], [1, -2.4, 2.6, 2.6, 0.8, 1], [-1.6, 3.4, 0.9, 1.8, 0.4, 1], [0.8, 3.4, 0.9, 1.8, 0.4, 1]]) {
        if (hollow) ctx.fillStyle = '#d9b27a';
        ctx.beginPath();
        ctx.roundRect(x * u, y * u, w * u, h * u, r * u);
        ctx.fill();
      }
      break;
    case 4: line(-4, -4, 4, -4, 4, 4, -4, 4, -4, -5); break; // O
    case 5: line(4, -4, -4, -4, -4, 4, 5, 4); line(-4, 0, 3, 0); break; // E
    case 6: // estrella
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = (i % 2 ? 2.4 : 5.8) * u;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    default: line(-5, -4, 5, -4); line(0, -4, 0, 5); break; // T
  }
}
