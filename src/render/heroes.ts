/** Beto, Toro y Lupe: el soldado, el comando y la agente del FBI. Medidas en unidades de mundo. */
import type { Block, Patch } from './blocks';
import { type ArmLook, band, type LegLook, legs, patch, pixels, type Pose, ring, stride, turned } from './parts';

export interface Hero {
  arms: ArmLook;
  /**
   * Cuerpo sin brazos. `z` es la altura de la base del torso y `free` es falso cuando los tanques
   * del lanzallamas ocupan la espalda.
   */
  body(pose: Pose, z: number, free: boolean): Block[];
}

const EYE = '#221a16';
const GOLD = '#ffc93c';
const FLESH = { side: '#cf9062', top: '#e3a878', dark: '#a86c43' };

// ───────────────────────────── Beto ─────────────────────────────

const WOODS = { side: '#7c8d4c', top: '#8fa05a', dark: '#5a6a38', brown: '#8d7244' };
const CANVAS = { side: '#c2a267', top: '#d8bd84', dark: '#957545' };
const GEAR = { side: '#2e322b', top: '#4a5046', dark: '#1d201b' };
const BLOTCH = { D: WOODS.dark, B: WOODS.brown };

/** Un tubo del visor nocturno, levantado sobre el casco, con su lente verde. */
const tube = (x: number, z: number): Block => ({
  x, y: 8.2, z, w: 3.4, d: 5.4, h: 3.4, color: GEAR.side, top: GEAR.top, pitch: -0.5, pivotY: 5.8, pivotZ: z, bias: 2,
  patches: [patch('front', 0.12, 0.12, 0.76, 0.76, '#5fe37c'), patch('front', 0.22, 0.5, 0.28, 0.26, '#dcffe2'), ...ring(0.2, 0.14, GEAR.dark)],
});

/** El uniforme de Beto por partes: los soldados del helicóptero visten exactamente el mismo. `z` es la altura de la base del torso. */
export const INFANTRY = {
  cloth: { side: WOODS.side, dark: WOODS.dark, boots: '#6b4d30', knee: GEAR.side, strap: GEAR.dark },
  arms: { sleeve: WOODS.side, hand: '#3a382b', rings: [[0.12, 0.2, WOODS.dark]] } satisfies ArmLook,
  legs: (pose: Pose): Block[] => legs(pose, WOODS.side, '#6b4d30', { patches: [...band(0.74, 0.26, WOODS.dark), patch('front', 0.12, 0.42, 0.76, 0.28, GEAR.side)] }),
  torso: (z: number): Block[] => [
    {
      x: 0, y: 0, z, w: 14, d: 9, h: 11.5, color: WOODS.side, top: WOODS.top,
      patches: [patch('left', 0.4, 0.5, 0.6, 0.3, WOODS.dark), patch('right', 0, 0.5, 0.6, 0.3, WOODS.dark)],
    },
    // Chaleco con tres portacargadores y radio de pecho.
    {
      x: 0, y: 0, z: z + 1.6, w: 14.8, d: 10.4, h: 8.8, color: CANVAS.side, top: CANVAS.top,
      patches: [patch('back', 0, 0.36, 1, 0.1, CANVAS.dark), patch('left', 0, 0.14, 1, 0.2, CANVAS.dark), patch('right', 0, 0.14, 1, 0.2, CANVAS.dark)],
    },
    ...[-4.6, 0, 4.6].map((x): Block => ({
      x, y: 6, z: z + 1.8, w: 3.8, d: 1.9, h: 4.8, color: CANVAS.side, top: CANVAS.top, patches: [patch('front', 0, 0.62, 1, 0.38, CANVAS.dark)],
    })),
    { x: -4.8, y: 5.7, z: z + 7, w: 2.8, d: 1.6, h: 3.6, color: GEAR.side, top: GEAR.top, patches: [patch('front', 0.2, 0.5, 0.6, 0.28, '#8ce07a')] },
  ],
  /** Radio de campaña con su antena. */
  radio: (z: number): Block[] => [
    {
      x: 0, y: -7.2, z: z + 1, w: 10.6, d: 4.6, h: 9.4, color: WOODS.dark, top: WOODS.side,
      patches: [patch('back', 0, 0.62, 1, 0.1, CANVAS.dark), patch('back', 0.12, 0.12, 0.32, 0.36, WOODS.side), patch('back', 0.56, 0.12, 0.32, 0.36, WOODS.side)],
    },
    { x: 4.2, y: -8, z: z + 10.4, w: 1.2, d: 1.2, h: 17, color: GEAR.side, top: '#ff5a35', patches: band(0.86, 0.14, '#ff5a35') },
  ],
  /** Casco: nuca, cúpula camuflada y orejeras, con el visor nocturno levantado. */
  helmet: (z: number): Block[] => [
    { x: 0, y: -4.2, z: z + 13.4, w: 14.4, d: 7, h: 5.6, color: WOODS.dark },
    {
      x: 0, y: -1, z: z + 18.2, w: 15.4, d: 14.6, h: 5.6, color: WOODS.side, top: WOODS.top,
      patches: [
        ...pixels('top', ['.....BB.', 'DD......', 'DDD..D..', '.D..DDD.', 'B......B', 'BB..D..B'], BLOTCH), ...pixels('front', ['.DD...B', '..D..BB'], BLOTCH),
        ...pixels('back', ['B..DD..', 'BB..D..'], BLOTCH), ...pixels('left', ['..DD..', '.DD..B'], BLOTCH), ...pixels('right', ['B..DD.', '...DD.'], BLOTCH),
      ],
    },
    ...(['left', 'right'] as const).map((face): Block => ({
      x: face === 'left' ? -7 : 7, y: 0.4, z: z + 12.8, w: 2.2, d: 5, h: 5.4, color: GEAR.side, top: GEAR.top, patches: [patch(face, 0.26, 0.26, 0.48, 0.48, GEAR.top)],
    })),
    { x: 0, y: 6.8, z: z + 19.4, w: 5.4, d: 1.6, h: 4, color: GEAR.dark, top: GEAR.top },
    tube(-2.3, z + 22), tube(2.3, z + 22),
  ],
};

export const BETO: Hero = {
  arms: INFANTRY.arms,
  body: (pose, z, free) => [
    ...INFANTRY.legs(pose), ...INFANTRY.torso(z), ...(free ? INFANTRY.radio(z) : []),
    {
      x: 0, y: 0, z: z + 11.2, w: 12.6, d: 11.8, h: 8, color: '#dba274',
      patches: [
        patch('front', 0.17, 0.34, 0.17, 0.27, EYE), patch('front', 0.66, 0.34, 0.17, 0.27, EYE),
        patch('front', 0.13, 0.68, 0.25, 0.1, '#5a3a22'), patch('front', 0.62, 0.68, 0.25, 0.1, '#5a3a22'), patch('front', 0.34, 0.12, 0.32, 0.08, '#93593a'),
        patch('back', 0, 0, 1, 1, '#4a3020'), patch('left', 0, 0, 0.14, 1, GEAR.dark), patch('right', 0.86, 0, 0.14, 1, GEAR.dark),
      ],
    },
    ...INFANTRY.helmet(z),
  ],
};

// ───────────────────────────── Toro ─────────────────────────────

const VEST = { side: '#1f9a94', top: '#33bdb4', dark: '#14706c' };
const BEARD = { side: '#d2561f', top: '#ea7434', dark: '#a53e14' };
const LEATHER = { side: '#5b3a20', dark: '#3c2614' };
const BRASS = { side: '#d9a02c', top: '#ffcf57', dark: '#8d6415', tip: '#b5532a' };
const AMMO = { side: '#56633a', top: '#6f7e4c', dark: '#3a4427' };
const INKED = '#1d5f5b';

/** Cuernos tatuados en la calva. */
const HORNS = ['X........X', 'X........X', 'XX......XX', '.XXX..XXX.', '..XXXXXX..'];
/** Manchas del pantalón, en el tramo que no cubre la bota. */
const smudges = (face: Patch['face'], rows: string[]): readonly Patch[] => pixels(face, rows, { K: '#4a472c' }, [0, 0.36, 1, 0.64]);

/** Por dónde va la cinta de balas: sale de la caja, pasa sobre el hombro derecho y baja por el pecho. */
const BELT: readonly (readonly [y: number, height: number, lean: number])[] = [
  [-5.4, 12.2, -0.3], [-2.6, 13.4, -0.1], [0.2, 13.6, 0], [3, 12.8, 0.2], [5.4, 10.8, 0.5], [6.4, 8.2, 0.7], [6.4, 5.6, 0.7],
];

export const TORO: Hero = {
  arms: { sleeve: FLESH.side, hand: '#8a5633', thick: 1.32, rings: [[0.12, 0.08, INKED], [0.26, 0.08, INKED], [0.52, 0.14, LEATHER.side]] },
  body: (pose, z, free) => [
    ...legs(pose, '#6a6440', '#2a211a', {
      width: 6.4, gap: 4, depth: 7,
      patches: [...smudges('front', ['K..K', '.KK.']), ...smudges('back', ['.KK.', 'K..K']), ...smudges('left', ['K.', '.K']), ...smudges('right', ['.K', 'K.'])],
    }),
    {
      x: 0, y: 0, z, w: 17.6, d: 11, h: 12.4, color: VEST.side, top: VEST.top,
      patches: [
        patch('front', 0.36, 0, 0.28, 1, '#f0e3c6'), patch('front', 0.32, 0, 0.05, 1, VEST.dark), patch('front', 0.63, 0, 0.05, 1, VEST.dark),
        patch('front', 0.7, 0.3, 0.24, 0.26, VEST.dark), patch('front', 0.06, 0.3, 0.24, 0.26, VEST.dark), patch('back', 0, 0.76, 1, 0.08, VEST.dark),
      ],
    },
    { x: 0, y: 0, z: z - 0.4, w: 18, d: 11.5, h: 2.8, color: LEATHER.dark, patches: [patch('front', 0.42, 0.1, 0.16, 0.8, GOLD)] },
    // Hombros descubiertos, más anchos que el torso.
    ...(['left', 'right'] as const).map((face): Block => ({
      x: face === 'left' ? -9.6 : 9.6, y: 0, z: z + 5.8, w: 6, d: 8.6, h: 6.8, color: FLESH.side, top: FLESH.top,
      patches: [patch(face, 0.2, 0.36, 0.6, 0.14, INKED), patch(face, 0.34, 0.1, 0.32, 0.14, INKED)],
    })),
    // Caja de munición.
    ...(free ? [{
      x: 0, y: -8.7, z: z + 0.4, w: 14, d: 6.4, h: 10.6, color: AMMO.side, top: AMMO.top,
      patches: [
        patch('back', 0, 0.74, 1, 0.08, AMMO.dark), patch('back', 0.1, 0.18, 0.8, 0.14, GOLD), patch('back', 0.1, 0.42, 0.44, 0.14, GOLD), patch('back', 0.42, 0.74, 0.16, 0.16, BRASS.side),
        patch('left', 0, 0.74, 1, 0.08, AMMO.dark), patch('right', 0, 0.74, 1, 0.08, AMMO.dark), patch('top', 0.1, 0.16, 0.8, 0.1, AMMO.dark),
      ],
    }] : []),
    ...BELT.slice(free ? 0 : 1).map(([y, height, lean]): Block => ({
      x: 6, y, z: z + height, w: 4, d: 2.5, h: 1.7, color: BRASS.side, top: BRASS.top, pitch: lean, pivotY: y, pivotZ: z + height, bias: 1.5,
      patches: [
        patch('top', 0, 0, 1, 0.22, BRASS.dark), patch('front', 0, 0, 1, 0.24, BRASS.dark), patch('front', 0.78, 0, 0.22, 1, BRASS.tip), patch('top', 0.78, 0, 0.22, 1, BRASS.tip),
      ],
    })),
    {
      x: 0, y: 0.4, z: z + 12.2, w: 12.4, d: 11.6, h: 11.4, color: FLESH.side, top: FLESH.top,
      patches: [
        patch('front', 0.16, 0.5, 0.17, 0.18, EYE), patch('front', 0.67, 0.5, 0.17, 0.18, EYE), patch('front', 0.1, 0.7, 0.3, 0.11, BEARD.dark), patch('front', 0.6, 0.7, 0.3, 0.11, BEARD.dark),
        patch('left', 0, 0, 0.42, 0.46, BEARD.side), patch('right', 0.58, 0, 0.42, 0.46, BEARD.side), patch('left', 0.5, 0.36, 0.2, 0.24, FLESH.dark), patch('right', 0.3, 0.36, 0.2, 0.24, FLESH.dark),
        patch('back', 0, 0.16, 1, 0.08, FLESH.dark), patch('back', 0, 0.34, 1, 0.08, FLESH.dark), ...pixels('top', turned(HORNS), { X: '#1f8d87' }, [0.14, 0.3, 0.72, 0.42]),
      ],
    },
    // Barba en dos tramos, trenza con aro dorado y argolla en la nariz.
    {
      x: 0, y: 6, z: z + 9.4, w: 13, d: 4.2, h: 6.6, color: BEARD.side, top: BEARD.top, bias: 0.6,
      patches: [patch('front', 0.34, 0.68, 0.32, 0.14, '#5e1f0c'), patch('front', 0.18, 0, 0.08, 0.6, BEARD.dark), patch('front', 0.74, 0, 0.08, 0.6, BEARD.dark)],
    },
    { x: 0, y: 7, z: z + 6.2, w: 7, d: 3.4, h: 3.6, color: BEARD.side, top: BEARD.top, patches: [patch('front', 0.46, 0, 0.08, 1, BEARD.dark)], bias: 0.8 },
    { x: stride(pose, 0.8), y: 7.4, z: z + 2.6, w: 3.4, d: 2.8, h: 3.8, color: BEARD.side, patches: band(0.3, 0.34, GOLD), bias: 1 },
    { x: 0, y: 6.8, z: z + 16.6, w: 3.4, d: 1.8, h: 3, color: FLESH.dark, top: FLESH.top },
    { x: 0, y: 8, z: z + 15.2, w: 2.6, d: 0.9, h: 2.2, color: GOLD, patches: [patch('front', 0.3, 0.36, 0.4, 0.64, BEARD.dark)], bias: 1.4 },
  ],
};

// ───────────────────────────── Lupe ─────────────────────────────

const JACKET = { side: '#2d5cae', top: '#3f77d0', dark: '#1d3f7d' };
const PLATE = { side: '#262b36', top: '#3a4150', dark: '#171a21', shaded: '#1c1f27' };
const CAP = { side: '#2b303c', top: '#3c4354', dark: '#1b1f28' };
const COPPER = { side: '#c4572a', top: '#de7340', dark: '#8f3b1a' };
const BADGE = { side: '#e9b024', top: '#ffd75e', dark: '#a87812' };
const YELLOW = '#ffd42e';
const FBI = ['XXX.XX..XXX', 'X...X.X..X.', 'XX..XX...X.', 'X...X.X..X.', 'X...XX..XXX'];
const TROUSERS: LegLook = {
  patches: [patch('front', 0.14, 0.42, 0.72, 0.24, '#2b303b'), patch('left', 0.2, 0.56, 0.6, 0.3, '#363b47'), patch('right', 0.2, 0.56, 0.6, 0.3, '#363b47')],
};

export const LUPE: Hero = {
  arms: { sleeve: JACKET.side, hand: '#1c1f26', rings: [[0.18, 0.12, YELLOW], [0.56, 0.1, JACKET.dark]] },
  body: (pose, z, free) => {
    /** La cola de caballo se mece al caminar. */
    const wag = stride(pose, 1.8);
    return [
      ...legs(pose, '#454b59', '#1c1f26', TROUSERS),
      // Funda en el muslo derecho: se mueve con él.
      { x: 6.6, y: 0.4 - stride(pose, 4.2), z: 3, w: 1.9, d: 3.8, h: 4.8, color: PLATE.dark, top: PLATE.top, patches: [patch('right', 0, 0.62, 1, 0.16, '#454b59')] },
      { x: 0, y: 0, z, w: 14, d: 9, h: 11.8, color: JACKET.side, top: JACKET.top, patches: band(0, 0.1, JACKET.dark) },
      {
        x: 0, y: 0, z: z + 1.6, w: 14.8, d: 10.8, h: 9.2, color: PLATE.side, top: PLATE.top,
        patches: [patch('front', 0.2, 0.68, 0.6, 0.18, YELLOW), patch('left', 0, 0.2, 1, 0.14, PLATE.top), patch('right', 0, 0.2, 1, 0.14, PLATE.top)],
      },
      // Letras reflectantes: brillan aunque a la espalda le dé la sombra.
      ...(free ? [{
        x: 0, y: -5.5, z: z + 1.9, w: 12.6, d: 0.5, h: 7.6, color: PLATE.shaded, glow: true, bias: -0.2,
        patches: pixels('back', FBI, { X: YELLOW }, [0.04, 0.06, 0.92, 0.88]),
      }] : []),
      ...[-4.6, 0].map((x): Block => ({
        x, y: 6.1, z: z + 1.8, w: 3.8, d: 1.8, h: 4, color: PLATE.top, top: PLATE.side, patches: [patch('front', 0, 0.62, 1, 0.38, PLATE.dark)],
      })),
      // Radio al hombro y placa.
      { x: -5.4, y: 5, z: z + 8.6, w: 2.6, d: 1.8, h: 3, color: '#14161b', top: PLATE.top, patches: [patch('front', 0.24, 0.2, 0.52, 0.2, '#6d7585'), patch('front', 0.6, 0.66, 0.24, 0.2, '#ff5a35')] },
      {
        x: 4.6, y: 6.4, z: z + 2.4, w: 3.2, d: 0.9, h: 3.6, color: BADGE.side, top: BADGE.top, bias: 0.6,
        patches: [patch('front', 0.3, 0.3, 0.4, 0.4, BADGE.dark), patch('front', 0.1, 0.78, 0.8, 0.12, BADGE.top)],
      },
      { x: 4.6, y: 6.3, z: z + 1.4, w: 1.6, d: 0.8, h: 1.2, color: BADGE.side, bias: 0.6 },
      {
        x: 0, y: 0, z: z + 11.6, w: 12.6, d: 11.8, h: 10, color: '#b9794f',
        patches: [
          patch('front', 0.17, 0.32, 0.17, 0.24, EYE), patch('front', 0.66, 0.32, 0.17, 0.24, EYE),
          patch('front', 0.13, 0.6, 0.25, 0.08, COPPER.dark), patch('front', 0.62, 0.6, 0.25, 0.08, COPPER.dark), patch('front', 0.36, 0.1, 0.28, 0.08, '#8a3528'),
          patch('back', 0, 0.1, 1, 0.9, COPPER.side), patch('left', 0.46, 0.1, 0.54, 0.9, COPPER.side), patch('right', 0, 0.1, 0.54, 0.9, COPPER.side),
        ],
      },
      { x: wag * 0.3, y: -8, z: z + 18.8, w: 5, d: 3, h: 4, color: COPPER.side, top: COPPER.top },
      {
        x: wag * 0.8, y: -8, z: z + 14, w: 4.8, d: 2.6, h: 5.2, color: COPPER.side, top: COPPER.top,
        patches: [patch('back', 0.2, 0, 0.14, 1, COPPER.dark), patch('back', 0.62, 0, 0.14, 1, COPPER.dark)],
      },
      // Diadema de radio: auriculares y micrófono hasta la boca.
      ...[-1, 1].map((side): Block => ({ x: side * 6.9, y: 0.6, z: z + 13.6, w: 1.9, d: 4, h: 4.6, color: PLATE.dark, top: PLATE.top })),
      { x: -6.8, y: 4.6, z: z + 13.2, w: 1, d: 5, h: 1, color: PLATE.dark, top: PLATE.top },
      { x: -5, y: 7, z: z + 13, w: 3.4, d: 1.3, h: 1.4, color: PLATE.dark, top: PLATE.top, bias: 1 },
      // Gorra con la visera corta: así se le ve la cara desde arriba.
      { x: 0, y: 6.9, z: z + 20.7, w: 11.6, d: 4, h: 1.4, color: CAP.dark, top: CAP.side },
      {
        x: 0, y: -0.9, z: z + 20.2, w: 13.8, d: 13, h: 5, color: CAP.side, top: CAP.top,
        patches: [...pixels('top', turned(FBI), { X: YELLOW }, [0.12, 0.36, 0.76, 0.56]), patch('back', 0.32, 0, 0.36, 0.4, '#2b1d14')],
      },
    ];
  },
};
