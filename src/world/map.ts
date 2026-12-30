/**
 * Lectura de los mapas de texto.
 *
 * Leyenda única:
 *   #  muro              .  suelo
 *   o  barril            +  caja
 *   1  jugador 1         2  jugador 2
 *   E  entrada de enemigos (en el borde)
 *   (espacio)  exterior del mapa
 *
 * El tema «ciudad» añade:
 *   .  calle      =  paso peatonal      ,  acera      ;  plaza      _  patio      :  pasto
 *   Autos: dos casillas seguidas. Una letra (ver CARS) y, delante de ella, hacia dónde miran: < > ^ v
 *   Mayúsculas: construcciones (ver STRUCTURES). Las letras iguales que se tocan forman una sola.
 *   '  césped de cancha      *  adoquín
 *
 * Después del plano puede venir otra línea «---» con barrios y piezas sueltas, una por renglón: ver pieces.ts. Y refugios: ver refuges.ts.
 */
import { CELL } from '../config/balance';
import { type Bloom, infoOf, occupies, type Piece, readPieces, type Zone } from './pieces';
import { type Refuge, shelter } from './refuges';

export const enum Tile {
  Outside = 0,
  Floor = 1,
  Wall = 2,
  Gate = 3,
}

/** De qué está hecho el suelo. Solo cambia el dibujo; fuera de la ciudad todo es Street. */
export const enum Floor {
  Street = 0,
  Crossing = 1,
  Walk = 2,
  Plaza = 3,
  Yard = 4,
  Grass = 5,
  /** Césped de una cancha, con sus líneas. */
  Pitch = 6,
  Cobble = 7,
}

export type ThemeId = 'verde' | 'azul' | 'carbon' | 'ciruela' | 'ciudad';

const FLOORS: Readonly<Record<string, Floor>> = {
  '.': Floor.Street, '=': Floor.Crossing, ',': Floor.Walk, ';': Floor.Plaza, _: Floor.Yard, ':': Floor.Grass,
  "'": Floor.Pitch, '*': Floor.Cobble,
};

/** Construcciones de la ciudad. Algunas tienen dos letras para poder pegar dos sin que se unan. */
export const STRUCTURES = {
  A: 'edificio', B: 'edificio', C: 'casa', D: 'casa', T: 'tienda', S: 'tienda',
  H: 'hospital', P: 'comisaria', M: 'mercado', G: 'taller',
  K: 'contenedor', L: 'contenedor', Y: 'carpa', W: 'camion', U: 'bus', V: 'torre',
  J: 'barrera', X: 'sacos', N: 'basura', R: 'arbol', F: 'monumento', I: 'semaforo',
} as const;
export type StructureKind = (typeof STRUCTURES)[keyof typeof STRUCTURES];

export interface Structure {
  kind: StructureKind;
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Árbol florido: de qué color. Lo dice un renglón «florece» de la segunda sección. */
  bloom?: Bloom;
}

/** Autos de la ciudad. El quemado ya estalló: solo estorba. */
const CARS = { a: 'auto', t: 'taxi', p: 'patrulla', m: 'ambulancia', q: 'quemado' } as const;
/** El surtidor y el tanque de una gasolinera se portan como autos: humean, arden y estallan. Ver GAS en balance.ts. */
export type CarKind = (typeof CARS)[keyof typeof CARS] | 'surtidor' | 'tanque';
/** Símbolo del frente de un auto: hacia dónde mira, en octavos de vuelta, y dónde está su otra mitad. */
const NOSES: Readonly<Record<string, readonly [dir: number, dx: number, dy: number]>> = {
  '>': [0, -1, 0], v: [2, 0, -1], '<': [4, 1, 0], '^': [6, 0, 1],
};

export interface CarSpot {
  kind: CarKind;
  /** Hacia dónde mira, en octavos de vuelta: 0 derecha, 2 abajo, 4 izquierda y 6 arriba. Puede quedar un poco torcido. */
  dir: number;
  /** Las casillas que ocupa: un auto, dos, y primero la de atrás. */
  cells: readonly Spot[];
  /** Color y carrocería. Si falta, los decide su lugar. */
  look?: number;
}

export interface Spot {
  cx: number;
  cy: number;
  /** Centro de la casilla en unidades de mundo. */
  x: number;
  y: number;
}

export interface Gate extends Spot {
  /** Dirección hacia el interior del mapa. */
  inX: number;
  inY: number;
}

export interface GameMap {
  id: string;
  name: string;
  theme: ThemeId;
  cols: number;
  rows: number;
  width: number;
  height: number;
  tiles: Uint8Array;
  /** Apariciones de los jugadores 1 y 2. */
  spawns: Spot[];
  gates: Gate[];
  crates: Spot[];
  barrels: Spot[];
  /** Material del suelo en cada casilla, también debajo de lo que hay encima. */
  floors: Uint8Array;
  structures: Structure[];
  cars: CarSpot[];
  /** Muestra el minimapa durante la partida. */
  minimap: boolean;
  /** En Duelo, lo más lejos del rival que se puede reaparecer, en casillas de recorrido. */
  duelReach: number;
  /** Barrios y piezas sueltas de la segunda sección del archivo. Los mapas sin ella los traen vacíos. */
  zones: readonly Zone[];
  pieces: readonly Piece[];
  /** Con `estilo: real` en el encabezado, la ciudad se dibuja con materiales y daños de verdad. */
  real: boolean;
  /** Lo que una ciudad realista puede pedir distinto: la altura de su muro y desde cuántas casillas de ancho lleva doble línea una calle. */
  wallRise: number | null;
  doubleLine: number | null;
  /** Con `variedad: n`, las cosas pequeñas tienen muchos más dibujos. `n` los reparte: se elige para que dos vecinas no se repitan. */
  variety: number;
  /**
   * Con `carga: completa`, el suelo de toda la ciudad se pinta una sola vez, desde los menús o en los primeros segundos, y queda guardado
   * comprimido: volver a verlo ya no cuesta. Es para ciudades que no sean enormes.
   */
  loadsAll: boolean;
  /** Con `adelanto: n`, cuántas casillas se adelanta el dibujo de la ciudad a lo que se ve. Menos es menos memoria; 0 deja lo normal. */
  ahead: number;
  /** Refugios que ya están levantados. El mapa que se lee del archivo no trae ninguno. */
  refuges: readonly Refuge[];
  /** El mismo mapa con sus refugios y su propio inicio, para jugar contra zombies. null si no tiene. */
  sheltered: GameMap | null;
}

const THEMES: readonly ThemeId[] = ['verde', 'azul', 'carbon', 'ciruela', 'ciudad'];

/** Suelo que aún no se conoce: el de debajo de una construcción, un auto, una caja… */
const UNKNOWN = 255;

export const spotAt = (cx: number, cy: number): Spot => ({
  cx, cy, x: (cx + 0.5) * CELL, y: (cy + 0.5) * CELL,
});

/** Convierte el texto de un mapa en datos. Lanza un error claro si algo está mal escrito. */
export function parseMap(id: string, source: string): GameMap {
  const lines = source.replace(/\r/g, '').split('\n');
  const divider = lines.findIndex((l) => l.trim() === '---');
  if (divider < 0) throw new Error(`Mapa ${id}: falta la línea «---» entre los datos y el plano`);

  const header: Record<string, string> = {};
  for (const line of lines.slice(0, divider)) {
    const colon = line.indexOf(':');
    if (colon > 0) header[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
  }
  if (!header.nombre) throw new Error(`Mapa ${id}: falta «nombre:»`);
  const theme = (header.tema ?? 'verde') as ThemeId;
  if (!THEMES.includes(theme)) throw new Error(`Mapa ${id}: tema desconocido «${theme}»`);

  const below = lines.slice(divider + 1);
  const second = below.findIndex((l) => l.trim() === '---');
  const { zones, pieces, refuges, start, blooms } = second < 0 ? { zones: [], pieces: [], refuges: [], start: [], blooms: [] } : readPieces(id, below.slice(second + 1), divider + second + 3);
  const grid = (second < 0 ? below : below.slice(0, second)).map((l) => l.trimEnd());
  while (grid.length && grid[grid.length - 1] === '') grid.pop();
  const rows = grid.length;
  const cols = Math.max(0, ...grid.map((l) => l.length));
  const tiles = new Uint8Array(cols * rows);
  const crates: Spot[] = [];
  const barrels: Spot[] = [];
  const gates: Gate[] = [];
  const cars: CarSpot[] = [];
  const city = theme === 'ciudad';
  /** Letra de cada casilla construida, y suelo de cada una; UNKNOWN si hay que deducirlo de las vecinas. */
  const built = new Array<string>(cols * rows).fill('');
  const floors = new Uint8Array(cols * rows).fill(city ? UNKNOWN : Floor.Street);
  const charAt = (cx: number, cy: number): string => grid[cy]?.[cx] ?? ' ';
  let first: Spot | null = null;
  let partner: Spot | null = null;

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const char = charAt(cx, cy);
      const spot = spotAt(cx, cy);
      let tile = Tile.Floor;
      if (city && char in FLOORS) {
        tiles[cy * cols + cx] = tile;
        floors[cy * cols + cx] = FLOORS[char];
        continue;
      }
      if (city && char in STRUCTURES) {
        tiles[cy * cols + cx] = Tile.Wall;
        built[cy * cols + cx] = char;
        continue;
      }
      if (city && char in CARS) {
        const nosed = Object.entries(NOSES).some(([nose, [, dx, dy]]) => charAt(cx - dx, cy - dy) === nose);
        if (!nosed) throw new Error(`Mapa ${id}: al auto «${char}» de la fila ${cy + 1}, columna ${cx + 1}, le falta el frente (< > ^ v)`);
        tiles[cy * cols + cx] = tile;
        continue;
      }
      if (city && char in NOSES) {
        const [dir, dx, dy] = NOSES[char];
        const kind = CARS[charAt(cx + dx, cy + dy) as keyof typeof CARS];
        if (!kind) throw new Error(`Mapa ${id}: el frente «${char}» de la fila ${cy + 1}, columna ${cx + 1}, no tiene auto detrás`);
        cars.push({ kind, dir, cells: [spotAt(cx + dx, cy + dy), spot] });
        tiles[cy * cols + cx] = tile;
        continue;
      }
      switch (char) {
        case ' ': tile = Tile.Outside; break;
        case '#': tile = Tile.Wall; break;
        case '.': break;
        case 'o': barrels.push(spot); break;
        case '+': crates.push(spot); break;
        case '1': first = spot; break;
        case '2': partner = spot; break;
        case 'E':
          tile = Tile.Gate;
          gates.push({ ...spot, inX: 0, inY: 0 });
          break;
        default:
          throw new Error(`Mapa ${id}: símbolo desconocido «${char}» en la fila ${cy + 1}, columna ${cx + 1}`);
      }
      tiles[cy * cols + cx] = tile;
    }
  }

  const map: GameMap = {
    id, name: header.nombre, theme, cols, rows,
    width: cols * CELL, height: rows * CELL,
    tiles, gates, crates, barrels, floors, cars,
    structures: collectStructures(built, cols, rows),
    minimap: /^s[ií]$/i.test(header.minimapa ?? ''),
    real: header.estilo === 'real',
    wallRise: Number(header.muro) || null,
    doubleLine: Number(header['doble línea']) || null,
    variety: Number(header.variedad) || 0,
    loadsAll: header.carga === 'completa',
    ahead: Number(header.adelanto) || 0,
    duelReach: Number(header.duelo) || Infinity,
    spawns: [first, partner].filter((s): s is Spot => s !== null),
    zones, pieces, refuges: [], sheltered: null,
  };
  if (city) fillFloors(map);
  for (const { cx, cy, color, line } of blooms) {
    const tree = map.structures.find((s) => s.kind === 'arbol' && cx >= s.cx && cx < s.cx + s.w && cy >= s.cy && cy < s.cy + s.h);
    if (!tree) throw new Error(`Mapa ${id}, línea ${line}: no hay ningún árbol en ${cx},${cy}`);
    tree.bloom = color;
  }
  const clashes = pieces.flatMap((p) => settle(map, cars, p) ?? []);
  if (clashes.length > 0) throw new Error(`Mapa ${id}:\n  ${clashes.join('\n  ')}`);
  // En una ciudad con barrios, el color de cada auto sale de su lugar bien revuelto: dos vecinos rara vez coinciden.
  if (zones.length > 0) {
    for (const c of cars) {
      const h = Math.imul(c.cells[0].cx + 17, 2654435761) ^ Math.imul(c.cells[0].cy + 5, 1597334677) ^ Math.imul(map.variety, 2246822519);
      c.look ??= ((h ^ (h >>> 13)) >>> 0) % 9973;
    }
  }
  for (const gate of gates) orientGate(map, gate);
  if (refuges.length > 0) map.sheltered = shelter(map, refuges, start);
  return map;
}

export function tileAt(map: GameMap, cx: number, cy: number): Tile {
  if (cx < 0 || cy < 0 || cx >= map.cols || cy >= map.rows) return Tile.Outside;
  return map.tiles[cy * map.cols + cx];
}

/** Una entrada mira hacia dentro: tiene suelo delante y exterior detrás. */
function orientGate(map: GameMap, gate: Gate): void {
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    if (
      tileAt(map, gate.cx + dx, gate.cy + dy) === Tile.Floor &&
      tileAt(map, gate.cx - dx, gate.cy - dy) === Tile.Outside
    ) {
      gate.inX = dx;
      gate.inY = dy;
      return;
    }
  }
}

/** Agrupa las casillas construidas en rectángulos de la misma letra. */
function collectStructures(built: readonly string[], cols: number, rows: number): Structure[] {
  const list: Structure[] = [];
  const taken = new Uint8Array(built.length);
  const free = (cx: number, cy: number, letter: string): boolean =>
    cx < cols && cy < rows && built[cy * cols + cx] === letter && !taken[cy * cols + cx];
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const letter = built[cy * cols + cx];
      if (!letter || taken[cy * cols + cx]) continue;
      const kind = STRUCTURES[letter as keyof typeof STRUCTURES];
      let w = 1;
      let h = 1;
      if (kind === 'arbol') {
        // Cuatro árboles en cuadro son uno grande; los demás van sueltos.
        if (free(cx + 1, cy, letter) && free(cx, cy + 1, letter) && free(cx + 1, cy + 1, letter)) w = h = 2;
      } else if (kind !== 'semaforo') {
        const rowFree = (y: number): boolean => {
          for (let x = cx; x < cx + w; x++) if (!free(x, y, letter)) return false;
          return true;
        };
        while (free(cx + w, cy, letter)) w++;
        while (rowFree(cy + h)) h++;
      }
      for (let y = cy; y < cy + h; y++) for (let x = cx; x < cx + w; x++) taken[y * cols + x] = 1;
      list.push({ kind, cx, cy, w, h });
    }
  }
  return list;
}

/** Pone una pieza sobre el plano: lo que ocupa se vuelve sólido y los vehículos se estacionan. Si algo se encima, devuelve el aviso. */
function settle(map: GameMap, cars: CarSpot[], p: Piece): string | null {
  const info = infoOf(p.kind);
  if (info.flat) return null;
  const clash = (cx: number, cy: number, why: string): string => `la pieza «${p.kind}» de la línea ${p.line} ${why} en ${cx},${cy}`;
  const cells: Spot[] = [];
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (!occupies(p, x, y)) continue;
      const [cx, cy] = [p.cx + x, p.cy + y];
      const tile = tileAt(map, cx, cy);
      const here = (s: Spot): boolean => s.cx === cx && s.cy === cy;
      if (tile !== Tile.Floor) return clash(cx, cy, tile === Tile.Wall ? 'choca con otra construcción' : 'cae fuera del suelo');
      if (map.crates.some(here) || map.barrels.some(here) || map.spawns.some(here)) return clash(cx, cy, 'tapa una caja, un barril o una aparición');
      if (cars.some((c) => c.cells.some(here))) return clash(cx, cy, 'tapa un auto');
      cells.push(spotAt(cx, cy));
      if (!info.car) map.tiles[cy * map.cols + cx] = Tile.Wall;
    }
  }
  if (!info.car) return null;
  // Sin decirlo, un vehículo a lo ancho mira a la derecha y uno a lo largo, hacia abajo.
  const dir = FACING[p.o.mira] ?? (p.w > p.h ? 0 : 2);
  if (dir >= 4) cells.reverse();
  cars.push({
    kind: info.car, dir: (dir + Number(p.o.giro ?? 0) / 45 + 8) % 8, cells, look: p.o.n === undefined ? undefined : Number(p.o.n),
  });
  return null;
}

/** Hacia dónde mira un vehículo de la segunda sección, en octavos de vuelta. */
const FACING: Readonly<Record<string, number>> = { derecha: 0, abajo: 2, izquierda: 4, arriba: 6 };

/** Los autos están sobre calle o patio si los tienen al lado; lo demás, sobre el suelo que más lo rodea. */
const UNDER_CAR: readonly Floor[] = [Floor.Street, Floor.Yard, Floor.Plaza, Floor.Cobble, Floor.Pitch, Floor.Grass, Floor.Walk];

/** El que más se repite. */
function most(floors: readonly Floor[]): Floor {
  const votes = (f: Floor): number => floors.filter((n) => n === f).length;
  return floors.reduce((best, f) => (votes(f) > votes(best) ? f : best));
}

/** Completa el suelo que no se ve en el texto: cada casilla toma el de sus vecinas, de las orillas hacia dentro. */
function fillFloors(map: GameMap): void {
  const { cols, rows, floors } = map;
  const around = (cx: number, cy: number): Floor[] => {
    const found: Floor[] = [];
    for (let y = Math.max(0, cy - 1); y <= Math.min(rows - 1, cy + 1); y++) {
      for (let x = Math.max(0, cx - 1); x <= Math.min(cols - 1, cx + 1); x++) {
        const f = floors[y * cols + x];
        // Las de los lados pesan el doble que las de las esquinas.
        if (f !== UNKNOWN) found.push(...(x === cx || y === cy ? [f, f] : [f]));
      }
    }
    return found;
  };
  // Cada construcción va entera sobre el suelo que más la rodea: un camión no deforma la acera de al lado.
  for (const { cx, cy, w, h } of map.structures) {
    const edge: Floor[] = [];
    const look = (x: number, y: number): void => {
      const f = x < 0 || y < 0 || x >= cols || y >= rows ? UNKNOWN : floors[y * cols + x];
      if (f !== UNKNOWN && f !== Floor.Crossing) edge.push(f);
    };
    for (let x = cx; x < cx + w; x++) {
      look(x, cy - 1);
      look(x, cy + h);
    }
    for (let y = cy; y < cy + h; y++) {
      look(cx - 1, y);
      look(cx + w, y);
    }
    if (edge.length === 0) continue;
    const floor = most(edge);
    for (let y = cy; y < cy + h; y++) floors.fill(floor, y * cols + cx, y * cols + cx + w);
  }
  for (const { cells } of map.cars) {
    const near = cells.flatMap((c) => around(c.cx, c.cy));
    const floor = UNDER_CAR.find((f) => near.includes(f)) ?? Floor.Street;
    for (const c of cells) floors[c.cy * cols + c.cx] = floor;
  }
  for (;;) {
    const found: [cell: number, floor: Floor][] = [];
    for (let i = 0; i < floors.length; i++) {
      if (floors[i] !== UNKNOWN) continue;
      const near = around(i % cols, Math.floor(i / cols)).filter((f) => f !== Floor.Crossing);
      if (near.length === 0) continue;
      found.push([i, most(near)]);
    }
    if (found.length === 0) break;
    for (const [cell, floor] of found) floors[cell] = floor;
  }
  for (let i = 0; i < floors.length; i++) if (floors[i] === UNKNOWN) floors[i] = Floor.Street;
}
