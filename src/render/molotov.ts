/**
 * El molotov: la botella y el fuego que deja en el piso. Las llamas son lenguas de colores planos, una dentro de otra, como la que llevan
 * pintada los barriles. Cada una se dibuja una vez por momento, en otro hilo si se puede, y luego se copia. Medidas en unidades de mundo.
 */
import { TAU } from '../core/math';
import { type Block, LIFT } from './blocks';
import { band, patch, pixels } from './parts';
import { blob } from './soft';

const noise = (n: number): number => {
  const s = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return s - Math.floor(s);
};

// ───────────────────────────── Botella ─────────────────────────────

const GLASS = { side: '#8a4413', top: '#b4611f', shoulder: '#96501a', light: '#dd9850', dark: '#5f2c0b' };
const RAG = { side: '#eadfc4', top: '#fff6df', burnt: '#8a5a34' };
/** Con lo que salta al romperse: vidrio y un pedazo de etiqueta. */
export const SHARDS = ['#a85a1c', '#d9914a', '#7a3b10', '#efe3c6'];

/** Alto de la botella hasta la punta del trapo, de donde sale la llamita, y altura alrededor de la que gira en el aire. */
export const WICK = 16.6;
export const MIDDLE = 7;

const AROUND = ['front', 'back', 'left', 'right'] as const;
/** Dos bloques cruzados: así se ve redondo. */
const round = (z: number, size: number, h: number, look: Partial<Block> & Pick<Block, 'color'>): Block[] => [
  { x: 0, y: 0, z, w: size, d: size * 0.74, h, ...look }, { x: 0, y: 0, z, w: size * 0.74, d: size, h, ...look },
];
/** Brillo del vidrio: una raya clara por cada lado. */
const shine = (u: number, v: number, w: number, h: number) => AROUND.map((f) => patch(f, u, v, w, h, GLASS.light));
const LABEL = AROUND.flatMap((f) => pixels(f, ['..R..', '.RR..', '.RRR.', 'RROR.', 'RROOR', '.ROR.'], { R: '#c8321e', O: '#ffb02e' }, [0.28, 0.24, 0.44, 0.44]));

/** Vidrio ámbar de cuello largo, etiqueta con una llama y el trapo metido en el pico. Parada sobre su base y sin la llamita. */
export const BOTTLE: readonly Block[] = [
  ...round(0, 5.5, 7, { color: GLASS.side, top: GLASS.top, floor: [0.86, 0.86], patches: [...band(0, 0.1, GLASS.dark), ...shine(0.12, 0.76, 0.16, 0.24), ...band(0.2, 0.52, '#efe3c6'), ...LABEL] }),
  ...round(7, 5.5, 2.4, { color: GLASS.shoulder, top: GLASS.top, roof: [0.46, 0.46], patches: shine(0.14, 0, 0.16, 0.8) }),
  ...round(9.3, 2.5, 4.4, { color: GLASS.side, top: GLASS.top, patches: shine(0.16, 0, 0.26, 1), bias: 0.4 }),
  ...round(13.6, 3.2, 1, { color: '#a85a1c', top: '#c97a35', bias: 0.6 }),
  // El trapo: el nudo, chamuscado por encima, y la punta que cuelga por un lado.
  { x: 0, y: 0, z: 14.4, w: 2.4, d: 2.4, h: 1.9, color: RAG.side, top: '#5b3a22', roof: [0.72, 0.72], bias: 1 },
  { x: 1.3, y: 0.4, z: 14, w: 1.35, d: 1.8, h: 1.3, color: RAG.side, top: RAG.top, bias: 1.4 },
  { x: 2.06, y: 0.5, z: 10.4, w: 1, d: 1.97, h: 4.2, color: RAG.side, top: RAG.top, floor: [1, 1.25], patches: band(0, 0.1, RAG.burnt), bias: 1.2 },
];

/** Dónde la sostiene quien la lleva en la mano: a su derecha, hacia delante y sobre la base de su torso. */
export const GRASP = { side: 6.4, ahead: 11.5, height: 4.4 };

// ───────────────────────────── Llamas ─────────────────────────────

/** De la orilla al corazón: color, ancho y alto. */
const LAYERS = [['#c42a14', 1.12, 1.07], ['#f2541b', 1, 1], ['#ff9326', 0.74, 0.76], ['#ffd34d', 0.48, 0.52], ['#fff6c9', 0.24, 0.29]] as const;

/** Traza una lengua de fuego: panza abajo y punta que se mece. (x, y) es el medio de su base. */
function tongue(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, phase: number, lean: number): void {
  const n = 9;
  const [left, right]: [number[], number[]] = [[], []];
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    const half = (w / 2) * Math.sin(Math.PI * t ** 0.56) + (j === n ? 0 : 0.2);
    const middle = x + (Math.sin(phase * TAU + t * 3.4) * 0.3 + lean * t) * w * t ** 1.3;
    left.push(middle - half, y - t * h);
    right.unshift(middle + half, y - t * h);
  }
  blob(ctx, [...left, ...right]);
  ctx.fill();
}

/** Medidas del dibujo de una llama del piso, con su base en el punto de apoyo; cuadros de su vaivén, que se repite, y llamas distintas. */
export const TONGUE = { w: 52, h: 66, ax: 26, ay: 54, frames: 18, shapes: 4 };

/** Una llama del piso: dos lenguas a los lados, una grande delante y una gota que se suelta de su punta. */
export function paintTongues(ctx: CanvasRenderingContext2D, shape: number, frame: number): void {
  const p = frame / TONGUE.frames;
  const tongues = [[-9.5, 0.4, 13, 25, 0.32], [9.8, 0.2, 12, 21, 0.68], [0.6, 2.4, 19, 39, 0]].map(([x, y, w, h, off], i) => {
    const seed = shape * 7 + i;
    const beat = Math.sin((p + off + noise(seed)) * TAU);
    return {
      x: x + (noise(seed + 0.3) * 2 - 1) * 1.6, y, w: w * (1 - beat * 0.05), h: h * (0.9 + beat * 0.13 + noise(seed + 0.6) * 0.14) * LIFT,
      phase: p + off + noise(seed + 0.9), lean: (noise(seed + 0.2) * 2 - 1) * 0.16,
    };
  });
  for (const f of tongues) {
    for (const [color, wide, tall] of LAYERS) {
      ctx.fillStyle = color;
      tongue(ctx, f.x, f.y - (1 - tall) * 1.2, f.w * wide, f.h * tall * 1.2, f.phase, f.lean);
    }
  }
  const { x, y, h } = tongues[2];
  const k = (p + noise(shape + 0.5)) % 1;
  ctx.globalAlpha = Math.min(1, (1 - k) * 2.4);
  for (const [color, r] of [['#f2541b', 2.7], ['#ffb93a', 1.6]] as const) {
    ctx.fillStyle = color;
    tongue(ctx, x + Math.sin((p + shape * 0.3) * TAU) * 4, y - h * 1.14 - k * 9 + r, r * 1.7 * (1 - k * 0.6), r * 3.1 * (1 - k * 0.5), p, 0);
  }
  ctx.globalAlpha = 1;
}

/** Cuadros de la llamita del trapo. */
export const WICK_FRAMES = 12;

/** La llamita del trapo, con su base en el origen. */
export function paintWick(ctx: CanvasRenderingContext2D, frame: number): void {
  const p = frame / WICK_FRAMES;
  const h = 9.6 + Math.sin(p * TAU) * 1.1;
  for (const [color, w, tall] of [['#c42a14', 5.8, 1.08], ['#f2541b', 5, 1], ['#ffa02c', 3.6, 0.74], ['#fff1a6', 1.9, 0.46]] as const) {
    ctx.fillStyle = color;
    tongue(ctx, 0, 1, w, h * tall, p, 0.05);
  }
}

// ───────────────────────────── Charco ─────────────────────────────

/** Una llama en un charco de radio 1: a qué distancia y hacia dónde queda del centro, su tamaño, cuál es y en qué cuadro empieza. */
export interface Spot { far: number; angle: number; size: number; shape: number; shift: number }

/** De la orilla hacia el centro: distancia, cuántas y qué tan grandes. Las de la orilla marcan hasta dónde quema. */
export const SPOTS: readonly Spot[] = [[0.95, 14, 0.56], [0.62, 7, 0.72], [0.22, 3, 0.94]].flatMap(([far, n, size], ring) => Array.from({ length: n }, (_, i): Spot => {
  const seed = ring * 31 + i;
  return {
    far: far * (1 - noise(seed + 0.2) * 0.1), angle: ((i + ring * 0.37) / n + ((noise(seed) - 0.5) * 0.3) / n) * TAU, size: size * (0.88 + noise(seed + 0.6) * 0.26),
    shape: Math.floor(noise(seed + 0.8) * TONGUE.shapes), shift: Math.floor(noise(seed + 0.9) * TONGUE.frames),
  };
}));

/** Contorno del charco: hasta dónde llega en cada dirección, con una orilla que ondula hacia adentro y nunca se pasa de ahí. */
function edge(reach: readonly number[], k: number, wave: number, seed: number): number[] {
  return reach.flatMap((r, i) => {
    const a = (i / reach.length) * TAU;
    const d = r * k * (1 - wave * (0.5 + 0.28 * Math.sin(3 * a + seed) + 0.22 * Math.sin(5 * a + seed * 2.3)));
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
}

/** Lo quemado bajo el fuego. En una ciudad de cartón el piso se tuesta por la orilla; en una realista solo se ennegrece. */
const BURNS = {
  paper: [[0, 'rgba(26,16,11,0.88)'], [0.62, 'rgba(44,25,14,0.82)'], [0.86, 'rgba(92,51,24,0.8)'], [1, 'rgba(150,92,46,0.6)']],
  real: [[0, 'rgba(14,12,12,0.86)'], [0.72, 'rgba(18,15,14,0.74)'], [1, 'rgba(24,18,15,0.5)']],
} as const;

/** El charco encendido, a ras de piso y centrado en el origen. `real`: sobre el piso de una ciudad realista. */
export function paintPool(ctx: CanvasRenderingContext2D, reach: readonly number[], real: boolean, seed: number): void {
  const most = Math.max(...reach);
  const area = (k: number, wave: number, color: string | CanvasGradient): void => {
    ctx.fillStyle = color;
    blob(ctx, edge(reach, k, wave, seed));
    ctx.fill();
  };
  const burn = ctx.createRadialGradient(0, 0, most * 0.1, 0, 0, most);
  for (const [at, color] of BURNS[real ? 'real' : 'paper']) burn.addColorStop(at, color);
  if (!real) area(1.045, 0.05, 'rgba(120,70,34,0.42)');
  area(1, 0.07, burn);
  area(0.985, 0.08, '#971f0d');
  area(0.93, 0.1, '#cf4315');
  area(0.72, 0.16, '#e8681c');
  area(0.4, 0.24, '#f58d2a');
}

/** La orilla encendida, centrada en el origen: dice sin dudas hasta dónde quema. */
export function drawRim(ctx: CanvasRenderingContext2D, reach: readonly number[], k: number, time: number, seed: number): void {
  blob(ctx, edge(reach, k * 0.985, 0.07, seed));
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(160,28,12,0.9)';
  ctx.lineWidth = 2.8 + Math.sin(time * 13) * 0.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,70,0.9)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
}
