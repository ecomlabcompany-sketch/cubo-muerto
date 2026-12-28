/** Los personajes: datos completos y figuras que se dibujan bien con cualquier arma. */
import { describe, expect, it } from 'vitest';
import { PEOPLE, SOLDIERS } from '../src/config/agents';
import { CHARACTERS } from '../src/config/characters';
import { WEAPON_IDS } from '../src/config/weapons';
import { agent, agentOnRope, agentSeated } from '../src/render/agents';
import { type Block, buildSolids } from '../src/render/blocks';
import { shade } from '../src/render/color';
import { character, type Pose, STANDING } from '../src/render/figures';
import { INFANTRY } from '../src/render/heroes';
import { soldierLegs, soldierOnRope, soldierSeated, soldierUpper } from '../src/render/soldiers';
import { aircraft, member } from '../src/render/squads';

const POSES: readonly Pose[] = [STANDING, { ...STANDING, moving: true, step: 1.3, recoil: 1, time: 0.4 }];

/** Lo que recibe quien pinta la figura: los puntos y los colores de cada cara, parche y borde suave. */
function sketch(blocks: readonly Block[], dir: number, fall = 0): { points: number[]; colors: Set<string> } {
  const points: number[] = [];
  const colors = new Set<string>();
  for (const { hull, pieces, softs } of buildSolids(blocks, 0, 0, (dir / 8) * Math.PI * 2, { fall })) {
    points.push(...hull);
    for (const p of pieces) {
      points.push(...p.points);
      colors.add(shade(p.color, p.light));
    }
    for (const s of softs) points.push(...s.points, s.edge, s.inside);
  }
  return { points, colors };
}

describe('personajes', () => {
  it('cada uno tiene identificador y nombre propios, y su oficio', () => {
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length);
    expect(new Set(CHARACTERS.map((c) => c.name)).size).toBe(CHARACTERS.length);
    for (const c of CHARACTERS) expect(c.role.length).toBeGreaterThan(0);
  });

  it.each(CHARACTERS)('$name se dibuja con todas las armas, hacia los ocho lados y al caer', ({ id }) => {
    for (const weapon of WEAPON_IDS) {
      for (const pose of POSES) {
        const blocks = character(id, weapon, pose);
        for (let dir = 0; dir < 8; dir++) {
          const { points, colors } = sketch(blocks, dir, pose === STANDING ? 0 : 0.6);
          expect(points.every(Number.isFinite)).toBe(true);
          expect([...colors].every((c) => /^rgb\(\d+,\d+,\d+\)$/.test(c))).toBe(true);
        }
      }
    }
  });

  it.each(PEOPLE.map((name, i) => [name, i] as const))('%s, del helicóptero, se dibuja de pie, en la cuerda, sentado y al caer', (_name, i) => {
    for (const blocks of [agent(i, POSES[0]), agent(i, POSES[1]), agentOnRope(i), agentSeated(i)]) {
      for (let dir = 0; dir < 8; dir++) {
        for (const fall of [0, 0.6, 1]) {
          const { points, colors } = sketch(blocks, dir, fall);
          expect(points.every(Number.isFinite)).toBe(true);
          expect([...colors].every((c) => /^rgb\(\d+,\d+,\d+\)$/.test(c))).toBe(true);
        }
      }
    }
    // Las letras de la espalda y de la gorra son las del uniforme: amarillas en todos.
    expect(agent(i, STANDING).flatMap((b) => b.patches ?? []).filter((p) => p.color === '#ffd42e').length).toBeGreaterThan(20);
  });

  it.each(SOLDIERS.map((name, i) => [name, i] as const))('%s, soldado, se dibuja de pie, en la cuerda, sentado y al caer', (_name, i) => {
    for (const blocks of [member('army', i, POSES[0]), member('army', i, POSES[1]), soldierOnRope(i), soldierSeated(i)]) {
      for (let dir = 0; dir < 8; dir++) {
        for (const fall of [0, 0.6, 1]) {
          const { points, colors } = sketch(blocks, dir, fall);
          expect(points.every(Number.isFinite)).toBe(true);
          expect([...colors].every((c) => /^rgb\(\d+,\d+,\d+\)$/.test(c))).toBe(true);
        }
      }
    }
  });

  it('los soldados visten el uniforme de Beto pieza por pieza, y cada uno tiene su cara', () => {
    const z = 8;
    const has = (blocks: readonly Block[], piece: Block): boolean => blocks.some((b) => JSON.stringify(b) === JSON.stringify(piece));
    const uniform = [...INFANTRY.torso(z), ...INFANTRY.radio(z), ...INFANTRY.helmet(z)];
    const beto = character('beto', 'pistol', STANDING);
    for (const piece of [...uniform, ...soldierLegs(STANDING)]) expect(has(beto, piece)).toBe(true);
    const faces = SOLDIERS.map((_, i) => {
      const blocks = soldierUpper(i, STANDING);
      for (const piece of uniform) expect(has(blocks, piece)).toBe(true);
      return JSON.stringify(blocks.filter((b) => !has(uniform, b)));
    });
    expect(new Set(faces).size).toBe(SOLDIERS.length);
  });

  it.each(['fbi', 'army'] as const)('el helicóptero de %s se dibuja hacia los dos lados, lleno y vacío, y no lleva marcas', (squad) => {
    for (const side of [1, -1] as const) {
      for (const seated of [[0, 1, 2], [null, 1, null], []]) expect(sketch(aircraft(squad, true, side, seated), side > 0 ? 0 : 4).points.every(Number.isFinite)).toBe(true);
      expect(aircraft(squad, true, side, []).flatMap((b) => b.patches ?? []).some((p) => p.color === '#ffd42e')).toBe(false);
    }
  });

  it('Octavio no lleva dibujos fuera de su ropa', () => {
    for (const weapon of WEAPON_IDS) {
      for (const { patches = [] } of character('octavio', weapon, STANDING)) {
        for (const { u, v, w, h } of patches) {
          expect(Math.min(u, v)).toBeGreaterThanOrEqual(-0.001);
          expect(Math.max(u + w, v + h)).toBeLessThanOrEqual(1.01);
        }
      }
    }
  });

  it('con el lanzallamas, los tanques reemplazan la caída trasera del poncho', () => {
    const behind = (weapon: 'pistol' | 'flamethrower'): number =>
      character('octavio', weapon, STANDING).filter((b) => b.color === '#f8f5ec' && b.y < -5).length;
    expect(behind('pistol')).toBe(1);
    expect(behind('flamethrower')).toBe(0);
  });
});
