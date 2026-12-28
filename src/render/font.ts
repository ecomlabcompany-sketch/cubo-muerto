/**
 * Tipografía propia para títulos y marcadores: letras de bloque dibujadas en una
 * cuadrícula de 10 filas, con las esquinas cortadas. No depende de fuentes instaladas.
 */
import { cellLoops, cutCorners } from './outline';

const H = 10;

/** Cada letra es una lista de filas; «8*XX...XX» repite una fila ocho veces. */
const SOURCE: Readonly<Record<string, string>> = {
  A: '..XXX..|.XXXXX.|XXX.XXX|2*XX...XX|2*XXXXXXX|3*XX...XX',
  B: 'XXXXXX.|XXXXXXX|2*XX...XX|2*XXXXXX.|2*XX...XX|XXXXXXX|XXXXXX.',
  C: '.XXXXX.|XXXXXXX|XX...XX|4*XX.....|XX...XX|XXXXXXX|.XXXXX.',
  D: 'XXXXXX.|XXXXXXX|6*XX...XX|XXXXXXX|XXXXXX.',
  E: '2*XXXXXX|2*XX....|2*XXXXX.|2*XX....|2*XXXXXX',
  F: '2*XXXXXX|2*XX....|2*XXXXX.|4*XX....',
  G: '.XXXXX.|XXXXXXX|XX...XX|XX.....|2*XX..XXX|2*XX...XX|XXXXXXX|.XXXXX.',
  H: '4*XX...XX|2*XXXXXXX|4*XX...XX',
  I: '10*XX',
  J: '6*....XX|2*XX..XX|XXXXXX|.XXXX.',
  K: 'XX...XX|XX..XXX|XX.XXX.|XXXXX..|2*XXXX...|XXXXX..|XX.XXX.|XX..XXX|XX...XX',
  L: '8*XX....|2*XXXXXX',
  M: 'XX.....XX|XXX...XXX|XXXX.XXXX|XXXXXXXXX|XX.XXX.XX|XX..X..XX|4*XX.....XX',
  N: 'XX....XX|XXX...XX|XXXX..XX|XXXXX.XX|XX.XXXXX|XX..XXXX|XX...XXX|3*XX....XX',
  O: '.XXXXX.|XXXXXXX|6*XX...XX|XXXXXXX|.XXXXX.',
  P: 'XXXXXX.|XXXXXXX|2*XX...XX|XXXXXXX|XXXXXX.|4*XX.....',
  Q: '.XXXXX.|XXXXXXX|4*XX...XX|XX.X.XX|XX.XXXX|XXXXXX.|.XXX.XX',
  R: 'XXXXXX.|XXXXXXX|2*XX...XX|XXXXXXX|XXXXXX.|XX.XXX.|XX..XXX|2*XX...XX',
  S: '.XXXXX.|XXXXXXX|XX...XX|XX.....|XXXXXX.|.XXXXXX|.....XX|XX...XX|XXXXXXX|.XXXXX.',
  T: '2*XXXXXX|8*..XX..',
  U: '8*XX...XX|XXXXXXX|.XXXXX.',
  V: '6*XX...XX|XXX.XXX|.XXXXX.|..XXX..|...X...',
  W: '4*XX.....XX|XX..X..XX|XX.XXX.XX|XXXXXXXXX|XXXX.XXXX|XXX...XXX|XX.....XX',
  X: '2*XX...XX|XXX.XXX|.XXXXX.|2*..XXX..|.XXXXX.|XXX.XXX|2*XX...XX',
  Y: '2*XX....XX|XXX..XXX|.XXXXXX.|..XXXX..|5*...XX...',
  Z: '2*XXXXXXX|....XXX|...XXX.|..XXX..|.XXX...|XXX....|XX.....|2*XXXXXXX',
  0: '.XXXXX.|XXXXXXX|6*XX...XX|XXXXXXX|.XXXXX.',
  1: '..XXX..|.XXXX..|XXXXX..|5*...XX..|2*.XXXXXX',
  2: '.XXXXX.|XXXXXXX|XX...XX|.....XX|....XXX|..XXXX.|.XXX...|XXX....|2*XXXXXXX',
  3: '.XXXXX.|XXXXXXX|XX...XX|.....XX|2*..XXXX.|.....XX|XX...XX|XXXXXXX|.XXXXX.',
  4: '....XXX|...XXXX|..XXXXX|.XXX.XX|XXX..XX|2*XXXXXXX|3*.....XX',
  5: '2*XXXXXXX|2*XX.....|XXXXXX.|XXXXXXX|.....XX|XX...XX|XXXXXXX|.XXXXX.',
  6: '.XXXXX.|XXXXXXX|XX...XX|XX.....|XXXXXX.|XXXXXXX|2*XX...XX|XXXXXXX|.XXXXX.',
  7: '2*XXXXXXX|.....XX|....XXX|....XX.|...XXX.|...XX..|..XXX..|2*..XX...',
  8: '.XXXXX.|XXXXXXX|2*XX...XX|.XXXXX.|XXXXXXX|2*XX...XX|XXXXXXX|.XXXXX.',
  9: '.XXXXX.|XXXXXXX|2*XX...XX|XXXXXXX|.XXXXXX|.....XX|XX...XX|XXXXXXX|.XXXXX.',
  '.': '8*..|2*XX',
  ',': '7*...|2*.XX|XX.',
  ':': '2*..|2*XX|3*..|2*XX|..',
  ';': '2*...|2*.XX|3*...|2*.XX|XX.',
  '!': '6*XX|2*..|2*XX',
  '¡': '2*XX|2*..|6*XX',
  '?': '.XXXXX.|XXXXXXX|XX...XX|....XXX|...XXX.|..XXX..|2*.......|2*..XX...',
  '¿': '2*...XX..|2*.......|..XXX..|.XXX...|XXX....|XX...XX|XXXXXXX|.XXXXX.',
  '+': '2*......|2*..XX..|2*XXXXXX|2*..XX..|2*......',
  '-': '4*.....|2*XXXXX|4*.....',
  '×': '3*.....|XX.XX|XXXXX|.XXX.|XXXXX|XX.XX|2*.....',
  '/': '2*....XX|2*...XX.|2*..XX..|2*.XX...|2*XX....',
  '(': '.XX|XXX|6*XX.|XXX|.XX',
  ')': 'XX.|XXX|6*.XX|XXX|XX.',
  "'": '4*XX|6*..',
  '%': 'XX...XX|XX..XXX|...XXX.|..XXX..|2*..XX...|..XXX..|.XXX...|XXX..XX|XX...XX',
};

const ACCENTS: Readonly<Record<string, [string, 'acute' | 'tilde' | 'dots']>> = {
  Á: ['A', 'acute'], É: ['E', 'acute'], Í: ['I', 'acute'], Ó: ['O', 'acute'], Ú: ['U', 'acute'],
  Ñ: ['N', 'tilde'], Ü: ['U', 'dots'],
};

interface Glyph {
  width: number;
  path: Path2D;
}

const glyphs = new Map<string, Glyph>();

function glyph(char: string): Glyph | null {
  const known = glyphs.get(char);
  if (known) return known;
  const accent = ACCENTS[char];
  const source = SOURCE[accent ? accent[0] : char];
  if (!source) return null;
  const rows = source.split('|').flatMap((part) => {
    const star = part.indexOf('*');
    return star < 0 ? [part] : new Array<string>(Number(part.slice(0, star))).fill(part.slice(star + 1));
  });
  if (rows.length !== H) throw new Error(`Letra «${char}» con ${rows.length} filas`);
  const g: Glyph = { width: rows[0].length, path: outline(rows) };
  if (accent) addAccent(g, accent[1]);
  glyphs.set(char, g);
  return g;
}

/** Contorno de una letra con las esquinas cortadas: los escalones quedan en diagonal. */
function outline(rows: readonly string[]): Path2D {
  const path = new Path2D();
  for (const loop of cellLoops(rows[0].length, rows.length, (x, y) => rows[y]?.[x] === 'X')) {
    cutCorners(loop, 0.62).forEach(({ from, to }, i) => {
      if (i === 0) path.moveTo(...from);
      else path.lineTo(...from);
      path.lineTo(...to);
    });
    path.closePath();
  }
  return path;
}

function addAccent(g: Glyph, kind: 'acute' | 'tilde' | 'dots'): void {
  const m = g.width / 2;
  const poly = (...p: number[]): void => {
    g.path.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.path.lineTo(p[i], p[i + 1]);
    g.path.closePath();
  };
  if (kind === 'acute') poly(m - 1.3, -0.8, m + 0.2, -3.2, m + 2.6, -3.2, m + 0.9, -0.8);
  else if (kind === 'dots') {
    poly(m - 2.6, -3, m - 0.7, -3, m - 0.7, -1.1, m - 2.6, -1.1);
    poly(m + 0.7, -3, m + 2.6, -3, m + 2.6, -1.1, m + 0.7, -1.1);
  } else poly(m - 3, -0.9, m - 3, -2.4, m - 2, -3.2, m, -3.2, m + 1, -2.4, m + 1.6, -2.4, m + 1.6, -3.2, m + 3, -3.2, m + 3, -1.8, m + 2, -0.9, m, -0.9, m - 1, -1.7, m - 1.6, -1.7, m - 1.6, -0.9);
}

export interface BlockTextOptions {
  align?: 'left' | 'center' | 'right';
  color?: string;
  /** Contorno exterior, en unidades de pantalla. */
  stroke?: string;
  strokeWidth?: number;
  /** Espacio entre letras, en décimas de la altura. */
  spacing?: number;
  /** Aprieta el texto si no cabe en este ancho. */
  maxWidth?: number;
}

const SPACE = 4;

export function blockTextWidth(text: string, height: number, spacing = 1.2): number {
  let units = 0;
  for (const char of text.toLocaleUpperCase('es')) units += (glyph(char)?.width ?? SPACE) + spacing;
  return ((units - spacing) * height) / H;
}

/** Escribe con la tipografía de bloques. `y` es la línea de base y `height` la altura de las mayúsculas. */
export function blockText(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, height: number, options: BlockTextOptions = {},
): number {
  const { align = 'left', color = '#fff', stroke, strokeWidth = 3, spacing = 1.2, maxWidth } = options;
  const natural = blockTextWidth(text, height, spacing);
  const squeeze = maxWidth && natural > maxWidth ? maxWidth / natural : 1;
  const width = natural * squeeze;
  const k = height / H;
  ctx.save();
  ctx.translate(x - (align === 'center' ? width / 2 : align === 'right' ? width : 0), y - height);
  ctx.scale(k * squeeze, k);
  const letters = [...text.toLocaleUpperCase('es')].map(glyph);
  if (stroke) {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth / k;
    ctx.lineJoin = 'round';
    for (const g of letters) {
      if (g) ctx.stroke(g.path);
      ctx.translate((g?.width ?? SPACE) + spacing, 0);
    }
    ctx.restore();
  }
  ctx.fillStyle = color;
  for (const g of letters) {
    if (g) ctx.fill(g.path);
    ctx.translate((g?.width ?? SPACE) + spacing, 0);
  }
  ctx.restore();
  return width;
}

/** Contorno de una letra suelta, para el logo. Devuelve también su ancho sobre una altura de 10. */
export const letterShape = (char: string): Readonly<Glyph> | null => glyph(char);

/** Fuente del sistema para textos corridos. */
export const textFont = (size: number, weight = 600): string =>
  `${weight} ${size}px Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", Arial, sans-serif`;
