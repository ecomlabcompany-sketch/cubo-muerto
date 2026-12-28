/** Bozal, el preso gigante: el más peligroso del penal. Encorvado, con bozal y collar de hierro y las cadenas enrolladas en los antebrazos. */
import { INK } from '../config/palette';
import { TAU } from '../core/math';
import { type Block, type Patch, placed, type Vec } from './blocks';
import type { Ball, ConvictLook, Dangler, Hanging } from './convict';
import { collapse, knuckles, smash } from './convict-moves';
import { chain, digits, fist, GORE, IRON, on, ORANGE, rag, shackle, sided, type Skin, wound } from './convict-parts';
import { DeepRaster } from './deep';
import { band, patch, pixels } from './parts';
import type { Build, Skeleton, Stance } from './rig';

const S: Skin = { base: '#92b1a5', top: '#a6c6b8', dark: '#74958a', mark: '#4b6b63' };
const O = ORANGE;
const STRAP = { base: '#5a3b2a', top: '#7a5440' };

const BUILD: Build = {
  hip: 6.6, thigh: 8, shin: 7.4, ankle: 3, ball: 5.6, heel: 4.4, waist: 5, spine: 5,
  shoulder: [15.6, 0, 11], upper: 13.8, fore: 13.4, neck: [0, 5.4, 11.8],
};

const COLORS = { s: S.base, d: S.dark, m: S.mark, o: O.dark, g: O.grime, z: O.seam, w: GORE.dry, f: GORE.flesh, b: GORE.bone, k: GORE.deep, h: GORE.shade };

const FRONT = [
  ['................', '.g............g.', '....zz....zz....', '..........wwww..', '...........wwf..', 'g......zz...w..g', 'gg.....zz.....gg'],
  ['....mm..........', '.g.msm.....m..g.', '...mswm...mdm...', '....msm..mwfwm..', '.....m...mwwwm..', 'g......zz.mwm..g', 'gg.....zz.....gg'],
  ['..mmssm...mmm...', '.mkkkkkm.msssm..', '.mbbbbbm.mswwsm.', '.mkfkkfm.mwffwm.', '.mbbbbbm..mwwm..', '.mmkkkmm..zmm..g', 'gg.mmm.zz.....gg'],
] as const;

/** Espalda rasgada a lo largo del espinazo. */
const SPINE = [
  ['......msdm......', '......mddm......', '.....msddsm.....', '......mddm......', '......mddsm.....', '.....msddm......', '......mddm......', 'g.....msdm.....g'],
  ['.....mssddm.....', '......mddwm.....', '....msswdssm....', '.....mwddsm.....', '....mswddwsm....', '.....mwddwm.....', '....msddwm......', 'g....mssdm.....g'],
  ['...mswsddssm....', '...msswddwssm...', '..mswfwddwwsm...', '...mswwddwfwsm..', '..mswwwddwwsm...', '...msswddwssm...', '...mswwddssm....', 'g..mmssddmm....g'],
] as const;

function torso(bones: Skeleton, wounds: number): Block[] {
  return [
    ...on(bones.hips, {
      x: 0, y: 0, z: -4.4, w: 20.6, d: 14, h: 10, color: O.base, top: O.top,
      patches: [...pixels('front', ['........', 'g..zz..g', 'gg.zz.gg'], COLORS), ...pixels('back', ['...md...', 'g..zz..g', 'gg.zz.gg'], COLORS), patch('left', 0.1, 0, 0.4, 0.3, O.grime), patch('right', 0.5, 0, 0.36, 0.36, O.grime)],
    }),
    ...on(bones.belly, {
      x: 0, y: 0, z: -4.8, w: 21.6, d: 14.8, h: 10.4, color: O.base, top: O.top,
      patches: [
        ...pixels('front', ['...zz...', '...zz...', '...zz.w.', '.g.zz...'], COLORS), ...pixels('back', wounds > 1 ? ['.msddsm.', '..mddwm.', '..wddm..'] : ['..mddm..', '...ddm..', '..mddm..'], COLORS),
        patch('left', 0.16, 0.1, 0.24, 0.34, O.dark), patch('right', 0.5, 0.2, 0.3, 0.26, O.dark),
        ...(wounds > 0 ? pixels('right', ['.mm..', 'mswm.', 'mwfsm', '.mwm.'], COLORS, [0.24, 0.1, 0.6, 0.8]) : []),
      ],
    }),
    ...on(bones.chest,
      {
        x: 0, y: 0, z: -1.4, w: 29.4, d: 18.6, h: 15.4, floor: [0.8, 0.86], color: O.base, top: O.top,
        patches: [
          ...pixels('front', FRONT[wounds], COLORS), ...pixels('back', SPINE[wounds], COLORS),
          // El número queda partido por el espinazo.
          ...digits('back', '71', [0.09, 0.44, 0.25, 0.34], INK), ...(wounds < 2 ? digits('back', '35', [0.66, 0.44, 0.25, 0.34], INK) : digits('back', '3', [0.66, 0.44, 0.107, 0.34], INK)),
          patch('left', 0.12, 0, 0.3, 0.22, O.grime), patch('right', 0.5, 0, 0.34, 0.3, O.grime),
          // Costuras de los hombros, abiertas a trechos.
          patch('top', 0.09, 0, 0.035, 1, O.dark), patch('top', 0.875, 0, 0.035, 1, O.dark), ...pixels('top', ['................', '.m..............', 'msm.........w.m.', '.m.........ww.sm', '..............m.'], COLORS),
          ...(wounds > 1 ? pixels('left', ['.mmm.', 'mkkkm', 'mbbbm', 'mkkkm', 'mbbbm', '.mkm.'], COLORS, [0.2, 0.1, 0.56, 0.62]) : []),
        ],
      },
      { x: 0, y: 1.4, z: 12.6, w: 17.6, d: 13, h: 4.2, roof: [0.74, 0.8], color: S.base, top: S.top, patches: [patch('front', 0, 0, 1, 0.3, S.dark), patch('back', 0.36, 0, 0.28, 1, S.dark)] },
      // Vértebras.
      ...[0.4, 3.6, 6.8, 10, 13].map((z, i): Block => ({
        x: 0, y: -9.5, z, w: 3.4 + (i % 2) * 0.5, d: 2.6, h: 2, color: GORE.bone, top: '#fbf5e6', patches: [patch('back', 0, 0, 1, 0.3, GORE.shade), patch('back', 0.36, 0.3, 0.28, 0.5, GORE.shade)],
      })),
    ),
  ];
}

/** Borde de la manga, deshilachado a media altura del brazo. */
const hem = (rows: readonly string[]): Patch[] => (['front', 'back', 'left', 'right'] as const).flatMap((f) => pixels(f, rows, COLORS));

function arm(bones: Skeleton, side: 0 | 1, wounds: number): Block[] {
  const { upper, fore, fist: hand } = bones.arms[side];
  const [U, F] = [upper.length, fore.length];
  const bare = wounds > 1 || (wounds > 0 && side === 0);
  return [
    ...on(upper, ...sided(side, [
      {
        x: 0.6, y: 0, z: -8.8, w: 12.8, d: 13.6, h: 11.4, roof: [0.84, 0.84], color: bare ? S.base : O.base, top: bare ? S.top : O.top,
        patches: bare ? [
          patch('front', 0.14, 0.14, 0.72, 0.08, S.dark), patch('top', 0.24, 0.2, 0.1, 0.6, S.dark), patch('right', 0.24, 0.3, 0.1, 0.4, S.dark), patch('back', 0.2, 0.14, 0.6, 0.08, S.dark),
          patch('right', 0.4, 0.4, 0.3, 0.3, GORE.dry), patch('right', 0.48, 0.48, 0.14, 0.14, GORE.flesh), patch('front', 0.3, 0.44, 0.34, 0.26, GORE.dry), patch('front', 0.4, 0.5, 0.14, 0.14, GORE.flesh), patch('top', 0.5, 0.4, 0.26, 0.3, GORE.dry), ...band(0.9, 0.1, O.grime),
        ] : [
          ...hem(['o......o', '........', '..o..o..', '........']), patch('top', 0.12, 0.1, 0.76, 0.07, O.dark), patch('top', 0.12, 0.83, 0.76, 0.07, O.dark), patch('top', 0.5, 0.36, 0.28, 0.22, O.grime), patch('top', 0.2, 0.3, 0.16, 0.12, O.dark),
          ...(wounds > 0 ? [...pixels('front', ['.mm.', 'mswm', 'mwfm', '.mm.'], COLORS, [0.24, 0.26, 0.5, 0.5]), ...pixels('top', ['.mm.', 'mwsm', '.mm.'], COLORS, [0.3, 0.4, 0.4, 0.4])] : []),
        ],
      },
      { x: 0, y: 0, z: -U - 0.4, w: 10, d: 10.8, h: U - 1, color: S.base, top: S.top, patches: [patch('front', 0.14, 0.34, 0.72, 0.08, S.dark), patch('front', 0.12, 0, 0.76, 0.18, S.dark), patch('back', 0.44, 0.1, 0.1, 0.5, S.dark)] },
      ...(bare ? [] : [{ x: 0.2, y: 0, z: -U + 1.6, w: 11.6, d: 12.4, h: 5.4, color: O.base, top: O.top, patches: hem(['......', 'd.d..d', 'mdmddm']) }]),
    ])),
    ...on(fore, ...sided(side, [
      {
        x: 0, y: 0, z: -F + 1.4, w: 11.6, d: 12, h: F - 0.2, floor: [0.86, 0.86], color: S.base, top: S.top,
        patches: [
          patch('front', 0.3, 0.72, 0.08, 0.26, S.dark), patch('front', 0.6, 0.78, 0.08, 0.2, S.dark),
          ...(wounds > 0 ? [patch('right', 0.3, 0.76, 0.3, 0.16, GORE.dry)] : []), ...(wounds > 1 ? [patch('front', 0.2, 0.74, 0.5, 0.2, GORE.dry), patch('front', 0.34, 0.8, 0.2, 0.08, GORE.bone)] : []),
        ],
      },
      shackle(11.8, 12.2, -F - 0.6, 3.6),
    ])),
    ...wound(fore, side === 0 ? -11.4 : 11.4, 11.8, -F + 5, -F + 11.4, 1.5),
    ...on(hand, ...sided(side, fist(S, 11.8, 11.6, 9.6))),
  ];
}

function leg(bones: Skeleton, side: 0 | 1, wounds: number): Block[] {
  const { thigh, shin, foot } = bones.legs[side];
  const [T, N] = [thigh.length, shin.length];
  return [
    ...on(thigh, ...sided(side, [{
      x: 0, y: 0, z: -T - 0.6, w: 10.2, d: 11.4, h: T + 1.4, color: O.base, top: O.top,
      patches: [...(['front', 'back', 'left', 'right'] as const).flatMap((f) => pixels(f, ['......', '......', '.o..o.', 'dmodmd'], COLORS)), ...(wounds > 0 && side === 1 ? [patch('front', 0.3, 0.3, 0.3, 0.4, GORE.dry)] : [])],
    }])),
    ...on(shin, ...sided(side, [
      { x: 0, y: 0, z: -N + 0.2, w: 8.8, d: 9.6, h: N + 0.2, color: S.base, top: S.top, patches: [patch('front', 0.2, 0.7, 0.6, 0.2, S.dark), patch('front', 0.56, 0.2, 0.2, 0.3, GORE.dry), patch('back', 0.3, 0.3, 0.4, 0.5, S.dark)] },
      shackle(10.2, 10.8, -N - 0.4, 3),
    ])),
    // Descalzo, con los dedos marcados.
    ...on(foot, ...sided(side, [
      {
        x: 0, y: 1.8, z: 0, w: 9.8, d: 14, h: 4.2, nose: [1.04, 0.7], color: S.base, top: S.top,
        patches: [...band(0, 0.2, S.mark), ...[0.2, 0.4, 0.6, 0.8].map((u) => patch('front', u - 0.02, 0, 0.045, 1, S.mark)), ...[0.2, 0.4, 0.6, 0.8].map((u) => patch('top', u - 0.02, 0.8, 0.045, 0.2, S.mark)), patch('top', 0.04, 0.9, 0.14, 0.08, '#d9d2b0'), patch('top', 0.24, 0.9, 0.12, 0.08, '#d9d2b0'), patch('top', 0.44, 0.9, 0.12, 0.08, '#d9d2b0')],
      },
    ])),
  ];
}

function head(bones: Skeleton, wounds: number): Block[] {
  const bars = [0.1, 0.3, 0.5, 0.7, 0.9];
  return on(bones.head,
    { x: 0, y: -2.4, z: -2.6, w: 12, d: 10, h: 5, color: S.dark },
    // Collar de hierro.
    { x: 0, y: -1.8, z: -2.4, w: 14.4, d: 12.6, h: 2.8, color: IRON.base, top: IRON.top, patches: [...band(0, 0.3, IRON.dark), patch('front', 0.44, 0.1, 0.12, 0.8, IRON.hole), patch('back', 0.2, 0.3, 0.14, 0.4, IRON.rust), patch('left', 0.5, 0.3, 0.2, 0.4, IRON.rust)] },
    {
      x: 0, y: 0, z: 0, w: 14.8, d: 13.6, h: 8.6, color: S.base, top: GORE.dry,
      patches: [
        patch('front', 0.06, 0.48, 0.37, 0.42, '#f7ec8a'), patch('front', 0.2, 0.55, 0.14, 0.24, INK), patch('front', 0.62, 0.52, 0.27, 0.24, INK), patch('front', 0.72, 0.58, 0.08, 0.1, '#e9564a'),
        patch('front', 0, 0.9, 0.36, 0.1, GORE.dry), patch('front', 0, 0.56, 0.05, 0.36, GORE.dry),
        patch('right', 0.6, 0.86, 0.4, 0.14, GORE.dry), patch('right', 0.8, 0.66, 0.08, 0.22, GORE.dry),
        // Correas del bozal: rodean la cabeza hasta la nuca.
        patch('left', 0, 0.3, 1, 0.24, STRAP.base), patch('right', 0, 0.3, 1, 0.24, STRAP.base), patch('back', 0, 0.3, 1, 0.24, STRAP.base), patch('back', 0.42, 0.24, 0.16, 0.36, IRON.top),
        patch('left', 0.44, 0.58, 0.18, 0.26, S.dark), patch('right', 0.4, 0.58, 0.18, 0.26, S.dark), patch('back', 0, 0, 1, 0.2, S.dark),
        ...(wounds > 0 ? [patch('front', 0.52, 0.56, 0.08, 0.3, GORE.dry), patch('left', 0.7, 0.62, 0.2, 0.26, GORE.dry)] : []),
        ...(wounds > 1 ? [patch('front', 0.6, 0.58, 0.3, 0.3, GORE.deep), patch('front', 0.68, 0.64, 0.12, 0.14, GORE.flesh)] : []),
      ],
    },
    {
      x: -2.8, y: 0, z: 8.6, w: 9.2, d: 13.6, h: 4.2, color: S.base, top: S.top,
      patches: [patch('front', 0.06, 0, 0.94, 0.34, S.dark), patch('right', 0.6, 0, 0.4, 1, GORE.dry), patch('right', 0.66, 0.2, 0.2, 0.4, GORE.flesh), patch('top', 0.84, 0.58, 0.16, 0.42, GORE.dry), patch('top', 0.16, 0.2, 0.12, 0.14, S.dark), patch('top', 0.3, 0.6, 0.1, 0.12, S.dark)],
    },
    { x: 4.6, y: -2.6, z: 8.6, w: 5.6, d: 8.4, h: 4.2, color: S.base, top: S.top, patches: [patch('front', 0, 0, 1, 1, GORE.dry), patch('front', 0.24, 0.24, 0.4, 0.36, GORE.flesh), patch('top', 0, 0.84, 1, 0.16, GORE.dry)] },
    { x: 4.4, y: 3.8, z: 8.2, w: 4.6, d: 4.8, h: 2.4, color: GORE.flesh, top: GORE.raw, patches: [patch('top', 0.44, 0, 0.12, 1, GORE.dry), patch('top', 0.1, 0.44, 0.8, 0.12, GORE.dry)] },
    { x: -4.4, y: 6.4, z: 8, w: 5.6, d: 1.6, h: 1.9, color: S.dark, top: S.base },
    // Correa que pasa por encima del cráneo.
    { x: 0, y: -0.2, z: 12.4, w: 2.8, d: 13.4, h: 0.9, color: STRAP.base, top: STRAP.top, patches: [patch('top', 0.3, 0.3, 0.4, 0.1, IRON.top), patch('top', 0.3, 0.6, 0.4, 0.1, IRON.top)] },
    { x: 0, y: 7.1, z: 4.2, w: 2.2, d: 0.9, h: 8.8, color: STRAP.base, top: STRAP.top },
    // El bozal: una jaula de barrotes con los dientes detrás.
    {
      x: 0, y: 7.2, z: -3.2, w: 12.8, d: 6.4, h: 7.4, nose: [0.86, 0.9, 0.02], color: IRON.base, top: IRON.top,
      patches: [
        patch('front', 0.06, 0.16, 0.88, 0.66, IRON.hole), patch('front', 0.1, 0.56, 0.8, 0.16, GORE.bone), patch('front', 0.1, 0.3, 0.8, 0.14, GORE.bone), patch('front', 0.14, 0.44, 0.72, 0.12, GORE.deep),
        ...bars.map((u) => patch('front', u - 0.035, 0.1, 0.07, 0.8, IRON.top)), patch('front', 0, 0.82, 1, 0.18, IRON.base), patch('front', 0, 0, 1, 0.16, IRON.dark),
        ...(['left', 'right'] as const).flatMap((f) => [patch(f, 0.1, 0.18, 0.8, 0.6, IRON.hole), ...[0.24, 0.52, 0.8].map((u) => patch(f, u, 0.1, 0.1, 0.8, IRON.base))]),
        patch('top', 0.08, 0.7, 0.1, 0.16, IRON.hole), patch('top', 0.82, 0.7, 0.1, 0.16, IRON.hole), patch('front', 0.3, 0, 0.1, 0.2, IRON.rust), patch('front', 0.52, 0.16, 0.06, 0.2, GORE.dry),
      ],
    },
  );
}

const wrist = (side: 0 | 1, x: number, y: number) => (b: Skeleton): Vec => placed(b.arms[side].fore, side === 0 ? -x : x, y, -b.arms[side].fore.length + 1);
const ankle = (side: 0 | 1, x: number, y: number) => (b: Skeleton): Vec => placed(b.legs[side].shin, side === 0 ? -x : x, y, -b.legs[side].shin.length + 0.8);
const hand = (side: 0 | 1) => (b: Skeleton): readonly Ball[] => [{ at: placed(b.arms[side].fist, 0, 0, -4.8), radius: 8.4 }];

const DANGLING: readonly Dangler[] = [
  { from: wrist(0, 6.9, -1.6), links: 4, length: 3.5, clear: hand(0) },
  { from: wrist(1, 6.9, -1.6), links: 3, length: 3.5, clear: hand(1) },
  { from: ankle(0, 5.6, -3.4), links: 3, length: 3.5 },
  { from: ankle(1, 5.6, -3.4), links: 4, length: 3.5 },
  // La cadena rota del collar, al frente.
  { from: (b) => placed(b.head, -4.6, 5, -1.6), links: 4, length: 3.5, push: [0, 30, 0] },
  { from: (b) => placed(b.hips, -6, 6.8, -3), links: 2, length: 3.4, drag: 0.12, push: [0, 40, 0] },
];

function body(bones: Skeleton, wounds: number, hanging: Hanging): Block[] {
  return [
    ...leg(bones, 0, wounds), ...leg(bones, 1, wounds), ...torso(bones, wounds), ...arm(bones, 0, wounds), ...arm(bones, 1, wounds), ...head(bones, wounds),
    ...hanging.slice(0, 5).flatMap((points) => chain(points)), ...rag(hanging[5], 4.6, O.dark, O.base),
  ];
}

const REST: Stance = {
  hips: [0, -7, 15.4], sway: [0, 0.32, 0], chest: [0, 0.72, 0], head: [0, 0.1, 0], neck: [0, 0, 0], shrug: [0, 0],
  hands: [[-19.4, 10.4, 9.7], [19.4, 10.4, 9.7]], flat: [1, 1], elbows: [[-0.5, -1, 0.1], [0.5, -1, 0.1]],
  knees: [[-0.35, 1, 0], [0.35, 1, 0]], feet: [[-7.4, -8, 0], [7.4, -8, 0]], tilt: [[0.26, 0], [-0.26, 0]],
};

const STRIDE = 30;
export const BOZAL: ConvictLook = {
  build: BUILD, dangling: DANGLING, body, stride: STRIDE, walk: knuckles(REST, STRIDE), strike: smash(REST), fall: collapse(REST),
};

/** Direcciones distintas en las que se dibuja: gira poco a poco, no a saltos de un octavo. */
export const TURNS = 16;

/** Todo lo que hace falta para pintarlo una vez. `turn` es una de las `TURNS` direcciones, y `burnt`, si murió quemado: cae negro. */
export interface Pose { bones: Skeleton; hanging: Hanging; turn: number; wounds: number; burnt: boolean }

/** Su dibujo en una postura, listo para pintarse. */
export const portrait = ({ bones, hanging, turn, wounds, burnt }: Pose, scale: number): DeepRaster => new DeepRaster(
  () => body(bones, wounds, hanging), (turn / TURNS) * TAU, scale, { tint: burnt ? '#17110e' : undefined, tintAmount: 0.8 },
);
