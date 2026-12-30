/**
 * Suelo de las ciudades realistas: asfalto gastado, andenes de cemento con remiendos, callejones, tierra pisada, losas de piedra y pasto
 * seco. Las mismas reglas de siempre: solo carriles, pasos peatonales y líneas de cancha, nunca una rejilla.
 */
import { CELL } from '../../config/balance';
import { BONE } from '../../config/palette';
import { TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import { Floor, type GameMap, Tile, tileAt } from '../../world/map';
import type { Area } from '../city/streets';
import { cellLoops, type Loop } from '../outline';
import { type FlatSpot, flatsOf, paintFlat } from './flats';
import { sheet, shards, shells, weed } from './litter';
import { blood, glow } from './masonry';
import { dirtOver, fillOf, type TextureId } from './textures';

type Ctx = CanvasRenderingContext2D;

/** Material de cada suelo según el barrio: el nombre es el dato `suelo` de su renglón. */
interface Ground { cobble: TextureId; cobbleTint: string; yard: TextureId; yardTint: string; walkTint: string }
const PLAIN: Ground = { cobble: 'adoquin', cobbleTint: 'rgba(255,255,255,0)', yard: 'concreto', yardTint: 'rgba(60,50,40,0.18)', walkTint: 'rgba(255,240,214,0.1)' };
const GROUNDS: Readonly<Record<string, Partial<Ground>>> = {
  ladera: { cobble: 'losa', cobbleTint: 'rgba(120,92,62,0.17)', yard: 'tierra', yardTint: 'rgba(60,40,26,0.12)', walkTint: 'rgba(130,100,70,0.12)' },
  colonial: { yard: 'losa', yardTint: 'rgba(96,76,54,0.16)' },
  bosque: { yard: 'tierra' },
  // Cuarentena: patios de concreto más grises que el andén, y la tierra pisada de la base militar.
  patio: { yardTint: 'rgba(46,50,62,0.34)' },
  base: { yard: 'tierra', yardTint: 'rgba(70,58,44,0.3)' },
};

/** Color del asfalto que asoma donde se borró la pintura de la calle, según el barrio. */
const ASPHALT = '#4b4f57';
const ASPHALTS: Readonly<Record<string, string>> = {
  ladera: '#55504d', colonial: '#565250', mercado: '#54504e', avenida: '#4d4f55', popular: '#4f4c52', salud: '#4e545a', tribuna: '#4d5156', bosque: '#50534f',
};

/** Una calle más ancha que esto, en casillas, es un cruce o una explanada: no lleva carriles. */
const WIDEST = 11;
/** Radio de las esquinas de una manzana y de los recortes que van encima. */
const CORNER = 17;
interface Lane { x: number; y: number; length: number; across: boolean; kind: 'double' | 'white' | 'edge' }
interface Crossing { x: number; y: number; w: number; h: number; sideways: boolean }

/** Contorno suave de una región: esquinas redondas y escaleras de una casilla convertidas en diagonal. */
function smoothPath(loop: Loop, radius: number, path = new Path2D()): Path2D {
  const n = loop.length;
  loop.forEach(([x, y], i) => {
    const [px, py] = loop[(i + n - 1) % n];
    const [qx, qy] = loop[(i + 1) % n];
    const before = Math.abs(x - px) + Math.abs(y - py);
    const after = Math.abs(qx - x) + Math.abs(qy - y);
    const stairs = before === 1 && after === 1;
    const cut = stairs ? 0.5 : Math.min(radius / CELL, before / 2, after / 2);
    const from = [x + ((px - x) / before) * cut, y + ((py - y) / before) * cut];
    const to = [x + ((qx - x) / after) * cut, y + ((qy - y) / after) * cut];
    if (i === 0) path.moveTo(from[0] * CELL, from[1] * CELL);
    else path.lineTo(from[0] * CELL, from[1] * CELL);
    if (stairs) path.lineTo(to[0] * CELL, to[1] * CELL);
    else path.quadraticCurveTo(x * CELL, y * CELL, to[0] * CELL, to[1] * CELL);
  });
  path.closePath();
  return path;
}

interface Region { path: Path2D; left: number; top: number; right: number; bottom: number; probe: readonly [cx: number, cy: number] }

export class Pavement {
  /** Barrio de cada casilla: su lugar en la lista, o -1. */
  private readonly zoneOf: Int8Array;
  private readonly lanes: Lane[] = [];
  private readonly crossings: Crossing[] = [];
  private readonly flats: readonly FlatSpot[];
  private readonly regions = new Map<string, Region[]>();

  constructor(private readonly map: GameMap) {
    const { cols, rows, zones } = map;
    this.zoneOf = new Int8Array(cols * rows).fill(-1);
    zones.forEach((z, i) => z.rects.forEach((r) => {
      for (let y = r.cy; y < Math.min(rows, r.cy + r.h); y++) this.zoneOf.fill(i, y * cols + r.cx, y * cols + Math.min(cols, r.cx + r.w));
    }));
    this.findCrossings();
    this.findLanes();
    this.flats = flatsOf(map);
  }

  private floor(cx: number, cy: number): Floor | -1 {
    return tileAt(this.map, cx, cy) === Tile.Outside ? -1 : this.map.floors[cy * this.map.cols + cx];
  }

  /** Contornos de ciertos suelos, un camino por barrio, con la zona que ocupan y una casilla suya de muestra. */
  private regionsOf(floors: readonly Floor[]): Region[] {
    const { cols, rows } = this.map;
    return [...this.map.zones.keys(), -1].flatMap((zone) => {
      let probe: [number, number] | null = null;
      const loops = cellLoops(cols, rows, (x, y) => {
        const f = this.floor(x, y);
        const own = f !== -1 && floors.includes(f) && this.zoneOf[y * cols + x] === zone;
        if (own) probe ??= [x, y];
        return own;
      });
      if (loops.length === 0 || !probe) return [];
      const path = new Path2D();
      let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const loop of loops) {
        smoothPath(loop, CORNER, path);
        for (const [x, y] of loop) [left, top, right, bottom] = [Math.min(left, x * CELL), Math.min(top, y * CELL), Math.max(right, x * CELL), Math.max(bottom, y * CELL)];
      }
      return [{ path, left, top, right, bottom, probe }];
    });
  }

  private groundAt(cx: number, cy: number): Ground {
    const zone = this.map.zones[this.zoneOf[cy * this.map.cols + cx]];
    return { ...PLAIN, ...(zone ? GROUNDS[zone.tone] : {}) };
  }

  /** Contornos de una clase de suelo, separados por barrio, para dar a cada uno su material. */
  private eachZone(area: Area, floors: readonly Floor[], visit: (g: Ground, path: Path2D) => void): void {
    const key = floors.join('+');
    let list = this.regions.get(key);
    if (!list) this.regions.set(key, (list = this.regionsOf(floors)));
    for (const r of list) {
      if (r.left >= area.x + area.w + 24 || r.right <= area.x - 24 || r.top >= area.y + area.h + 24 || r.bottom <= area.y - 24) continue;
      visit(this.groundAt(Math.floor(r.probe[0]), Math.floor(r.probe[1])), r.path);
    }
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

  /** Una calle es una franja de ancho parejo. Las que tienen al lado otra igual, con un separador en medio, son de un solo sentido. */
  private findLanes(): void {
    const { cols, rows } = this.map;
    for (const across of [true, false]) {
      const [along, wide] = across ? [cols, rows] : [rows, cols];
      const at = (a: number, b: number): Floor | -1 => (across ? this.floor(a, b) : this.floor(b, a));
      const isRoad = (a: number, b: number): boolean => at(a, b) === Floor.Street || at(a, b) === Floor.Crossing;
      let open = new Map<string, number>();
      for (let a = 0; a <= along; a++) {
        const now = new Map<string, number>();
        const strips: { first: number; width: number; clean: boolean }[] = [];
        for (let b = 0; b < wide; b++) {
          if (!isRoad(a, b)) continue;
          const first = b;
          let clean = true;
          while (b < wide && isRoad(a, b)) clean = at(a, b++) === Floor.Street && clean;
          strips.push({ first, width: b - first, clean });
        }
        strips.forEach(({ first, width, clean }, i) => {
          if (width < 4 || width > WIDEST || !clean) return;
          const twin = (o: { first: number; width: number } | undefined): boolean => {
            if (!o || width > 7) return false;
            return (o.first > first ? o.first - first - width : first - o.first - o.width) <= 3;
          };
          const key = `${first},${width},${twin(strips[i - 1]) || twin(strips[i + 1]) ? 1 : 0}`;
          now.set(key, open.get(key) ?? a);
        });
        for (const [key, from] of open) if (!now.has(key)) this.addLanes(key, from, a, across);
        open = now;
      }
    }
  }

  private addLanes(key: string, from: number, to: number, across: boolean): void {
    const length = (to - from) * CELL - 16;
    if (length < CELL * 1.5) return;
    const [first, width, oneWay] = key.split(',').map(Number);
    const start = from * CELL + 8;
    const line = (share: number, kind: Lane['kind']): void => {
      const side = (first + width * share) * CELL;
      this.lanes.push(across ? { x: start, y: side, length, across, kind } : { x: side, y: start, length, across, kind });
    };
    if (oneWay) {
      const lanes = width >= 6 ? 3 : 2;
      for (let i = 1; i < lanes; i++) line(i / lanes, 'white');
      return;
    }
    line(0.5, width >= (this.map.doubleLine ?? 6) ? 'double' : 'white');
    if (width >= 8) {
      line(0.25, 'white');
      line(0.75, 'white');
    }
  }

  // ───────────────────────────── Dibujo ─────────────────────────────

  /** Pinta una zona. Cada detalle sale siempre igual en el mismo lugar, así que dos zonas vecinas encajan. */
  paint(ctx: Ctx, area: Area): void {
    const all = (): void => ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.fillStyle = fillOf(ctx, 'asfalto', [0, 0], 1.7);
    all();
    const dirt = dirtOver(ctx, [[37, 91, 5.7], [211, 17, 2.6]], 0.46);
    this.stain(ctx, dirt, 1);
    this.roadWear(ctx, area);
    // Primero la pintura de la calle con su desgaste, y después los callejones: así el desgaste no los mancha.
    this.worn(ctx, area, () => {
      this.paintLanes(ctx, area);
      this.paintCrossings(ctx, area);
    });
    this.eachZone(area, [Floor.Cobble], (g, path) => {
      ctx.fillStyle = fillOf(ctx, g.cobble, [0, 0], g.cobble === 'adoquin' ? 1.25 : 1.8);
      ctx.fill(path);
      ctx.fillStyle = g.cobbleTint;
      ctx.fill(path);
      this.ragged(ctx, path, 'rgba(52,38,26,0.34)', 5);
    });

    // La manzana: sombra sobre la calle, bordillo y andén.
    this.eachZone(area, [Floor.Walk, Floor.Yard, Floor.Plaza, Floor.Grass, Floor.Pitch], (g, path) => {
      ctx.save();
      ctx.translate(-3, 4.4);
      ctx.fillStyle = 'rgba(12,11,20,0.42)';
      ctx.fill(path);
      ctx.translate(3, -1.8);
      ctx.fillStyle = '#7d766a';
      ctx.fill(path);
      ctx.restore();
      ctx.fillStyle = fillOf(ctx, 'losa', [0, 0], 1.7);
      ctx.fill(path);
      ctx.fillStyle = g.walkTint;
      ctx.fill(path);
      // Bordillo: la piedra clara de la orilla y su junta.
      ctx.save();
      ctx.clip(path);
      ctx.strokeStyle = 'rgba(38,30,24,0.46)';
      ctx.lineWidth = 9;
      ctx.stroke(path);
      ctx.strokeStyle = fillOf(ctx, 'concreto', [0, 0], 1.3);
      ctx.lineWidth = 7.8;
      ctx.stroke(path);
      ctx.strokeStyle = 'rgba(255,246,226,0.36)';
      ctx.lineWidth = 1.4;
      ctx.stroke(path);
      ctx.restore();
    });
    this.eachZone(area, [Floor.Yard], (g, path) => {
      ctx.fillStyle = fillOf(ctx, g.yard, [0, 0], 1.7);
      ctx.fill(path);
      ctx.fillStyle = g.yardTint;
      ctx.fill(path);
      this.ragged(ctx, path, 'rgba(50,38,26,0.3)', 4);
    });
    this.eachZone(area, [Floor.Plaza], (_g, path) => {
      ctx.fillStyle = fillOf(ctx, 'piedra', [0, 0], 1.35);
      ctx.fill(path);
      ctx.save();
      ctx.clip(path);
      // Mugre acumulada contra el borde, sin filo: varias pasadas cada vez más angostas.
      ctx.strokeStyle = 'rgba(56,44,32,0.09)';
      for (const k of [34, 27, 21, 15, 10, 6]) {
        ctx.lineWidth = k;
        ctx.stroke(path);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(34,26,20,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke(path);
    });
    this.eachZone(area, [Floor.Grass, Floor.Pitch], (_g, path) => {
      // Orilla de tierra pelada, y el pasto encima sin llegar hasta el filo.
      ctx.fillStyle = fillOf(ctx, 'tierra', [0, 0], 1.5);
      ctx.fill(path);
      ctx.save();
      ctx.clip(path);
      ctx.fillStyle = fillOf(ctx, 'pasto', [0, 0], 1.25);
      ctx.fill(path);
      ctx.strokeStyle = fillOf(ctx, 'tierra', [0, 0], 1.5);
      ctx.lineCap = 'round';
      for (const [width, dash] of [[5, [40, 9, 22, 14, 60, 11]], [9, [14, 38, 26, 52]], [15, [7, 71, 12, 60]]] as const) {
        ctx.lineWidth = width;
        ctx.setLineDash([...dash]);
        ctx.stroke(path);
      }
      ctx.setLineDash([]);
      ctx.restore();
    });
    this.stain(ctx, dirt, 0.91);
    dirt.width = 0; // mide tanto como el suelo: sin esto, su memoria queda ocupada un buen rato
    this.litter(ctx, area);
    this.paintFlats(ctx, area);
    // Sol de mediodía: dora lo claro sin lavar lo oscuro.
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(255,216,146,0.32)';
    all();
    ctx.restore();
  }

  private paintFlats(ctx: Ctx, area: Area): void {
    for (const f of this.flats) {
      if (f.x - f.reach > area.x + area.w || f.x + f.w + f.reach < area.x || f.y - f.reach > area.y + area.h || f.y + f.h + f.reach < area.y) continue;
      ctx.save();
      ctx.translate(f.x, f.y);
      paintFlat(ctx, f);
      ctx.restore();
    }
  }

  /** Nubes de mugre muy grandes: rompen la repetición de los mosaicos. */
  private stain(ctx: Ctx, dirt: HTMLCanvasElement, force: number): void {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = force;
    ctx.drawImage(dirt, 0, 0);
    ctx.restore();
  }

  /** Orilla sucia e irregular. */
  private ragged(ctx: Ctx, path: Path2D, color: string, width: number): void {
    ctx.save();
    ctx.clip(path);
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width * 1.5;
    ctx.stroke(path);
    // Se va perdiendo hacia adentro, a pedazos de largo distinto.
    ctx.globalAlpha = 0.2;
    for (const [k, dash] of [[2, [61, 14, 23, 19]], [2.7, [34, 27, 72, 21]], [3.5, [12, 44, 39, 31]], [4.6, [3, 63, 17, 49]], [6, [1, 88, 9, 71]]] as const) {
      ctx.lineWidth = width * k;
      ctx.setLineDash([...dash]);
      ctx.stroke(path);
    }
    ctx.restore();
  }

  /** Pinta algo y le come pedazos: la pintura de la calle, gastada por las llantas. */
  private worn(ctx: Ctx, area: Area, paint: () => void): void {
    paint();
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = fillOf(ctx, 'desgaste', [13, 7], 0.9);
    ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.restore();
  }

  /** Remiendos, huecos, grietas, aceite, frenadas y tapas de hierro. */
  private roadWear(ctx: Ctx, area: Area): void {
    this.eachCell(area, 11, (cx, cy, x, y, floor, rng) => {
      if (floor !== Floor.Street) return;
      const open = this.floor(cx - 1, cy) === Floor.Street && this.floor(cx + 1, cy) === Floor.Street && this.floor(cx, cy - 1) === Floor.Street && this.floor(cx, cy + 1) === Floor.Street;
      if (open && rng.chance(0.05)) {
        // Remiendo de asfalto más nuevo, con su junta de brea.
        const [w, h] = [rng.range(26, 74), rng.range(18, 40)];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rng.range(-0.08, 0.08));
        ctx.fillStyle = rng.chance(0.7) ? 'rgba(26,25,27,0.42)' : 'rgba(150,140,124,0.2)';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = 'rgba(14,13,14,0.6)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        ctx.restore();
      }
      if (rng.chance(0.09)) glow(ctx, x + rng.range(-12, 12), y + rng.range(-12, 12), rng.range(10, 34), rng.range(8, 20), 'rgba(12,11,12,0.42)', 'rgba(12,11,12,0)');
      if (rng.chance(0.13)) this.crackle(ctx, x, y, rng, 'rgba(14,13,14,0.62)');
      if (open && rng.chance(0.022)) {
        // Hueco: borde roto, gravilla y sombra.
        const r = rng.range(7, 14);
        ctx.fillStyle = 'rgba(18,16,16,0.5)';
        blob(ctx, x, y, r * 1.24, 0.72, rng);
        ctx.fillStyle = '#211d1b';
        blob(ctx, x, y, r, 0.7, rng);
        ctx.fillStyle = 'rgba(104,90,74,0.8)';
        blob(ctx, x - r * 0.06, y + r * 0.16, r * 0.76, 0.52, rng);
        for (let k = 0; k < 14; k++) {
          const a = rng.range(0, TAU);
          const d = r * rng.range(0.2, 1.5);
          ctx.fillStyle = rng.pick(['#6d665c', '#4a4540', '#8b8172']);
          ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, rng.range(0.8, 2.2), rng.range(0.7, 1.6));
        }
      }
      if (open && rng.chance(0.012)) {
        ctx.fillStyle = 'rgba(12,11,12,0.7)';
        ctx.beginPath();
        ctx.ellipse(x, y, 9.4, 8, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#57534d';
        ctx.beginPath();
        ctx.ellipse(x, y, 8.2, 6.9, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,18,18,0.7)';
        ctx.lineWidth = 0.9;
        for (const k of [0.76, 0.5]) {
          ctx.beginPath();
          ctx.ellipse(x, y, 8.2 * k, 6.9 * k, 0, 0, TAU);
          ctx.stroke();
        }
      }
    });
  }

  private crackle(ctx: Ctx, x: number, y: number, rng: Rng, color: string): void {
    ctx.strokeStyle = color;
    ctx.lineWidth = rng.range(0.6, 1.2);
    ctx.beginPath();
    let [px, py, a] = [x + rng.range(-10, 10), y + rng.range(-10, 10), rng.range(0, TAU)];
    ctx.moveTo(px, py);
    for (let i = 3 + rng.int(6); i > 0; i--) {
      a += rng.range(-0.8, 0.8);
      const l = rng.range(5, 13);
      [px, py] = [px + Math.cos(a) * l, py + Math.sin(a) * l];
      ctx.lineTo(px, py);
      if (rng.chance(0.36)) {
        const b = a + rng.range(0.6, 1.4) * (rng.chance(0.5) ? 1 : -1);
        ctx.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l);
        ctx.moveTo(px, py);
      }
    }
    ctx.stroke();
  }

  /** Lo que quedó tirado: papeles, hojas, vidrio, casquillos, cascotes y sangre seca. */
  private litter(ctx: Ctx, area: Area): void {
    this.eachCell(area, 23, (_cx, _cy, x, y, floor, rng) => {
      const near = (): [number, number] => [x + rng.range(-17, 17), y + rng.range(-17, 17)];
      const soft = floor === Floor.Grass || floor === Floor.Pitch;
      if (!soft && rng.chance(0.1)) this.crackle(ctx, x, y, rng, 'rgba(34,26,20,0.42)');
      if (floor === Floor.Walk && rng.chance(0.05)) {
        const [w, h] = [rng.range(14, 34), rng.range(12, 26)];
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(66,58,50,0.26)' : 'rgba(206,196,176,0.22)';
        ctx.fillRect(x - w / 2, y - h / 2, w, h);
      }
      // Polvo y piedritas.
      const grit = soft ? 1 : 3;
      for (let i = 0; i < grit; i++) {
        const [gx, gy] = near();
        const r = rng.range(0.4, 1.1);
        ctx.fillStyle = 'rgba(16,14,16,0.4)';
        ctx.fillRect(gx - r, gy + r * 0.3, r * 1.8, r);
        ctx.fillStyle = rng.pick(['#a79c8a', '#857a6a', '#94583f', '#bdb29e']);
        ctx.fillRect(gx - r * 0.5, gy - r * 0.5, r * 1.4, r * 1.1);
      }
      if (soft && rng.chance(0.3)) weed(ctx, ...near(), rng);
      if (!soft && floor !== Floor.Street && rng.chance(0.05)) weed(ctx, ...near(), rng);
      if (rng.chance(0.045)) sheet(ctx, ...near(), rng);
      if (rng.chance(0.012)) shells(ctx, ...near(), rng);
      if (!soft && rng.chance(0.012)) shards(ctx, ...near(), rng);
      if (rng.chance(0.007)) blood(ctx, ...near(), rng.range(3, 8), rng);
    });
  }

  private paintLanes(ctx: CanvasRenderingContext2D, area: Area): void {
    this.lanes.forEach((lane) => {
      const [at, low, high] = lane.across ? [lane.y, area.x - lane.x, area.x + area.w - lane.x] : [lane.x, area.y - lane.y, area.y + area.h - lane.y];
      const [near, far] = lane.across ? [area.y, area.y + area.h] : [area.x, area.x + area.w];
      if (at < near - 6 || at > far + 6 || high < 0 || low > lane.length) return;
      const [dash, gap] = lane.kind === 'double' ? [58, 5] : [30, 34];
      const step = dash + gap;
      const street = this.streetAt(lane.x + 4, lane.y + 4);
      for (let i = Math.max(0, Math.floor(low / step)); i * step < Math.min(high, lane.length); i++) {
        const rng = new Rng((Math.round(lane.x) * 7919) ^ (Math.round(lane.y) * 104729) ^ (i * 31 + 5));
        if (rng.chance(0.08)) continue; // la cinta se despegó
        const from = i * step + rng.range(0, 3);
        const length = Math.min(dash - rng.range(0, 6), lane.length - from);
        for (const off of lane.kind === 'double' ? [-2.7, 2.7] : [0]) {
          if (length > 4) tapeStrip(ctx, lane, from, length, off, lane.kind === 'double' ? '#e8b93a' : BONE, street, rng);
        }
      }
    });
  }

  private streetAt(x: number, y: number): string {
    const zone = this.map.zones[this.zoneOf[Math.floor(y / CELL) * this.map.cols + Math.floor(x / CELL)]];
    return ASPHALTS[zone?.tone ?? ''] ?? ASPHALT;
  }

  private paintCrossings(ctx: CanvasRenderingContext2D, area: Area): void {
    this.crossings.forEach((c) => {
      const [x, y, w, h] = [c.x * CELL, c.y * CELL, c.w * CELL, c.h * CELL];
      if (x > area.x + area.w || x + w < area.x || y > area.y + area.h || y + h < area.y) return;
      const rng = new Rng((c.x * 104729) ^ (c.y * 7919) ^ 17);
      const [span, reach] = c.sideways ? [h, w] : [w, h];
      const n = Math.max(2, Math.round((span - 12) / 23));
      const pitch = (span - 12) / n;
      const street = this.streetAt(x + 4, y + 4);
      const rect = (a: number, b: number, l: number, t: number): void => (c.sideways ? ctx.fillRect(x + b, y + a, t, l) : ctx.fillRect(x + a, y + b, l, t));
      for (let i = 0; i < n; i++) {
        const at = 6 + i * pitch + pitch * 0.2;
        const [start, end] = [7 + rng.range(0, 3), reach - 7 - rng.range(0, 3)];
        ctx.globalAlpha = rng.range(0.55, 0.78);
        ctx.fillStyle = BONE;
        rect(at, start, pitch * 0.58, end - start);
        ctx.globalAlpha = 1;
        // Desgaste de las llantas: se ve la lija por debajo.
        ctx.fillStyle = street;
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
}

function blob(ctx: Ctx, x: number, y: number, r: number, squash: number, rng: Rng): void {
  ctx.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const d = r * rng.range(0.78, 1.16);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * squash);
  }
  ctx.fill();
}

/** Tramo de pintura de un carril, comido por las llantas. */
function tapeStrip(ctx: CanvasRenderingContext2D, lane: Lane, from: number, length: number, off: number, color: string, street: string, rng: Rng): void {
  const half = lane.kind === 'double' ? 1.5 : 1.8;
  const rect = (a: number, b: number, l: number, t: number): void => (lane.across ? ctx.fillRect(lane.x + a, lane.y + off + b, l, t) : ctx.fillRect(lane.x + off + b, lane.y + a, t, l));
  ctx.globalAlpha = rng.range(0.55, 0.85);
  ctx.fillStyle = color;
  rect(from, -half, length, half * 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = street;
  for (let k = rng.int(3); k > 0; k--) rect(from + rng.range(2, Math.max(3, length - 6)), rng.chance(0.5) ? -half - 0.4 : 0.3, rng.range(2, 8), half);
}
