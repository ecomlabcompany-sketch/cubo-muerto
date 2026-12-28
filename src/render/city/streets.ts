/**
 * Suelo de la ciudad, hecho con papelería: calles de lija, manzanas de cartón, patios de cartulina y pasto de
 * fieltro. Los carriles y los pasos peatonales son tiras de cinta gastadas.
 */
import { CELL } from '../../config/balance';
import { BONE, INK } from '../../config/palette';
import { TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import { Floor, type GameMap, Tile, tileAt } from '../../world/map';
import { cellLoops, cutCorners } from '../outline';
import { pill } from '../shapes';

const COLORS = {
  street: '#4b4f57', walk: '#b7ab95', walkEdge: '#8a7e69', walkLight: '#d3c8b2',
  yard: '#8d8b86', plaza: '#c8a87c', grass: '#64904c', grassEdge: '#47703a', grassLight: '#7dab5f',
  lane: '#e8b93a',
};
/** Una calle más ancha que esto, en casillas, es un cruce o una explanada: no lleva carriles. */
const WIDEST = 10;
/** Radio de las esquinas de una manzana y de los recortes que van encima. */
const CORNER = 17;

export interface Area { x: number; y: number; w: number; h: number }

/** Recorte de papel: su contorno y la zona que ocupa. */
interface Sheet { path: Path2D; left: number; top: number; right: number; bottom: number }

interface Lane { x: number; y: number; length: number; across: boolean; center: boolean }
interface Crossing { x: number; y: number; w: number; h: number; /** Los autos pasan de lado a lado. */ sideways: boolean }

export class Streets {
  private readonly blocks: readonly Sheet[];
  private readonly yards: readonly Sheet[];
  private readonly plazas: readonly Sheet[];
  private readonly lawns: readonly Sheet[];
  private readonly lanes: Lane[] = [];
  private readonly crossings: Crossing[] = [];

  constructor(private readonly map: GameMap) {
    // La manzana entera es una sola pieza; patios, plazas y pasto van pegados encima.
    this.blocks = this.region((f) => f > Floor.Crossing);
    this.yards = this.region((f) => f === Floor.Yard);
    this.plazas = this.region((f) => f === Floor.Plaza);
    this.lawns = this.region((f) => f === Floor.Grass);
    this.findCrossings();
    this.findLanes();
  }

  floor(cx: number, cy: number): Floor | -1 {
    return tileAt(this.map, cx, cy) === Tile.Outside ? -1 : this.map.floors[cy * this.map.cols + cx];
  }

  private region(member: (floor: Floor) => boolean): Sheet[] {
    const { cols, rows } = this.map;
    const loops = cellLoops(cols, rows, (x, y) => {
      const f = this.floor(x, y);
      return f !== -1 && member(f);
    });
    return loops.map((loop) => {
      const path = new Path2D();
      const corners = cutCorners(loop.map(([x, y]) => [x * CELL, y * CELL]), CORNER);
      corners.forEach(({ x, y, from, to }, i) => {
        if (i === 0) path.moveTo(...from);
        else path.lineTo(...from);
        path.quadraticCurveTo(x, y, ...to);
      });
      path.closePath();
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      return { path, left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
    });
  }

  /** Los recortes que tocan una zona, en un solo contorno: así los huecos de dentro siguen siendo huecos. */
  private within(sheets: readonly Sheet[], { x, y, w, h }: Area): Path2D {
    const all = new Path2D();
    for (const s of sheets) if (s.left < x + w + 8 && s.right > x - 8 && s.top < y + h + 8 && s.bottom > y - 8) all.addPath(s.path);
    return all;
  }

  // ───────────────────────────── Marcas ─────────────────────────────

  private findCrossings(): void {
    const { cols, rows } = this.map;
    const taken = new Uint8Array(cols * rows);
    const free = (x: number, y: number): boolean => this.floor(x, y) === Floor.Crossing && !taken[y * cols + x];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!free(x, y)) continue;
        let w = 1;
        while (free(x + w, y)) w++;
        let h = 1;
        while (free(x, y + h) && free(x + w - 1, y + h)) h++;
        for (let j = 0; j < h; j++) taken.fill(1, (y + j) * cols + x, (y + j) * cols + x + w);
        this.crossings.push({ x, y, w, h, sideways: h > w });
      }
    }
  }

  /** Una calle es una franja de ancho parejo. Al medio lleva línea amarilla y, si es ancha, dos blancas. */
  private findLanes(): void {
    const { cols, rows } = this.map;
    for (const across of [true, false]) {
      const [along, wide] = across ? [cols, rows] : [rows, cols];
      const isStreet = (a: number, b: number): boolean => (across ? this.floor(a, b) : this.floor(b, a)) === Floor.Street;
      const isRoad = (a: number, b: number): boolean => {
        const f = across ? this.floor(a, b) : this.floor(b, a);
        return f === Floor.Street || f === Floor.Crossing;
      };
      /** Franjas abiertas, por su primera y su última casilla de ancho. */
      let open = new Map<string, number>();
      for (let a = 0; a <= along; a++) {
        const now = new Map<string, number>();
        for (let b = 0; b < wide; b++) {
          if (!isRoad(a, b)) continue;
          const first = b;
          let clean = true;
          while (b < wide && isRoad(a, b)) clean = isStreet(a, b++) && clean;
          const width = b - first;
          if (width < 4 || width > WIDEST || !clean) continue;
          const key = `${first},${width}`;
          now.set(key, open.get(key) ?? a);
        }
        for (const [key, from] of open) if (!now.has(key)) this.addLanes(key, from, a, across);
        open = now;
      }
    }
  }

  private addLanes(key: string, from: number, to: number, across: boolean): void {
    const length = (to - from) * CELL - 16;
    if (length < CELL * 1.5) return;
    const [first, width] = key.split(',').map(Number);
    const start = from * CELL + 8;
    const line = (share: number, center: boolean): void => {
      const side = (first + width * share) * CELL;
      this.lanes.push(across ? { x: start, y: side, length, across, center } : { x: side, y: start, length, across, center });
    };
    line(0.5, true);
    if (width >= 7) {
      line(0.25, false);
      line(0.75, false);
    }
  }

  // ───────────────────────────── Dibujo ─────────────────────────────

  /** Pinta una zona. Cada detalle sale siempre igual en el mismo lugar, así que dos zonas vecinas encajan. */
  paint(ctx: CanvasRenderingContext2D, area: Area): void {
    ctx.fillStyle = COLORS.street;
    ctx.fillRect(area.x, area.y, area.w, area.h);
    this.wear(ctx, area);
    this.paintLanes(ctx, area);
    this.paintCrossings(ctx, area);

    // La manzana: sombra sobre la calle, canto y cara de arriba.
    const blocks = this.within(this.blocks, area);
    const slab = (dx: number, dy: number, color: string): void => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = color;
      ctx.fill(blocks);
      ctx.restore();
    };
    slab(-3.4, 4.6, 'rgba(8,12,14,0.32)');
    slab(0, 2.4, COLORS.walkEdge);
    slab(0, 0, COLORS.walk);
    ctx.strokeStyle = COLORS.walkLight;
    ctx.lineWidth = 1.2;
    ctx.stroke(blocks);

    this.sheet(ctx, this.within(this.yards, area), COLORS.yard, 'rgba(40,34,28,0.3)');
    this.sheet(ctx, this.within(this.plazas, area), COLORS.plaza, 'rgba(90,56,24,0.38)');
    this.sheet(ctx, this.within(this.lawns, area), COLORS.grass, COLORS.grassEdge);
    this.scatter(ctx, area);
  }

  /** Pliego pegado encima, con su orilla. */
  private sheet(ctx: CanvasRenderingContext2D, path: Path2D, color: string, edge: string): void {
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke(path);
  }

  private paintLanes(ctx: CanvasRenderingContext2D, area: Area): void {
    this.lanes.forEach((lane, index) => {
      const [at, low, high] = lane.across ? [lane.y, area.x - lane.x, area.x + area.w - lane.x] : [lane.x, area.y - lane.y, area.y + area.h - lane.y];
      const [near, far] = lane.across ? [area.y, area.y + area.h] : [area.x, area.x + area.w];
      if (at < near - 6 || at > far + 6 || high < 0 || low > lane.length) return;
      const [dash, gap] = lane.center ? [58, 5] : [30, 34];
      const step = dash + gap;
      for (let i = Math.max(0, Math.floor(low / step)); i * step < Math.min(high, lane.length); i++) {
        const rng = new Rng(index * 7919 + i * 31 + 5);
        if (rng.chance(0.1)) continue; // la cinta se despegó
        const from = i * step + rng.range(0, 3);
        const length = Math.min(dash - rng.range(0, 6), lane.length - from);
        const offsets = lane.center ? [-2.7, 2.7] : [0];
        for (const off of offsets) {
          if (length > 4) this.tape(ctx, lane, from, length, off, lane.center ? COLORS.lane : BONE, rng);
        }
      }
    });
  }

  /** Un trozo de cinta, con mordidas en las orillas. */
  private tape(ctx: CanvasRenderingContext2D, lane: Lane, from: number, length: number, off: number, color: string, rng: Rng): void {
    const half = lane.center ? 1.5 : 1.8;
    const rect = (a: number, b: number, l: number, t: number): void => (lane.across ? ctx.fillRect(lane.x + a, lane.y + off + b, l, t) : ctx.fillRect(lane.x + off + b, lane.y + a, t, l));
    ctx.globalAlpha = rng.range(0.5, 0.8);
    ctx.fillStyle = color;
    rect(from, -half, length, half * 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.street;
    for (let k = rng.int(3); k > 0; k--) rect(from + rng.range(2, length - 6), rng.chance(0.5) ? -half - 0.4 : 0.3, rng.range(2, 8), half);
  }

  private paintCrossings(ctx: CanvasRenderingContext2D, area: Area): void {
    this.crossings.forEach((c, index) => {
      const [x, y, w, h] = [c.x * CELL, c.y * CELL, c.w * CELL, c.h * CELL];
      if (x > area.x + area.w || x + w < area.x || y > area.y + area.h || y + h < area.y) return;
      const rng = new Rng(index * 104729 + 17);
      const [span, reach] = c.sideways ? [h, w] : [w, h];
      const n = Math.max(2, Math.round((span - 12) / 23));
      const pitch = (span - 12) / n;
      const rect = (a: number, b: number, l: number, t: number): void => (c.sideways ? ctx.fillRect(x + b, y + a, t, l) : ctx.fillRect(x + a, y + b, l, t));
      for (let i = 0; i < n; i++) {
        const at = 6 + i * pitch + pitch * 0.2;
        const [start, end] = [7 + rng.range(0, 3), reach - 7 - rng.range(0, 3)];
        ctx.globalAlpha = rng.range(0.55, 0.78);
        ctx.fillStyle = BONE;
        rect(at, start, pitch * 0.58, end - start);
        ctx.globalAlpha = 1;
        // Desgaste de las llantas: se ve la lija por debajo.
        ctx.fillStyle = COLORS.street;
        for (let k = 0; k < 4; k++) {
          ctx.globalAlpha = rng.range(0.25, 0.6);
          rect(at + rng.range(-1, pitch * 0.5), start + rng.range(0, end - start - 6), rng.range(1.5, 4), rng.range(4, 14));
        }
        ctx.globalAlpha = 1;
      }
    });
  }

  /** Recorre las casillas de la zona, con un azar propio de cada una. */
  private eachCell(area: Area, salt: number, visit: (cx: number, cy: number, x: number, y: number, floor: Floor, rng: Rng) => void): void {
    for (let cy = Math.floor(area.y / CELL) - 2; cy <= (area.y + area.h) / CELL + 1; cy++) {
      for (let cx = Math.floor(area.x / CELL) - 2; cx <= (area.x + area.w) / CELL + 1; cx++) {
        const f = this.floor(cx, cy);
        if (f !== -1) visit(cx, cy, (cx + 0.5) * CELL, (cy + 0.5) * CELL, f, new Rng((cx * 73856093) ^ (cy * 19349663) ^ salt));
      }
    }
  }

  /** Manchas de aceite, grietas y tapas de alcantarilla, que son botones. Van debajo de la cinta. */
  private wear(ctx: CanvasRenderingContext2D, area: Area): void {
    this.eachCell(area, 11, (cx, cy, x, y, floor, rng) => {
      if (floor !== Floor.Street) return;
      if (rng.chance(0.1)) smudge(ctx, x + rng.range(-12, 12), y + rng.range(-12, 12), rng.range(16, 44), rng.chance(0.62) ? 'rgba(10,10,14,0.24)' : 'rgba(255,255,255,0.05)');
      if (rng.chance(0.06)) crack(ctx, x, y, rng, 'rgba(14,14,18,0.42)');
      const open = this.floor(cx - 1, cy) === Floor.Street && this.floor(cx + 1, cy) === Floor.Street && this.floor(cx, cy - 1) === Floor.Street && this.floor(cx, cy + 1) === Floor.Street;
      if (open && rng.chance(0.009)) button(ctx, x + 9, y + 9, 10);
    });
  }

  /** Lo que hay sobre las manzanas: briznas y hojas en el pasto, grietas, papeles sueltos y confeti en la plaza. */
  private scatter(ctx: CanvasRenderingContext2D, area: Area): void {
    const blades = [new Path2D(), new Path2D()];
    this.eachCell(area, 23, (_cx, _cy, x, y, floor, rng) => {
      const near = (): [number, number] => [x + rng.range(-17, 17), y + rng.range(-17, 17)];
      if (floor === Floor.Grass) {
        if (rng.chance(0.3)) smudge(ctx, ...near(), rng.range(18, 40), rng.chance(0.5) ? 'rgba(30,56,20,0.2)' : 'rgba(214,240,150,0.13)');
        for (let i = 0; i < 7; i++) {
          const [bx, by] = near();
          const blade = blades[rng.chance(0.55) ? 0 : 1];
          blade.moveTo(bx, by);
          blade.lineTo(bx + rng.range(-2.4, 2.4), by - rng.range(2.6, 5));
        }
        if (rng.chance(0.12)) dot(ctx, ...near(), rng.range(1.2, 1.9), rng.pick(['#f4e9b4', '#e88fb0', '#f0c04a']));
      } else if (floor === Floor.Yard) {
        if (rng.chance(0.16)) smudge(ctx, ...near(), rng.range(14, 36), rng.chance(0.6) ? 'rgba(20,18,16,0.16)' : 'rgba(255,255,255,0.08)');
        if (rng.chance(0.06)) crack(ctx, x, y, rng, 'rgba(30,26,22,0.4)');
      } else if (floor === Floor.Plaza) {
        if (rng.chance(0.2)) smudge(ctx, ...near(), rng.range(18, 44), rng.chance(0.5) ? 'rgba(110,66,26,0.13)' : 'rgba(255,240,205,0.17)');
      } else if (floor === Floor.Walk && rng.chance(0.1)) smudge(ctx, ...near(), rng.range(8, 22), 'rgba(60,46,30,0.16)');
      if (rng.chance(0.022)) paper(ctx, ...near(), rng);
    });
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.5;
    blades.forEach((path, i) => {
      ctx.strokeStyle = i === 0 ? COLORS.grassLight : COLORS.grassEdge;
      ctx.stroke(path);
    });
    ctx.globalAlpha = 1;
  }
}

function smudge(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function crack(ctx: CanvasRenderingContext2D, x: number, y: number, rng: Rng, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  let a = rng.range(0, TAU);
  ctx.moveTo(x, y);
  for (let i = 0; i < 4; i++) {
    a += rng.range(-0.8, 0.8);
    x += Math.cos(a) * rng.range(5, 12);
    y += Math.sin(a) * rng.range(5, 12);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Botón de abrigo que hace de tapa de alcantarilla. */
function button(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  dot(ctx, x - 1.4, y + 1.8, r + 0.6, 'rgba(8,10,12,0.4)');
  dot(ctx, x, y, r, '#6d6459');
  ctx.strokeStyle = 'rgba(20,16,14,0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  dot(ctx, x, y, r - 2.6, '#7f7568');
  for (const [dx, dy] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) dot(ctx, x + dx, y + dy, 1.35, '#2a2521');
}

/** Hoja suelta: un periódico, un volante o una bolsa. */
function paper(ctx: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const w = rng.range(5, 9);
  const h = w * rng.range(1.1, 1.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rng.range(0, TAU));
  ctx.fillStyle = 'rgba(10,10,12,0.3)';
  pill(ctx, -w / 2 - 1, -h / 2 + 1.2, w, h, 1.4);
  ctx.fillStyle = rng.pick([BONE, '#e6dcc0', '#d9c68c', '#c9d6d8']);
  pill(ctx, -w / 2, -h / 2, w, h, 1.4);
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.34;
  for (let i = 1; i < 4; i++) ctx.fillRect(-w / 2 + 1, -h / 2 + (i * h) / 4.2, w * rng.range(0.4, 0.75), 0.8);
  ctx.restore();
}
