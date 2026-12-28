/**
 * Campo de flujo: desde cada casilla, cuál es la siguiente para llegar al objetivo.
 * Puede tener varios objetivos: cada casilla lleva al que quede más cerca caminando. Se calcula una vez y lo comparten todos.
 */
import { CELL } from '../config/balance';
import { Tile } from './map';
import { hasClearWalk, MARK, type ObstacleKind, type Terrain } from './terrain';

/** Lo que cuesta un paso recto, en décimas de casilla, y uno en diagonal. */
export const STRAIGHT = 10;
const DIAGONAL = 14;
const BUCKETS = 1024;
export const UNREACHABLE = 0x3fffffff;

const NX = [1, -1, 0, 0, 1, 1, -1, -1] as const;
const NY = [0, 0, 1, -1, 1, -1, 1, -1] as const;

/** Cuánto pesa atravesar cada obstáculo, en décimas de casilla. Los autos no se atraviesan: siempre se rodean. */
export type FlowCosts = Readonly<Record<Exclude<ObstacleKind, 'car'>, number>>;

/** Listas de trabajo del cálculo. Las comparten todos los campos, porque nunca se calculan dos a la vez. */
const heads = new Int32Array(BUCKETS).fill(-1);
let nodeCell = new Int32Array(0);
let nodeNext = new Int32Array(0);

/**
 * Hacia cuáles de las ocho vecinas se puede salir de cada casilla, un bit por dirección, según lo que casi nunca cambia: suelo y
 * entradas, menos los autos, y en diagonal sin cortar esquinas. Se prepara una vez por partida: en una ciudad ahorra casi la mitad
 * del cálculo. Solo lo tocan las puertas de los refugios.
 */
const waysOf = new WeakMap<Terrain, Uint8Array>();
function findWays(t: Terrain): Uint8Array {
  const ways = new Uint8Array(t.cols * t.rows);
  for (let cy = 0; cy < t.rows; cy++) for (let cx = 0; cx < t.cols; cx++) ways[cy * t.cols + cx] = waysFrom(t, cx, cy);
  return ways;
}
function waysFrom(t: Terrain, cx: number, cy: number): number {
  const { cols, rows, tiles } = t;
  const isOpen = (i: number): boolean => (tiles[i] === Tile.Floor || tiles[i] === Tile.Gate) && !t.grid[i]?.car;
  let bits = 0;
  for (let k = 0; k < 8; k++) {
    const nx = cx + NX[k];
    const ny = cy + NY[k];
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || !isOpen(ny * cols + nx)) continue;
    if (k > 3 && (tiles[cy * cols + nx] !== Tile.Floor || tiles[ny * cols + cx] !== Tile.Floor)) continue;
    bits |= 1 << k;
  }
  return bits;
}
/** Unas casillas dejaron de ser muro, o se volvieron muro: rehace las salidas de ellas y de sus vecinas. */
export function renewWays(t: Terrain, cells: readonly number[]): void {
  const ways = waysOf.get(t);
  if (!ways) return;
  for (const cell of cells) {
    const [x, y] = [cell % t.cols, Math.floor(cell / t.cols)];
    for (let cy = Math.max(0, y - 1); cy <= Math.min(t.rows - 1, y + 1); cy++) {
      for (let cx = Math.max(0, x - 1); cx <= Math.min(t.cols - 1, x + 1); cx++) ways[cy * t.cols + cx] = waysFrom(t, cx, cy);
    }
  }
}

export class FlowField {
  /** Costo hasta el objetivo, en décimas de casilla. */
  readonly dist: Int32Array;
  /** Casilla siguiente hacia el objetivo, o -1. */
  readonly next: Int32Array;
  /** A cuál de los objetivos lleva cada casilla, por su lugar en la lista, o -1. */
  private readonly goal: Int16Array;
  private readonly ways: Uint8Array;
  /** Lo que pesa cada clase de obstáculo, por su número en `marks`. */
  private readonly weight: Int32Array;
  private targets: number[] = [];
  private version = -1;

  /** `most`: costo hasta donde se calcula. Más allá no hay camino. */
  constructor(private readonly t: Terrain, costs: FlowCosts, private readonly most = Infinity) {
    const n = t.cols * t.rows;
    this.dist = new Int32Array(n).fill(UNREACHABLE);
    this.next = new Int32Array(n).fill(-1);
    this.goal = new Int16Array(n).fill(-1);
    let ways = waysOf.get(t);
    if (!ways) waysOf.set(t, (ways = findWays(t)));
    this.ways = ways;
    this.weight = new Int32Array(5);
    for (const kind of ['barrel', 'barricade', 'turret'] as const) this.weight[MARK[kind]] = costs[kind];
  }

  /** Lleva a un solo punto. Recalcula solo si cambió de casilla o cambió el terreno. */
  update(x: number, y: number): boolean {
    return this.t.cellIndex(x, y) >= 0 && this.aim([{ x, y }]);
  }

  /** Lleva al más cercano de varios puntos. Recalcula solo si alguno cambió de casilla o cambió el terreno. */
  aim(points: readonly { x: number; y: number }[]): boolean {
    const cells = points.map((p) => this.t.cellIndex(p.x, p.y));
    if (this.version === this.t.version && cells.length === this.targets.length && cells.every((c, i) => c === this.targets[i])) return false;
    this.targets = cells;
    this.version = this.t.version;
    this.compute(cells);
    return true;
  }

  /** Qué objetivo queda más cerca caminando, por su lugar en la lista, o -1 si no hay camino a ninguno. */
  goalAt(x: number, y: number): number {
    const cell = this.t.cellIndex(x, y);
    return cell < 0 ? -1 : this.goal[cell];
  }

  /** Distancia de recorrido en unidades de mundo. */
  distanceAt(x: number, y: number): number {
    const cell = this.t.cellIndex(x, y);
    return cell < 0 || this.dist[cell] >= UNREACHABLE ? Infinity : (this.dist[cell] / STRAIGHT) * CELL;
  }

  /** Dijkstra con cubetas: los costos son enteros pequeños, no hace falta ordenar. */
  private compute(targets: readonly number[]): void {
    const { dist, next, goal, ways, weight, most } = this;
    const { cols, marks } = this.t;
    if (nodeCell.length < dist.length * 9) {
      nodeCell = new Int32Array(dist.length * 9);
      nodeNext = new Int32Array(dist.length * 9);
    }
    const [cells, links, first] = [nodeCell, nodeNext, heads];
    dist.fill(UNREACHABLE);
    next.fill(-1);
    goal.fill(-1);
    first.fill(-1);
    let nodes = 0;
    targets.forEach((cell, i) => {
      // Dos en la misma casilla: basta con el primero.
      if (cell < 0 || dist[cell] === 0) return;
      dist[cell] = 0;
      goal[cell] = i;
      cells[nodes] = cell;
      links[nodes] = first[0];
      first[0] = nodes++;
    });
    let pending = nodes;

    for (let cost = 0; pending > 0 && cost <= most; cost++) {
      const bucket = cost & (BUCKETS - 1);
      let node = first[bucket];
      first[bucket] = -1;
      while (node >= 0) {
        const cell = cells[node];
        node = links[node];
        pending--;
        // Ningún paso pesa tanto como para dar la vuelta a las cubetas: todo lo de esta cuesta lo mismo. Si ya se llegó por menos, sobra.
        if (dist[cell] !== cost) continue;

        // Quien viene hacia esta casilla paga por lo que haya en ella.
        const penalty = cost === 0 ? 0 : weight[marks[cell]];
        const bits = ways[cell];
        const from = goal[cell];
        const straight = cost + STRAIGHT + penalty;
        for (let k = 0; k < 4; k++) {
          if ((bits & (1 << k)) === 0) continue;
          const n = cell + (k === 0 ? 1 : k === 1 ? -1 : k === 2 ? cols : -cols);
          if (straight >= dist[n]) continue;
          dist[n] = straight;
          next[n] = cell;
          goal[n] = from;
          const slot = straight & (BUCKETS - 1);
          cells[nodes] = n;
          links[nodes] = first[slot];
          first[slot] = nodes++;
          pending++;
        }
        // En diagonal no se atraviesan obstáculos ni se pasa entre dos.
        if (penalty > 0 || (bits & 0xf0) === 0) continue;
        const diagonal = cost + DIAGONAL;
        for (let k = 4; k < 8; k++) {
          if ((bits & (1 << k)) === 0) continue;
          const side = k < 6 ? 1 : -1;
          const down = (k & 1) === 0 ? cols : -cols;
          const n = cell + side + down;
          if (diagonal >= dist[n] || marks[cell + side] !== 0 || marks[cell + down] !== 0) continue;
          dist[n] = diagonal;
          next[n] = cell;
          goal[n] = from;
          const slot = diagonal & (BUCKETS - 1);
          cells[nodes] = n;
          links[nodes] = first[slot];
          first[slot] = nodes++;
          pending++;
        }
      }
    }
  }
}

/** Casillas que un desvío corto mira a cada lado, como mucho. */
const NEARBY = 8;

/**
 * Por dónde ir hasta un punto cercano cuando hay algo en medio: la casilla más lejana del camino a la que se llega en
 * línea recta. Solo busca alrededor; si no hay por dónde pasar, devuelve null.
 */
export function detour(t: Terrain, from: { x: number; y: number }, to: { x: number; y: number }, r: number): { x: number; y: number } | null {
  const start = t.cellIndex(from.x, from.y);
  const goal = t.cellIndex(to.x, to.y);
  if (start < 0 || goal < 0) return null;
  const open = (cx: number, cy: number): boolean => t.tile(cx, cy) === Tile.Floor && !t.obstacleAt(cx, cy);
  const [sx, sy] = [start % t.cols, Math.floor(start / t.cols)];
  // Se busca desde la meta: así cada casilla ya sabe cuál es la siguiente.
  const next = new Map([[goal, -1]]);
  for (const cell of next.keys()) {
    if (cell === start) break;
    const [cx, cy] = [cell % t.cols, Math.floor(cell / t.cols)];
    for (let k = 0; k < 8; k++) {
      const [nx, ny] = [cx + NX[k], cy + NY[k]];
      if (Math.max(Math.abs(nx - sx), Math.abs(ny - sy)) > NEARBY || next.has(ny * t.cols + nx)) continue;
      // En diagonal no se cuela entre dos esquinas. La casilla de salida vale aunque la ocupe algo.
      const clear = (nx === sx && ny === sy) || open(nx, ny);
      if (clear && (k < 4 || (open(nx, cy) && open(cx, ny)))) next.set(ny * t.cols + nx, cell);
    }
  }
  let best: { x: number; y: number } | null = null;
  for (let cell = next.get(start) ?? -1; cell >= 0; cell = next.get(cell)!) {
    const at = t.centerOf(cell);
    if (best && !hasClearWalk(t, from.x, from.y, at.x, at.y, r)) break;
    best = at;
  }
  return best;
}
