/**
 * Pinta figuras articuladas, cuyas piezas se cruzan: cada punto se queda con lo que esté más cerca de la cámara, así que un brazo
 * puede pasar por delante de la cara sin que importe en qué orden van las piezas. Mismos colores y mismo contorno que las demás
 * figuras. Se calcula con dos puntos por lado en cada píxel, y se puede dejar a medias y seguir en el cuadro siguiente.
 */
import { INK } from '../config/palette';
import { makeCanvas, sparingGraphics, type Sprite } from '../core/screen';
import { type Block, boundsOf, buildSolids, type Depth, type FigureOptions, LIFT, type Piece, type Soft } from './blocks';
import { type Canvas, FINE, FROM, lean, MIDDLE, pack, rows, scan, shrink, slope, TO } from './scan';

/** Margen para que las suelas, que tocan el suelo justo, no queden a medias. */
const SUNK = 0.3;
/** De una cara que asoma así de poco no se nota la luz de los bordes. */
const FEW = 64;
/** Caras y renglones entre una mirada al reloj y la siguiente. */
const REST = { faces: 90, rows: 90 };

/** Los puntos ya pintados, lo cerca que están, de qué cara es cada uno y los que ocupa el contorno. Se reutilizan de un dibujo a otro. */
interface Sheet { paint: Uint32Array; near: Float32Array; owner: Uint16Array; halo: Uint8Array }
const free: Sheet[] = [];

/** Entre qué puntos hay algo pintado en cada renglón. Se reutiliza: cada dibujo la llena de una vez, sin pausas de por medio. */
interface Reach { from: Int32Array; to: Int32Array }

/** Cómo cambia la cercanía sobre una cara: cuánto vale en el punto (0, 0) del dibujo, cuánto cambia por punto, y entre qué valores está. */
const face = { at: 0, across: 0, down: 0, least: 0, most: 0 };
/** Devuelve false si la cara se ve justo de canto. */
function locate({ k, left, top }: Canvas, d: Depth, above: number): boolean {
  const x0 = (d.x[0] - left) * k;
  const y0 = (d.y[0] - top) * k;
  const x1 = (d.x[1] - left) * k;
  const y1 = (d.y[1] - top) * k;
  const x3 = (d.x[3] - left) * k;
  const y3 = (d.y[3] - top) * k;
  const [n0, n1, n2, n3] = d.near;
  const area = (x1 - x0) * (y3 - y0) - (x3 - x0) * (y1 - y0);
  if (area > -1e-6 && area < 1e-6) return false;
  face.across = ((n1 - n0) * (y3 - y0) - (n3 - n0) * (y1 - y0)) / area;
  face.down = ((x1 - x0) * (n3 - n0) - (x3 - x0) * (n1 - n0)) / area;
  face.at = n0 + above + (0.5 - x0) * face.across + (0.5 - y0) * face.down;
  face.least = Math.min(n0, n1, n2, n3) + above;
  face.most = Math.max(n0, n1, n2, n3) + above;
  return true;
}

/** Rellena una cara, siempre convexa, donde quede más cerca que lo que ya había. Sus puntos quedan a nombre de `id`. Devuelve cuántos se ven, por ahora. */
function fill(s: Canvas, { near, owner }: Sheet, { from, to }: Reach, p: Piece, color: number, id: number): number {
  if (!locate(s, p.deep!, p.above)) return 0;
  const { at, across, down, least, most } = face;
  const { paint, w } = s;
  const [starts, ends] = [FROM, TO];
  let seen = 0;
  // Una cara vista casi de canto cambia muchísimo de un punto al siguiente: nunca puede salirse de sus propias esquinas.
  const steep = across > 2 || across < -2;
  scan(s, p.points);
  for (let row = rows.first; row < rows.end; row++) {
    const first = starts[row];
    const last = ends[row];
    if (last <= first) continue;
    const end = row * w + last;
    let i = row * w + first;
    let z = at + first * across + row * down;
    if (steep) {
      for (; i < end; i++, z += across) {
        const c = z < least ? least : z > most ? most : z;
        if (c > near[i]) { near[i] = c; paint[i] = color; owner[i] = id; seen++; }
      }
    } else {
      // Primero se salta lo tapado: muchas caras quedan enteras detrás de otras.
      while (i < end && z <= near[i]) { i++; z += across; }
      if (i === end) continue;
      for (; i < end; i++, z += across) if (z > near[i]) { near[i] = z; paint[i] = color; owner[i] = id; seen++; }
    }
    if (first < from[row]) from[row] = first;
    if (last > to[row]) to[row] = last;
  }
  return seen;
}

/** Pinta un parche sobre los puntos que son de su cara: así no hay que volver a calcular qué está delante. */
function patch(s: Canvas, owner: Uint16Array, p: readonly number[], color: number, id: number): void {
  const { paint, w } = s;
  scan(s, p);
  for (let row = rows.first; row < rows.end; row++) {
    const end = row * w + TO[row];
    for (let i = row * w + FROM[row]; i < end; i++) if (owner[i] === id) paint[i] = color;
  }
}

/** Cambia poco a poco la luz junto a un borde de esa cara. */
function soften(s: Canvas, owner: Uint16Array, soft: Soft, id: number): void {
  const { paint, w } = s;
  scan(s, soft.points);
  lean(s, soft);
  const { across, extra } = slope;
  for (let row = rows.first; row < rows.end; row++) {
    const first = FROM[row];
    const end = row * w + TO[row];
    let v = slope.at + first * across + row * slope.down;
    for (let i = row * w + first; i < end; i++, v += across) if (owner[i] === id) paint[i] = (paint[i] & 0xffffff) | ((MIDDLE + extra * v * v) << 24);
  }
}

/** Marca, para unos renglones, todo lo que queda a menos de `n` puntos de lo pintado: ahí va el contorno. */
function spread({ paint, halo }: Sheet, reach: Reach, first: number, last: number, w: number, h: number, n: number, widths: Int32Array): void {
  for (let row = first; row < last; row++) {
    const start = row * w;
    const stop = reach.to[row];
    const low = row < n ? -row : -n;
    const high = h - 1 - row < n ? h - 1 - row : n;
    let i = reach.from[row];
    while (i < stop) {
      while (i < stop && paint[start + i] === 0) i++;
      if (i >= stop) break;
      let end = i + 1;
      while (end < stop && paint[start + end] !== 0) end++;
      for (let k = low; k <= high; k++) {
        const line = start + k * w;
        const more = widths[k + n];
        halo.fill(1, line + (i > more ? i - more : 0), line + (end + more < w ? end + more : w));
      }
      i = end;
    }
  }
}

/** Lo cerca que está el suelo en cada renglón. */
function flood(near: Float32Array, w: number, h: number, k: number, top: number): void {
  for (let row = 0; row < h; row++) near.fill(((row + 0.5) / k + top) * LIFT - SUNK, row * w, (row + 1) * w);
}

/** Una figura vista desde un ángulo, que se puede pintar por partes. `scale` son los píxeles por unidad. */
export class DeepRaster {
  private readonly work: Generator<void, Sprite>;
  private sprite: Sprite | null = null;

  constructor(blocks: () => readonly Block[], angle: number, scale: number, options: FigureOptions = {}) {
    this.work = steps(blocks, angle, scale, options);
  }

  /** Sigue pintando hasta que llegue esa hora. Devuelve el dibujo cuando ya está listo. */
  advance(until: number): Sprite | null {
    while (!this.sprite && performance.now() < until) {
      const { done, value } = this.work.next();
      if (done) this.sprite = value;
    }
    return this.sprite;
  }

  /** Lo termina de una vez. Solo en otro hilo: aquí detendría la partida. */
  finish(): Sprite {
    for (;;) {
      const { done, value } = this.work.next();
      if (done) return value;
    }
  }
}

/** Cada `yield` es un buen momento para dejarla a medias. */
function* steps(blocks: () => readonly Block[], angle: number, scale: number, options: FigureOptions): Generator<void, Sprite> {
  const { outline = 1.35 } = options;
  const pieces = blocks();
  yield;
  const solids = buildSolids(pieces, 0, 0, angle, { ...options, deep: true, dense: scale });
  yield;
  const b = boundsOf(solids, outline + 1);
  const [left, top] = [Math.floor(b.left * scale) / scale, Math.floor(b.top * scale) / scale];
  const [image, ctx] = sparingGraphics(() => makeCanvas((b.right - left) * scale, (b.bottom - top) * scale));
  const { width, height } = image;
  const w = width * FINE;
  const h = height * FINE;
  let sheet = free.pop();
  if (!sheet || sheet.paint.length < w * h) sheet = { paint: new Uint32Array(w * h), near: new Float32Array(w * h), owner: new Uint16Array(w * h), halo: new Uint8Array(w * h) };
  const { paint, near, owner, halo } = sheet;
  paint.fill(0, 0, w * h);
  const extent: Reach = { from: new Int32Array(h).fill(w), to: new Int32Array(h) };
  // El suelo está primero que todo: lo que se hunda en él, como el pecho de uno que cayó de cara, no se ve.
  flood(near, w, h, scale * FINE, top);
  const s: Canvas = { paint, w, h, k: scale * FINE, left, top };
  let faces = 0;
  let id = 0;
  // De delante hacia atrás: lo que queda tapado ni se escribe.
  for (const { pieces: list, softs } of solids.reverse()) {
    let k = 0;
    let base: Depth | undefined;
    let seen = 0;
    for (const p of list) {
      if (p.above > 0 && p.deep === base) {
        if (seen > 0) patch(s, owner, p.points, pack(p.color, p.light), id);
        continue;
      }
      // Una cara nueva: antes, la luz suave de la anterior, que va por encima de sus parches.
      for (; k < softs.length && softs[k].deep === base; k++) if (seen > FEW) soften(s, owner, softs[k], id);
      base = p.deep;
      seen = fill(s, sheet, extent, p, pack(p.color, p.light), ++id);
    }
    if (seen > FEW) for (; k < softs.length; k++) soften(s, owner, softs[k], id);
    faces += list.length;
    if (faces < REST.faces) continue;
    faces = 0;
    yield;
  }

  // El contorno: todo lo que quede a menos de esa distancia de lo pintado.
  const reach = outline * s.k;
  const n = Math.floor(reach);
  const widths = Int32Array.from({ length: n * 2 + 1 }, (_, i) => Math.round(Math.sqrt(reach * reach - (i - n) ** 2)));
  halo.fill(0, 0, w * h);
  for (let row = 0; row < h; row += REST.rows) {
    spread(sheet, extent, row, Math.min(h, row + REST.rows), w, h, n, widths);
    yield;
  }
  const ink = pack(INK, 1);
  for (let i = 0; i < w * h; i++) if (paint[i] === 0 && halo[i] !== 0) paint[i] = ink;
  const out = ctx.createImageData(width, height);
  const cells = new Uint32Array(out.data.buffer);
  for (let y = 0; y < height; y += REST.rows) {
    shrink(paint, cells, y, Math.min(height, y + REST.rows), width, width);
    yield;
  }
  ctx.putImageData(out, 0, 0);
  free.push(sheet);
  return { image, w: width / scale, h: height / scale, ax: -left, ay: -top };
}
