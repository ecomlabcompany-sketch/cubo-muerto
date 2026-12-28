/**
 * El Cóndor: el transporte más pesado, negro y sin marcas, con un rotor en cada punta. Trae al Juggernaut colgado de un cable,
 * del lado de la cámara. La nariz mira hacia +y y z = 0 es la base de las ruedas. Medidas en unidades de mundo.
 */
import type { Block, Patch } from './blocks';
import type { Craft } from './helicopter';
import { patch, ring, sides } from './parts';

const COAL = { side: '#2a2d34', top: '#3c4049', dark: '#191a1e', edge: '#5b616c', line: '#0f1013' };
const GLASS = { side: '#4a3a1c', top: '#7a5f27', shine: '#e3c26a' };
const METAL = { dark: '#33363d', mid: '#545a64', light: '#848b96' };
const TIRE = '#121316';
const CABIN = '#08090b';
const RED = '#ff4a35';
const LAMP = '#f4f7fa';

const FLANKS = ['left', 'right'] as const;
/** Lo mismo a cada costado. */
const both = (make: (side: -1 | 1, face: 'left' | 'right') => Block[]): Block[] => [...make(-1, 'left'), ...make(1, 'right')];
/** Parche en un costado, medido desde la cola. */
const flank = (face: 'left' | 'right', at: number, width: number, v: number, h: number, color: string): Patch =>
  patch(face, face === 'right' ? at : 1 - at - width, v, width, h, color);

/** Polea de la que cuelga el cable: a la derecha y hacia delante, como en ROPES, y su altura. */
const HOIST = { right: 44, ahead: 6, hook: 45 };

/** Malacate: brazo que sale del costado con su motor y la polea de la que cuelga el cable. */
const hoist = (near: 1 | -1, from: number): Block[] => {
  const { right, ahead, hook } = HOIST;
  return [
    { x: near * (from + right) / 2, y: ahead, z: hook - 1.2, w: right - from + 3, d: 3.4, h: 3, color: METAL.dark, top: METAL.light, bias: 15 },
    { x: near * (from + 3), y: ahead, z: hook - 2.6, w: 7, d: 7, h: 6, color: COAL.dark, top: METAL.mid, bias: 14, patches: [patch('top', 0.2, 0.2, 0.6, 0.2, METAL.light), patch('top', 0.2, 0.58, 0.6, 0.2, METAL.light)] },
    { x: near * right, y: ahead, z: hook - 3.4, w: 3.4, d: 4.4, h: 3.4, color: METAL.mid, top: METAL.light, bias: 16 },
  ];
};

/** `blink` enciende la luz de la torre de atrás y `near` es el costado que da a la cámara: ahí va el malacate. */
function fuselage(blink: boolean, near: 1 | -1): Block[] {
  return [
    // Cuatro ruedas.
    ...both((s) => [34, -40].flatMap((y): Block[] => [{ x: s * 20, y, z: 0, w: 5, d: 10, h: 9, color: TIRE, patches: sides(0.28, 0.44, 0.28, 0.46, METAL.mid) }])),
    // Tanques a los lados, por debajo de la puerta.
    ...both((s, face) => [{ x: s * 23, y: -6, z: 5, w: 10, d: 84, h: 11, color: COAL.dark, top: COAL.side, nose: [0.7, 0.7, 0.1], tail: [0.7, 0.7, 0.1], bias: s * near * 2, patches: [flank(face, 0.24, 0.02, 0, 1, COAL.line), flank(face, 0.74, 0.02, 0, 1, COAL.line), patch('top', 0.2, 0.02, 0.6, 0.96, COAL.top)] }]),
    // Vagón.
    {
      x: 0, y: -4, z: 6, w: 42, d: 100, h: 33, color: COAL.side, top: COAL.top, roof: [0.78, 1],
      patches: [
        ...FLANKS.flatMap((f) => [
          flank(f, 0.52, 0.17, 0.1, 0.72, CABIN), flank(f, 0.55, 0.11, 0.14, 0.26, '#1c1e23'), flank(f, 0.5, 0.02, 0.06, 0.8, COAL.edge), flank(f, 0.69, 0.02, 0.06, 0.8, COAL.edge),
          ...[0.1, 0.22, 0.34, 0.8].flatMap((at) => [flank(f, at, 0.055, 0.56, 0.2, COAL.edge), flank(f, at + 0.01, 0.035, 0.6, 0.12, '#1b2a33')]), ...[0.18, 0.46, 0.76, 0.92].map((at) => flank(f, at, 0.008, 0, 1, COAL.line)),
        ]),
        ...[0.2, 0.4, 0.6, 0.8].map((v) => patch('top', 0, v, 1, 0.008, COAL.line)), patch('top', 0.42, 0.14, 0.16, 0.7, COAL.edge),
      ],
    },
    // Cabina con la nariz redonda y vidrios grandes.
    { x: 0, y: 55, z: 6, w: 42, d: 20, h: 16, color: COAL.side, top: COAL.top, nose: [0.62, 0.62, 0.16], roof: [0.94, 1] },
    {
      x: 0, y: 55, z: 22, w: 39.6, d: 20, h: 17, color: COAL.side, top: COAL.top, roof: [0.84, 0.5, -0.25], nose: [0.64, 1],
      patches: [
        ...[0.04, 0.36, 0.68].map((u) => patch('front', u, 0.06, 0.28, 0.72, GLASS.side)), ...[[0.1, 0.06], [0.19, 0.024], [0.44, 0.06], [0.76, 0.05]].map(([u, w]) => patch('front', u, 0.16, w, 0.52, GLASS.shine)),
        ...FLANKS.flatMap((f) => [flank(f, 0.2, 0.5, 0.1, 0.62, GLASS.side), flank(f, 0.3, 0.07, 0.2, 0.42, GLASS.shine)]),
      ],
    },
    { x: 0, y: 63, z: 4.6, w: 7, d: 6, h: 6, color: COAL.dark, top: METAL.mid, patches: [patch('front', 0.16, 0.16, 0.68, 0.68, LAMP)] },
    // Torre de delante, baja, y la de atrás, alta, con sus motores.
    { x: 0, y: 40, z: 38, w: 19, d: 32, h: 13, color: COAL.side, top: COAL.edge, roof: [0.6, 0.62], nose: [0.8, 0.7], bias: 4, patches: [patch('front', 0.2, 0.2, 0.6, 0.5, COAL.line)] },
    { x: 0, y: -48, z: 34, w: 18, d: 40, h: 32, color: COAL.side, top: COAL.edge, roof: [0.56, 0.5, 0.06], bias: 6, patches: [...FLANKS.flatMap((f) => [flank(f, 0.2, 0.5, 0.2, 0.04, COAL.line), flank(f, 0.3, 0.36, 0.52, 0.04, COAL.line), flank(f, 0.36, 0.2, 0.28, 0.16, COAL.dark)]), patch('back', 0.2, 0.1, 0.6, 0.3, COAL.dark)] },
    ...both((s) => [
      { x: s * 15, y: -44, z: 37, w: 11, d: 26, h: 10, color: COAL.dark, top: METAL.dark, nose: [0.8, 0.8, 0.1], tail: [0.8, 0.8, 0.1], bias: 5, patches: [patch('front', 0.14, 0.14, 0.72, 0.72, METAL.mid), patch('front', 0.3, 0.3, 0.4, 0.4, TIRE), ...ring(0.3, 0.04, METAL.light), ...ring(0.76, 0.04, METAL.light)] },
      { x: s * 15, y: -60, z: 38.4, w: 8, d: 7, h: 7, color: METAL.dark, top: METAL.mid, bias: 5.2, patches: [patch('back', 0.14, 0.14, 0.72, 0.72, TIRE)] },
    ]),
    ...([[40, 50], [-46, 65]] as const).flatMap(([y, z]): Block[] => [{ x: 0, y, z, w: 5, d: 5, h: 5, color: METAL.dark, top: METAL.mid, bias: 9 }, { x: 0, y, z: z + 4.4, w: 12, d: 12, h: 2.6, color: COAL.dark, top: METAL.dark, yaw: 0.3, bias: 12 }, { x: 0, y, z: z + 7, w: 5, d: 5, h: 1.8, color: METAL.dark, top: METAL.light, yaw: 0.3, bias: 14 }]),
    // Rampa trasera cerrada.
    { x: 0, y: -62, z: 8, w: 40, d: 18, h: 30, color: COAL.dark, top: COAL.side, roof: [0.8, 1], tail: [0.8, 0.44, 0.56], patches: [patch('back', 0.08, 0.1, 0.84, 0.8, COAL.side), patch('back', 0.1, 0.46, 0.8, 0.06, COAL.line)] },
    { x: 0, y: -62, z: 66, w: 2.4, d: 2.4, h: 2, color: blink ? RED : '#5c1a14', glow: blink, bias: 14 },
    ...hoist(near, 15),
  ];
}

export const CONDOR: Craft = {
  fuselage,
  main: { x: 0, y: 40, z: 56, r: 84, blades: 3, chord: 7.6, upright: false },
  tail: { x: 0, y: -46, z: 71, r: 84, blades: 3, chord: 7.6, upright: false },
  turn: 22,
  light: { ahead: -62, z: 67 },
  reach: { nose: 72, tail: 78, up: 66, down: 32 },
  shade: [160, 120],
  seats: [[1, HOIST.ahead]],
  seat: { out: HOIST.right, z: 0 },
  hook: HOIST.hook - 3.4,
  grab: 0,
};
