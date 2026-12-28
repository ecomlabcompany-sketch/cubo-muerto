import { describe, expect, it } from 'vitest';
import { layoutFor } from '../src/core/screen';
import type { Airlift } from '../src/entities/entities';
import { zoomFor } from '../src/render/camera';
import { flightAt, planRoute } from '../src/render/helicopter';
import { TIMES } from '../src/weapons/airlift';
import { MAPS } from '../src/world/maps';
import { cmd, makeWorld, run } from './helpers';

/** Ventanas reales: 4:3, portátil, 16:9, navegador maximizado en 4K, ultra ancha, media pantalla y vertical. */
const WINDOWS: readonly (readonly [w: number, h: number, density: number])[] = [
  [1280, 960, 1], [1366, 768, 1], [1366, 630, 1], [1920, 1080, 1], [1280, 586, 3], [1280, 720, 3], [3440, 1440, 1], [5120, 1440, 1], [960, 1000, 1], [500, 900, 2],
];

describe('pantalla', () => {
  it('llena cualquier ventana y la caja de los menús siempre cabe entera', () => {
    for (const [w, h, density] of WINDOWS) {
      const s = layoutFor(w, h, density);
      expect(s.pixelW / s.pixelH).toBeCloseTo(w / h, 1);
      expect(s.w).toBeGreaterThan(639);
      expect(s.h).toBeGreaterThan(479);
      expect(Math.min(s.w - 640, s.h - 480)).toBeLessThan(2);
    }
  });

  it('en 4:3 queda exactamente como siempre', () => {
    expect(layoutFor(1280, 960, 1)).toEqual({ pixelW: 1280, pixelH: 960, scale: 2, w: 640, h: 480 });
    expect(layoutFor(1280, 960, 3)).toEqual({ pixelW: 1920, pixelH: 1440, scale: 3, w: 640, h: 480 });
  });

  it('en un 4K maximizado conserva la nitidez, y ninguna ventana pasa del tope de píxeles', () => {
    expect(layoutFor(1280, 586, 3).scale).toBe(3);
    for (const [w, h, density] of WINDOWS) {
      const s = layoutFor(w, h, density);
      expect(s.pixelW * s.pixelH).toBeLessThan(4_710_000);
    }
  });
});

describe('cámara', () => {
  it('ningún mapa deja un borde vacío, en ninguna ventana ni modo', () => {
    for (const map of MAPS) {
      for (const [w, h, density] of WINDOWS) {
        const s = layoutFor(w, h, density);
        for (const views of [1, 2]) {
          const zoom = zoomFor(map, s.w / views, s.h, views);
          expect(s.w / views / zoom).toBeLessThanOrEqual(map.width + 0.01);
          expect(s.h / zoom).toBeLessThanOrEqual(map.height + 0.01);
        }
      }
    }
  });

  it('mantiene el tamaño de siempre mientras el mapa alcance', () => {
    for (const map of MAPS) expect(zoomFor(map, 640, 480)).toBe(1);
    for (const map of MAPS) expect(zoomFor(map, 853, 480)).toBe(1);
    // Ni una ultra ancha ni una vertical muestran menos que las 640×480 de siempre si el mapa alcanza.
    const city = MAPS.find((m) => m.id === 'cuarentena')!;
    expect(zoomFor(city, 1146, 480)).toBe(1);
    expect(zoomFor(city, 640, 1152)).toBe(1);
    const small = MAPS.find((m) => m.id === 'la-mesa')!;
    expect(zoomFor(small, 1049, 480)).toBeCloseTo(1049 / 980, 3);
  });
});

describe('cooperativo a lo ancho', () => {
  const open = MAPS.find((m) => m.id === 'tierra-de-nadie')!;

  it('se separan hasta la orilla de la pantalla nueva', () => {
    const w = makeWorld({ mode: 'coop', map: open });
    w.survival!.breakIn = 1e9;
    w.view.w = 1049;
    run(w, 9, [cmd({ x: 1 }), cmd({ x: -1 })]);
    const gap = Math.abs(w.players[0].x - w.players[1].x);
    expect(gap).toBeGreaterThan(640);
    expect(gap).toBeLessThanOrEqual(1049 - 60);
  });

  it('si la ventana se achica no tira de ellos, solo les impide alejarse más', () => {
    const w = makeWorld({ mode: 'coop', map: open });
    w.survival!.breakIn = 1e9;
    w.view.w = 1049;
    run(w, 9, [cmd({ x: 1 }), cmd({ x: -1 })]);
    const [a, b] = w.players;
    const before = [a.x, b.x];
    w.view.w = 640;
    run(w, 1);
    expect([a.x, b.x].map(Math.round)).toEqual(before.map(Math.round));
    run(w, 1, [cmd({ x: 1 }), cmd({ x: -1 })]);
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(Math.abs(before[0] - before[1]) + 0.5);
  });
});

describe('helicópteros en pantalla ancha', () => {
  const lift = (side: 1 | -1): Airlift => ({
    squad: 'army', owner: 0, x: 1500, y: 700, heading: 0, side, age: 0, flight: -0.5, people: [0, 1, 2], spots: [], landed: 0, hanging: null,
  });

  // También con el lugar de bajada fuera de la vista, si el jugador ya se alejó caminando.
  const VIEWS = [100, 460, 1000, 1440, 1800];
  const hidden = (at: number, view: { x: number; w: number }): boolean => at < view.x - 100 || at > view.x + view.w + 100;

  it('aparecen y desaparecen fuera de lo que se ve, por los dos lados', () => {
    for (const side of [1, -1] as const) {
      for (const x of VIEWS) {
        const l = lift(side);
        const view = { x, y: 460, w: 1049, h: 480 };
        planRoute(l, [view]);
        expect(hidden(flightAt(l, 0).x, view)).toBe(true);
        // Mientras se va, el jugador puede caminar hacia cualquiera de los dos lados.
        for (const moved of [-340, 0, 340]) expect(hidden(flightAt(l, TIMES[l.squad].gone - 0.01).x, { x: x + moved, w: view.w })).toBe(true);
      }
    }
  });

  it('su recorrido no da saltos aunque la vista cambie en pleno vuelo', () => {
    for (const side of [1, -1] as const) {
      const l = lift(side);
      let last: number | null = null;
      for (let t = -0.5; t < TIMES.fbi.gone; t += 1 / 60) {
        l.flight = t;
        planRoute(l, [{ x: 900 + Math.sin(t * 2) * 300, y: 460, w: 1049, h: 480 }]);
        if (t < 0) continue;
        const { x } = flightAt(l, t);
        if (last !== null) expect(Math.abs(x - last)).toBeLessThan(35);
        last = x;
      }
    }
  });

  it('en 4:3 vuelan igual que siempre', () => {
    const l = lift(1);
    planRoute(l, [{ x: 1200, y: 460, w: 640, h: 480 }]);
    expect(flightAt(l, 0).x).toBeCloseTo(1500 - 590, 6);
  });
});
