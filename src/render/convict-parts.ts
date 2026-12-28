/** Materiales y piezas del preso gigante: tela, hierro, carne, puños, grilletes, cadenas y jirones. */
import type { Block, Face, Frame, Patch, Vec } from './blocks';
import { band, patch, pixels } from './parts';
import { add, distance, inside } from './rig';

export const ORANGE = { base: '#f07c26', top: '#ff9a44', dark: '#c55d17', grime: '#97481a', seam: '#7a3a14' };
export const IRON = { base: '#666e78', top: '#8b949e', dark: '#3d4249', hole: '#1a1c1f', rust: '#8a5433' };
export const GORE = { dry: '#7d1420', deep: '#4c0d15', flesh: '#c9414b', raw: '#e0616a', bone: '#efe6d2', shade: '#cdbf9f' };

export interface Skin { base: string; top: string; dark: string; mark: string }

export const on = (frame: Frame, ...blocks: Block[]): Block[] => blocks.map((b) => ({ ...b, frame }));

/** El mismo dibujo, al otro lado del cuerpo. */
function flip(blocks: readonly Block[]): Block[] {
  const swap: Partial<Record<Face, Face>> = { left: 'right', right: 'left' };
  return blocks.map((b) => ({
    ...b, x: -b.x, yaw: b.yaw === undefined ? undefined : -b.yaw,
    patches: b.patches?.map((p) => ({ ...p, face: swap[p.face] ?? p.face, u: 1 - p.u - p.w })),
  }));
}
/** Las piezas de un lado: están pensadas para el derecho, y en el izquierdo van en espejo. */
export const sided = (side: 0 | 1, blocks: readonly Block[]): Block[] => (side === 1 ? [...blocks] : flip(blocks));

/** Los números que lleva cosidos en el uniforme, de 3×5 cuadritos. */
const DIGITS: Readonly<Record<string, readonly string[]>> = {
  1: ['.#.', '##.', '.#.', '.#.', '###'], 3: ['###', '..#', '.##', '..#', '###'], 5: ['###', '#..', '###', '..#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'],
};
export const digits = (face: Face, text: string, area: readonly [number, number, number, number], color: string): readonly Patch[] => pixels(
  face, Array.from({ length: 5 }, (_, row) => [...text].map((c) => DIGITS[c][row]).join('.')), { '#': color }, area,
);

/** Grillete: aro de hierro con su cerradura, para un hueso que baja por -z. `z` es su borde de abajo. */
export const shackle = (w: number, d: number, z: number, h = 3.4): Block => ({
  x: 0, y: 0, z, w, d, h, color: IRON.base, top: IRON.top,
  patches: [
    ...band(0, 0.24, IRON.dark), ...band(0.8, 0.2, IRON.top),
    patch('front', 0.42, 0.22, 0.16, 0.58, IRON.dark), patch('front', 0.46, 0.36, 0.08, 0.28, IRON.hole),
    patch('left', 0.12, 0.3, 0.14, 0.34, IRON.rust), patch('right', 0.66, 0.26, 0.2, 0.3, IRON.rust), patch('back', 0.2, 0.34, 0.12, 0.32, IRON.rust),
  ],
});

/** Un eslabón que va de un punto a otro. `out` es hacia dónde mira su cara plana; los de canto llevan el agujero a los lados. */
function link(a: Vec, b: Vec, out: Vec, flat: boolean, thick: number): Block | null {
  const length = distance(a, b);
  if (length < 1e-3) return null;
  const z: Vec = [(a[0] - b[0]) / length, (a[1] - b[1]) / length, (a[2] - b[2]) / length];
  const raw = add(out, z, -(out[0] * z[0] + out[1] * z[1] + out[2] * z[2]));
  const n = Math.hypot(...raw) || 1;
  const y: Vec = [raw[0] / n, raw[1] / n, raw[2] / n];
  const x: Vec = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
  const hole = (face: Face): Patch => patch(face, 0.31, 0.26, 0.38, 0.48, IRON.hole);
  return {
    x: 0, y: 0, z: -length - 0.8 * thick, w: (flat ? 3.7 : 1.6) * thick, d: (flat ? 1.6 : 3.7) * thick, h: length + 1.6 * thick, color: IRON.base, top: IRON.top,
    patches: flat ? [hole('front'), hole('back')] : [hole('left'), hole('right')], frame: { o: a, x, y, z },
  };
}

/** Eslabones que siguen los puntos de una cadena: uno de frente y el siguiente de canto. */
export const chain = (points: readonly Vec[]): Block[] => points.slice(1).flatMap((b, i) => {
  const a = points[i];
  // Un frente cualquiera que no coincida con la dirección del eslabón, siempre el mismo para que no dé saltos.
  const one = link(a, b, Math.abs(a[1] - b[1]) > 0.9 * distance(a, b) ? [1, 0, 0] : [0, 1, 0], i % 2 === 1, 1);
  return one ? [one] : [];
});

/** Cadena enrollada a un brazo de w por d: da `turns` vueltas, de la altura `from` a la altura `to`. */
export function wound(bone: Frame, w: number, d: number, from: number, to: number, turns: number): Block[] {
  const at = (t: number): Vec => {
    const a = t * turns * Math.PI * 2 + 0.6;
    const round = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.42;
    return [(w / 2) * round(Math.cos(a)), (d / 2) * round(Math.sin(a)), from + (to - from) * t];
  };
  const points: Vec[] = [at(0)];
  for (let t = 0; t < 1; t += 0.002) if (distance(points[points.length - 1], at(t)) >= 3.5) points.push(at(t));
  return points.slice(1).flatMap((b, i) => {
    const a = points[i];
    const one = link(a, b, [(a[0] + b[0]) / w, (a[1] + b[1]) / d, 0], i % 2 === 1, 0.92);
    return one ? [{ ...one, frame: inside(bone, one.frame!) }] : [];
  });
}

/** Jirón de tela que sigue los puntos de algo que cuelga. Su cara ancha mira hacia delante. */
export function rag(points: readonly Vec[], w: number, color: string, top: string): Block[] {
  const out: Block[] = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = distance(a, b);
    if (length < 1e-3) continue;
    const z: Vec = [(a[0] - b[0]) / length, (a[1] - b[1]) / length, (a[2] - b[2]) / length];
    const raw = add([0, 1, 0], z, -z[1]);
    const n = Math.hypot(...raw) || 1;
    const y: Vec = [raw[0] / n, raw[1] / n, raw[2] / n];
    const x: Vec = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
    const last = i === points.length - 1;
    out.push({ x: 0, y: 0, z: -length - 0.2, w: w * (last ? 0.72 : 1), d: 0.9, h: length + 0.4, color, top, frame: { o: a, x, y, z } });
  }
  return out;
}

/** Puño cerrado: nudillos, dedos marcados y pulgar cruzado. Para el lado derecho. */
export function fist(skin: Skin, w: number, d: number, h: number): Block[] {
  const grooves = (face: Face, v: number, tall: number): Patch[] => [0.23, 0.48, 0.73].map((u) => patch(face, u, v, 0.045, tall, skin.mark));
  return [
    {
      x: 0, y: 0, z: -h, w, d, h, color: skin.base, top: skin.top,
      patches: [
        patch('front', 0, 0, 1, 0.52, skin.dark), ...grooves('front', 0.04, 0.6), patch('front', 0, 0.62, 1, 0.09, skin.mark),
        // Con el brazo en alto se le ven los dedos doblados por detrás y por debajo.
        patch('bottom', 0, 0, 1, 1, skin.dark), ...grooves('bottom', 0, 0.62), patch('back', 0, 0, 1, 0.62, skin.dark), ...grooves('back', 0.04, 0.58), patch('back', 0, 0.62, 1, 0.08, skin.mark),
        patch('right', 0, 0, 1, 0.3, skin.dark), patch('right', 0.24, 0.3, 0.52, 0.07, skin.mark), patch('left', 0, 0, 1, 0.3, skin.dark),
        patch('front', 0.06, 0.74, 0.14, 0.14, GORE.dry), patch('front', 0.54, 0.76, 0.16, 0.12, GORE.dry),
      ],
    },
    { x: -w * 0.5, y: d * 0.18, z: -h * 0.84, w: 3.4, d: d * 0.56, h: h * 0.42, color: skin.base, top: skin.top, patches: [patch('front', 0, 0, 1, 1, skin.dark)] },
  ];
}
