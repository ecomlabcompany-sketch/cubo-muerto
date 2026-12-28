/** Autos, bus y camión, armados con bloques: miran hacia +y y miden unas dos casillas de largo. Unidades de mundo. */
import type { CarKind } from '../../world/map';
import type { Block, Patch } from '../blocks';
import { mix } from '../color';
import { band, patch } from '../parts';

const GLASS = '#2f414d';
const RUBBER = '#1c1d21';
const LAMP = '#fff0b8';
const BRAKE = '#d2362a';
const CHAR = '#2c2724';
const PAINTS = ['#c8432f', '#3f73ad', '#5a9160', '#e3d3ad', '#8a6bb0', '#dd7f2e', '#7d858d', '#4f9a98'];

/** Cuánto daño muestra un auto: entero, golpeado o quemado. */
export type Wear = 0 | 1 | 2;

interface Body { paint: string; roof?: string; stripe?: string }

/**
 * Lo que va bajo la carrocería. Visto de frente queda tapado y de lado asoma: el motor ordena por centros, así que
 * hay que atrasarlo cuando el vehículo mira hacia arriba o hacia abajo.
 */
const UNDER = -60;

const wheels = (reach: number, side: number, burnt: boolean, facing: boolean): Block[] => [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]): Block => ({
  x: sx * side, y: sy * reach, z: 0, w: 5, d: 12, h: burnt ? 5 : 8, color: RUBBER, bias: facing ? UNDER : 0,
  patches: burnt ? [] : [patch('left', 0.3, 0.25, 0.4, 0.45, '#8f979f'), patch('right', 0.3, 0.25, 0.4, 0.45, '#8f979f')],
}));

/** Ventanas de una cabina: lo pintado son los parantes. */
const pillars = (paint: string, splits: readonly number[]): Patch[] => [
  ...splits.flatMap((u) => [patch('left', u, 0, 0.07, 1, paint), patch('right', 0.93 - u, 0, 0.07, 1, paint)]),
  ...(['front', 'back'] as const).flatMap((f) => [patch(f, 0, 0, 0.07, 1, paint), patch(f, 0.93, 0, 0.07, 1, paint)]),
];

function sedan({ paint, roof = paint, stripe }: Body, look: number, wear: Wear, facing: boolean): Block[] {
  const burnt = wear === 2;
  const z = burnt ? 1.6 : 3.4;
  const dark = mix(paint, '#120c08', 0.42);
  const van = look % 3 === 1;
  const pickup = look % 3 === 2;
  const cabin = pickup ? { y: 6, d: 21 } : van ? { y: -6, d: 43 } : { y: -3.5, d: 32 };
  const glass = burnt ? '#0d0b0a' : wear === 1 ? '#5a6f7b' : GLASS;
  return [
    ...wheels(19, 12, burnt, facing),
    {
      x: 0, y: 0, z, w: 27, d: 62, h: 9, color: paint, top: mix(paint, '#ffffff', burnt ? 0.05 : 0.12),
      patches: [
        ...band(0, 0.24, burnt ? '#1a1614' : '#3a3e44'),
        ...(stripe ? [patch('left', 0, 0.42, 1, 0.26, stripe), patch('right', 0, 0.42, 1, 0.26, stripe)] : []),
        ...(burnt ? [] : [
          patch('front', 0.06, 0.42, 0.2, 0.34, wear === 1 ? '#7d7a6a' : LAMP), patch('front', 0.74, 0.42, 0.2, 0.34, LAMP), patch('front', 0.34, 0.34, 0.32, 0.3, '#24272c'),
          patch('back', 0.05, 0.42, 0.17, 0.32, BRAKE), patch('back', 0.78, 0.42, 0.17, 0.32, BRAKE), patch('back', 0.38, 0.3, 0.24, 0.24, '#e9e4d6'),
        ]),
        patch('left', 0.36, 0.24, 0.02, 0.76, dark), patch('left', 0.6, 0.24, 0.02, 0.76, dark), patch('right', 0.38, 0.24, 0.02, 0.76, dark), patch('right', 0.62, 0.24, 0.02, 0.76, dark),
        patch('top', 0.08, 0.73, 0.84, 0.02, dark), patch('top', 0.28, 0.76, 0.03, 0.2, dark), patch('top', 0.69, 0.76, 0.03, 0.2, dark),
        ...(pickup ? [patch('top', 0.1, 0.05, 0.8, 0.36, burnt ? '#141110' : '#4a4038')] : [patch('top', 0.08, 0.17, 0.84, 0.02, dark)]),
        ...(wear === 1 ? [patch('top', 0.12, 0.84, 0.3, 0.1, dark), patch('left', 0.1, 0.4, 0.16, 0.3, dark), patch('right', 0.7, 0.36, 0.2, 0.34, dark)] : []),
      ],
    },
    {
      x: 0, y: cabin.y, z: z + 9, w: 23, d: cabin.d, h: burnt ? 7 : van ? 10 : 8.4, color: glass, top: burnt ? '#38302c' : roof,
      patches: [
        ...pillars(burnt ? CHAR : paint, pickup ? [0, 0.93] : van ? [0, 0.34, 0.64, 0.93] : [0, 0.48, 0.93]),
        ...(wear === 1 ? [patch('front', 0.3, 0.2, 0.1, 0.6, '#c8d6dd'), patch('front', 0.2, 0.44, 0.5, 0.1, '#c8d6dd')] : []),
        ...(burnt ? [patch('top', 0.18, 0.2, 0.3, 0.26, '#6b3d28'), patch('top', 0.56, 0.52, 0.26, 0.3, '#171412')] : [patch('top', 0.1, 0.06, 0.8, 0.03, mix(roof, '#ffffff', 0.4))]),
      ],
    },
    // El capó salta con la explosión.
    ...(burnt ? [{ x: 0, y: 22, z: z + 9, w: 22, d: 14, h: 1.4, color: '#3a312c', top: '#4b3a30', pitch: -0.7, pivotY: 16, pivotZ: z + 9 }] : []),
  ];
}

/** Barra de luces: `blink` alterna cuál va encendida; apagada en los demás. */
const lightBar = (y: number, z: number, blink: number): Block[] => ([[-6, '#ff4538', '#7a2019'], [6, '#4db1ff', '#1f4a7a']] as const).map(([x, on, off], i): Block => ({
  x, y, z, w: 10, d: 5, h: 3.4, color: blink === i ? on : off, glow: blink === i, bias: 1,
}));

/** Pone la cruz verde azulada en el techo de la ambulancia. */
const medic: Patch[] = [patch('top', 0.4, 0.3, 0.2, 0.4, '#2f9c95'), patch('top', 0.24, 0.42, 0.52, 0.16, '#2f9c95')];

/** Cuántas combinaciones de color y carrocería hay. */
export const CAR_LOOKS = PAINTS.length * 3;

/**
 * Auto completo, mirando hacia `dir` (en octavos de vuelta). `look` elige color y carrocería; `blink` es la luz
 * encendida de patrullas y ambulancias (0 o 1).
 */
export function car(kind: CarKind, look: number, wear: Wear, dir: number, blink = -1): Block[] {
  const facing = dir % 4 === 2;
  // El chasis conserva la forma del auto que era.
  if (wear === 2) return sedan({ paint: CHAR }, kind === 'ambulancia' ? 1 : kind === 'auto' || kind === 'quemado' ? Math.floor(look / PAINTS.length) : 0, 2, facing);
  switch (kind) {
    case 'taxi':
      return [
        ...sedan({ paint: '#efb928', stripe: '#24272c' }, 0, wear, facing),
        { x: 0, y: -3, z: 20.8, w: 13, d: 6, h: 4.4, color: '#fbf6e6', top: '#ffffff', bias: 1, patches: [patch('front', 0.14, 0.3, 0.72, 0.36, '#24272c'), patch('back', 0.14, 0.3, 0.72, 0.36, '#24272c')] },
      ];
    case 'patrulla':
      return [...sedan({ paint: '#e8ecef', roof: '#2b5194', stripe: '#2b5194' }, 0, wear, facing), ...lightBar(-3, 20.8, blink)];
    case 'ambulancia':
      return [
        ...wheels(19, 12, false, facing),
        {
          x: 0, y: 0, z: 3.4, w: 27, d: 62, h: 9, color: '#f0eee6', top: '#ffffff',
          patches: [
            ...band(0, 0.24, '#3a3e44'), patch('left', 0, 0.42, 1, 0.26, '#2f9c95'), patch('right', 0, 0.42, 1, 0.26, '#2f9c95'),
            patch('front', 0.06, 0.42, 0.2, 0.34, LAMP), patch('front', 0.74, 0.42, 0.2, 0.34, LAMP), patch('back', 0.05, 0.42, 0.17, 0.32, BRAKE), patch('back', 0.78, 0.42, 0.17, 0.32, BRAKE),
            ...(wear === 1 ? [patch('top', 0.1, 0.84, 0.4, 0.1, '#8d8b84')] : []),
          ],
        },
        { x: 0, y: 13, z: 12.4, w: 24, d: 14, h: 8.6, color: wear === 1 ? '#5a6f7b' : GLASS, top: '#ffffff', patches: pillars('#f0eee6', [0, 0.93]) },
        {
          x: 0, y: -12, z: 12.4, w: 26, d: 36, h: 14, color: '#f0eee6', top: '#ffffff',
          patches: [
            ...medic, patch('left', 0, 0, 1, 0.24, '#2f9c95'), patch('right', 0, 0, 1, 0.24, '#2f9c95'),
            patch('back', 0.12, 0.3, 0.32, 0.5, GLASS), patch('back', 0.56, 0.3, 0.32, 0.5, GLASS), patch('back', 0.48, 0, 0.04, 1, '#8d8b84'),
          ],
        },
        ...lightBar(13, 21, blink),
      ];
    default: return sedan({ paint: PAINTS[look % PAINTS.length] }, Math.floor(look / PAINTS.length), wear, facing);
  }
}

/** Bus urbano abandonado. `length` es su largo total. */
export function bus(length: number, width: number, facing: boolean): Block[] {
  const paint = '#d9632b';
  const windows = Math.max(3, Math.round(length / 27));
  const row = (face: 'left' | 'right'): Patch[] => Array.from({ length: windows }, (_, i) => patch(face, 0.03 + (i * 0.94) / windows, 0.44, 0.94 / windows - 0.025, 0.34, i % 4 === 2 ? '#b98a55' : GLASS));
  return [
    ...[-1, 1].flatMap((sx) => [-0.3, 0.32].map((k): Block => ({ x: sx * (width / 2 - 3), y: k * length, z: 0, w: 6, d: 18, h: 9, color: RUBBER, bias: facing ? UNDER : 40 }))),
    {
      x: 0, y: 0, z: 3, w: width, d: length, h: 27, color: paint, top: '#efe3c6',
      patches: [
        ...row('left'), ...row('right'), ...band(0, 0.12, '#33373d'), ...band(0.26, 0.09, '#efe3c6'),
        patch('front', 0.08, 0.36, 0.84, 0.42, GLASS), patch('front', 0.2, 0.82, 0.6, 0.14, '#1b1714'), patch('front', 0.26, 0.85, 0.48, 0.08, '#ffb52e'),
        patch('front', 0.06, 0.16, 0.14, 0.1, LAMP), patch('front', 0.8, 0.16, 0.14, 0.1, LAMP), patch('back', 0.14, 0.42, 0.72, 0.34, GLASS), patch('back', 0.06, 0.16, 0.12, 0.1, BRAKE), patch('back', 0.82, 0.16, 0.12, 0.1, BRAKE),
        ...[0.16, 0.5, 0.8].flatMap((v) => [patch('top', 0.26, v, 0.48, 0.09, '#b9ad90'), patch('top', 0.3, v + 0.012, 0.4, 0.066, '#8d8a84')]),
        patch('top', 0.05, 0.02, 0.03, 0.96, paint), patch('top', 0.92, 0.02, 0.03, 0.96, paint),
      ],
    },
  ];
}

/** Camión militar con la carga tapada por una lona. */
export function truck(length: number, width: number, facing: boolean): Block[] {
  const olive = '#6f7c4a';
  const cab = length * 0.27;
  const bed = length - cab - 4;
  return [
    ...[-1, 1].flatMap((sx) => [-0.36, -0.2, 0.33].map((k): Block => ({ x: sx * (width / 2 - 3.4), y: k * length, z: 0, w: 7, d: 19, h: 10, color: RUBBER, bias: facing ? UNDER : sx * 40, patches: [patch(sx < 0 ? 'left' : 'right', 0.3, 0.26, 0.4, 0.46, '#57613a')] }))),
    { x: 0, y: 0, z: 5, w: width - 8, d: length - 4, h: 4, color: '#2b2e28', bias: UNDER },
    {
      x: 0, y: length / 2 - cab / 2 - 1, z: 7, w: width - 3, d: cab, h: 19, color: olive, top: mix(olive, '#ffffff', 0.12),
      patches: [
        patch('front', 0.1, 0.5, 0.8, 0.36, GLASS), patch('front', 0.47, 0.5, 0.06, 0.36, olive), patch('front', 0.05, 0.12, 0.16, 0.2, LAMP), patch('front', 0.79, 0.12, 0.16, 0.2, LAMP), patch('front', 0.28, 0.1, 0.44, 0.26, '#2b2e28'),
        patch('left', 0.28, 0.5, 0.48, 0.36, GLASS), patch('right', 0.24, 0.5, 0.48, 0.36, GLASS), patch('top', 0.12, 0.76, 0.76, 0.05, '#4d5a30'),
      ],
    },
    {
      x: 0, y: -length / 2 + bed / 2 + 2, z: 8, w: width, d: bed, h: 22, color: '#8a9159', top: '#9ba167',
      patches: [
        ...[0.02, 0.25, 0.48, 0.71, 0.93].flatMap((k) => [patch('top', 0, k, 1, 0.05, '#6d7443'), patch('left', 1 - k - 0.05, 0, 0.05, 1, '#6d7443'), patch('right', k, 0, 0.05, 1, '#6d7443')]),
        ...band(0, 0.22, '#4d5a30'), patch('back', 0.12, 0.22, 0.76, 0.66, '#24261c'),
      ],
    },
  ];
}
