import { describe, expect, it } from 'vitest';
import { COMBO, SCORE } from '../src/config/balance';
import { Combo, levelDuration } from '../src/systems/combo';

const DT = 1 / 60;
const wait = (c: Combo, seconds: number): number => {
  let lost = 0;
  for (let t = 0; t < Math.round(seconds * 60); t++) lost += c.update(DT);
  return lost;
};

describe('multiplicador', () => {
  it('sube uno por baja y puntúa con el valor vigente antes de subir', () => {
    const c = new Combo();
    expect(c.multiplier).toBe(1);
    expect(c.kill(SCORE.zombie)).toBe(100);
    expect(c.multiplier).toBe(2);
    expect(c.kill(SCORE.zombie)).toBe(200);
    expect(c.kill(SCORE.devil)).toBe(3000);
    expect(c.multiplier).toBe(4);
  });

  it('cada baja recarga el medidor', () => {
    const c = new Combo();
    c.kill(100);
    wait(c, 2);
    expect(c.fraction).toBeLessThan(0.5);
    c.kill(100);
    expect(c.fraction).toBe(1);
  });

  it('al vaciarse baja un nivel, recarga y sigue bajando hasta x1', () => {
    const c = new Combo();
    for (let i = 0; i < 4; i++) c.kill(100);
    expect(c.multiplier).toBe(5);
    expect(wait(c, levelDuration(5) + 0.05)).toBe(1);
    expect(c.multiplier).toBe(4);
    expect(c.fraction).toBeGreaterThan(0.9);
    wait(c, 60);
    expect(c.multiplier).toBe(1);
    expect(c.fraction).toBe(0);
    expect(c.best).toBe(5);
  });

  it('cuanto más alto, más rápido decae', () => {
    expect(levelDuration(1)).toBeCloseTo(3.2, 5);
    expect(levelDuration(30)).toBeCloseTo(1.39, 2);
    expect(levelDuration(50)).toBeCloseTo(1.0, 2);
    expect(levelDuration(500)).toBe(COMBO.minDuration);
    for (let m = 2; m < 130; m++) expect(levelDuration(m)).toBeLessThanOrEqual(levelDuration(m - 1));
  });

  it('espera un momento al empezar antes de decaer', () => {
    const c = new Combo(50);
    wait(c, COMBO.startGrace - 0.1);
    expect(c.multiplier).toBe(50);
    wait(c, 3);
    expect(c.multiplier).toBeLessThan(50);
  });
});
