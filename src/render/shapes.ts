/**
 * Formas de esquinas suaves, calculadas punto por punto. Los recortes del lienzo (`clip`) no sirven para esto: en los otros hilos salen
 * con el borde dentado.
 */

/** Recorta un polígono convexo con la recta que pasa por a y b: se queda lo que está del lado de adentro. Si no sobra nada, lo devuelve igual. */
export function trim(p: number[], ax: number, ay: number, bx: number, by: number): number[] {
  const n = p.length;
  let whole = true;
  for (let i = 0; i < n && whole; i += 2) whole = (bx - ax) * (p[i + 1] - ay) - (by - ay) * (p[i] - ax) <= 0;
  if (whole) return p;
  const out: number[] = [];
  let x0 = p[n - 2];
  let y0 = p[n - 1];
  let d0 = (bx - ax) * (y0 - ay) - (by - ay) * (x0 - ax);
  for (let i = 0; i < n; i += 2) {
    const x1 = p[i];
    const y1 = p[i + 1];
    const d1 = (bx - ax) * (y1 - ay) - (by - ay) * (x1 - ax);
    if (d0 <= 0 !== d1 <= 0) {
      const t = d0 / (d0 - d1);
      out.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
    if (d1 <= 0) out.push(x1, y1);
    x0 = x1;
    y0 = y1;
    d0 = d1;
  }
  return out;
}

/** Recorta un polígono convexo con toda una silueta, también convexa, que gira contra las manecillas del reloj en pantalla. */
export function within(hull: readonly number[], shape: number[]): number[] {
  let out = shape;
  const n = hull.length;
  for (let i = 0; i < n && out.length > 0; i += 2) out = trim(out, hull[i], hull[i + 1], hull[(i + 2) % n], hull[(i + 3) % n]);
  return out;
}

/** Contorno convexo de unos puntos sueltos, siempre en el mismo sentido. */
export function wrap(p: readonly number[]): number[] {
  const points = Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: typeof points): (readonly [number, number])[] => {
    const out: (readonly [number, number])[] = [];
    for (const q of list) {
      for (let n = out.length; n > 1; n--) {
        const [a, b] = [out[n - 2], out[n - 1]];
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 1e-6) break;
        out.pop();
      }
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(points), ...half(points.reverse())].flat();
}

/** Cuánto se mete hacia adentro el borde de un rectángulo de esquinas redondas, a `v` unidades de su orilla de arriba o de abajo. */
export const inset = (r: number, v: number): number => (v >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - v) ** 2)));

/** Rectángulo de esquinas redondas como polígono, para recortar con él. */
export function roundBox(x: number, y: number, w: number, h: number, r: number): number[] {
  const out: number[] = [];
  const corner = (cx: number, cy: number, from: number): void => {
    for (let i = 0; i <= 5; i++) {
      const a = from - (i / 5) * (Math.PI / 2);
      out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  if (r <= 0) return [x, y, x, y + h, x + w, y + h, x + w, y];
  corner(x + r, y + r, -Math.PI / 2);
  corner(x + r, y + h - r, Math.PI);
  corner(x + w - r, y + h - r, Math.PI / 2);
  corner(x + w - r, y + r, 0);
  return out;
}

/** Lo que tienen en común un lienzo y un trazo suelto. */
type Pen = Pick<CanvasRenderingContext2D, 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'closePath'>;

/** Traza un polígono de esquinas redondas: x, y, x, y… `r` es cuánto se redondean todas, o cada una por su cuenta. */
export function smooth(pen: Pen, p: readonly number[], r: number | readonly number[]): void {
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const [x, y] = [p[i * 2], p[i * 2 + 1]];
    const [px, py] = [p[((i + n - 1) % n) * 2], p[((i + n - 1) % n) * 2 + 1]];
    const [qx, qy] = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]];
    const [before, after] = [Math.hypot(x - px, y - py) || 1, Math.hypot(qx - x, qy - y) || 1];
    const cut = Math.min(typeof r === 'number' ? r : r[i], before / 2, after / 2);
    const [ax, ay] = [x + ((px - x) / before) * cut, y + ((py - y) / before) * cut];
    if (i === 0) pen.moveTo(ax, ay);
    else pen.lineTo(ax, ay);
    if (cut > 0) pen.quadraticCurveTo(x, y, x + ((qx - x) / after) * cut, y + ((qy - y) / after) * cut);
  }
  pen.closePath();
}

/** Pinta de una vez un rectángulo de esquinas redondas. */
export function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
