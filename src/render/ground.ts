/** Suelo: el tapete de corte, las sombras fijas de los muros y las manchas que quedan para siempre. */
import { CELL } from '../config/balance';
import { INK, type Theme, THEMES } from '../config/palette';
import { Rng } from '../core/rng';
import { makeCanvas, type Sprite } from '../core/screen';
import { Floor, type GameMap, Tile, tileAt } from '../world/map';
import { TAU } from '../core/math';
import { type Area, Streets } from './city/streets';
import { shade } from './color';
import { paintFloor } from './refuge/parts';
import { smooth } from './shapes';
import { Pavement } from './villa/pavement';
import { cornerOf, type WallPiece } from './walls';

/** Lado de cada trozo de suelo, en casillas y en unidades. */
const CHUNK_CELLS = 10;
export const CHUNK = CHUNK_CELLS * CELL;
/** Trozos de suelo que se guardan a la vez, como mucho; los más viejos se vuelven a dibujar si hacen falta. */
export const MAX_CHUNKS = 42;
/** Con cuánta distancia se prepara el suelo de la ciudad antes de que se vea. */
const AHEAD = 230;

/** Color medio de cada suelo de la ciudad realista ya pintado. */
const PLAIN: Readonly<Record<Floor, string>> = {
  [Floor.Street]: '#645e55', [Floor.Crossing]: '#797267', [Floor.Walk]: '#9e917b', [Floor.Plaza]: '#9e8c6f', [Floor.Yard]: '#63584e', [Floor.Grass]: '#5e6530', [Floor.Pitch]: '#6a7235', [Floor.Cobble]: '#87755d',
};

/** Capas de la sombra de los muros: cuánto se alarga y qué tan oscura es. */
const SOFT = [[1.25, 0.13], [0.8, 0.2]] as const;
const HARD = [[1.5, 0.1], [1.4, 0.46]] as const;

export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

const eachChunk = (v: View, visit: (cx: number, cy: number) => void): void => {
  for (let cy = Math.floor(v.y / CHUNK); cy * CHUNK < v.y + v.h; cy++) {
    for (let cx = Math.floor(v.x / CHUNK); cx * CHUNK < v.x + v.w; cx++) visit(cx, cy);
  }
};

export class Ground {
  private readonly theme: Theme;
  private readonly chunks = new Map<string, Sprite['image']>();
  /** Trozos comprimidos. */
  private readonly stowed = new Map<string, Blob>();
  private readonly scale: number;
  private readonly speckle: HTMLCanvasElement;
  /** Calles, aceras y parques; null en los mapas de tapete. */
  private readonly streets: { paint(ctx: CanvasRenderingContext2D, area: Area): void } | null;
  /** Hasta dónde puede llegar la sombra de un edificio. */
  private readonly reach: number;
  /** Cuántos trozos se guardan. El explorador lo baja cuando le bastan menos. */
  most = MAX_CHUNKS;

  constructor(private readonly map: GameMap, private readonly walls: readonly WallPiece[], scale: number) {
    this.theme = THEMES[map.theme];
    this.scale = Math.min(scale, 2.5);
    this.speckle = makeSpeckle();
    this.streets = map.theme !== 'ciudad' ? null : map.real ? new Pavement(map) : new Streets(map);
    // Los edificios de la ciudad son más altos y su sombra llega más lejos.
    this.reach = !this.streets ? 30 : map.real ? 112 : 50;
  }

  /** Con `ordered`, los trozos que faltan están por llegar del taller y aquí no se pinta ninguno. */
  draw(ctx: CanvasRenderingContext2D, view: View, ordered = false): void {
    eachChunk(view, (cx, cy) => {
      const key = `${cx},${cy}`;
      let chunk = this.chunks.get(key);
      if (chunk) this.chunks.delete(key);
      else if (ordered) {
        this.sketch(ctx, cx, cy);
        return;
      } else chunk = this.render(cx, cy);
      this.chunks.set(key, chunk); // al final: el recién usado es el último en borrarse
      ctx.drawImage(chunk, cx * CHUNK, cy * CHUNK, CHUNK + 0.5, CHUNK + 0.5);
    });
    while (this.chunks.size > this.most) this.chunks.delete(this.chunks.keys().next().value!);
  }

  /**
   * Prepara un trozo de los que están por entrar en la vista, el más cercano. La ciudad cuesta más de pintar que
   * un tapete: así no hay tirones al caminar. Devuelve false si no hacía falta ninguno.
   */
  warm(view: View): boolean {
    if (!this.streets) return false;
    let best: [cx: number, cy: number] | null = null;
    let nearest = Infinity;
    eachChunk({ x: Math.max(0, view.x - AHEAD), y: Math.max(0, view.y - AHEAD), w: view.w + AHEAD * 2, h: view.h + AHEAD * 2 }, (cx, cy) => {
      if (this.chunks.has(`${cx},${cy}`) || cx * CHUNK >= this.map.width || cy * CHUNK >= this.map.height) return;
      const d = Math.hypot((cx + 0.5) * CHUNK - view.x - view.w / 2, (cy + 0.5) * CHUNK - view.y - view.h / 2);
      if (d < nearest) {
        nearest = d;
        best = [cx, cy];
      }
    });
    if (!best) return false;
    this.chunks.set(`${best[0]},${best[1]}`, this.render(best[0], best[1]));
    return true;
  }

  /** Suelo provisional: un color por casilla. Solo alcanza a verse un instante, si la vista salta de golpe a otra parte. */
  private sketch(ctx: CanvasRenderingContext2D, chunkX: number, chunkY: number): void {
    const { cols, rows, floors } = this.map;
    for (let cy = chunkY * CHUNK_CELLS; cy < Math.min(rows, (chunkY + 1) * CHUNK_CELLS); cy++) {
      for (let cx = chunkX * CHUNK_CELLS; cx < Math.min(cols, (chunkX + 1) * CHUNK_CELLS); cx++) {
        ctx.fillStyle = PLAIN[floors[cy * cols + cx] as Floor];
        ctx.fillRect(cx * CELL, cy * CELL, CELL + 0.5, CELL + 0.5);
      }
    }
  }

  /** Cuáles trozos faltan en una zona, sin contar los que caen fuera del mapa. */
  missing(view: View): { cx: number; cy: number; key: string }[] {
    const list: { cx: number; cy: number; key: string }[] = [];
    eachChunk(view, (cx, cy) => {
      const key = `${cx},${cy}`;
      if (cx >= 0 && cy >= 0 && cx * CHUNK < this.map.width && cy * CHUNK < this.map.height && !this.chunks.has(key)) list.push({ cx, cy, key });
    });
    return list;
  }

  /** Cuenta como recién usados los trozos de una zona: los que están por verse no se sueltan antes que los que ya quedaron atrás. */
  hold(view: View): void {
    eachChunk(view, (cx, cy) => {
      const key = `${cx},${cy}`;
      const chunk = this.chunks.get(key);
      if (!chunk) return;
      this.chunks.delete(key);
      this.chunks.set(key, chunk);
    });
  }

  /** Guarda un trozo comprimido, para no tener que pintarlo otra vez. */
  stow(key: string, packed: Blob): void {
    this.stowed.set(key, packed);
  }

  /** ¿Está guardado comprimido? */
  isStowed(key: string): boolean {
    return this.stowed.has(key);
  }

  /** Abre un trozo guardado. El navegador lo descomprime en otro hilo. */
  async open(key: string): Promise<void> {
    const image = await createImageBitmap(this.stowed.get(key)!);
    const [canvas, ctx] = makeCanvas(image.width, image.height);
    ctx.drawImage(image, 0, 0);
    image.close();
    this.keep(key, canvas);
  }

  /** Los trozos del mapa entero que no se han guardado. */
  unstowed(): { cx: number; cy: number; key: string }[] {
    const list: { cx: number; cy: number; key: string }[] = [];
    eachChunk({ x: 0, y: 0, w: this.map.width, h: this.map.height }, (cx, cy) => {
      const key = `${cx},${cy}`;
      if (!this.stowed.has(key)) list.push({ cx, cy, key });
    });
    return list;
  }

  /** Pinta un trozo aquí, si nadie lo ha hecho. */
  paint(cx: number, cy: number): void {
    const key = `${cx},${cy}`;
    if (!this.chunks.has(key)) this.chunks.set(key, this.render(cx, cy));
  }

  /** Guarda un trozo que se dibujó en el taller. */
  keep(key: string, image: Sprite['image']): void {
    this.chunks.set(key, image);
  }

  /** Pinta un trozo, sin guardarlo. */
  render(chunkX: number, chunkY: number): HTMLCanvasElement {
    const { map, theme, scale } = this;
    const [canvas, ctx] = makeCanvas((CHUNK + 0.5) * scale, (CHUNK + 0.5) * scale);
    const x0 = chunkX * CHUNK;
    const y0 = chunkY * CHUNK;
    ctx.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
    // El lienzo se redondea a píxeles enteros: se pinta hasta su borde o se vería una línea oscura entre trozos.
    const side = CHUNK + 1 + 1 / scale;
    if (this.streets) this.streets.paint(ctx, { x: x0, y: y0, w: side, h: side });
    else {
      ctx.fillStyle = theme.mat;
      ctx.fillRect(x0, y0, side, side);
    }
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ctx.createPattern(this.speckle, 'repeat')!;
    ctx.fillRect(x0, y0, side, side);
    ctx.globalAlpha = 1;

    if (!this.streets) this.cuts(ctx, x0, y0);
    this.shadows(ctx, x0, y0);
    for (const r of map.refuges) {
      if (r.left > x0 + side || r.right < x0 || r.top > y0 + side || r.bottom < y0) continue;
      ctx.save();
      ctx.translate(r.left, r.top);
      paintFloor(ctx, r, map.real);
      ctx.restore();
    }

    // Las casillas exteriores se solapan al menos medio píxel por lado: si no, asoma una línea entre ellas.
    const lap = Math.max(0.3, 0.5 / scale);
    for (let cy = chunkY * CHUNK_CELLS - 1; cy <= (chunkY + 1) * CHUNK_CELLS; cy++) {
      for (let cx = chunkX * CHUNK_CELLS - 1; cx <= (chunkX + 1) * CHUNK_CELLS; cx++) {
        const tile = tileAt(map, cx, cy);
        if (tile === Tile.Outside) {
          ctx.fillStyle = '#17110d';
          ctx.fillRect(cx * CELL - lap, cy * CELL - lap, CELL + lap * 2, CELL + lap * 2);
        } else if (tile === Tile.Gate) this.gateFloor(ctx, cx, cy);
      }
    }
    return canvas;
  }

  /** Marcas de cuchilla y zonas gastadas, siempre iguales en el mismo lugar. */
  private cuts(ctx: CanvasRenderingContext2D, x0: number, y0: number): void {
    const rng = new Rng((x0 * 73856093) ^ (y0 * 19349663) ^ this.map.cols);
    for (let i = 0; i < 4; i++) {
      const x = x0 + rng.range(40, CHUNK - 40);
      const y = y0 + rng.range(40, CHUNK - 40);
      const r = rng.range(24, 40);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rng.chance(0.5) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 7; i++) {
      const x = x0 + rng.range(20, CHUNK - 60);
      const y = y0 + rng.range(20, CHUNK - 60);
      const a = rng.range(0, 1.5);
      const l = rng.range(14, 46);
      ctx.strokeStyle = rng.chance(0.6) ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  }

  /** Sombras de los muros, todas en un solo trazo para que no se oscurezcan al cruzarse. */
  private shadows(ctx: CanvasRenderingContext2D, x0: number, y0: number): void {
    const { reach } = this;
    const near = this.walls.filter((p) => {
      // La sombra redonda o con planta propia la lleva entera el primer tramo: cuenta lo que ocupa toda la pieza.
      const { cx, cy, w, h } = p.piece && (p.cast || p.round !== undefined) ? p.piece : p;
      if (p.refuge && p.shade === 0) return false; // un refugio da una sola, la del edificio
      return cx * CELL < x0 + CHUNK + reach && (cx + w) * CELL > x0 - reach && cy * CELL < y0 + CHUNK + reach && (cy + h) * CELL > y0 - reach;
    });
    // Con sol duro la sombra es una sola, larga y bien recortada.
    for (const [length, strength] of this.map.real ? HARD : SOFT) {
      ctx.beginPath();
      for (const p of near) {
        if (p.cast) {
          for (const ring of p.cast) castShadow(ctx, ring.map(([x, y]) => [p.cx * CELL + x, p.cy * CELL + y]), p.shade * length);
          continue;
        }
        if (p.piece && p.round === undefined && p.shade === 0) continue; // la lleva en su propio dibujo
        if (p.round !== undefined || p.style === 'arbol' || p.style === 'semaforo') {
          roundShadow(ctx, p, length);
          continue;
        }
        const dx = -p.shade * length;
        const dy = p.shade * length * 0.8;
        const l = p.cx * CELL;
        const t = p.cy * CELL;
        const r = l + p.w * CELL;
        const b = t + p.h * CELL;
        // Con las mismas esquinas que la pieza: si no, asoman por detrás de las suyas.
        const bend = cornerOf(p, this.map.real);
        // Entre dos tramos de la misma pieza no hay esquina.
        const [west, east] = [p.strip?.left === 0 ? 0 : bend, p.strip?.right === 0 ? 0 : bend];
        smooth(ctx, [l, t, l + dx, t + dy, l + dx, b + dy, r + dx, b + dy, r, b, r, t], [west, west, west, east, east, east]);
      }
      // Con sol duro la sombra solo recibe la luz del cielo: tira a azul.
      ctx.fillStyle = this.map.real ? `rgba(14,18,42,${strength})` : `rgba(8,14,16,${strength})`;
      ctx.fill('nonzero');
    }
  }

  /** Entrada: suelo oscuro con una franja de peligro en el umbral. */
  private gateFloor(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const x = cx * CELL;
    const y = cy * CELL;
    // Solape de un píxel con la casilla vecina de la misma entrada: si no, asoma una línea entre las dos.
    const lap = (dx: number, dy: number): number => (tileAt(this.map, cx + dx, cy + dy) === Tile.Gate ? 1 / this.scale : 0);
    const left = lap(-1, 0);
    const up = lap(0, -1);
    ctx.fillStyle = shade(this.theme.matShade, 0.42);
    ctx.fillRect(x, y, CELL + lap(1, 0), CELL + lap(0, 1));
    const gate = this.map.gates.find((g) => g.cx === cx && g.cy === cy)!;
    ctx.save();
    ctx.beginPath();
    // El recorte empieza un píxel antes que el amarillo: las rayas negras pasan enteras de una casilla a otra.
    const t = 6;
    if (gate.inX > 0) ctx.rect(x + CELL - t, y - up * 2, t, CELL + up * 2);
    else if (gate.inX < 0) ctx.rect(x, y - up * 2, t, CELL + up * 2);
    else if (gate.inY > 0) ctx.rect(x - left * 2, y + CELL - t, CELL + left * 2, t);
    else ctx.rect(x - left * 2, y, CELL + left * 2, t);
    ctx.clip();
    ctx.fillStyle = '#c99a22';
    ctx.fillRect(x - left, y - up, CELL + left, CELL + up);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let k = -CELL; k < CELL * 2; k += 14) {
      const o = ((x + y) % 14) * -1;
      ctx.moveTo(x + k + o, y + CELL + 4);
      ctx.lineTo(x + k + o + CELL + 8, y - 4);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/** Sombra de una planta cualquiera: la planta arrastrada hacia abajo a la izquierda, un cuadrilátero por cada lado. */
function castShadow(ctx: CanvasRenderingContext2D, ring: readonly (readonly [number, number])[], reach: number): void {
  const [dx, dy] = [-reach, reach * 0.8];
  const add = (points: readonly (readonly [number, number])[]): void => {
    // Todas en el mismo sentido que las demás sombras: si no, donde se cruzan se borrarían.
    let area = 0;
    points.forEach(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      area += x * ny - nx * y;
    });
    const list = area > 0 ? [...points].reverse() : points;
    list.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
  };
  add(ring);
  add(ring.map(([x, y]) => [x + dx, y + dy]));
  ring.forEach(([x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    add([[x, y], [nx, ny], [nx + dx, ny + dy], [x + dx, y + dy]]);
  });
}

/** Sombra de lo que no es una caja: la copa de un árbol o la base de un semáforo. */
function roundShadow(ctx: CanvasRenderingContext2D, p: WallPiece, length: number): void {
  // Una pieza partida en tramos da su sombra desde su centro, no desde el del tramo.
  const { cx, cy, w, h } = p.piece ?? p;
  const x = (cx + w / 2) * CELL;
  const y = (cy + h / 2) * CELL;
  const r = p.round ?? (p.style === 'semaforo' ? 9 : p.w * 17);
  const away = p.round !== undefined ? p.round * 0.64 : p.style === 'semaforo' ? 4 : 11 * p.w;
  ctx.moveTo(x - away + r * length, y + away * 0.7);
  // En el mismo sentido que las demás sombras: si no, donde se cruzan se borrarían.
  ctx.ellipse(x - away, y + away * 0.7, r * length, r * length * 0.82, 0, 0, TAU, true);
  ctx.closePath();
}

function makeSpeckle(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(140, 140);
  const rng = new Rng(4242);
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(rng.int(140), rng.int(140), 1 + rng.int(2), 1);
  }
  return canvas;
}

/** Trozos manchados que se guardan a la vez: unos 106 MB. Son los que caben en Cuarentena, así que solo se nota en mapas mayores. */
const MAX_STAINED = 96;

/**
 * Capa de manchas: sangre, quemaduras y restos se estampan una sola vez, así que
 * dibujar cuesta lo mismo con diez bajas que con mil.
 */
export class Decals {
  /** El último visto queda al final: cuando no caben más, se limpia el que lleva más tiempo sin verse. */
  private readonly chunks = new Map<string, [HTMLCanvasElement, CanvasRenderingContext2D]>();
  private readonly scale: number;

  constructor(scale: number) {
    this.scale = Math.min(scale, 1.5);
  }

  draw(ctx: CanvasRenderingContext2D, view: View): void {
    eachChunk(view, (cx, cy) => {
      const key = `${cx},${cy}`;
      const chunk = this.chunks.get(key);
      if (!chunk) return;
      ctx.drawImage(chunk[0], cx * CHUNK, cy * CHUNK, CHUNK, CHUNK);
      this.chunks.delete(key);
      this.chunks.set(key, chunk);
    });
  }

  /** Estampa algo centrado en (x, y) que cabe en un radio r. */
  stamp(x: number, y: number, r: number, paint: (ctx: CanvasRenderingContext2D) => void): void {
    const s = this.scale;
    eachChunk({ x: x - r, y: y - r, w: r * 2, h: r * 2 }, (cx, cy) => {
      const key = `${cx},${cy}`;
      let chunk = this.chunks.get(key);
      if (!chunk) {
        chunk = makeCanvas(CHUNK * s, CHUNK * s);
        this.chunks.set(key, chunk);
        if (this.chunks.size > MAX_STAINED) this.chunks.delete(this.chunks.keys().next().value!);
      }
      const ctx = chunk[1];
      ctx.setTransform(s, 0, 0, s, (x - cx * CHUNK) * s, (y - cy * CHUNK) * s);
      ctx.globalAlpha = 1;
      paint(ctx);
    });
  }
}
