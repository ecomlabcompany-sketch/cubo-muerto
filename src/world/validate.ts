/** Comprobaciones que debe pasar todo mapa. Las usan las pruebas y el modo depuración. */
import { type GameMap, Tile, tileAt } from './map';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Devuelve la lista de problemas; vacía si el mapa es válido. */
export function validateMap(map: GameMap): string[] {
  const problems: string[] = [];
  const at = (cx: number, cy: number): Tile => tileAt(map, cx, cy);
  const where = (cx: number, cy: number): string => `fila ${cy + 1}, columna ${cx + 1}`;

  if (map.spawns.length !== 2) problems.push(`tiene ${map.spawns.length} apariciones de jugador (deben ser 2)`);
  if (map.gates.length < 2) problems.push(`tiene ${map.gates.length} entradas de enemigos (mínimo 2)`);
  if (map.crates.length < 2) problems.push(`tiene ${map.crates.length} cajas (mínimo 2)`);

  // Bordes cerrados: el suelo nunca toca el exterior, ni siquiera en diagonal.
  for (let cy = 0; cy < map.rows; cy++) {
    for (let cx = 0; cx < map.cols; cx++) {
      if (at(cx, cy) !== Tile.Floor) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (at(cx + dx, cy + dy) === Tile.Outside) {
            problems.push(`borde abierto en ${where(cx, cy)}`);
            dx = dy = 2;
          }
        }
      }
    }
  }

  for (const gate of map.gates) {
    if (gate.inX === 0 && gate.inY === 0) {
      problems.push(`la entrada en ${where(gate.cx, gate.cy)} no conecta el exterior con el suelo`);
    }
  }

  // Todas las zonas conectadas: los barriles cuentan como obstáculo para llegar a lo importante. Los autos, siempre.
  const parked = new Set(map.cars.flatMap((c) => c.cells.map((s) => s.cy * map.cols + s.cx)));
  const start = map.spawns[0];
  if (start) {
    const open = flood(map, start.cx, start.cy, false);
    for (let i = 0; i < map.tiles.length; i++) {
      if (map.tiles[i] === Tile.Floor && !open[i] && !parked.has(i)) {
        problems.push(`zona aislada en ${where(i % map.cols, Math.floor(i / map.cols))}`);
        break;
      }
    }
    const strict = flood(map, start.cx, start.cy, true);
    const reach = (label: string, spots: readonly { cx: number; cy: number }[]): void => {
      for (const s of spots) {
        if (!strict[s.cy * map.cols + s.cx]) problems.push(`${label} inalcanzable en ${where(s.cx, s.cy)}`);
      }
    };
    reach('jugador', map.spawns);
    reach('caja', map.crates);
    reach('entrada', map.gates.map((g) => ({ cx: g.cx + g.inX, cy: g.cy + g.inY })));
  }
  return problems;
}

function flood(map: GameMap, cx: number, cy: number, barrelsBlock: boolean): Uint8Array {
  const seen = new Uint8Array(map.tiles.length);
  const blocked = new Set([...(barrelsBlock ? map.barrels : []), ...map.cars.flatMap((c) => c.cells)].map((s) => s.cy * map.cols + s.cx));
  const stack = [cy * map.cols + cx];
  seen[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % map.cols;
    const y = (i - x) / map.cols;
    for (const [dx, dy] of SIDES) {
      const n = (y + dy) * map.cols + x + dx;
      if (tileAt(map, x + dx, y + dy) !== Tile.Floor || seen[n] || blocked.has(n)) continue;
      seen[n] = 1;
      stack.push(n);
    }
  }
  return seen;
}
