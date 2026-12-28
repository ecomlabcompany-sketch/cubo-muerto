const parsed = new Map<string, [number, number, number]>();
const shades = new Map<string, string>();

function rgb(hex: string): [number, number, number] {
  let c = parsed.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    parsed.set(hex, c);
  }
  return c;
}

/** Aclara (k > 1) u oscurece (k < 1) un color #rrggbb. */
export function shade(hex: string, k: number): string {
  const level = Math.round(k * 40);
  const key = hex + level;
  let out = shades.get(key);
  if (!out) {
    const f = level / 40;
    const [r, g, b] = rgb(hex);
    const part = (v: number): number => Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1));
    out = `rgb(${part(r)},${part(g)},${part(b)})`;
    shades.set(key, out);
  }
  return out;
}

export function alpha(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Mezcla dos colores: t = 0 da el primero y t = 1 el segundo. */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  const part = (i: number): string => Math.round(x[i] + (y[i] - x[i]) * t).toString(16).padStart(2, '0');
  return `#${part(0)}${part(1)}${part(2)}`;
}
