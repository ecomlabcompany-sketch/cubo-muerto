/**
 * El Colibrí: helicóptero ligero, negro y sin marcas, para los agentes del FBI. Viajan sentados por fuera, en los bancos
 * de los costados. La nariz mira hacia +y y z = 0 es la base de los patines. Medidas en unidades de mundo.
 */
import type { Block, Patch } from './blocks';
import type { Craft } from './helicopter';
import { patch, sides } from './parts';

const COAL = { side: '#2a2e36', top: '#373d48', dark: '#1a1c21', edge: '#59616f', line: '#121316' };
const GLASS = { side: '#33505d', top: '#446a79', shine: '#9cc6d3' };
const METAL = { dark: '#3b4048', mid: '#565d68', light: '#808995' };
const CABIN = '#0e0f12';
const RED = '#ff4a35';
const LAMP = '#fff0b8';

const FLANKS = ['left', 'right'] as const;
/** Lo mismo a cada costado. */
const both = (make: (side: -1 | 1, face: 'left' | 'right') => Block[]): Block[] => [...make(-1, 'left'), ...make(1, 'right')];
/** Parche en un costado, medido desde la cola. */
const flank = (face: 'left' | 'right', at: number, width: number, v: number, h: number, color: string): Patch =>
  patch(face, face === 'right' ? at : 1 - at - width, v, width, h, color);

/** Fuselaje sin rotores. `blink` enciende la luz de la cola y `near` es el costado que da a la cámara. */
function fuselage(blink: boolean, near: 1 | -1): Block[] {
  return [
    // Patines con la punta levantada, y sus cuatro apoyos.
    ...both((s) => [
      { x: s * 17, y: 0, z: 0, w: 2.8, d: 54, h: 2.8, color: METAL.dark, top: METAL.mid },
      { x: s * 17, y: 31, z: 0, w: 2.8, d: 10, h: 2.8, color: METAL.dark, top: METAL.mid, pitch: -0.62, pivotY: 26.6, pivotZ: 1.4 },
      ...[-13, 14].map((y): Block => ({ x: s * 15, y, z: 2.4, w: 2.2, d: 3, h: 9, color: METAL.dark, top: METAL.mid })),
    ]),
    // Cabina en forma de huevo: centro abierto, burbuja de vidrio y parte trasera que se afila.
    {
      x: 0, y: -1, z: 10, w: 35, d: 32, h: 26, color: COAL.side, top: COAL.top, roof: [0.72, 1],
      patches: [
        ...FLANKS.flatMap((f) => [
          flank(f, 0.08, 0.84, 0.08, 0.78, CABIN), flank(f, 0.14, 0.3, 0.12, 0.36, '#23262c'), flank(f, 0.54, 0.3, 0.12, 0.36, '#23262c'), flank(f, 0.47, 0.04, 0.08, 0.78, COAL.side),
          flank(f, 0.62, 0.12, 0.72, 0.08, '#8a2a20'),
        ]),
        patch('top', 0.05, 0.02, 0.9, 0.03, COAL.line), patch('top', 0.05, 0.95, 0.9, 0.03, COAL.line),
      ],
    },
    {
      x: 0, y: 25.5, z: 10, w: 35, d: 21, h: 26, color: COAL.side, top: GLASS.top, roof: [0.72, 0.6, -0.2], nose: [0.72, 0.62, 0.05],
      patches: [
        patch('front', 0.05, 0.22, 0.42, 0.74, GLASS.side), patch('front', 0.53, 0.22, 0.42, 0.74, GLASS.side), patch('front', 0.1, 0.62, 0.12, 0.26, GLASS.shine), patch('front', 0.26, 0.62, 0.04, 0.26, GLASS.shine),
        patch('top', 0, 0, 0.06, 1, COAL.top), patch('top', 0.94, 0, 0.06, 1, COAL.top), patch('top', 0.46, 0, 0.08, 1, COAL.top), patch('top', 0, 0, 1, 0.12, COAL.top),
        patch('top', 0.6, 0.24, 0.1, 0.6, GLASS.shine), patch('top', 0.74, 0.24, 0.04, 0.6, GLASS.shine), patch('top', 0.12, 0.3, 0.06, 0.5, GLASS.shine),
        ...FLANKS.flatMap((f) => [flank(f, 0.08, 0.76, 0.26, 0.6, GLASS.side), flank(f, 0.2, 0.08, 0.34, 0.44, GLASS.shine)]),
      ],
    },
    {
      x: 0, y: -25, z: 10, w: 35, d: 16, h: 26, color: COAL.side, top: COAL.top, roof: [0.72, 1], tail: [0.36, 0.38, 0.5],
      patches: FLANKS.map((f) => flank(f, 0.42, 0.34, 0.5, 0.2, COAL.dark)),
    },
    // Motor sobre el techo, con rejillas y escape, y el eje del rotor.
    {
      x: 0, y: -8, z: 35.6, w: 15, d: 33, h: 7.6, color: COAL.side, top: COAL.edge, nose: [0.62, 0.5], tail: [0.66, 0.62], roof: [0.66, 0.92],
      patches: [...[0.14, 0.26, 0.38].map((v) => patch('top', 0.18, v, 0.64, 0.05, COAL.line)), patch('front', 0.12, 0.2, 0.76, 0.6, COAL.line), ...sides(0.2, 0.36, 0.24, 0.4, COAL.dark)],
    },
    { x: 0, y: -27, z: 34, w: 7, d: 6, h: 5, color: METAL.dark, top: METAL.mid, patches: [patch('back', 0.18, 0.18, 0.64, 0.64, COAL.line)], bias: 2 },
    { x: 0, y: -1, z: 42, w: 4, d: 4, h: 5.6, color: METAL.dark, top: METAL.mid, bias: 3 },
    { x: 0, y: -1, z: 47, w: 8.4, d: 8.4, h: 2.4, color: COAL.dark, top: METAL.dark, yaw: 0.5, bias: 5 },
    { x: 0, y: -1, z: 49.2, w: 4, d: 4, h: 1.6, color: METAL.dark, top: METAL.light, yaw: 0.5, bias: 6 },
    // Cola delgada, plano horizontal con aletas y timón.
    { x: 0, y: -61, z: 23, w: 8, d: 60, h: 8.4, color: COAL.side, top: COAL.top, tail: [0.56, 0.6, 0.3], patches: [patch('top', 0.4, 0, 0.2, 1, COAL.edge), patch('top', 0, 0.62, 1, 0.03, COAL.line)] },
    { x: 0, y: -78, z: 28.6, w: 32, d: 8, h: 1.8, color: COAL.side, top: COAL.top, nose: [0.94, 1], bias: 2 },
    ...both((s) => [{ x: s * 16, y: -79, z: 24.6, w: 1.8, d: 10, h: 10, color: COAL.side, top: COAL.edge, roof: [1, 0.6, -0.16], bias: 2 }]),
    { x: 0, y: -89, z: 27, w: 2.6, d: 13, h: 18, color: COAL.side, top: COAL.edge, roof: [0.8, 0.52, -0.22], bias: 1 },
    { x: 0, y: -88, z: 16, w: 2.4, d: 9, h: 9, color: COAL.side, floor: [0.8, 0.5, -0.2] },
    { x: 0, y: -92, z: 45, w: 2.4, d: 2.4, h: 2, color: blink ? RED : '#5c1a14', glow: blink, bias: 4 },
    // Bancos de los costados: una tabla con borde claro, colgada del fuselaje.
    ...both((s, face) => [{ x: s * 21.4, y: 0, z: 12, w: 10, d: 40, h: 2, color: METAL.mid, top: METAL.dark, bias: s * near * 6, patches: [patch(face, 0, 0.1, 1, 0.8, METAL.light)] }]),
    // Faro bajo la nariz.
    { x: 0, y: 33, z: 6.6, w: 6, d: 5, h: 5, color: COAL.dark, top: COAL.side, patches: [patch('front', 0.14, 0.14, 0.72, 0.72, LAMP)] },
  ];
}

export const COLIBRI: Craft = {
  fuselage,
  main: { x: 0, y: -1, z: 49, r: 78, blades: 5, chord: 5, upright: false },
  tail: { x: 5, y: -89, z: 31, r: 11, blades: 3, chord: 2.8, upright: true },
  turn: 33,
  seats: [[-1, 1], [1, -9], [1, 9]],
  seat: { out: 21, z: 6.2 },
  hook: 14,
  grab: 0,
  light: { ahead: -92, z: 46 },
  reach: { nose: 38, tail: 100, up: 42, down: 26 },
  shade: [130, 75],
};
