/**
 * Segunda sección del archivo de un mapa: los barrios y las piezas sueltas, una por renglón. Mover, agrandar o quitar
 * algo es editar su línea, y el aspecto de cada pieza sale solo de sus propios datos: tocar una no cambia las demás.
 *
 *   // un comentario
 *   barrio B2 "Plaza principal" suelo=colonial 53,53 46x33
 *   nombre  columna,fila  ancho×alto  dato=valor  otro="con espacios"
 *   refugio armas 9,2 8x7      ver refuges.ts, igual que `inicio`
 *   florece amarillo 8,2 ; 64,9      árboles de letra que están en flor
 *
 * Las columnas y las filas se cuentan desde 0, en la esquina de arriba a la izquierda.
 */
import type { CarKind } from './map';
import { REFUGE_KINDS, type RefugePlan } from './refuges';

export interface Piece {
  kind: PieceKind;
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Datos propios: color, letrero, número de pisos… */
  o: Readonly<Record<string, string>>;
  /** Renglón del archivo, para los avisos. */
  line: number;
}

export interface Zone {
  code: string;
  name: string;
  /** Materiales de su suelo: ver render/villa/pavement.ts. */
  tone: string;
  rects: readonly { cx: number; cy: number; w: number; h: number }[];
}

/** Colores de los guayacanes. */
export const BLOOMS = ['amarillo', 'rosa'] as const;
export type Bloom = (typeof BLOOMS)[number];
export interface BloomSpot { cx: number; cy: number; color: Bloom; line: number }

export interface PieceInfo {
  /** Medida cuando el renglón no la dice. */
  size: readonly [w: number, h: number];
  /** Casillas que ocupa, por filas: «#» es sólida. Si falta, las ocupa todas. */
  mask?: readonly string[];
  /** Pintada en el suelo: no estorba. */
  flat?: boolean;
  /** Vehículo o depósito que estalla. */
  car?: CarKind;
}

const solid = (w: number, h: number): PieceInfo => ({ size: [w, h] });
const flat = (w: number, h: number): PieceInfo => ({ size: [w, h], flat: true });
const car = (kind: CarKind, w = 2, h = 1): PieceInfo => ({ size: [w, h], car: kind });
const cutout = (...mask: string[]): PieceInfo => ({ size: [mask[0].length, mask.length], mask });

/** Catálogo: todo lo que puede ir en la segunda sección. Su dibujo está en render/villa/catalog.ts. */
export const PIECES = {
  // Edificios.
  vecindad: solid(10, 5), apartamentos: solid(10, 7), comercio: solid(8, 8), casas: solid(6, 5), galpon: solid(20, 9), hospital: solid(27, 11), alcaldia: solid(10, 8), policia: solid(9, 9),
  gasolinera: solid(9, 5), invernadero: solid(5, 6), contencion: solid(8, 1),
  iglesia: cutout('...#####...', '..#######..', '..#######..', '..#######..', '..#######..', '..#######..', '###########', '###########', '###########', '###########', '###########', '###########', '###########', '###########'),
  biblioteca: cutout('.##.......', '##########', '##########', '##########', '##########', '...####...', '...####...'),
  quiosco: cutout('.####.', '######', '######', '######', '.####.'), fuente: cutout('..#..', '#####', '#####', '.###.'),
  gradas: solid(20, 4), pilon: solid(1, 3), tribuna: solid(5, 1), arco: solid(1, 3),
  // Lo que dejó el ejército.
  comando: solid(10, 6), antena: cutout('..', '##'), torrecaida: solid(4, 2), contenedor: solid(5, 2), tanqueta: solid(4, 2), convoy: solid(5, 2), alambre: solid(4, 1), trinchera: solid(4, 1), suministros: solid(2, 2),
  planta: solid(2, 1), foco: solid(1, 1), aviso: solid(2, 1),
  helicoptero: cutout('.........', '..#####..', '.#######.', '#######..', '.#####...'), cola: cutout('.....#', '######', '......'), restos: solid(1, 1), tronco: solid(1, 1),
  // Vehículos: los sueltos estorban; los que llevan motor de verdad arden y estallan.
  autobus: solid(5, 2), moto: solid(1, 1), carreta: solid(2, 1), carrito: solid(1, 1),
  auto: car('auto'), taxi: car('taxi'), quemado: car('quemado'), surtidor: car('surtidor', 1, 1), tanque: car('tanque', 2, 2),
  // Enseres, barricadas y fuego.
  barricada: solid(4, 2), incendio: solid(1, 1), escombros: solid(2, 2), puesto: solid(3, 2), desarmado: solid(3, 2), costales: solid(2, 1), totem: solid(1, 1), bidones: solid(1, 1), cajas: solid(2, 2),
  maletas: solid(2, 1), colchon: solid(2, 1), sofa: solid(2, 1), nevera: solid(1, 1), mesa: solid(2, 1), silla: solid(1, 1), camilla: solid(2, 1), suero: solid(1, 1), catres: solid(4, 2),
  // Plantas.
  guayacan: solid(1, 1), ceiba: solid(3, 3), seto: solid(3, 1), jardinera: solid(3, 1),
  // Pintado o tirado en el suelo.
  cancha: flat(24, 11), umbral: flat(4, 1), helipuerto: flat(8, 6), puestos: flat(10, 2), escalera: flat(3, 6), combate: flat(5, 3), hollin: flat(4, 3), frenada: flat(6, 2), papeles: flat(5, 4),
  compras: flat(4, 3), surco: flat(8, 3), aspa: flat(6, 2), cascotes: flat(4, 2), pintada: flat(6, 2),
} satisfies Record<string, PieceInfo>;

export type PieceKind = keyof typeof PIECES;

export const infoOf = (kind: PieceKind): PieceInfo => PIECES[kind];

/** Vehículo muy atravesado: la esquina de abajo que no alcanza a pisar queda libre. La de arriba la tapa su altura. */
function clearOf({ w, h, o }: Piece, x: number, y: number): boolean {
  const turn = (Number(o.giro ?? 0) * Math.PI) / 180;
  return (y + 0.5 - h / 2) * Math.cos(turn) - (x + 0.5 - w / 2) * Math.sin(turn) > 1.1;
}

/** ¿Está ocupada la casilla (x, y) de una pieza, contada desde su esquina? */
export function occupies(p: Piece, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= p.w || y >= p.h) return false;
  const { mask } = infoOf(p.kind);
  if (mask) return mask[Math.floor(((y + 0.5) * mask.length) / p.h)][Math.floor(((x + 0.5) * mask[0].length) / p.w)] === '#';
  if (p.kind === 'autobus' || p.kind === 'tanqueta' || p.kind === 'convoy') return !clearOf(p, x, y);
  return true;
}

const NUMBERS = /^(\d+),(\d+)$/;
const SIZE = /^(\d+)x(\d+)$/;

/** Lee la segunda sección. Lanza un error claro si algo está mal escrito. */
export function readPieces(id: string, lines: readonly string[], first: number): { zones: Zone[]; pieces: Piece[]; refuges: RefugePlan[]; start: { cx: number; cy: number }[]; blooms: BloomSpot[] } {
  const zones: Zone[] = [];
  const pieces: Piece[] = [];
  const refuges: RefugePlan[] = [];
  const blooms: BloomSpot[] = [];
  let start: { cx: number; cy: number }[] = [];
  lines.forEach((raw, i) => {
    const line = first + i;
    const text = raw.replace(/(^|\s)\/\/.*$/, '').trim();
    if (!text) return;
    const fail = (why: string): never => {
      throw new Error(`Mapa ${id}, línea ${line}: ${why} en «${text}»`);
    };
    const o: Record<string, string> = {};
    const rest = text.replace(/([\wñáéíóú]+)=("[^"]*"|\S+)/g, (_all, key: string, value: string) => {
      o[key] = value.replace(/^"|"$/g, '');
      return '';
    });
    const words = rest.match(/"[^"]*"|\S+/g) ?? [];
    const name = words.shift() ?? '';
    const rects: { cx: number; cy: number; w: number; h: number }[] = [];
    const others: string[] = [];
    for (const word of words) {
      const at = NUMBERS.exec(word);
      const size = SIZE.exec(word);
      if (at) rects.push({ cx: Number(at[1]), cy: Number(at[2]), w: 0, h: 0 });
      else if (size && rects.length > 0) Object.assign(rects[rects.length - 1], { w: Number(size[1]), h: Number(size[2]) });
      else if (word !== ';') others.push(word);
    }
    if (name === 'barrio') {
      if (others.length !== 2 || rects.length === 0 || rects.some((r) => r.w === 0)) fail('un barrio lleva código, "nombre" y sus rectángulos');
      zones.push({ code: others[0], name: others[1].replace(/"/g, ''), tone: o.suelo ?? '', rects });
      return;
    }
    if (name === 'refugio') {
      const kind = REFUGE_KINDS.find((k) => k === others[0]);
      if (!kind || others.length !== 1 || rects.length !== 1 || rects[0].w < 6 || rects[0].h < 5) return fail(`un refugio lleva qué guarda (${REFUGE_KINDS.join(', ')}), su esquina y su tamaño, de 6x5 en adelante`);
      refuges.push({ kind, ...rects[0], line });
      return;
    }
    if (name === 'inicio') {
      if (rects.length !== 2 || others.length > 0) fail('el inicio lleva el lugar de los dos jugadores');
      start = rects.map(({ cx, cy }) => ({ cx, cy }));
      return;
    }
    if (name === 'florece') {
      const color = BLOOMS.find((b) => b === others[0]);
      if (!color || others.length !== 1 || rects.length === 0) return fail(`«florece» lleva un color (${BLOOMS.join(', ')}) y las casillas de sus árboles`);
      for (const { cx, cy } of rects) blooms.push({ cx, cy, color, line });
      return;
    }
    if (!(name in PIECES)) fail(`no existe la pieza «${name}»`);
    if (others.length > 0) fail(`sobra «${others[0]}»`);
    if (rects.length === 0) fail('falta el lugar (columna,fila)');
    const kind = name as PieceKind;
    const info = infoOf(kind);
    for (const r of rects) {
      if (r.w === 0) [r.w, r.h] = info.size;
      pieces.push({ kind, ...r, o, line });
    }
  });
  if (refuges.length > 0 && start.length === 0) throw new Error(`Mapa ${id}: con refugios hace falta un renglón «inicio»`);
  return { zones, pieces, refuges, start, blooms };
}
