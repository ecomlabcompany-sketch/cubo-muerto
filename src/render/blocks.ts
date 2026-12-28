/**
 * Pequeño motor de bloques: arma figuras con cajas en 3D, las gira hacia cualquier
 * dirección y las proyecta sobre el suelo con falso volumen (la altura sube en pantalla).
 */
import { mix } from './color';
import { visibleFrom } from './scan';
import { smooth, trim, within, wrap } from './shapes';

/** Cuánto sube en pantalla cada unidad de altura. */
export const LIFT = 0.8;

export type Face = 'top' | 'front' | 'back' | 'left' | 'right' | 'bottom';

/** Parche de color sobre una cara. u y v van de 0 a 1, desde la esquina inferior izquierda. */
export interface Patch {
  face: Face;
  u: number;
  v: number;
  w: number;
  h: number;
  color: string;
  /**
   * Cuáles de sus esquinas se pueden redondear, un bit por cada una en el orden de las caras. Si falta, todas. Las que tocan la orilla
   * de la cara nunca se redondean: ahí el dibujo sigue en la cara de al lado.
   */
  soft?: number;
}

/** Cara que se estrecha, respecto a la caja: sus dos medidas (1 es igual) y cuánto se corre, en partes de la segunda. */
export type Taper = readonly [first: number, second: number, shift?: number];

export interface Block {
  /** Centro de la base: x a la derecha de la figura, y hacia delante, z altura. */
  x: number;
  y: number;
  z: number;
  /** Ancho, fondo y alto. */
  w: number;
  d: number;
  h: number;
  color: string;
  top?: string;
  /** Inclinación hacia delante, en radianes, alrededor de (y, z) del pivote. */
  pitch?: number;
  pivotY?: number;
  pivotZ?: number;
  /** Giro propio, en radianes, alrededor del eje vertical que pasa por (0, pivotY). Se aplica después de inclinar. */
  yaw?: number;
  patches?: readonly Patch[];
  /** Adelanta o atrasa el bloque al ordenar por profundidad. */
  bias?: number;
  /** Brilla: no recibe sombra. */
  glow?: boolean;
  /** Caras de delante y de atrás: ancho, alto y cuánto sube su base. Así salen narices y colas en punta. */
  nose?: Taper;
  tail?: Taper;
  /** Caras de arriba y de abajo: ancho, fondo y cuánto se corren hacia delante. */
  roof?: Taper;
  floor?: Taper;
  /** Lugar y giro dentro de una figura mayor, para poner una figura completa sobre otra. */
  at?: { x: number; y: number; z: number; turn: number };
  /** Hueso de una figura articulada al que va pegado: puede girar en cualquier sentido. Se aplica al final. */
  frame?: Frame;
  /** Cuánto se redondean sus esquinas, en proporción a lo normal: 0 las deja en punta. */
  round?: number;
}

export type Vec = readonly [x: number, y: number, z: number];

/** Un lugar con su orientación: dónde queda el origen y hacia dónde apuntan la derecha, el frente y lo alto. */
export interface Frame { o: Vec; x: Vec; y: Vec; z: Vec }

/** Lleva un punto de un marco a la figura. */
export const placed = ({ o, x, y, z }: Frame, a: number, b: number, c: number): [x: number, y: number, z: number] => [
  o[0] + x[0] * a + y[0] * b + z[0] * c, o[1] + x[1] * a + y[1] * b + z[1] * c, o[2] + x[2] * a + y[2] * b + z[2] * c,
];

export interface FigureOptions {
  scale?: number;
  outline?: number;
  /** Caída de espaldas: 0 de pie, 1 en el suelo. */
  fall?: number;
  /** Tiñe toda la figura (impactos). */
  tint?: string;
  tintAmount?: number;
  /** Inclinación de lo que vuela, en radianes: la nariz hacia abajo y el costado derecho hacia abajo. */
  pitch?: number;
  roll?: number;
  /** Altura alrededor de la que se inclina. */
  pivotZ?: number;
  /**
   * Calcula lo cerca que queda de la cámara cada esquina, para que en cada píxel se vea lo que está delante. Hace falta en las
   * figuras articuladas, cuyas piezas se cruzan: ordenarlas de atrás hacia delante no basta. Lo aprovecha `DeepRaster`.
   */
  deep?: boolean;
  /** Píxeles por unidad con que se va a ver: decide en cuántos tramos se dibuja cada curva. */
  dense?: number;
  /** Calcula también la sombra que da en el suelo. */
  cast?: boolean;
}

/** Esquinas por cara: inferior izquierda, inferior derecha, superior derecha, superior izquierda. */
export const FACES: readonly (readonly [Face, number, number, number, number])[] = [
  ['bottom', 2, 3, 1, 0],
  ['back', 0, 1, 5, 4],
  ['left', 2, 0, 4, 6],
  ['right', 1, 3, 7, 5],
  ['front', 3, 2, 6, 7],
  ['top', 4, 5, 7, 6],
];

/** Dirección de la luz: desde arriba a la derecha, así las sombras caen abajo a la izquierda. */
const LIGHT = [0.46, -0.4, 0.79] as const;

/** Una cara o un parche, ya en pantalla: siempre convexo. */
export interface Piece {
  /** Sus esquinas en orden: x, y, x, y… Las redondeadas traen varias. */
  points: number[];
  /** Color sin la luz, y luz de su cara. */
  color: string;
  light: number;
  /** Lo cerca que está de la cámara su cara, si se pidió, y lo que se le adelanta un parche para taparla siempre. */
  deep?: Depth;
  above: number;
}

/** Cercanía de una cara: sus cuatro esquinas en pantalla y cuánto vale en cada una. */
export interface Depth { x: readonly number[]; y: readonly number[]; near: readonly number[] }

/**
 * Franja junto al borde de una cara, donde la luz pasa poco a poco a la de la cara vecina: eso es lo que hace ver suave una arista. Sus
 * cuatro esquinas empiezan por las dos del borde.
 */
export interface Soft {
  points: number[];
  /** Luz en el borde y hacia adentro. */
  edge: number;
  inside: number;
  /** Parte del camino hasta el borde que ya lleva andada donde empieza: antes de ahí, el cambio no alcanza a verse. */
  start: number;
  deep?: Depth;
}

/** Lo que se adelanta un parche a la cara sobre la que va, para que siempre la tape. */
const ABOVE = 0.02;

export interface Solid {
  depth: number;
  /** Su silueta, con las esquinas redondeadas. */
  hull: number[];
  pieces: Piece[];
  softs: Soft[];
  /** Si se pidió: sus ocho esquinas proyectadas en el suelo por la luz, y cuánto se redondean. */
  ground: number[];
  bend: number;
}

/** Rectángulo que ocupa la figura en pantalla, con su contorno incluido. */
export function figureBounds(
  blocks: readonly Block[], angle: number, options: FigureOptions = {},
): { left: number; top: number; right: number; bottom: number } {
  return boundsOf(buildSolids(blocks, 0, 0, angle, options), (options.outline ?? 1.5) * (options.scale ?? 1) + 1);
}

/** Lo que ocupan varios cubos ya proyectados, con un margen alrededor. */
export function boundsOf(solids: readonly Solid[], margin: number): { left: number; top: number; right: number; bottom: number } {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { hull } of solids) {
    for (let i = 0; i < hull.length; i += 2) {
      const [x, y] = [hull[i], hull[i + 1]];
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return { left: left - margin, top: top - margin, right: right + margin, bottom: bottom + margin };
}

/** Lugar de la esquina `i` de un bloque con caras que se estrechan. */
function taperedCorner(b: Block, i: number): [x: number, y: number, z: number] {
  let u = i & 1 ? 0.5 : -0.5;
  let v = i & 2 ? 0.5 : -0.5;
  let s = i & 4 ? 1 : 0;
  const lid = i & 4 ? b.roof : b.floor;
  if (lid) {
    u *= lid[0];
    v = v * lid[1] + (lid[2] ?? 0);
  }
  const end = i & 2 ? b.nose : b.tail;
  if (end) {
    u *= end[0];
    s = (end[2] ?? 0) + s * end[1];
  }
  return [b.x + u * b.w, b.y + v * b.d, b.z + s * b.h];
}

// ───────────────────────────── Esquinas ─────────────────────────────

/**
 * Cuánto se redondea un cubo: qué parte de cada lado, hasta cuántas unidades, y cuántas veces más larga puede ser la curva por un lado
 * que por el otro (así una visera delgada también se ve redonda desde arriba).
 */
export const ROUND = { part: 0.33, most: 4.2, uneven: 2.4 };
/** Lo mismo para los parches sueltos: ojos, dientes, botones y manchas. */
export const SPOT = { part: 0.36, most: 1.3 };
/** Lo que crece cada cubo hacia fuera al pintarlo en un lienzo: tapa las rendijas entre piezas vecinas. */
export const GROW = 0.175;

/** Las esquinas de cada cara, de a cuatro, y qué cara hay al otro lado del borde que va de cada una a la siguiente. */
const RING = FACES.flatMap(([, ...ids]) => ids);
const ACROSS = RING.map((a, i) => {
  const b = RING[i - (i % 4) + ((i + 1) % 4)];
  return FACES.findIndex(([, ...ids], f) => f !== i >> 2 && ids.includes(a) && ids.includes(b));
});

/** Tramos de la curva más larga, y las curvas de las ocho esquinas del cubo que se está calculando. Se reutilizan: hay decenas por figura. */
const MOST = 9;
const BX = new Float64Array(8 * (MOST + 1));
const BY = new Float64Array(8 * (MOST + 1));
/** Si dos caras comparten la esquina: dónde corta la curva la arista que las separa, y cuántos puntos quedan antes. */
const MX = new Float64Array(8);
const MY = new Float64Array(8);
const SPLIT = new Int8Array(8);
/** Lugar de sus esquinas en el mundo y en pantalla. */
const WX = new Float64Array(8);
const WY = new Float64Array(8);
const WZ = new Float64Array(8);
const SX = new Float64Array(8);
const SY = new Float64Array(8);
/** Esquina anterior y siguiente en la silueta. */
const PREV = new Int8Array(8);
const NEXT = new Int8Array(8);
/** ¿Alguna esquina redondeada se lleva más de lo que mide una cara vista casi de canto? Entonces las caras se recortan con la silueta entera. */
let slim = false;
/** Curva de cada esquina de la cara que se está armando: entre qué puntos va y qué parte de cada lado ocupa. */
const CUT = { from: [0, 0, 0, 0], to: [0, 0, 0, 0], u: [0, 0, 0, 0], v: [0, 0, 0, 0] };

/** Tramos con que se dibuja una curva que mide `r` píxeles: los justos para que se vea lisa. */
const stepsFor = (r: number): number => (r < 1.1 ? 1 : r < 2.6 ? 2 : r < 6 ? 3 : r < 13 ? 4 : r < 30 ? 6 : 9);

/** Largo de un trecho. `Math.hypot` cuida casos que aquí no se dan y sale mucho más caro. */
const span = (dx: number, dy: number, dz = 0): number => Math.sqrt(dx * dx + dy * dy + dz * dz);

/** Coloca las ocho esquinas de un bloque en el mundo y en la pantalla. */
function settle(b: Block, ox: number, oy: number, fx: number, fy: number, options: FigureOptions, grow: number): void {
  const { scale = 1, fall = 0, pitch = 0, roll = 0, pivotZ = 0 } = options;
  const tilt = -fall * Math.PI * 0.5;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const cp = b.pitch ? Math.cos(-b.pitch) : 1;
  const sp = b.pitch ? Math.sin(-b.pitch) : 0;
  const py = b.pivotY ?? b.y;
  const pz = b.pivotZ ?? b.z;
  const cy = b.yaw ? Math.cos(b.yaw) : 1;
  const sy = b.yaw ? Math.sin(b.yaw) : 0;
  const ca = b.at ? Math.cos(b.at.turn) : 1;
  const sa = b.at ? Math.sin(b.at.turn) : 0;
  const tapers = b.nose || b.tail || b.roof || b.floor;
  for (let i = 0; i < 8; i++) {
    let x = b.x + (i & 1 ? b.w / 2 : -b.w / 2);
    let y = b.y + (i & 2 ? b.d / 2 : -b.d / 2);
    let z = b.z + (i & 4 ? b.h : 0);
    if (tapers) [x, y, z] = taperedCorner(b, i);
    x += i & 1 ? grow : -grow;
    y += i & 2 ? grow : -grow;
    z += i & 4 ? grow : -grow;
    if (b.pitch) {
      const dy = y - py;
      const dz = z - pz;
      y = py + dy * cp - dz * sp;
      z = pz + dy * sp + dz * cp;
    }
    if (b.yaw) {
      const dy = y - py;
      y = py + x * sy + dy * cy;
      x = x * cy - dy * sy;
    }
    if (b.at) {
      const far = b.at.x + x * ca - y * sa;
      y = b.at.y + x * sa + y * ca;
      x = far;
      z += b.at.z;
    }
    if (b.frame) {
      const { o, x: a, y: c, z: e } = b.frame;
      const [u, v, w] = [x, y, z];
      x = o[0] + a[0] * u + c[0] * v + e[0] * w;
      y = o[1] + a[1] * u + c[1] * v + e[1] * w;
      z = o[2] + a[2] * u + c[2] * v + e[2] * w;
    }
    if (pitch !== 0 || roll !== 0) [x, y, z] = lean(x, y, z, pitch, roll, pivotZ);
    if (fall > 0) {
      const ry = y * ct + z * st;
      z = Math.max(0, z * ct - y * st) + fall * 2;
      y = ry;
    }
    // Derecha de la figura = (-sin, cos); delante = (cos, sin). La y de pantalla crece hacia abajo.
    WX[i] = fx * y - fy * x;
    WY[i] = fx * x + fy * y;
    WZ[i] = z;
    SX[i] = ox + WX[i] * scale;
    SY[i] = oy + (WY[i] - z * LIFT) * scale;
  }
}

/** Las ocho esquinas de un bloque ya colocado: x a la derecha, y hacia la cámara y z hacia arriba. */
export function cornersOf(b: Block): [x: number, y: number, z: number][] {
  settle(b, 0, 0, 0, -1, {}, 0);
  return Array.from({ length: 8 }, (_, i) => [WX[i], WY[i], WZ[i]]);
}

/** Las caras que dan a la cámara, un bit por cada una. */
function facing(): number {
  let seen = 0;
  for (let f = 0; f < 6; f++) {
    const [a, b, c, d] = [RING[f * 4], RING[f * 4 + 1], RING[f * 4 + 2], RING[f * 4 + 3]];
    if ((SX[c] - SX[a]) * (SY[d] - SY[b]) - (SX[d] - SX[b]) * (SY[c] - SY[a]) < -0.02) seen |= 1 << f;
  }
  return seen;
}

/** Parte de una arista que ocupa la curva, según hacia dónde va el otro lado. Los ejes van como en las esquinas: 1, 2 y 4. */
const REACH = [0, 0, 0, 0, 0];
const LONG = [1, 1, 1, 1, 1];
const share = (axis: number, other: number): number => Math.min(0.5, Math.min(REACH[axis], ROUND.uneven * REACH[other]) / LONG[axis]);

/** Traza la silueta: los bordes que tienen una cara a la vista de un solo lado, uno tras otro, con cada esquina en curva de `n` tramos. */
function silhouette(seen: number, n: number): number[] {
  let start = -1;
  for (let i = 0; i < 24; i++) {
    if (!(seen & (1 << (i >> 2))) || seen & (1 << ACROSS[i])) continue;
    const [at, after] = [RING[i], RING[i - (i % 4) + ((i + 1) % 4)]];
    NEXT[at] = after;
    PREV[after] = at;
    start = at;
  }
  const hull: number[] = [];
  let at = start;
  slim = false;
  do {
    const [prev, next] = [PREV[at], NEXT[at]];
    const [vx, vy] = [SX[at], SY[at]];
    const [axisIn, axisOut] = [at ^ prev, at ^ next];
    const [k0, k1] = [share(axisIn, axisOut), share(axisOut, axisIn)];
    const ax = (SX[prev] - vx) * k0;
    const ay = (SY[prev] - vy) * k0;
    const bx = (SX[next] - vx) * k1;
    const by = (SY[next] - vy) * k1;
    const line = at * (MOST + 1);
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const u = 1 - t;
      hull.push(BX[line + j] = vx + u * u * ax + t * t * bx, BY[line + j] = vy + u * u * ay + t * t * by);
    }
    // Si dos caras comparten la esquina, la arista que las separa corta la curva: cada una se queda con su parte.
    const inner = at ^ 7 ^ axisIn ^ axisOut;
    const ex = SX[inner] - vx;
    const ey = SY[inner] - vy;
    const ca = ax * ey - ay * ex;
    const cb = bx * ey - by * ex;
    SPLIT[at] = 0;
    MX[at] = BX[line];
    MY[at] = BY[line];
    if (ca * cb < 0) {
      const k = Math.sqrt(-ca / cb);
      const t = k / (1 + k);
      const u = 1 - t;
      MX[at] = vx + u * u * ax + t * t * bx;
      MY[at] = vy + u * u * ay + t * t * by;
      SPLIT[at] = Math.min(n, Math.ceil(t * n));
      if ((MX[at] - vx) ** 2 + (MY[at] - vy) ** 2 > 0.7 * (ex * ex + ey * ey)) slim = true;
    }
    at = next;
  } while (at !== start && hull.length < 16 * (MOST + 1));
  return hull;
}

/** Contorno de una cara, con sus esquinas de la silueta en curva. Anota en CUT dónde quedó cada una. */
function outlineOf(f: number, seen: number, n: number): number[] {
  const points: number[] = [];
  for (let k = 0; k < 4; k++) {
    const at = RING[f * 4 + k];
    const before = seen & (1 << ACROSS[f * 4 + ((k + 3) % 4)]);
    const after = seen & (1 << ACROSS[f * 4 + k]);
    const from = points.length;
    CUT.from[k] = CUT.to[k] = from;
    CUT.u[k] = CUT.v[k] = 0;
    if (before && after) {
      points.push(SX[at], SY[at]);
      continue;
    }
    const line = at * (MOST + 1);
    // Entre dos caras a la vista, una llega por la silueta y sigue por la arista; la otra, al revés.
    if (before) points.push(MX[at], MY[at]);
    for (let j = before ? SPLIT[at] : 0; j < (after ? SPLIT[at] : n + 1); j++) points.push(BX[line + j], BY[line + j]);
    if (after) points.push(MX[at], MY[at]);
    const last = points.length - 2;
    if (last <= from) continue;
    CUT.to[k] = last;
    // Qué parte de cada lado ocupa. La u va por los lados de abajo y de arriba; la v, por los costados.
    const [p, q] = [RING[f * 4 + ((k + 3) % 4)], RING[f * 4 + ((k + 1) % 4)]];
    const back = span(points[from] - SX[at], points[from + 1] - SY[at]) / (span(SX[p] - SX[at], SY[p] - SY[at]) || 1);
    const ahead = span(points[last] - SX[at], points[last + 1] - SY[at]) / (span(SX[q] - SX[at], SY[q] - SY[at]) || 1);
    CUT.u[k] = k % 2 === 0 ? ahead : back;
    CUT.v[k] = k % 2 === 0 ? back : ahead;
  }
  return points;
}

/** Coloca los bloques en el espacio y los proyecta: caras visibles, con su color y ordenadas de atrás hacia delante. `grow`: cuánto se agranda cada uno por lado. */
export function buildSolids(blocks: readonly Block[], ox: number, oy: number, angle: number, options: FigureOptions, grow = 0): Solid[] {
  const { scale = 1, tint, tintAmount = 0, deep = false, dense = 3 * scale, cast = false } = options;
  const [fx, fy] = [Math.cos(angle), Math.sin(angle)];
  const paint = (color: string): string => (tint ? mix(color, tint, tintAmount) : color);
  const solids: Solid[] = [];
  for (const b of blocks) {
    settle(b, ox, oy, fx, fy, options, grow);
    const seen = facing();
    if (seen === 0) continue;
    const soft = b.round ?? 1;
    REACH[1] = Math.min(ROUND.part * b.w, ROUND.most) * soft;
    REACH[2] = Math.min(ROUND.part * b.d, ROUND.most) * soft;
    REACH[4] = Math.min(ROUND.part * b.h, ROUND.most) * soft;
    LONG[1] = b.w + grow * 2 || 1;
    LONG[2] = b.d + grow * 2 || 1;
    LONG[4] = b.h + grow * 2 || 1;
    const n = stepsFor(Math.max(REACH[1], REACH[2], REACH[4]) * dense);
    const solid: Solid = { depth: b.bias ?? 0, hull: [], pieces: [], softs: [], ground: [], bend: (REACH[1] + REACH[2]) / 2 };
    for (let i = 0; i < 8; i++) {
      solid.depth += (WY[i] * LIFT + WZ[i]) / 8;
      if (cast) solid.ground.push(WX[i] - WZ[i] * 0.75, WY[i] + WZ[i] * 0.5);
    }
    for (let f = 0; f < 6; f++) LIGHTS[f] = b.glow ? 1.05 : faceLight(RING[f * 4], RING[f * 4 + 1], RING[f * 4 + 3]);
    const flat = plateFace(b, seen);
    if (flat >= 0) solid.hull = addPlate(solid, b, flat, seen, n, deep, paint);
    else solid.hull = silhouette(seen, n);
    // En una placa, la cara ancha va de última: tapa el arranque de su canto.
    for (let f = 0; f < 6; f++) if (seen & (1 << f) && f !== flat) addFace(solid, b, f, seen, n, dense, deep, soft, paint, flat >= 0 ? 'rim' : null);
    if (flat >= 0) addFace(solid, b, flat, 1 << flat, n, dense, deep, soft, paint, 'wide');
    solids.push(solid);
  }
  return solids.sort((a, b) => a.depth - b.depth);
}
const LIGHTS = [0, 0, 0, 0, 0, 0];

/** Un bloque así de delgado, en proporción a su lado más corto, es una placa: el ala de un sombrero, una visera, una base. */
const THIN = 0.3;

/** La cara ancha de una placa, si da a la cámara; -1 si no es una placa. */
function plateFace(b: Block, seen: number): number {
  if (b.round === 0 || b.nose || b.tail || b.roof || b.floor) return -1;
  const [low, high] = b.h < THIN * Math.min(b.w, b.d) ? [0, 5] : b.d < THIN * Math.min(b.w, b.h) ? [1, 4] : b.w < THIN * Math.min(b.d, b.h) ? [2, 3] : [-1, -1];
  return low < 0 ? -1 : seen & (1 << high) ? high : seen & (1 << low) ? low : -1;
}

/**
 * Una placa se redondea como un disco: su cara ancha tiene las cuatro puntas en curva y el canto la sigue. Agrega el canto, por tramos,
 * cada uno con su luz. Devuelve la silueta.
 */
function addPlate(solid: Solid, b: Block, f: number, seen: number, n: number, deep: boolean, paint: (color: string) => string): number[] {
  silhouette(1 << f, n);
  const rim = outlineOf(f, 1 << f, n);
  const [i0, i1, i3] = [RING[f * 4], RING[f * 4 + 1], RING[f * 4 + 3]];
  // Del borde de esta cara al de la de atrás.
  const back = i0 ^ AXIS[f];
  const [tx, ty] = [SX[back] - SX[i0], SY[back] - SY[i0]];
  const thick = WY[back] * LIFT + WZ[back] - WY[i0] * LIFT - WZ[i0];
  const det = (SX[i1] - SX[i0]) * (SY[i3] - SY[i0]) - (SX[i3] - SX[i0]) * (SY[i1] - SY[i0]) || 1;
  const near = (i: number): number => WY[i] * LIFT + WZ[i];
  /** Lo cerca que queda un punto de la cara ancha. */
  const nearAt = (x: number, y: number): number => {
    const u = ((x - SX[i0]) * (SY[i3] - SY[i0]) - (SX[i3] - SX[i0]) * (y - SY[i0])) / det;
    const v = ((SX[i1] - SX[i0]) * (y - SY[i0]) - (x - SX[i0]) * (SY[i1] - SY[i0])) / det;
    return near(i0) + (near(i1) - near(i0)) * u + (near(i3) - near(i0)) * v;
  };
  const color = paint(b.color);
  const hull: number[] = [];
  const m = rim.length;
  /** ¿Se ve el canto por el tramo que empieza en ese punto? Hacia fuera queda (-dy, dx). null: no mide nada. */
  const seenFrom = (i: number): boolean | null => {
    const [dx, dy] = [rim[(i + 2) % m] - rim[i], rim[(i + 3) % m] - rim[i + 1]];
    return Math.abs(dx) + Math.abs(dy) < 1e-6 ? null : dx * ty - dy * tx > 0;
  };
  let before = seenFrom(m - 2) ?? seenFrom(m - 4) ?? false;
  for (let i = 0; i < m; i += 2) {
    const out = seenFrom(i);
    if (out === null) continue;
    const [x0, y0, x1, y1] = [rim[i], rim[i + 1], rim[(i + 2) % m], rim[(i + 3) % m]];
    if (out !== before) hull.push(...(out ? [x0, y0, x0 + tx, y0 + ty] : [x0 + tx, y0 + ty, x0, y0]));
    else hull.push(x0 + (out ? tx : 0), y0 + (out ? ty : 0));
    before = out;
    if (!out) continue;
    // Su luz sale de las caras de canto que están a la vista, según hacia dónde mira.
    let [light, total] = [0, 0];
    for (let k = 0; k < 4; k++) {
      const [p, q] = [RING[f * 4 + k], RING[f * 4 + ((k + 1) & 3)]];
      const [ex, ey] = [SX[q] - SX[p], SY[q] - SY[p]];
      const along = Math.max(0, ((x1 - x0) * ex + (y1 - y0) * ey) / ((span(ex, ey) || 1) * (span(x1 - x0, y1 - y0) || 1)));
      const weight = seen & (1 << ACROSS[f * 4 + k]) ? along * along * along : 0;
      light += LIGHTS[ACROSS[f * 4 + k]] * weight;
      total += weight;
    }
    const [d0, d1] = deep ? [nearAt(x0, y0), nearAt(x1, y1)] : [0, 0];
    solid.pieces.push({
      points: [x0, y0, x0 + tx, y0 + ty, x1 + tx, y1 + ty, x1, y1], color, light: total > 0 ? light / total : LIGHTS[f] * 0.8, above: 0,
      deep: deep ? { x: [x0, x0 + tx, x1 + tx, x1], y: [y0, y0 + ty, y1 + ty, y1], near: [d0, d0 + thick, d1 + thick, d1] } : undefined,
    });
  }
  return hull;
}
/** Eje que cruza cada cara, como en las esquinas. */
const AXIS = [4, 2, 1, 1, 2, 4];

/**
 * Agrega una cara a la vista, la luz de sus bordes y sus parches. De una placa puede ser la cara ancha (`wide`), que no lleva luz en los
 * bordes, o el canto (`rim`), que ya se pintó y solo le faltan los parches.
 */
function addFace(solid: Solid, b: Block, f: number, seen: number, n: number, dense: number, deep: boolean, soft: number, paint: (color: string) => string, plate: 'wide' | 'rim' | null): void {
  const rim = plate === 'rim';
  /** Lo que va en esta cara se recorta con la silueta entera, y no solo con sus esquinas. */
  const whole = rim || (slim && !plate);
  if (rim && !b.patches?.some((p) => p.face === FACES[f][0])) return;
  const face = FACES[f][0];
  const light = LIGHTS[f];
  const [i0, i1, i2, i3] = [RING[f * 4], RING[f * 4 + 1], RING[f * 4 + 2], RING[f * 4 + 3]];
  let points = rim ? [] : outlineOf(f, seen, n);
  if (whole && !rim) {
    points = within(solid.hull, [SX[i0], SY[i0], SX[i1], SY[i1], SX[i2], SY[i2], SX[i3], SY[i3]]);
    if (points.length < 6) return;
  }
  const place: Depth | undefined = deep ? {
    x: [SX[i0], SX[i1], SX[i2], SX[i3]], y: [SY[i0], SY[i1], SY[i2], SY[i3]], near: [WY[i0] * LIFT + WZ[i0], WY[i1] * LIFT + WZ[i1], WY[i2] * LIFT + WZ[i2], WY[i3] * LIFT + WZ[i3]],
  } : undefined;
  if (!rim) solid.pieces.push({ points, color: paint(face === 'top' && b.top ? b.top : b.color), light, deep: place, above: 0 });

  // Un lugar de la cara, en partes de su ancho y de su alto. Si se estrecha, lo que va encima se estrecha con ella.
  const [x0, y0] = [SX[i0], SY[i0]];
  const [ux, uy, vx, vy] = [SX[i1] - x0, SY[i1] - y0, SX[i3] - x0, SY[i3] - y0];
  const [kx, ky] = [SX[i2] - SX[i1] - vx, SY[i2] - SY[i1] - vy];

  // Junto a cada borde, la luz se acerca a la de la cara de al lado. En las piezas pequeñas solo se hace entre dos caras a la vista: en la
  // orilla, pegada al contorno, no alcanza a verse. En las diminutas, en ninguna parte. Una figura articulada tiene el triple de piezas,
  // así que se le exige más a cada una.
  const [axisU, axisV] = [i0 ^ i1, i0 ^ i3];
  const size = Math.max(REACH[axisU], REACH[axisV]) * dense;
  if (!b.glow && size > (deep ? 5 : 3.5) && !plate) {
    const [su, sv] = [share(axisU, axisV), share(axisV, axisU)];
    /** Con cuántos píxeles cuadrados no se nota una franja, en partes de la cara. */
    const least = 9 / (span(ux, uy) * span(vx, vy) * dense * dense);
    for (let k = 0; k < 4; k++) {
      const other = ACROSS[f * 4 + k];
      if (size < (deep ? 9 : 5) && !(seen & (1 << other))) continue;
      const edge = light + (LIGHTS[other] - light) * 0.5;
      if (Math.abs(edge - light) < 0.025) continue;
      const m = (k + 1) & 3;
      const [p, q] = [RING[f * 4 + k], RING[f * 4 + m]];
      const start = visibleFrom(edge, light);
      const [cu, cv] = [su * (1 - start), sv * (1 - start)];
      if ((k % 2 === 0 ? cv : cu) < least) continue;
      const [u0, v0] = [k === 0 || k === 3 ? cu : 1 - cu, k < 2 ? cv : 1 - cv];
      const [u1, v1] = [m === 0 || m === 3 ? cu : 1 - cu, m < 2 ? cv : 1 - cv];
      solid.softs.push({
        points: [
          SX[p], SY[p], SX[q], SY[q],
          x0 + ux * u1 + vx * v1 + kx * u1 * v1, y0 + uy * u1 + vy * v1 + ky * u1 * v1, x0 + ux * u0 + vx * v0 + kx * u0 * v0, y0 + uy * u0 + vy * v0 + ky * u0 * v0,
        ],
        edge, inside: light, start, deep: place,
      });
    }
  }
  if (!b.patches) return;
  let above = 0;
  let [wide, tall] = [0, 0];
  for (const p of b.patches) {
    if (p.face !== face) continue;
    if (wide === 0) {
      wide = span(WX[i1] - WX[i0], WY[i1] - WY[i0], WZ[i1] - WZ[i0]) || 1;
      tall = span(WX[i3] - WX[i0], WY[i3] - WY[i0], WZ[i3] - WZ[i0]) || 1;
    }
    const r = Math.min(SPOT.part * Math.min(p.w * wide, p.h * tall), SPOT.most) * Math.min(1, soft);
    const [u0, v0, u1, v1] = [p.u, p.v, p.u + p.w, p.v + p.h];
    // Cada esquina suelta es una curva; las que tocan la orilla de la cara van rectas.
    let free = r * dense < 0.4 ? 0 : p.soft ?? 15;
    if (u0 < 0.004) free &= 6;
    if (u1 > 0.996) free &= 9;
    if (v0 < 0.004) free &= 12;
    if (v1 > 0.996) free &= 3;
    const [ru, rv] = [r / wide, r / tall];
    const steps = free ? stepsFor(r * dense) : 1;
    let shape: number[] = [];
    for (let k = 0; k < 4; k++) {
      const u = k === 0 || k === 3 ? u0 : u1;
      const v = k < 2 ? v0 : v1;
      if (!(free & (1 << k))) {
        shape.push(x0 + ux * u + vx * v + kx * u * v, y0 + uy * u + vy * v + ky * u * v);
        continue;
      }
      const du = k === 0 || k === 3 ? ru : -ru;
      const dv = k < 2 ? rv : -rv;
      for (let j = 0; j <= steps; j++) {
        // En las esquinas pares se llega por el costado; en las otras, por abajo o por arriba.
        const t = k % 2 === 0 ? j / steps : 1 - j / steps;
        const pu = u + t * t * du;
        const pv = v + (1 - t) * (1 - t) * dv;
        shape.push(x0 + ux * pu + vx * pv + kx * pu * pv, y0 + uy * pu + vy * pv + ky * pu * pv);
      }
    }
    // Lo que llegue a una esquina redondeada de la cara se recorta con su curva.
    if (whole) shape = within(solid.hull, shape);
    else for (let k = 0; k < 4; k++) {
      const [from, to] = [CUT.from[k], CUT.to[k]];
      if (from === to || !(k === 0 || k === 3 ? u0 < CUT.u[k] : u1 > 1 - CUT.u[k]) || !(k < 2 ? v0 < CUT.v[k] : v1 > 1 - CUT.v[k])) continue;
      for (let i = from; i < to && shape.length > 0; i += 2) shape = trim(shape, points[i], points[i + 1], points[i + 2], points[i + 3]);
    }
    // Cada parche tapa a los anteriores de su misma cara.
    above += ABOVE;
    if (shape.length >= 6) solid.pieces.push({ points: shape, color: paint(p.color), light, deep: place, above });
  }
}

/** Inclina un punto de una figura que vuela: cabeceo y alabeo alrededor de cierta altura. */
export function lean(x: number, y: number, z: number, pitch: number, roll: number, pivotZ: number): [x: number, y: number, z: number] {
  const rolled = (z - pivotZ) * Math.cos(roll) - x * Math.sin(roll);
  return [
    x * Math.cos(roll) + (z - pivotZ) * Math.sin(roll),
    y * Math.cos(pitch) + rolled * Math.sin(pitch),
    pivotZ + rolled * Math.cos(pitch) - y * Math.sin(pitch),
  ];
}

/**
 * Sombra que la figura proyecta en el suelo, con la luz de arriba a la derecha. Se pinta maciza, en el
 * color actual: la transparencia se le da al copiarla, y así no se oscurece donde se cruzan las piezas.
 */
export function drawShadow(ctx: CanvasRenderingContext2D, blocks: readonly Block[], angle: number): void {
  ctx.beginPath();
  for (const { ground, bend } of buildSolids(blocks, 0, 0, angle, { cast: true })) smooth(ctx, wrap(ground), bend);
  ctx.fill();
}

/** Luz de una cara, por tres de sus esquinas. */
function faceLight(a: number, b: number, c: number): number {
  const ux = WX[b] - WX[a];
  const uy = WY[b] - WY[a];
  const uz = WZ[b] - WZ[a];
  const vx = WX[c] - WX[a];
  const vy = WY[c] - WY[a];
  const vz = WZ[c] - WZ[a];
  // El giro a coordenadas de pantalla invierte la orientación: por eso el signo menos.
  const nx = -(uy * vz - uz * vy);
  const ny = -(uz * vx - ux * vz);
  const nz = -(ux * vy - uy * vx);
  const n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  const facing = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / n;
  return 0.56 + 0.26 * (1 + facing);
}
