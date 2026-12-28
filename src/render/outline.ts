/** Contornos de dibujos hechos con cuadros: las letras del juego y las manzanas de la ciudad. */

export type Loop = readonly (readonly [x: number, y: number])[];

/** Sigue el borde de los cuadros llenos. Cada vuelta trae solo las esquinas, con el relleno siempre a la derecha. */
export function cellLoops(cols: number, rows: number, full: (x: number, y: number) => boolean): Loop[] {
  const edges = new Map<string, [number, number][]>();
  const add = (x0: number, y0: number, x1: number, y1: number): void => {
    const key = `${x0},${y0}`;
    const list = edges.get(key);
    if (list) list.push([x1, y1]);
    else edges.set(key, [[x1, y1]]);
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!full(x, y)) continue;
      if (!full(x, y - 1)) add(x, y, x + 1, y);
      if (!full(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!full(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!full(x - 1, y)) add(x, y + 1, x, y);
    }
  }
  const loops: Loop[] = [];
  while (edges.size) {
    const [start] = edges.keys();
    let [x, y] = start.split(',').map(Number);
    let dx = 0;
    let dy = 0;
    const loop: [number, number][] = [];
    for (;;) {
      const key = `${x},${y}`;
      const list = edges.get(key);
      if (!list) break;
      // En un cruce, gira hacia dentro para no unir dos trazos que solo se tocan en la punta.
      let pick = 0;
      if (list.length > 1) pick = list.findIndex(([nx, ny]) => dx * (ny - y) - dy * (nx - x) > 0);
      const [nx, ny] = list.splice(Math.max(0, pick), 1)[0];
      if (list.length === 0) edges.delete(key);
      if (nx - x !== dx || ny - y !== dy) loop.push([x, y]);
      dx = nx - x;
      dy = ny - y;
      x = nx;
      y = ny;
    }
    // El punto de partida sobra si está en medio de un lado recto.
    const n = loop.length;
    const [a, b, z] = [loop[0], loop[1], loop[n - 1]];
    if ((a[0] === b[0] && a[0] === z[0]) || (a[1] === b[1] && a[1] === z[1])) loop.shift();
    loops.push(loop);
  }
  return loops;
}

/** Recorta cada esquina: devuelve dónde empieza y dónde termina el corte. */
export function cutCorners(loop: Loop, size: number): { x: number; y: number; from: [number, number]; to: [number, number] }[] {
  const n = loop.length;
  return loop.map(([x, y], i) => {
    const [px, py] = loop[(i + n - 1) % n];
    const [qx, qy] = loop[(i + 1) % n];
    const before = Math.hypot(x - px, y - py);
    const after = Math.hypot(qx - x, qy - y);
    const cut = Math.min(size, before / 2, after / 2);
    return {
      x, y,
      from: [x + ((px - x) / before) * cut, y + ((py - y) / before) * cut],
      to: [x + ((qx - x) / after) * cut, y + ((qy - y) / after) * cut],
    };
  });
}
