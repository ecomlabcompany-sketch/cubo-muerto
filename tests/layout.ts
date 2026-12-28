/** Comprobaciones del trazado de una ciudad: ancho de los pasos, callejones con dos salidas, puertas del estadio y cosas tapadas. */
import { artOf, stands } from '../src/render/villa/catalog';
import { type GameMap, Tile, tileAt } from '../src/world/map';
import { occupies } from '../src/world/pieces';

/** Casillas por las que se camina. Los autos estorban siempre; los barriles, solo si se pide. */
export function walkable(map: GameMap, barrels = false): Uint8Array {
  const free = new Uint8Array(map.cols * map.rows);
  for (let y = 0; y < map.rows; y++) for (let x = 0; x < map.cols; x++) if (tileAt(map, x, y) === Tile.Floor) free[y * map.cols + x] = 1;
  for (const c of map.cars) for (const s of c.cells) free[s.cy * map.cols + s.cx] = 0;
  if (barrels) for (const b of map.barrels) free[b.cy * map.cols + b.cx] = 0;
  return free;
}

/**
 * Zonas a las que solo se llega por un paso de una casilla. Se recorren los cuadros libres de 2×2, que es por donde cabe un
 * callejón de verdad: si todos quedan unidos, siempre hay un camino de dos casillas de ancho.
 */
export function narrowPockets(map: GameMap): { cx: number; cy: number; size: number; cells: number[] }[] {
  const { cols, rows } = map;
  const free = walkable(map);
  const wide = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < cols - 1 && y < rows - 1
    && free[y * cols + x] === 1 && free[y * cols + x + 1] === 1 && free[(y + 1) * cols + x] === 1 && free[(y + 1) * cols + x + 1] === 1;
  const seen = new Uint8Array(cols * rows);
  const groups: { cx: number; cy: number; size: number; cells: number[] }[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const [x0, y0] = [i % cols, Math.floor(i / cols)];
    if (seen[i] || !wide(x0, y0)) continue;
    const stack = [i];
    seen[i] = 1;
    const cells: number[] = [];
    while (stack.length) {
      const k = stack.pop()!;
      cells.push(k);
      const [x, y] = [k % cols, Math.floor(k / cols)];
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (!wide(nx, ny) || seen[ny * cols + nx]) continue;
        seen[ny * cols + nx] = 1;
        stack.push(ny * cols + nx);
      }
    }
    groups.push({ cx: x0, cy: y0, size: cells.length, cells });
  }
  return groups.sort((a, b) => b.size - a.size).slice(1);
}

/**
 * Callejones sin salida: un corte recto de hasta cuatro casillas que deja encerrado un trozo más hondo que ancho. Las
 * entradas de zombies no son salida para el jugador: solo se perdonan en una calle de tres casillas o más. El hueco de una U o
 * un rincón no cuentan: se sale por donde se entra sin dar un paso de más.
 */
export function deadEnds(map: GameMap, deep = 4): { cx: number; cy: number; size: number; depth: number; cells: number[] }[] {
  const { cols, rows } = map;
  const free = walkable(map);
  const gates = new Set(map.gates.map((g) => (g.cy + g.inY) * cols + g.cx + g.inX));
  const found: { cx: number; cy: number; size: number; depth: number; cells: number[] }[] = [];
  const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < cols && y < rows && free[y * cols + x] === 1;
  const LIMIT = 150;
  const mark = new Int32Array(cols * rows);
  let turn = 0;
  const explore = (cut: readonly number[], from: number, across: boolean): { cells: number[]; depth: number } | null => {
    turn++;
    for (const c of cut) mark[c] = turn;
    mark[from] = turn;
    let layer = [from];
    const cells = [from];
    // Hondura: cuánto se aleja del corte.
    const line = across ? Math.floor(cut[0] / cols) : cut[0] % cols;
    let depth = 0;
    while (layer.length) {
      const next: number[] = [];
      for (const k of layer) {
        if (cut.length >= 3 && gates.has(k)) return null;
        const [x, y] = [k % cols, Math.floor(k / cols)];
        depth = Math.max(depth, Math.abs((across ? y : x) - line));
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const n = ny * cols + nx;
          if (!open(nx, ny) || mark[n] === turn) continue;
          mark[n] = turn;
          next.push(n);
          cells.push(n);
          if (cells.length > LIMIT) return null;
        }
      }
      layer = next;
    }
    return { cells, depth };
  };
  const seen = new Set<string>();
  const tryCut = (cut: number[], sides: number[][], across: boolean): void => {
    if (cut.length === 0 || cut.length > 4) return;
    for (const side of sides) {
      for (const from of side) {
        const r = explore(cut, from, across);
        if (!r || r.depth < Math.max(deep, cut.length + 1)) continue;
        const key = String(Math.min(...r.cells));
        if (seen.has(key)) continue;
        seen.add(key);
        found.push({ cx: from % cols, cy: Math.floor(from / cols), size: r.cells.length, depth: r.depth, cells: r.cells });
      }
    }
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!open(x, y)) continue;
      if (!open(x - 1, y)) {
        const cut: number[] = [];
        for (let i = x; open(i, y); i++) cut.push(y * cols + i);
        tryCut(cut, [cut.filter((c) => free[c - cols]).map((c) => c - cols), cut.filter((c) => free[c + cols]).map((c) => c + cols)], true);
      }
      if (!open(x, y - 1)) {
        const cut: number[] = [];
        for (let j = y; open(x, j); j++) cut.push(j * cols + x);
        tryCut(cut, [cut.filter((c) => free[c - 1]).map((c) => c - 1), cut.filter((c) => free[c + 1]).map((c) => c + 1)], false);
      }
    }
  }
  return found.sort((a, b) => b.size - a.size);
}

/**
 * Puertas del estadio de tres casillas o más: desde el centro de la cancha se avanza por cuadros libres de 3×3 y se cuenta
 * por cuántos lugares distintos se sale del rectángulo que encierran las gradas.
 */
export function stadiumDoors(map: GameMap): { cx: number; cy: number }[] {
  const { cols, rows } = map;
  const free = walkable(map);
  const stands = map.pieces.filter((p) => p.kind === 'gradas');
  const field = map.pieces.find((p) => p.kind === 'cancha' && (p.o.tipo ?? 'futbol') === 'futbol');
  if (!field || stands.length === 0) return [];
  const [x0, y0] = [Math.min(...stands.map((p) => p.cx)), Math.min(...stands.map((p) => p.cy))];
  const [x1, y1] = [Math.max(...stands.map((p) => p.cx + p.w)) - 1, Math.max(...stands.map((p) => p.cy + p.h)) - 1];
  const fits = (x: number, y: number): boolean => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (x + i < 0 || y + j < 0 || x + i >= cols || y + j >= rows || !free[(y + j) * cols + x + i]) return false;
    return true;
  };
  const inside = (x: number, y: number): boolean => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const seen = new Set<number>();
  const stack: [number, number][] = [];
  for (let y = field.cy; y < field.cy + field.h; y++) for (let x = field.cx; x < field.cx + field.w; x++) if (fits(x, y)) stack.push([x, y]);
  const exits = new Set<number>();
  while (stack.length) {
    const [x, y] = stack.pop()!;
    const k = y * cols + x;
    if (seen.has(k)) continue;
    seen.add(k);
    if (!inside(x, y)) {
      exits.add(k);
      continue;
    }
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (fits(nx, ny)) stack.push([nx, ny]);
  }
  const doors: { cx: number; cy: number }[] = [];
  const done = new Set<number>();
  for (const k of exits) {
    if (done.has(k)) continue;
    doors.push({ cx: k % cols, cy: Math.floor(k / cols) });
    const group = [k];
    done.add(k);
    while (group.length) {
      const c = group.pop()!;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const n = c + j * cols + i;
        if (exits.has(n) && !done.has(n)) {
          done.add(n);
          group.push(n);
        }
      }
    }
  }
  return doors;
}

/** Cajas, barriles y apariciones que quedan escondidos detrás de algo alto: el dibujo tapa casi toda la casilla que tiene al norte. */
export function hidden(map: GameMap): string[] {
  const tall = new Uint8Array(map.cols * map.rows);
  for (const p of map.pieces) {
    if (!stands(p) || artOf(p).rise < 26 || p.w * p.h < 5) continue;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (occupies(p, x, y)) tall[(p.cy + y) * map.cols + p.cx + x] = 1;
  }
  const spots: [string, { cx: number; cy: number }][] = [...map.crates.map((c): [string, typeof c] => ['caja', c]), ...map.barrels.map((c): [string, typeof c] => ['barril', c]), ...map.spawns.map((c): [string, typeof c] => ['aparición', c])];
  return spots.filter(([, { cx, cy }]) => tall[(cy + 1) * map.cols + cx] === 1).map(([name, { cx, cy }]) => `${name} ${cx},${cy}`);
}
