/** Cubos redondeados: la silueta cierra, es convexa, y nada de lo que se pinta encima se sale de ella. */
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../src/config/characters';
import { type Block, buildSolids, type Face } from '../src/render/blocks';
import { character, devil, STANDING, zombie } from '../src/render/figures';
import { patch, pixels } from '../src/render/parts';
import { member } from '../src/render/squads';

/** Cuánto se sale un punto de un polígono convexo que gira como las caras. Negativo: está adentro. */
function outside(hull: readonly number[], x: number, y: number): number {
  let worst = -Infinity;
  for (let i = 0; i < hull.length; i += 2) {
    const [ax, ay, bx, by] = [hull[i], hull[i + 1], hull[(i + 2) % hull.length], hull[(i + 3) % hull.length]];
    const d = Math.hypot(bx - ax, by - ay);
    if (d < 1e-6) continue;
    worst = Math.max(worst, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d);
  }
  return worst;
}

/** Lo que más se sale de su silueta cualquier punto de unos cubos ya proyectados. Se junta en un número: comprobar punto por punto tarda segundos. */
function overflow(blocks: readonly Block[], angle: number): number {
  let worst = -Infinity;
  for (const { hull, pieces } of buildSolids(blocks, 0, 0, angle, {})) {
    for (const { points } of pieces) for (let i = 0; i < points.length; i += 2) worst = Math.max(worst, outside(hull, points[i], points[i + 1]));
  }
  return worst;
}

const cube = (more: Partial<Block> = {}): Block => ({ x: 0, y: 0, z: 0, w: 12, d: 10, h: 11, color: '#336699', ...more });
const ANGLES = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2 + 0.013);

describe('cubos redondeados', () => {
  it('la silueta es convexa y le falta la punta de cada esquina', () => {
    for (const angle of ANGLES) {
      const [round] = buildSolids([cube()], 0, 0, angle, {});
      const [sharp] = buildSolids([cube({ round: 0 })], 0, 0, angle, {});
      for (let i = 0; i < round.hull.length; i += 2) expect(outside(round.hull, round.hull[i], round.hull[i + 1])).toBeLessThan(1e-6);
      // Cada punta del cubo sin redondear queda por fuera. Donde dos lados van casi en línea no hay punta que quitar.
      const corners = sharp.hull.filter((_, i) => i % 4 < 2); // sin redondeo, cada esquina viene dos veces
      const n = corners.length;
      let cut = 0;
      for (let i = 0; i < n; i += 2) {
        const [x, y] = [corners[i], corners[i + 1]];
        const [a, b] = [Math.atan2(y - corners[(i + n - 1) % n], x - corners[(i + n - 2) % n]), Math.atan2(corners[(i + 3) % n] - y, corners[(i + 2) % n] - x)];
        if (Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) < 0.6) continue;
        expect(outside(round.hull, x, y)).toBeGreaterThan(0.3);
        cut++;
      }
      expect(cut).toBeGreaterThanOrEqual(4);
    }
  });

  it('ninguna cara ni parche se sale de la silueta, tampoco en las placas delgadas', () => {
    const faces: Face[] = ['top', 'front', 'back', 'left', 'right', 'bottom'];
    const patches = faces.flatMap((f) => [patch(f, 0, 0, 1, 0.3, '#111111'), patch(f, 0, 0.7, 0.3, 0.3, '#222222'), patch(f, 0.35, 0.4, 0.3, 0.2, '#333333')]);
    for (const shape of [cube({ patches }), cube({ h: 1.2, w: 20, d: 18, patches }), cube({ d: 0.8, patches }), cube({ roof: [0.7, 0.6], patches })]) {
      for (const angle of ANGLES) expect(overflow([shape], angle)).toBeLessThan(0.12);
    }
  });

  it('tampoco cuando una cara se ve casi de canto', () => {
    const edge = [patch('top', 0.2, 0.2, 0.4, 0.4, '#111111'), patch('left', 0, 0, 1, 0.4, '#222222')];
    for (let pitch = -1.6; pitch <= 1.6; pitch += 0.07) {
      for (const angle of [0.02, 0.05, 0.12, 0.79, 1.5, 1.55, 3.1]) expect(overflow([cube({ pitch, yaw: 0.06, patches: edge })], angle)).toBeLessThan(0.12);
    }
  });

  it('las figuras enteras también cumplen', () => {
    const all = [...CHARACTERS.map(({ id }) => character(id, 'ak47', STANDING)), zombie(0, STANDING), devil(STANDING), member('fbi', 0, STANDING), member('army', 1, STANDING), member('heavy', 0, STANDING)];
    for (const blocks of all) for (const angle of [0, 0.4, 0.785, 1.57, 2.4, 4]) expect(overflow(blocks, angle)).toBeLessThan(0.35);
  });

  it('un parche suelto se redondea; una franja que llega a los bordes, no', () => {
    const count = (p: ReturnType<typeof patch>): number => buildSolids([cube({ patches: [p] })], 0, 0, Math.PI / 2, {})[0].pieces.find((x) => x.color === p.color)!.points.length / 2;
    expect(count(patch('front', 0.3, 0.3, 0.3, 0.3, '#111111'))).toBeGreaterThan(4);
    expect(count(patch('front', 0, 0.4, 1, 0.2, '#111111'))).toBe(4);
  });

  it('en un dibujo por cuadritos solo se redondean las puntas de la mancha', () => {
    // Una ele: el codo no se toca, porque ahí el trazo sigue.
    const list = pixels('front', ['X..', 'X..', 'XXX'], { X: '#ffffff' });
    expect(list.map((p) => p.soft)).toEqual([12, 0, 7]);
  });
});
