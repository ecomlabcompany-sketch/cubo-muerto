import { describe, expect, it } from 'vitest';
import { renderSound, SAMPLE_RATE, SOUND_IDS } from '../src/core/synth';

describe('sonidos', () => {
  it.each(SOUND_IDS)('%s: sin valores inválidos, sin saturar y con final suave', (id) => {
    const s = renderSound(id);
    let peak = 0;
    let sum = 0;
    for (const v of s) {
      expect(Number.isFinite(v)).toBe(true);
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
    }
    expect(peak).toBeCloseTo(0.92, 2);
    expect(Math.sqrt(sum / s.length)).toBeGreaterThan(0.02);
    expect(Math.abs(s[s.length - 1])).toBeLessThan(0.02);
    expect(s.length / SAMPLE_RATE).toBeLessThan(2.2);
  });
});
