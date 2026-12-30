/** La sangre y las marcas del suelo: duran un minuto cada una y se desvanecen al final. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Decals, FADES, LASTS } from '../src/render/decals';
import { CHUNK } from '../src/render/ground';

/** Lienzo de mentira: recuerda qué marcas tiene pintadas. */
class Sheet {
  marks: string[] = [];
  constructor(public width: number, public height: number) {}
  getContext(): unknown {
    return { setTransform() {}, clearRect: () => (this.marks = []), mark: (name: string) => this.marks.push(name) };
  }
}

const everywhere = { x: 0, y: 0, w: CHUNK * 4, h: CHUNK * 4 };

describe('manchas del suelo', () => {
  beforeEach(() => void vi.stubGlobal('OffscreenCanvas', Sheet));
  afterEach(() => void vi.unstubAllGlobals());

  const drop = (decals: Decals, name: string, x = 100, y = 100): void => decals.stamp(x, y, 20, (ctx) => (ctx as unknown as { mark(n: string): void }).mark(name));
  const wait = (decals: Decals, seconds: number): void => {
    for (let i = 0; i < Math.round(seconds * 60); i++) decals.update(1 / 60);
  };
  /** Con cuánta fuerza se ve cada marca, de 0 a 1. */
  const seen = (decals: Decals): Record<string, number> => {
    const found: Record<string, number> = {};
    const ctx = { globalAlpha: 1, drawImage(sheet: Sheet) { for (const m of sheet.marks) found[m] = (found[m] ?? 0) + this.globalAlpha; } };
    decals.draw(ctx as unknown as CanvasRenderingContext2D, everywhere);
    expect(ctx.globalAlpha).toBe(1);
    return found;
  };

  it('se ve completa hasta los últimos segundos, se va borrando y al minuto ya no está', () => {
    const decals = new Decals(1.5);
    drop(decals, 'sangre');
    expect(seen(decals)).toEqual({ sangre: 1 });
    wait(decals, LASTS - FADES - 0.1);
    expect(seen(decals)).toEqual({ sangre: 1 });
    wait(decals, 0.1 + FADES / 2);
    expect(seen(decals).sangre).toBeCloseTo(0.5, 1);
    wait(decals, FADES / 2 + 0.1);
    expect(seen(decals)).toEqual({});
    expect(decals.stained).toBe(0);
  });

  it('cada una lleva su propio reloj', () => {
    const decals = new Decals(1.5);
    drop(decals, 'vieja');
    wait(decals, 30);
    drop(decals, 'nueva');
    wait(decals, LASTS - 30 + 0.1);
    expect(seen(decals)).toEqual({ nueva: 1 });
    wait(decals, 30);
    expect(seen(decals)).toEqual({});
  });

  it('una que cae entre varios trozos se borra pareja', () => {
    const decals = new Decals(1.5);
    drop(decals, 'antes', 100, 100);
    wait(decals, 1);
    drop(decals, 'grande', CHUNK, CHUNK);
    expect(seen(decals).grande).toBe(4);
    wait(decals, LASTS - 1 - FADES / 2);
    expect(seen(decals).grande / 4).toBeCloseTo(seen(decals).antes, 5);
  });

  it('con la partida en pausa no corre el tiempo', () => {
    const decals = new Decals(1.5);
    drop(decals, 'sangre');
    for (let i = 0; i < 9999; i++) seen(decals);
    expect(seen(decals)).toEqual({ sangre: 1 });
  });
});
