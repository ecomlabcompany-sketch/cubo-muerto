/**
 * El Cuervo: transporte pesado con camuflaje de bosque y sin marcas, para los soldados. Llega con las puertas corridas y
 * ellos sentados en el borde. La nariz mira hacia +y y z = 0 es lo más bajo de las ruedas. Medidas en unidades de mundo.
 */
import type { Block, Patch } from './blocks';
import type { Craft } from './helicopter';
import { patch, pixels } from './parts';

const OLIVE = { side: '#6f7d49', top: '#7f8e54', dark: '#465230', edge: '#94a269', line: '#2a301c' };
/** Manchas del camuflaje: verde oscuro, café y negro. */
const SPOTS = { D: '#4c5a33', B: '#7b6440', K: '#2f3624' };
const GLASS = { side: '#33505d', top: '#446a79', shine: '#9cc6d3', dark: '#203038' };
const METAL = { dark: '#33372f', mid: '#50564a', light: '#868d7c' };
const TIRE = '#16171a';
const CABIN = { dark: '#0e0f0d', wall: '#25281f' };
const RED = '#ff4a35';
const LAMP = '#fff0b8';

const FLANKS = ['left', 'right'] as const;
/** Lo mismo a cada costado. */
const both = (make: (side: -1 | 1, face: 'left' | 'right') => Block[]): Block[] => [...make(-1, 'left'), ...make(1, 'right')];
/** Parche en un costado, medido desde la cola. */
const flank = (face: 'left' | 'right', at: number, width: number, v: number, h: number, color: string): Patch =>
  patch(face, face === 'right' ? at : 1 - at - width, v, width, h, color);
const camoTop = (rows: readonly string[]): readonly Patch[] => pixels('top', rows, SPOTS);
/** Camuflaje de los dos costados, dibujado desde la cola: así las manchas siguen de una pieza a otra. */
const camoFlanks = (rows: readonly string[]): Patch[] => [...pixels('right', rows, SPOTS), ...pixels('left', rows.map((r) => [...r].reverse().join('')), SPOTS)];

function fuselage(blink: boolean, near: 1 | -1): Block[] {
  return [
    // Ruedas principales y de cola.
    ...both((s, face) => [
      { x: s * 23, y: 25, z: 4, w: 4, d: 5, h: 10, color: METAL.dark, top: METAL.mid },
      { x: s * 25, y: 25, z: 0, w: 5.4, d: 11, h: 7, color: TIRE, patches: [patch(face, 0.28, 0.24, 0.44, 0.52, METAL.mid)] },
      { x: s * 25, y: 25, z: 1.8, w: 5.2, d: 7.4, h: 9, color: TIRE, patches: [patch(face, 0.22, 0.1, 0.56, 0.42, METAL.mid)] },
    ]),
    { x: 0, y: -108, z: 12, w: 2.6, d: 4, h: 16, color: METAL.dark, pitch: 0.24 },
    { x: 0, y: -110, z: 6, w: 4, d: 9, h: 9, color: TIRE },
    // Cabina de carga, abierta por los dos costados.
    {
      x: 0, y: 2, z: 11, w: 45, d: 60, h: 31, color: OLIVE.side, top: OLIVE.top, roof: [0.84, 1],
      patches: [
        ...camoTop(['DDD....BB.', 'DDDD..BBBB', '..DD...BB.', 'K....D....', 'KK..DDDD..', '.....DD..K', 'BB......KK', 'BBB..K....']),
        ...camoFlanks(['..DDD.....BB', 'K..DD....BBB', 'KK......B...', '...BB......D', 'D.BBBB....DD', 'DD.BB....DDD']),
        ...FLANKS.flatMap((f) => [
          flank(f, 0.34, 0.5, 0.05, 0.8, CABIN.dark), flank(f, 0.4, 0.38, 0.1, 0.26, CABIN.wall), flank(f, 0.52, 0.16, 0.72, 0.06, '#a12c20'),
          flank(f, 0.9, 0.02, 0, 1, OLIVE.line), flank(f, 0.08, 0.18, 0.46, 0.3, GLASS.dark),
        ]),
        patch('top', 0.04, 0.985, 0.92, 0.015, OLIVE.line), patch('top', 0.04, 0, 0.92, 0.015, OLIVE.line),
      ],
    },
    // Puertas corredizas, corridas hacia atrás.
    ...both((s, face) => [{
      x: s * 22.6, y: -20.6, z: 13, w: 1.8, d: 29, h: 23, color: OLIVE.side, top: OLIVE.edge, bias: s * near * 9,
      patches: [...camoFlanks(['.BB..DD', 'BBB...D', '.B..K..', 'D..KK..']), patch(face, 0.14, 0.44, 0.32, 0.36, GLASS.side), patch(face, 0.54, 0.44, 0.32, 0.36, GLASS.side), patch(face, 0.2, 0.58, 0.07, 0.18, GLASS.shine), patch(face, 0, 0.06, 1, 0.04, OLIVE.line)],
    }]),
    // Cabina de mando: puertas abajo y vidrios arriba.
    {
      x: 0, y: 43, z: 11, w: 45, d: 22, h: 16, color: OLIVE.side, top: OLIVE.top, roof: [0.917, 1], nose: [0.8, 1],
      patches: [
        ...camoFlanks(['BB..DD', '.B...D', 'D..KK.']),
        ...FLANKS.flatMap((f) => [flank(f, 0.12, 0.6, 0.12, 0.03, OLIVE.line), flank(f, 0.12, 0.03, 0.12, 0.76, OLIVE.line), flank(f, 0.69, 0.03, 0.12, 0.76, OLIVE.line), flank(f, 0.2, 0.1, 0.62, 0.08, METAL.light)]),
      ],
    },
    {
      x: 0, y: 43, z: 27, w: 41.3, d: 22, h: 15, color: OLIVE.side, top: OLIVE.top, roof: [0.915, 0.34, -0.33], nose: [0.8, 1],
      patches: [
        patch('top', 0.08, 0.1, 0.36, 0.72, GLASS.top), patch('top', 0.56, 0.1, 0.36, 0.72, GLASS.top),
        ...[0.04, 0.36, 0.68].map((u) => patch('front', u, 0.08, 0.28, 0.82, GLASS.side)),
        ...[[0.1, 0.06], [0.18, 0.024], [0.42, 0.06], [0.76, 0.05]].map(([u, w]) => patch('front', u, 0.24, w, 0.54, GLASS.shine)),
        ...FLANKS.flatMap((f) => [flank(f, 0.12, 0.66, 0.08, 0.78, GLASS.side), flank(f, 0.2, 0.08, 0.2, 0.52, GLASS.shine)]),
      ],
    },
    { x: 0, y: 59.5, z: 12, w: 36, d: 12, h: 15, color: OLIVE.side, top: OLIVE.top, nose: [0.64, 0.5, 0.12], roof: [0.917, 1], patches: [...camoTop(['..DDD.', 'BB..D.', 'BBB...']), patch('top', 0.12, 0.22, 0.76, 0.05, OLIVE.line)] },
    { x: 0, y: 63, z: 6, w: 8, d: 7, h: 7.6, color: OLIVE.dark, top: OLIVE.side, patches: [patch('front', 0.2, 0.2, 0.6, 0.6, '#2c6f86'), patch('front', 0.3, 0.5, 0.2, 0.2, GLASS.shine)] },
    // Faros a los lados de la nariz.
    ...both((s) => [{ x: s * 13, y: 60, z: 9.4, w: 4.4, d: 5, h: 4.4, color: OLIVE.dark, top: OLIVE.side, patches: [patch('front', 0.14, 0.14, 0.72, 0.72, LAMP)] }]),
    {
      x: 0, y: -40, z: 11, w: 45, d: 24, h: 31, color: OLIVE.side, top: OLIVE.top, roof: [0.84, 1], tail: [0.38, 0.4, 0.52],
      patches: [...camoTop(['.BB...', 'BBBB.D', '.B..DD', 'K..DDD']), ...camoFlanks(['D..BB.', 'DD.BBB', '.K..B.']), ...FLANKS.flatMap((f) => [flank(f, 0.5, 0.26, 0.42, 0.26, OLIVE.dark), flank(f, 0.97, 0.03, 0, 1, OLIVE.line)])],
    },
    // Dos motores, con rejillas y escape, a los lados del soporte del rotor.
    ...both((s, face) => [
      {
        x: s * 12, y: -4, z: 41, w: 14, d: 42, h: 11, color: OLIVE.side, top: OLIVE.top, nose: [0.84, 0.8, 0.06], tail: [0.8, 0.74, 0.1], roof: [0.78, 0.98], bias: 1,
        patches: [
          ...camoTop(s > 0 ? ['.DD', 'DD.', '..B', 'BB.', 'K..', '.KD'] : ['BB.', '.B.', 'D..', 'DD.', '..K', 'B.K']),
          patch('front', 0.14, 0.14, 0.72, 0.72, OLIVE.line), patch('front', 0.3, 0.3, 0.4, 0.4, METAL.dark),
          ...[0.16, 0.24, 0.32].map((v) => patch('top', 0.16, v, 0.68, 0.035, OLIVE.line)), patch('top', 0, 0.62, 1, 0.02, OLIVE.line), flank(face, 0.44, 0.02, 0, 1, OLIVE.line), flank(face, 0.12, 0.2, 0.3, 0.4, OLIVE.dark),
        ],
      },
      { x: s * 14, y: -28, z: 43, w: 9, d: 9, h: 7, color: METAL.dark, top: METAL.mid, patches: [patch('back', 0.14, 0.14, 0.72, 0.72, TIRE)], bias: 2 },
    ]),
    {
      x: 0, y: 3, z: 41, w: 13, d: 40, h: 16, color: OLIVE.side, top: OLIVE.edge, nose: [0.7, 0.5], tail: [0.66, 0.4], roof: [0.62, 0.7], bias: 6,
      patches: [patch('top', 0.2, 0.1, 0.6, 0.1, OLIVE.line), patch('front', 0.2, 0.24, 0.6, 0.46, OLIVE.line)],
    },
    { x: 0, y: 4, z: 56, w: 5, d: 5, h: 6, color: METAL.dark, top: METAL.mid, bias: 9 },
    { x: 0, y: 4, z: 61, w: 13, d: 13, h: 3, color: OLIVE.dark, top: METAL.dark, yaw: 0.35, bias: 12 },
    { x: 0, y: 4, z: 64, w: 6, d: 6, h: 2, color: METAL.dark, top: METAL.light, yaw: 0.35, bias: 14 },
    // Cola robusta, plano ancho y timón inclinado.
    {
      x: 0, y: -86, z: 26, w: 17, d: 70, h: 13.6, color: OLIVE.side, top: OLIVE.top, tail: [0.6, 0.66, 0.34], roof: [0.72, 1],
      patches: [
        ...camoTop(['.DD', 'DDD', '...', 'BB.', '.BB', 'K..', '.DD', 'DD.', '..B']), ...camoFlanks(['DD..BB..K..DD', 'D..BBB.KK...D', '..K.B....BB..']),
        patch('top', 0.38, 0, 0.24, 1, OLIVE.edge), patch('top', 0, 0.36, 1, 0.02, OLIVE.line), patch('top', 0, 0.7, 1, 0.02, OLIVE.line),
      ],
    },
    { x: 0, y: -114, z: 31, w: 58, d: 15, h: 2.4, color: OLIVE.side, top: OLIVE.top, nose: [0.96, 1], bias: 2, patches: [...camoTop(['..DD....BB', 'B..DD..BBB', 'BB....D...']), patch('top', 0, 0.24, 1, 0.05, OLIVE.line), patch('top', 0, 0.9, 1, 0.1, OLIVE.edge)] },
    { x: 0, y: -122, z: 32, w: 5, d: 19, h: 33, color: OLIVE.side, top: OLIVE.edge, roof: [0.7, 0.62], pitch: -0.4, pivotY: -122, pivotZ: 32, bias: 3, patches: camoFlanks(['DD.', 'D.B', '.BB', 'K..']) },
    { x: 0, y: -134, z: 62, w: 2.4, d: 2.4, h: 2, color: blink ? RED : '#5c1a14', glow: blink, bias: 4 },
    // Brazos de los que cuelgan las cuerdas: uno del lado de allá y dos del lado de la cámara.
    ...([[-24, -7], [24, -9], [24, 22]] as const).map(([x, y]): Block => ({ x: x * near, y, z: 40.4, w: 11, d: 2.6, h: 2.4, color: METAL.dark, top: METAL.light, bias: Math.sign(x) * 12 })),
  ];
}

export const CUERVO: Craft = {
  fuselage,
  main: { x: 0, y: 4, z: 64, r: 104, blades: 4, chord: 7.4, upright: false },
  tail: { x: 6, y: -131, z: 62, r: 19, blades: 4, chord: 3.8, upright: true },
  turn: 26,
  seats: [[-1, 8], [1, -1], [1, 15.5]],
  seat: { out: 18.6, z: 5 },
  hook: 42,
  grab: 0.15,
  light: { ahead: -134, z: 63 },
  reach: { nose: 68, tail: 144, up: 58, down: 34 },
  shade: [188, 110],
};
