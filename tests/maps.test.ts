import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/world/maps';
import { parseMap } from '../src/world/map';
import { validateMap } from '../src/world/validate';

describe('mapas', () => {
  it('son 23, con nombre e identificador únicos', () => {
    expect(MAPS).toHaveLength(23);
    expect(new Set(MAPS.map((m) => m.id)).size).toBe(23);
    expect(new Set(MAPS.map((m) => m.name)).size).toBe(23);
  });

  it.each(MAPS.map((m) => [m.name, m] as const))('%s es válido', (_name, map) => {
    expect(validateMap(map)).toEqual([]);
  });

  it('detecta mapas rotos', () => {
    const broken = (grid: string): string[] => validateMap(parseMap('x', `nombre: X\n---\n${grid}`));
    expect(broken('####\n#1.#\n#2..\n####').join()).toContain('borde abierto');
    expect(broken('E###E#\n#1#.+#\n#2#.+#\n######').join()).toContain('zona aislada');
    expect(broken('######\n#1..2#\n######').join()).toContain('entradas');
  });
});
