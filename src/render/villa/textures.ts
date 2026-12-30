/**
 * Materiales de la ciudad realista: ladrillo, bloque, revoque, zinc, teja, concreto, asfalto, piedra, tierra y pasto. Cada uno
 * se calcula píxel por píxel una sola vez, en un mosaico que se repite sin costura, y después se usa como relleno.
 */
import { clamp, TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import { makeCanvas } from '../../core/screen';

/** Lado del mosaico, en unidades, y píxeles por unidad. */
const SIDE = 128;
const DENSITY = 3;
const N = SIDE * DENSITY;

type RGB = readonly [r: number, g: number, b: number];
export type TextureId =
  | 'grano' | 'manchas' | 'ladrillo' | 'bloque' | 'revoque' | 'escamas' | 'zinc' | 'oxido' | 'teja' | 'concreto' | 'asfalto' | 'losa' | 'piedra' | 'tierra' | 'pasto'
  | 'madera' | 'adoquin' | 'escombro' | 'desgaste' | 'nubes' | 'lona';

// ───────────────────────────── Ruido ─────────────────────────────

/** Ruido suave que se repite cada mosaico, con `cells` ondas por lado. Va de 0 a 1. */
function field(cells: number, seed: number): Float32Array {
  const rng = new Rng(seed);
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) grid[i] = rng.next();
  // Con una onda por punto no hay nada que suavizar.
  if (cells === N) return grid;
  const out = new Float32Array(N * N);
  const k = cells / N;
  // Lo que solo depende de la columna se calcula una vez: hay más de un centenar de estos campos.
  const left = new Int32Array(N);
  const right = new Int32Array(N);
  const share = new Float64Array(N);
  for (let x = 0; x < N; x++) {
    const x0 = Math.floor(x * k);
    const fx = x * k - x0;
    left[x] = x0;
    right[x] = (x0 + 1) % cells;
    share[x] = fx * fx * (3 - 2 * fx);
  }
  for (let y = 0, i = 0; y < N; y++) {
    const y0 = Math.floor(y * k);
    const fy = y * k - y0;
    const v = fy * fy * (3 - 2 * fy);
    const r0 = y0 * cells;
    const r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < N; x++, i++) {
      const x0 = left[x];
      const x1 = right[x];
      const u = share[x];
      const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * u;
      const b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * u;
      out[i] = a + (b - a) * v;
    }
  }
  return out;
}

const fields = new Map<string, Float32Array>();
const noise = (cells: number, seed = 1): Float32Array => {
  const key = `${cells}:${seed}`;
  let f = fields.get(key);
  if (!f) fields.set(key, (f = field(cells, cells * 7919 + seed * 104729)));
  return f;
};

/** Varias capas de ruido juntas, de lo grande a lo fino. */
const layers = new Map<string, Float32Array>();
function cloud(first: number, octaves: number, seed = 1): Float32Array {
  const key = `${first}:${octaves}:${seed}`;
  let f = layers.get(key);
  if (f) return f;
  f = new Float32Array(N * N);
  let total = 0;
  for (let o = 0, weight = 1, cells = first; o < octaves && cells <= N; o++, weight *= 0.55, cells *= 2) {
    const part = noise(cells, seed + o);
    for (let i = 0; i < f.length; i++) f[i] += part[i] * weight;
    total += weight;
  }
  for (let i = 0; i < f.length; i++) f[i] /= total;
  layers.set(key, f);
  return f;
}

/** Azar fijo de una pieza del mosaico (un ladrillo, una lámina), de 0 a 1. */
const chance = (a: number, b: number, salt: number): number => {
  let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 31, 668265263) ^ Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const step = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const blend = (a: RGB, b: RGB, t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ───────────────────────────── Materiales ─────────────────────────────

/** Pinta un píxel: recibe su lugar en unidades y su índice en los campos de ruido. Devuelve color y, si no es opaco, su alfa. */
type Shader = (x: number, y: number, i: number) => readonly [number, number, number, number?];

/** Hiladas trabadas: devuelve en qué pieza cae el punto y a qué distancia de su orilla. */
function bond(x: number, y: number, rows: number, cols: number, shift = 0.5): { row: number; col: number; u: number; v: number; dx: number; dy: number } {
  const [h, w] = [SIDE / rows, SIDE / cols];
  const row = Math.floor(y / h);
  const xs = (x + (row % 2) * shift * w + SIDE) % SIDE;
  const col = Math.floor(xs / w) % cols;
  const [u, v] = [xs / w - Math.floor(xs / w), y / h - row];
  return { row, col, u, v, dx: Math.min(u, 1 - u) * w, dy: Math.min(v, 1 - v) * h };
}

/** Puntos sembrados al azar que se repiten con el mosaico: para piedras irregulares. La respuesta se reutiliza: hay que leerla enseguida. */
function cells(n: number, seed: number): (x: number, y: number) => { id: number; edge: number } {
  const rng = new Rng(seed);
  const size = SIDE / n;
  const px = new Float64Array(n * n);
  const py = new Float64Array(n * n);
  for (let i = 0; i < n * n; i++) {
    px[i] = rng.range(0.14, 0.86);
    py[i] = rng.range(0.14, 0.86);
  }
  const found = { id: 0, edge: 0 };
  return (x, y) => {
    const gx = Math.floor(x / size);
    const gy = Math.floor(y / size);
    let best = Infinity;
    let second = Infinity;
    let id = 0;
    for (let j = -1; j <= 1; j++) {
      const row = ((gy + j + n) % n) * n;
      for (let i = -1; i <= 1; i++) {
        const c = row + ((gx + i + n) % n);
        const dx = (gx + i + px[c]) * size - x;
        const dy = (gy + j + py[c]) * size - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < best) {
          second = best;
          best = d;
          id = c;
        } else if (d < second) second = d;
      }
    }
    found.id = id;
    found.edge = second - best;
    return found;
  };
}

const MAKERS: Readonly<Record<TextureId, () => Shader>> = {
  /** Grano fino para multiplicar encima de todo: quita lo liso del dibujo por computador. */
  grano: () => {
    const [fine, soft] = [noise(N, 3), cloud(24, 3, 5)];
    return (_x, _y, i) => {
      const v = 255 * (0.86 + fine[i] * 0.1 + soft[i] * 0.09);
      return [v, v, v * 0.995];
    };
  },
  /** Cambios lentos de tono, sin bordes: para multiplicar sobre superficies enormes. */
  nubes: () => {
    const [big, mid] = [cloud(3, 3, 181), cloud(5, 3, 183)];
    return (_x, _y, i) => {
      const d = step(0.3, 0.8, big[i]) * 0.2 + step(0.35, 0.8, mid[i]) * 0.13;
      return [255 * (1 - d * 0.94), 255 * (1 - d), 255 * (1 - d * 1.08)];
    };
  },
  /** Tela gruesa: trama fina y manchas suaves, en grises. */
  lona: () => {
    const [big, fine] = [cloud(4, 4, 191), noise(N, 193)];
    return (x, y, i) => {
      const weave = 0.02 * (Math.sin(x * 7.5) + Math.sin(y * 7.5));
      const v = 255 * clamp(0.9 + (big[i] - 0.5) * 0.26 + (fine[i] - 0.5) * 0.06 + weave, 0, 1);
      return [v, v * 0.99, v * 0.965];
    };
  },
  /** Mugre: nubes oscuras y pardas, para multiplicar. */
  manchas: () => {
    const [big, small] = [cloud(3, 5, 7), cloud(14, 3, 9)];
    return (_x, _y, i) => {
      const d = step(0.42, 0.78, big[i]) * 0.36 + step(0.55, 0.85, small[i]) * 0.16;
      return [255 * (1 - d * 0.92), 255 * (1 - d), 255 * (1 - d * 1.1)];
    };
  },
  ladrillo: () => {
    const [soft, fine, salt] = [cloud(6, 4, 11), noise(N, 13), cloud(4, 4, 15)];
    return (x, y, i) => {
      const b = bond(x, y, 32, 14);
      const joint = 1 - step(0.22, 0.5, Math.min(b.dx, b.dy) + (soft[i] - 0.5) * 0.3);
      const k = chance(b.row, b.col, 1);
      const tint = blend([172, 92, 58], k < 0.16 ? [116, 60, 46] : k > 0.84 ? [198, 126, 84] : [150, 78, 52], 0.25 + chance(b.row, b.col, 2) * 0.6);
      const light = 0.84 + fine[i] * 0.2 + (soft[i] - 0.5) * 0.3 + (0.5 - b.v) * 0.12;
      const c = blend([tint[0] * light, tint[1] * light, tint[2] * light], [146, 132, 116], joint * 0.82);
      // Salitre: velos blancos de humedad.
      return blend(c, [196, 182, 166], step(0.66, 0.9, salt[i]) * 0.32);
    };
  },
  /** Bloque de arcilla rayado, el de las casas sin terminar. */
  bloque: () => {
    const [soft, fine, smear] = [cloud(5, 4, 21), noise(N, 23), cloud(18, 3, 25)];
    return (x, y, i) => {
      const b = bond(x, y, 16, 8);
      const ragged = Math.min(b.dx, b.dy) + (smear[i] - 0.5) * 0.9;
      const joint = 1 - step(0.34, 0.74, ragged);
      const k = chance(b.row, b.col, 3);
      const tint = blend([186, 104, 64], k < 0.2 ? [140, 74, 50] : k > 0.8 ? [206, 134, 88] : [170, 90, 56], 0.2 + chance(b.row, b.col, 4) * 0.7);
      // Estrías a lo largo, que toman sombra por debajo.
      const groove = 0.9 + 0.12 * Math.sin(b.v * TAU * 4);
      const light = groove * (0.8 + fine[i] * 0.18 + (soft[i] - 0.5) * 0.4);
      const c = blend([tint[0] * light, tint[1] * light, tint[2] * light], [150 * (0.86 + fine[i] * 0.2), 141 * (0.86 + fine[i] * 0.2), 129 * (0.86 + fine[i] * 0.2)], joint * 0.9);
      return blend(c, [70, 48, 36], step(0.62, 0.9, soft[i]) * 0.3);
    };
  },
  /** Pañete pintado o de cemento, en grises: se tiñe multiplicando por el color de la pared. */
  revoque: () => {
    const [big, mid, fine] = [cloud(4, 5, 31), cloud(20, 3, 33), noise(N, 35)];
    return (_x, y, i) => {
      const v = 255 * clamp(0.8 + (big[i] - 0.5) * 0.36 + (mid[i] - 0.5) * 0.2 + fine[i] * 0.09 + Math.sin(y * 0.9 + big[i] * 9) * 0.008, 0, 1);
      return [v, v * 0.99, v * 0.97];
    };
  },
  /** Pintura caída: deja ver el cemento, con el filo de la capa marcado. */
  escamas: () => {
    const [shape, fine] = [cloud(7, 5, 41), noise(N, 43)];
    return (x, _y, i) => {
      const at = shape[i];
      const a = step(0.615, 0.63, at);
      const edge = step(0.6, 0.62, at) * (1 - step(0.63, 0.66, at));
      const v = 0.86 + fine[i] * 0.22 + Math.sin(x) * 0.01;
      const c = blend([168 * v, 156 * v, 142 * v], [58, 46, 38], edge * 0.75);
      return [c[0], c[1], c[2], Math.max(a * 0.94, edge * 0.7)];
    };
  },
  /** Lámina acanalada. La onda corre a lo ancho y las láminas se traslapan a lo largo. */
  zinc: () => {
    const [soft, fine] = [cloud(5, 4, 51), noise(N, 53)];
    return (x, y, i) => {
      const sheetX = Math.floor(x / (SIDE / 5));
      const shifted = (y + chance(sheetX, 0, 5) * 40 + SIDE) % SIDE;
      const sheetY = Math.floor(shifted / (SIDE / 3));
      const wave = Math.sin((x / SIDE) * TAU * 40);
      const along = shifted / (SIDE / 3) - sheetY;
      const lap = along < 0.035 ? 0.62 : along > 0.975 ? 1.12 : 1;
      const seam = Math.min(x % (SIDE / 5), SIDE / 5 - (x % (SIDE / 5)));
      const tone = 0.86 + chance(sheetX, sheetY, 6) * 0.24;
      const v = (0.84 + wave * 0.16 + (soft[i] - 0.5) * 0.24 + (fine[i] - 0.5) * 0.08) * tone * lap * (seam < 0.5 ? 0.78 : 1);
      return [196 * v, 206 * v, 210 * v];
    };
  },
  /** Óxido, con transparencia. */
  oxido: () => {
    const [big, small, fine] = [cloud(5, 5, 61), cloud(26, 3, 63), noise(N, 65)];
    return (_x, _y, i) => {
      const at = big[i] * 0.72 + small[i] * 0.28;
      const v = 0.72 + fine[i] * 0.4;
      const c = blend([126, 70, 38], [84, 44, 28], step(0.55, 0.8, at));
      return [c[0] * v, c[1] * v, c[2] * v, step(0.5, 0.68, at) * 0.9];
    };
  },
  /** Teja de barro: canales a lo largo, cada teja con su tono. */
  teja: () => {
    const [soft, fine, moss] = [cloud(5, 4, 71), noise(N, 73), cloud(7, 4, 75)];
    return (x, y, i) => {
      const cols = 24;
      const w = SIDE / cols;
      const col = Math.floor(x / w);
      const u = x / w - col;
      const h = SIDE / 14;
      const ys = (y + chance(col, 0, 7) * 2.4 + SIDE) % SIDE;
      const row = Math.floor(ys / h);
      const v = ys / h - row;
      const round = Math.sin(u * Math.PI);
      const k = chance(col, row, 8);
      const tint = blend([182, 95, 60], k < 0.2 ? [118, 64, 48] : k > 0.82 ? [210, 136, 94] : [164, 83, 54], 0.3 + chance(col, row, 9) * 0.6);
      const light = (0.46 + round * 0.62) * (v > 0.86 ? 0.66 : 0.92 + v * 0.14) * (0.86 + fine[i] * 0.16 + (soft[i] - 0.5) * 0.3);
      return blend([tint[0] * light, tint[1] * light, tint[2] * light], [78, 78, 46], step(0.64, 0.86, moss[i]) * 0.5);
    };
  },
  concreto: () => {
    const [big, mid, fine, pores] = [cloud(3, 5, 81), cloud(16, 3, 83), noise(N, 85), noise(120, 87)];
    return (x, y, i) => {
      const board = Math.abs(((y / (SIDE / 6)) % 1) - 0.5) > 0.488 ? 0.88 : 1;
      const v = (0.86 + (big[i] - 0.5) * 0.4 + (mid[i] - 0.5) * 0.16 + (fine[i] - 0.5) * 0.1) * board * (pores[i] > 0.93 ? 0.74 : 1) + Math.sin(x * 0.4) * 0.004;
      return [222 * v, 210 * v, 186 * v];
    };
  },
  asfalto: () => {
    const [big, mid, fine, grit] = [cloud(3, 5, 91), cloud(18, 3, 93), noise(N, 95), noise(190, 97)];
    return (_x, _y, i) => {
      const v = 0.84 + (big[i] - 0.5) * 0.34 + (mid[i] - 0.5) * 0.16 + (fine[i] - 0.5) * 0.24 + (grit[i] > 0.9 ? 0.2 : 0) - (grit[i] < 0.08 ? 0.18 : 0);
      return [122 * v, 124 * v, 130 * v];
    };
  },
  /** Andén de cemento: liso, con remiendos y poros. Sin juntas. */
  losa: () => {
    const [big, mid, fine, grit] = [cloud(3, 5, 101), cloud(13, 4, 103), noise(N, 105), noise(150, 107)];
    return (_x, _y, i) => {
      const v = 0.88 + (big[i] - 0.5) * 0.3 + (mid[i] - 0.5) * 0.22 + (fine[i] - 0.5) * 0.13 - (grit[i] > 0.94 ? 0.12 : 0);
      return [236 * v, 217 * v, 184 * v];
    };
  },
  /** Losas de piedra irregulares: nunca forman rejilla. */
  piedra: () => {
    const near = cells(11, 111);
    const [big, fine, mid] = [cloud(4, 4, 113), noise(N, 115), cloud(24, 3, 117)];
    return (x, y, i) => {
      const { id, edge } = near(x + (mid[i] - 0.5) * 1.6, y + (mid[i] - 0.5) * 1.6);
      const joint = 1 - step(0.3, 1.1, edge);
      const v = (0.84 + chance(id, 3, 10) * 0.18 + (big[i] - 0.5) * 0.28 + (fine[i] - 0.5) * 0.13 + (mid[i] - 0.5) * 0.16) * (1 - joint * 0.25);
      const warm = chance(id, 5, 11);
      return [(230 + warm * 14) * v, (207 + warm * 4) * v, (173 - warm * 12) * v];
    };
  },
  /** Adoquín viejo de calle empinada, desgastado y sin hileras. */
  adoquin: () => {
    const near = cells(20, 121);
    const [big, fine] = [cloud(4, 4, 123), noise(N, 125)];
    return (x, y, i) => {
      const { id, edge } = near(x, y);
      const joint = 1 - step(0.5, 1.5, edge);
      const v = (0.8 + chance(id, 1, 12) * 0.28 + (big[i] - 0.5) * 0.34 + (fine[i] - 0.5) * 0.14) * (1 - joint * 0.46);
      return [182 * v, 146 * v, 112 * v];
    };
  },
  tierra: () => {
    const [big, mid, fine, grit] = [cloud(3, 5, 131), cloud(15, 4, 133), noise(N, 135), noise(130, 137)];
    return (_x, _y, i) => {
      const v = 0.86 + (big[i] - 0.5) * 0.42 + (mid[i] - 0.5) * 0.3 + (fine[i] - 0.5) * 0.18 + (grit[i] > 0.93 ? 0.16 : 0);
      return [214 * v, 162 * v, 104 * v];
    };
  },
  pasto: () => {
    const [big, mid, fine] = [cloud(4, 5, 141), cloud(20, 3, 143), noise(N, 145)];
    const blade = noise(170, 147);
    return (_x, y, i) => {
      // Briznas: el mismo ruido estirado hacia arriba.
      const up = blade[(((Math.floor(y * DENSITY * 0.34) + N) % N) * N + (i % N)) % (N * N)];
      const v = 0.72 + (big[i] - 0.5) * 0.5 + (up - 0.5) * 0.5 + (fine[i] - 0.5) * 0.24;
      const dry = step(0.52, 0.78, mid[i] * 0.4 + big[i] * 0.6);
      return blend([122 * v, 152 * v, 66 * v], [200 * v, 182 * v, 96 * v], dry * 0.62);
    };
  },
  madera: () => {
    const [soft, fine] = [cloud(4, 4, 151), noise(N, 153)];
    return (x, y, i) => {
      const plank = Math.floor(y / (SIDE / 16));
      const v = y / (SIDE / 16) - plank;
      const grain = Math.sin((y * 5 + soft[i] * 26 + chance(plank, 1, 13) * 9) * 1.1) * 0.06;
      const light = (0.76 + chance(plank, 2, 14) * 0.3 + grain + (fine[i] - 0.5) * 0.12) * (v < 0.07 || v > 0.95 ? 0.5 : 1);
      const end = Math.abs(((x / SIDE + chance(plank, 3, 15)) % 1) - 0.5) > 0.4965 ? 0.45 : 1;
      return [142 * light * end, 108 * light * end, 74 * light * end];
    };
  },
  /** Asfalto que asoma donde la pintura de la calle ya se cayó. */
  desgaste: () => {
    const [big, mid, fine] = [cloud(6, 4, 171), cloud(40, 2, 173), noise(N, 175)];
    return (_x, _y, i) => {
      const a = step(0.4, 0.66, big[i] * 0.45 + mid[i] * 0.4 + fine[i] * 0.15);
      const v = 0.8 + fine[i] * 0.2;
      return [106 * v, 107 * v, 112 * v, a];
    };
  },
  escombro: () => {
    const near = cells(17, 161);
    const [fine, big] = [noise(N, 163), cloud(5, 4, 165)];
    return (x, y, i) => {
      const { id, edge } = near(x, y);
      const k = chance(id, 1, 16);
      const tint: RGB = k < 0.34 ? [152, 82, 56] : k < 0.8 ? [150, 143, 131] : [104, 92, 80];
      const v = (0.66 + chance(id, 2, 17) * 0.42 + (fine[i] - 0.5) * 0.2 + (big[i] - 0.5) * 0.2) * (0.5 + step(0.2, 2.2, edge) * 0.5);
      return [tint[0] * v, tint[1] * v, tint[2] * v];
    };
  },
};

/** Mosaicos listos: calculados aquí o recibidos de otro hilo. */
const tiles = new Map<TextureId, HTMLCanvasElement>();

/** Mosaico de un material. Se calcula la primera vez que se pide. */
function tileOf(id: TextureId): HTMLCanvasElement {
  const ready = tiles.get(id);
  if (ready) return ready;
  const data = new Uint8ClampedArray(N * N * 4);
  const shader = MAKERS[id]();
  for (let y = 0, i = 0; y < N; y++) {
    for (let x = 0; x < N; x++, i++) {
      const c = shader(x / DENSITY, y / DENSITY, i);
      data[i * 4] = c[0];
      data[i * 4 + 1] = c[1];
      data[i * 4 + 2] = c[2];
      data[i * 4 + 3] = (c[3] ?? 1) * 255;
    }
  }
  // El ruido solo hace falta para calcular el mosaico: ocupa mucho para guardarlo.
  fields.clear();
  layers.clear();
  return takeTexture(id, data);
}

export const TEXTURES = Object.keys(MAKERS) as readonly TextureId[];
/** Los puntos de un material, para llevarlo a otro hilo. */
export const shareTexture = (id: TextureId): Uint8ClampedArray<ArrayBuffer> => tileOf(id).getContext('2d')!.getImageData(0, 0, N, N).data as Uint8ClampedArray<ArrayBuffer>;
/** Guarda un material a partir de sus puntos, calculados aquí o en otro hilo. */
export function takeTexture(id: TextureId, data: Uint8ClampedArray<ArrayBuffer>): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(N, N);
  ctx.putImageData(new ImageData(data, N, N), 0, 0);
  tiles.set(id, canvas);
  return canvas;
}

/** Mosaico de las nubes de mugre en números: cuánto oscurece cada punto, de 0 a 1. */
let dirt: Float32Array | null = null;
function dirtTile(): Float32Array {
  if (dirt) return dirt;
  const data = shareTexture('nubes');
  dirt = Float32Array.from({ length: N * N }, (_, i) => 1 - data[i * 4 + 1] / 255);
  return dirt;
}

/** Renglones de mugre que se calculan antes de pasarlos al lienzo. */
const BAND = 32;

/** Un renglón de una capa de mugre, ya suavizado de arriba abajo, y cuánto cambia cada punto hacia el siguiente. */
function dirtRow(tile: Float32Array, r0: number, r1: number, t: number, force: number, row: Float32Array, rise: Float64Array): void {
  for (let x = 0; x < N; x++) row[x] = (tile[r0 + x] + (tile[r1 + x] - tile[r0 + x]) * t) * force;
  for (let x = 0; x < N - 1; x++) rise[x] = row[x + 1] - row[x];
  rise[N - 1] = row[0] - row[N - 1];
}

/** Dónde cae cada columna del lienzo en una capa, y el renglón de ella que se está pintando. */
interface DirtLayer { at: Int32Array; t: Float32Array; row: Float32Array; rise: Float64Array }
/** Un renglón del lienzo: las dos capas multiplicadas, en los mismos tonos pardos del material. El azul se oscurece un poco más que el rojo. */
function dirtLine(pixels: Uint32Array, from: number, w: number, { at: a1, t: t1, row: row1, rise: rise1 }: DirtLayer, { at: a2, t: t2, row: row2, rise: rise2 }: DirtLayer): void {
  for (let x = 0; x < w; x++) {
    const i1 = a1[x];
    const i2 = a2[x];
    const a = row1[i1] + rise1[i1] * t1[x];
    const b = row2[i2] + rise2[i2] * t2[x];
    const red = 255.5 * (1 - a * 0.94) * (1 - b * 0.94);
    const green = 255.5 * (1 - a) * (1 - b);
    const blue = 255.5 * (1 - a * 1.08) * (1 - b * 1.08);
    pixels[from + x] = (255 << 24) | (blue << 16) | (green << 8) | red;
  }
}

/**
 * Dos capas de nubes de mugre muy grandes, a la medida de un lienzo, para multiplicarlas encima. Es lo mismo que rellenar dos
 * veces con el material `nubes` agrandado, pero ese relleno se llevaba más de la mitad del tiempo de pintar el suelo.
 */
export function dirtOver(ctx: CanvasRenderingContext2D, layersAt: readonly (readonly [x: number, y: number, size: number])[], force: number): HTMLCanvasElement {
  const tile = dirtTile();
  const { width: w, height: h } = ctx.canvas;
  const { a: k, e, f } = ctx.getTransform();
  const [canvas, own] = makeCanvas(w, h);
  const image = own.createImageData(w, BAND);
  const pixels = new Uint32Array(image.data.buffer);
  /** En qué punto del mosaico cae cada columna o cada fila: su lugar, el siguiente y cuánto pesa este. */
  const track = (length: number, origin: number, at: number, size: number): { a: Int32Array; b: Int32Array; t: Float32Array<ArrayBuffer> } => {
    const [a, b, t] = [new Int32Array(length), new Int32Array(length), new Float32Array(length)];
    for (let i = 0; i < length; i++) {
      const p = (((i + 0.5 - origin) / k - at) * DENSITY) / size - 0.5;
      const p0 = Math.floor(p);
      a[i] = ((p0 % N) + N) % N;
      b[i] = (a[i] + 1) % N;
      t[i] = p - p0;
    }
    return { a, b, t };
  };
  const list = layersAt.map(([x, y, size]) => {
    const { a, t } = track(w, e, x, size);
    return { ys: track(h, f, y, size), at: a, t, row: new Float32Array(N), rise: new Float64Array(N) };
  });
  for (let y = 0; y < h; y++) {
    for (const { ys, row, rise } of list) dirtRow(tile, ys.a[y] * N, ys.b[y] * N, ys.t[y], force, row, rise);
    const band = y % BAND;
    dirtLine(pixels, band * w, w, list[0], list[1]);
    if (band === BAND - 1 || y === h - 1) own.putImageData(image, 0, y - band);
  }
  return canvas;
}

/** Relleno con un material. `at` corre el mosaico y `size` lo agranda; `turn` lo gira un cuarto de vuelta. */
export function fillOf(ctx: CanvasRenderingContext2D, id: TextureId, at: readonly [x: number, y: number] = [0, 0], size = 1, turn = false): CanvasPattern {
  const pattern = ctx.createPattern(tileOf(id), 'repeat')!;
  const m = new DOMMatrix().translate(at[0], at[1]);
  if (turn) m.rotateSelf(90);
  pattern.setTransform(m.scale(size / DENSITY));
  return pattern;
}
