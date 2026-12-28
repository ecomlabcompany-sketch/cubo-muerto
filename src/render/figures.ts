/** Todas las figuras del juego, armadas con bloques. Medidas en unidades de mundo. */
import type { CharacterId, ItemId } from '../config/types';
import { isSoda, SQUAD_OF } from '../config/weapons';
import type { Block, Patch, Vec } from './blocks';
import { carbine, flamethrower, heavyGun, rifle } from './guns';
import { BETO, type Hero, LUPE, TORO } from './heroes';
import { BOTTLE, GRASP } from './molotov';
import { OCTAVIO } from './octavio';
import { type ArmLook, bob, dressArm, legs, patch, type Pose, stride } from './parts';
import { beacon } from './smoke';
import { sipping } from './sodas';
import { titi } from './titi';

export { type Pose, STANDING } from './parts';

const HEROES: Partial<Record<CharacterId, Hero>> = { beto: BETO, toro: TORO, lupe: LUPE, octavio: OCTAVIO };

// ───────────────────────────── Personajes ─────────────────────────────

export function character(id: CharacterId, weapon: ItemId, pose: Pose): Block[] {
  const z = 8 + bob(pose);
  const blocks: Block[] = [];
  /** Los tanques del lanzallamas ocupan la espalda: van en lugar de lo que cada quien carga ahí. */
  const tanks = weapon === 'flamethrower';
  let arms: ArmLook;

  switch (id) {
    case 'tito': {
      arms = { sleeve: '#33333b', hand: '#1f1f24' };
      const wag = stride(pose, 1.6);
      blocks.push(
        ...legs(pose, '#3c5077', '#24201f'),
        {
          x: 0, y: 0, z, w: 14, d: 9, h: 11.5, color: '#33333b', top: '#44444e',
          patches: [
            patch('front', 0.44, 0, 0.12, 1, '#8d8d96'), patch('front', 0, 0.42, 0.38, 0.2, '#f0eee6'),
            patch('front', 0.62, 0.42, 0.38, 0.2, '#f0eee6'), patch('back', 0, 0.4, 1, 0.24, '#f0eee6'),
          ],
        },
        { x: 0, y: 0, z: z + 10.4, w: 12.5, d: 10.5, h: 3, color: '#d8432f' },
        { x: wag, y: -8, z: z + 9, w: 4.4, d: 9, h: 2.2, color: '#d8432f', pitch: -0.25 },
        {
          x: 0, y: 0, z: z + 12.6, w: 16, d: 15.5, h: 13.5, color: '#2f7fe0', top: '#3f90f2',
          patches: [
            patch('front', 0.08, 0.3, 0.84, 0.42, '#17181f'), patch('front', 0.62, 0.52, 0.18, 0.12, '#9ed8f5'),
            patch('left', 0, 0.3, 0.34, 0.42, '#17181f'), patch('right', 0.66, 0.3, 0.34, 0.42, '#17181f'),
            patch('top', 0.4, 0, 0.2, 1, '#ffd23f'), patch('back', 0.4, 0, 0.2, 1, '#ffd23f'),
            patch('front', 0.4, 0.78, 0.2, 0.22, '#ffd23f'),
          ],
        },
      );
      break;
    }
    case 'nina': {
      arms = { sleeve: '#37465e', hand: '#20262f' };
      blocks.push(
        ...legs(pose, '#37465e', '#1d1b1b'),
        {
          x: 0, y: 0, z, w: 14, d: 9, h: 11.5, color: '#37465e', top: '#475975',
          patches: [
            patch('front', 0, 0.18, 1, 0.16, '#d9f23c'), patch('front', 0, 0.58, 1, 0.16, '#d9f23c'),
            patch('back', 0, 0.18, 1, 0.16, '#d9f23c'), patch('left', 0, 0.18, 1, 0.16, '#d9f23c'),
            patch('right', 0, 0.18, 1, 0.16, '#d9f23c'),
          ],
        },
        ...(tanks ? [] : [{ x: 0, y: -7, z: z + 1, w: 8, d: 5, h: 11, color: '#b9c2c9', top: '#dfe6ea', patches: [patch('back', 0, 0.36, 1, 0.24, '#d8432f')] }]),
        {
          x: 0, y: 0, z: z + 11.5, w: 13, d: 12, h: 10, color: '#9b6544',
          patches: [
            patch('front', 0.17, 0.34, 0.17, 0.26, '#221a16'), patch('front', 0.66, 0.34, 0.17, 0.26, '#221a16'),
            patch('back', 0, 0, 1, 1, '#2b1a14'), patch('left', 0.45, 0, 0.55, 1, '#2b1a14'),
            patch('right', 0, 0, 0.55, 1, '#2b1a14'),
          ],
        },
        { x: 0, y: -8.4, z: z + 9.5, w: 5, d: 4.4, h: 9, color: '#2b1a14' },
        { x: 0, y: -4, z: z + 20.6, w: 19.5, d: 17, h: 2.2, color: '#f0b41e', top: '#ffd046' },
        {
          x: 0, y: -2.6, z: z + 22.4, w: 13.5, d: 13, h: 5.4, color: '#f0b41e', top: '#ffd046',
          patches: [patch('top', 0.4, 0, 0.2, 1, '#d2930f'), patch('front', 0.3, 0, 0.4, 1, '#d8432f')],
        },
      );
      break;
    }
    case 'leo': {
      arms = { sleeve: '#f3efe6', hand: '#dfa777' };
      const button = '#2a2522';
      blocks.push(
        ...legs(pose, '#5b5f69', '#2a2522'),
        {
          x: 0, y: 0, z, w: 14.5, d: 9.5, h: 11.5, color: '#f3efe6', top: '#fbf8f0',
          patches: [0.2, 0.5, 0.78].flatMap((v) => [
            patch('front', 0.24, v, 0.1, 0.12, button), patch('front', 0.66, v, 0.1, 0.12, button),
          ]).concat(patch('back', 0, 0.2, 1, 0.1, '#cfc8ba')),
        },
        { x: 0, y: 0.4, z: z + 10.4, w: 11, d: 10.6, h: 2.8, color: '#d92f2f' },
        {
          x: 0, y: 0, z: z + 12.4, w: 13.5, d: 12.5, h: 10.5, color: '#dfa777',
          patches: [
            patch('front', 0.16, 0.52, 0.16, 0.22, '#221a16'), patch('front', 0.68, 0.52, 0.16, 0.22, '#221a16'),
            patch('front', 0.12, 0.2, 0.76, 0.2, '#3a2415'), patch('back', 0, 0, 1, 1, '#3a2415'),
            patch('left', 0.5, 0.2, 0.5, 0.8, '#3a2415'), patch('right', 0, 0.2, 0.5, 0.8, '#3a2415'),
          ],
        },
        { x: 0, y: -2.2, z: z + 22.6, w: 14, d: 11, h: 4, color: '#e9e4d8' },
        { x: 0, y: -3, z: z + 26.2, w: 17, d: 13.5, h: 8.5, color: '#fbf8f0', top: '#ffffff', patches: [
          patch('front', 0.3, 0, 0.06, 1, '#d8d1c2'), patch('front', 0.64, 0, 0.06, 1, '#d8d1c2'),
        ] },
      );
      break;
    }
    case 'vera': {
      arms = { sleeve: '#8a78e6', hand: '#efeef8' };
      blocks.push(
        ...legs(pose, '#8a78e6', '#efeef8', { width: 5.8 }),
        {
          x: 0, y: 0, z, w: 14.5, d: 9.5, h: 11.5, color: '#8a78e6', top: '#9f8ff2',
          patches: [
            patch('front', 0.22, 0.3, 0.56, 0.44, '#efeef8'), patch('front', 0.3, 0.42, 0.14, 0.2, '#e8432f'),
            patch('front', 0.54, 0.42, 0.14, 0.2, '#3fc46a'),
          ],
        },
        ...(tanks ? [] : [{ x: 0, y: -7.6, z: z + 0.5, w: 13, d: 6.4, h: 13.5, color: '#d5d3e2', top: '#efeef8', patches: [
          patch('back', 0.14, 0.18, 0.3, 0.6, '#8f8ba6'), patch('back', 0.56, 0.18, 0.3, 0.6, '#8f8ba6'),
        ] }]),
        {
          x: 0, y: 0, z: z + 11.4, w: 17, d: 16, h: 15, color: '#f1f0fa', top: '#ffffff',
          patches: [
            patch('front', 0.1, 0.18, 0.8, 0.56, '#e39a1f'), patch('front', 0.16, 0.5, 0.42, 0.16, '#ffe08a'),
            patch('left', 0, 0.18, 0.26, 0.56, '#e39a1f'), patch('right', 0.74, 0.18, 0.26, 0.56, '#e39a1f'),
            patch('back', 0.38, 0, 0.24, 1, '#8a78e6'), patch('top', 0.38, 0, 0.24, 1, '#8a78e6'),
          ],
        },
        { x: 6, y: -5.5, z: z + 26, w: 1.6, d: 1.6, h: 6, color: '#8f8ba6', patches: [
          patch('front', 0, 0.62, 1, 0.38, '#ff4a35'), patch('back', 0, 0.62, 1, 0.38, '#ff4a35'),
        ], top: '#ff4a35' },
      );
      break;
    }
    default: {
      const hero = HEROES[id]!;
      arms = hero.arms;
      blocks.push(...hero.body(pose, z, !tanks));
    }
  }
  blocks.push(...armsWith(weapon, arms, z, pose));
  return blocks;
}

/** Brazos y objeto en las manos. Con una botella, el retroceso dice en qué momento del trago va, en cuartos. */
export function armsWith(weapon: ItemId, look: ArmLook, z: number, pose: Pose): Block[] {
  const { sleeve, hand } = look;
  const back = isSoda(weapon) ? 0 : -pose.recoil * 2.2;
  const sway = stride(pose, 0.7);
  const arm = (x: number, y: number, h: number, length = 9): Block => dressArm({
    x, y: y + back * 0.6, z: h, w: 4.4, d: length, h: 4.4, color: sleeve,
    patches: [
      patch('front', 0, 0, 1, 1, hand), patch('top', 0, 0.66, 1, 0.34, hand),
      patch('left', 0, 0, 0.34, 1, hand), patch('right', 0.66, 0, 0.34, 1, hand),
    ],
  }, look);
  const twoHands = (): Block[] => [arm(-6.6, 6, z + 4.6, 10), arm(6.6, 5, z + 4.4, 9)];
  const carry = (): Block[] => [arm(-6.8, 6, z + 3.4, 11), arm(6.8, 6, z + 3.4, 11)];
  const bias = 3;

  if (isSoda(weapon)) {
    const { hand: grip, blocks } = sipping(weapon, Math.round(pose.recoil * 4), z);
    // El brazo va del hombro a la botella, esté donde esté.
    const shoulder: Vec = [6.4, 1.5, z + 6.8];
    const way = grip.map((v, i) => v - shoulder[i]);
    const reach = Math.hypot(...way);
    const [dx, dy, dz] = way.map((v) => v / reach);
    const flat = Math.hypot(dx, dy);
    const side: Vec = [dy / flat, -dx / flat, 0];
    const up: Vec = [side[1] * dz, -side[0] * dz, side[0] * dy - side[1] * dx];
    return [arm(-7.6, 0, z + 3.4, 6), { ...arm(0, reach / 2, -2.2, reach + 1.5), frame: { o: shoulder, x: side, y: [dx, dy, dz], z: up }, bias: 4 }, ...blocks];
  }

  switch (weapon) {
    case 'pistol':
      return [arm(-7.6, -sway * 3, z + 3.4, 6), arm(6.4, 7, z + 5, 11), {
        x: 6.4, y: 14 + back, z: z + 6.4, w: 2.6, d: 7.5, h: 3.4, color: '#3a3a40', top: '#5a5a62', bias,
      }];
    case 'uzi':
      return [...twoHands(), {
        x: 3, y: 12.5 + back, z: z + 6, w: 3.6, d: 12, h: 4.2, color: '#2b2c31', top: '#4b4d55', bias,
      }, { x: 3, y: 11 + back, z: z + 1.6, w: 2.4, d: 3, h: 5, color: '#17181b', bias: bias - 1 }];
    case 'minigun':
      return heavyGun({ ...look, z, recoil: pose.recoil, time: pose.time ?? 0 }, pose.spin ?? 0);
    case 'ak47':
      return rifle({ ...look, z, recoil: pose.recoil, time: pose.time ?? 0 });
    case 'm16':
      return carbine({ ...look, z, recoil: pose.recoil, time: pose.time ?? 0 });
    case 'flamethrower':
      return flamethrower({ ...look, z, recoil: pose.recoil, time: pose.time ?? 0 });
    case 'shotgun':
      return [...twoHands(), {
        x: 3, y: 15 + back, z: z + 6.4, w: 3.2, d: 17, h: 3.2, color: '#4a4c53', top: '#74777f', bias,
        patches: [patch('top', 0, 0.2, 1, 0.34, '#a8683a'), patch('left', 0.46, 0, 0.34, 1, '#a8683a'), patch('right', 0.2, 0, 0.34, 1, '#a8683a')],
      }];
    case 'rocket':
      return [arm(-5.6, 5, z + 6, 10), arm(7, 4, z + 5.6, 8), {
        x: 7.6, y: 5 + back, z: z + 10.4, w: 6, d: 26, h: 6, color: '#5d6b3a', top: '#788a4b', bias,
        patches: [
          patch('front', 0.16, 0.16, 0.68, 0.68, '#d8432f'), patch('back', 0.2, 0.2, 0.6, 0.6, '#1c1d18'),
          patch('top', 0, 0.68, 1, 0.08, '#f3bd2a'), patch('top', 0, 0.16, 1, 0.08, '#f3bd2a'),
        ],
      }];
    case 'rail':
      return [...twoHands(), {
        x: 2.8, y: 14 + back, z: z + 5.6, w: 5, d: 23, h: 5.4, color: '#4a5668', top: '#6a7a90', bias,
        patches: [0.22, 0.44, 0.66, 0.86].flatMap((u) => [
          patch('top', 0, u, 1, 0.08, '#66f0ff'), patch('left', 1 - u - 0.08, 0, 0.08, 1, '#66f0ff'),
          patch('right', u, 0, 0.08, 1, '#66f0ff'),
        ]).concat(patch('front', 0.24, 0.24, 0.52, 0.52, '#c9fbff')),
      }];
    case 'barrel':
      return [...carry(), {
        x: 0, y: 11.5, z: z + 2.4, w: 10, d: 9, h: 11, color: '#efb51f', top: '#ffd65a', bias,
        patches: [patch('front', 0, 0.36, 1, 0.28, INK_BAND), patch('left', 0, 0.36, 1, 0.28, INK_BAND), patch('right', 0, 0.36, 1, 0.28, INK_BAND)],
      }];
    case 'barricade':
      // Un erizo a escala: tres vigas cruzadas.
      return [...carry(), ...[[0, 0.75], [0, -0.75], [Math.PI / 2, 0.35]].map(([yaw, pitch]): Block => ({
        x: 0, y: 12.5, z: z + 7, w: 2.8, d: 17, h: 2.8, color: '#7f868e', top: '#a9b0b7', pitch, pivotY: 12.5, pivotZ: z + 8.4, yaw: yaw + 0.5, bias,
        patches: [patch('front', 0, 0, 1, 1, '#c9ced3'), patch('top', 0, 0.8, 1, 0.12, '#b8932f'), patch('left', 0, 0.28, 1, 0.44, '#4b5057'), patch('right', 0, 0.28, 1, 0.44, '#4b5057')],
      }))];
    case 'sentry':
      return [...carry(), {
        x: 0, y: 11.5, z: z + 3.4, w: 11, d: 8, h: 8, color: '#32463a', top: '#425b4b', bias,
        patches: [patch('top', 0.12, 0.2, 0.26, 0.6, '#c79a43'), patch('front', 0.06, 0.4, 0.88, 0.16, '#243229')],
      }, {
        x: 1, y: 19, z: z + 6.4, w: 2.8, d: 9, h: 2.8, color: '#1b1d21', top: '#4d535b', bias: bias + 1,
      }, {
        x: 1, y: 11.5, z: z + 11.4, w: 4, d: 4, h: 2.6, color: '#26292e', bias: bias + 1, patches: [patch('front', 0.2, 0.2, 0.6, 0.6, '#ff4a35')],
      }];
    case 'mortar':
      return [arm(-5.6, 5, z + 6, 10), arm(7, 4, z + 5.6, 8), {
        x: 7.6, y: 4, z: z + 9.6, w: 8, d: 22, h: 8, color: '#26292e', top: '#363a41', bias,
        patches: [
          patch('front', 0, 0, 1, 1, '#4d535b'), patch('front', 0.18, 0.18, 0.64, 0.64, '#060708'),
          patch('top', 0, 0.72, 1, 0.1, '#b8932f'), patch('left', 0.18, 0, 0.1, 1, '#b8932f'), patch('right', 0.72, 0, 0.1, 1, '#b8932f'),
          patch('top', 0, 0.08, 1, 0.24, '#32463a'), patch('left', 0.68, 0, 0.24, 1, '#32463a'), patch('right', 0.08, 0, 0.24, 1, '#32463a'),
        ],
      }];
    case 'launcher':
      return [...carry(), {
        x: 0, y: 11.5, z: z + 2.4, w: 14, d: 9, h: 11, color: '#26292e', top: '#363a41', bias,
        patches: [
          patch('top', 0, 0.74, 1, 0.14, '#b8932f'), patch('left', 0.2, 0.3, 0.6, 0.4, '#32463a'), patch('right', 0.2, 0.3, 0.6, 0.4, '#32463a'),
          ...[0.12, 0.56].flatMap((v) => [0.07, 0.38, 0.69].flatMap((u) => [patch('front', u, v, 0.24, 0.32, '#08090a'), patch('front', u + 0.06, v + 0.08, 0.12, 0.16, '#cf4a30')])),
        ],
      }];
    case 'grenade':
      return [arm(-7.6, -sway * 3, z + 3.4, 6), arm(6.4, 6, z + 6, 10), {
        x: 6.4, y: 11.5, z: z + 8, w: 5, d: 5, h: 6, color: '#4f8a3b', top: '#c9ced1', bias,
      }];
    case 'molotov':
      // La llamita del trapo va aparte, porque se mueve: la dibuja la escena.
      return [arm(-7.6, -sway * 3, z + 3.4, 6), arm(6.4, 6, z + 6, 10), ...BOTTLE.map((b): Block => ({ ...b, at: { x: GRASP.side, y: GRASP.ahead, z: z + GRASP.height, turn: 0.5 }, bias: (b.bias ?? 0) + bias + 1 }))];
    case 'smoke':
    case 'armySmoke':
    case 'juggernaut':
      return [arm(-7.6, -sway * 3, z + 3.4, 6), arm(6.4, 6, z + 6, 10), ...beacon(SQUAD_OF[weapon], true, false).map((b): Block => ({ ...b, at: { x: 6.4, y: 11.5, z: z + 6, turn: 0.5 }, bias: (b.bias ?? 0) + bias + 1 }))];
    case 'decoy':
      // Sus piezas se ordenan casi solo por su lugar: así, visto de espaldas, no se asoma por encima de la cabeza de quien lo lleva.
      return [arm(-7.6, -sway * 3, z + 3.4, 6), arm(6.4, 6, z + 6, 10), ...titi(6.6, 12.4, z + 8).map((b): Block => ({ ...b, bias: (b.bias ?? 0) * 0.35 }))];
    case 'claymore':
      return [...carry(), {
        x: 0, y: 11.5, z: z + 4.4, w: 12, d: 4, h: 7, color: '#5f7a3e', top: '#88a85c', bias,
        patches: [patch('front', 0.42, 0.4, 0.16, 0.26, '#ff4a35')],
      }];
    case 'charge':
      return [...carry(), {
        x: 0, y: 11.5, z: z + 4.4, w: 10, d: 7, h: 6, color: '#c23b2b', top: '#e6e0d2', bias,
        patches: [patch('top', 0.36, 0.3, 0.28, 0.4, '#1f1f24'), patch('front', 0.44, 0, 0.12, 1, '#1f1f24')],
      }];
  }
}

const INK_BAND = '#1f1b18';

// ───────────────────────────── Zombies ─────────────────────────────

interface ZombieLook {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  detail: Patch[];
}

const WOUND = '#7d1420';

export const ZOMBIE_LOOKS: readonly ZombieLook[] = [
  {
    skin: '#a9c08f', shirt: '#77839a', pants: '#474a57', hair: '#5a4636',
    detail: [patch('front', 0.42, 0.1, 0.16, 0.9, '#8c2f3c'), patch('front', 0.06, 0.08, 0.2, 0.22, WOUND)],
  },
  {
    skin: '#9bb8ae', shirt: '#4f6578', pants: '#4f6578', hair: '#3a3f45',
    detail: [patch('front', 0.14, 0.34, 0.12, 0.66, '#c7a24a'), patch('front', 0.74, 0.34, 0.12, 0.66, '#c7a24a'), patch('front', 0.5, 0.06, 0.3, 0.24, WOUND)],
  },
  {
    skin: '#c3bb92', shirt: '#b4cacb', pants: '#93aeb0', hair: '#8b8f92',
    detail: [patch('front', 0.2, 0.2, 0.5, 0.34, WOUND), patch('back', 0.44, 0, 0.12, 1, '#8ba4a5')],
  },
  {
    skin: '#b3a2c0', shirt: '#7f3d50', pants: '#3f4454', hair: '#2e2a33',
    detail: [patch('front', 0, 0.36, 1, 0.24, '#e2d8c6'), patch('back', 0, 0.36, 1, 0.24, '#e2d8c6'), patch('front', 0.62, 0.02, 0.26, 0.26, WOUND)],
  },
];

export function zombie(variant: number, pose: Pose): Block[] {
  const look = ZOMBIE_LOOKS[variant % ZOMBIE_LOOKS.length];
  const z = 8 + bob(pose) * 0.6;
  // Al golpear, los brazos suben y caen de golpe.
  const strike = pose.swing > 0 ? Math.sin(pose.swing * Math.PI) : 0;
  const sway = pose.moving ? Math.sin(pose.step * 0.5) * 1.3 : 0;
  const arm = (side: number, raise: number, length: number): Block => ({
    x: side * 6.8, y: 7.4 + strike * 2, z: z + 5.4 + raise + strike * 5, w: 4.2, d: length, h: 4.2,
    color: look.skin, pitch: 0.12 - strike * 0.7, pivotY: 1, pivotZ: z + 6,
    patches: [
      patch('top', 0, 0, 1, 0.34, look.shirt), patch('left', 0.66, 0, 0.34, 1, look.shirt),
      patch('right', 0, 0, 0.34, 1, look.shirt), patch('back', 0, 0, 1, 1, look.shirt),
    ],
  });
  // A la cabeza le falta una esquina: es la marca de los cubos muertos.
  const head: Block = {
    x: sway * 0.5, y: 0.6, z: z + 11.4, w: 13.6, d: 12.8, h: 12, color: look.skin,
    patches: [
      patch('back', 0, 0.36, 1, 0.64, look.hair), patch('left', 0.5, 0.42, 0.5, 0.58, look.hair),
      patch('right', 0, 0.42, 0.42, 0.58, look.hair), patch('top', 0, 0, 1, 0.62, look.hair),
      patch('front', 0.12, 0.42, 0.3, 0.32, '#f7ec8a'), patch('front', 0.22, 0.5, 0.12, 0.14, '#1b1714'),
      patch('front', 0.66, 0.46, 0.16, 0.16, '#1b1714'), patch('front', 0.24, 0.1, 0.54, 0.18, '#3d1418'),
      patch('front', 0.32, 0.2, 0.1, 0.08, '#efe6d2'), patch('front', 0.58, 0.2, 0.1, 0.08, '#efe6d2'),
      patch('top', 0.62, 0.62, 0.38, 0.38, WOUND), patch('top', 0.72, 0.74, 0.2, 0.18, '#c9414b'),
      patch('front', 0, 0.78, 0.34, 0.22, WOUND), patch('right', 0.72, 0.78, 0.28, 0.22, WOUND),
    ],
  };
  return [
    ...legs(pose, look.pants, '#2c2725'),
    { x: 0, y: 0, z, w: 13.6, d: 8.6, h: 11.4, color: look.shirt, patches: look.detail },
    arm(-1, sway * 0.6, 13), arm(1, -sway * 0.6 + 0.8, variant % 4 === 2 ? 8 : 12),
    head,
  ];
}

// ───────────────────────────── Diablo ─────────────────────────────

const EMBER = '#ffb52e';

export function devil(pose: Pose): Block[] {
  const z = 10 + bob(pose);
  const strike = pose.swing > 0 ? Math.sin(pose.swing * Math.PI) : 0;
  const cast = pose.cast;
  const body = '#cf1d1a';
  const limb = '#8a0f16';
  const lift = strike * 6 + cast * 8;
  const arm = (side: number): Block => ({
    x: side * 13, y: 5 + strike * 5 + cast * 2, z: z + 2 + lift, w: 7.4, d: 11, h: 9, color: limb, top: '#a5151a',
    patches: [
      patch('front', 0, 0, 1, 1, '#3a0a0e'), patch('front', 0.2, 0.16, 0.6, 0.18, EMBER),
      patch('top', 0.3, 0.1, 0.4, 0.14, EMBER), patch('left', 0.3, 0.3, 0.16, 0.5, EMBER), patch('right', 0.5, 0.3, 0.16, 0.5, EMBER),
    ],
  });
  const horn = (side: number): Block[] => [
    { x: side * 10.4, y: 0, z: z + 24, w: 5, d: 5, h: 5, color: '#e9dcbf' },
    { x: side * 13, y: 1, z: z + 27.6, w: 4.2, d: 4.2, h: 8, color: '#f6ecd4', bias: 1, patches: [
      patch('front', 0, 0.62, 1, 0.38, '#6b4b38'), patch('back', 0, 0.62, 1, 0.38, '#6b4b38'),
    ], top: '#6b4b38' },
  ];
  const wag = Math.sin(pose.step * 0.5) * 3;
  return [
    ...legs(pose, limb, '#2a080b', { width: 7.4, height: 10, gap: 5 }),
    { x: wag * 0.5, y: -9.5, z: z + 1, w: 4, d: 9, h: 4, color: limb },
    { x: wag, y: -16, z: z + 2, w: 7, d: 6, h: 6, color: '#e8a51f', top: EMBER },
    {
      x: 0, y: 0, z, w: 19, d: 12.5, h: 15, color: body, top: '#e2322a',
      patches: [
        patch('front', 0.2, 0.52, 0.16, 0.34, EMBER), patch('front', 0.32, 0.3, 0.12, 0.3, EMBER),
        patch('front', 0.42, 0.14, 0.24, 0.12, EMBER), patch('front', 0.66, 0.42, 0.12, 0.4, EMBER),
        patch('back', 0.44, 0.1, 0.12, 0.8, EMBER), patch('back', 0.26, 0.56, 0.48, 0.12, EMBER),
        patch('left', 0.4, 0.2, 0.18, 0.5, EMBER), patch('right', 0.4, 0.2, 0.18, 0.5, EMBER),
      ],
    },
    arm(-1), arm(1),
    {
      x: 0, y: 1.4, z: z + 14.4, w: 16.6, d: 15, h: 13.4, color: '#e2261f', top: '#f0443a',
      patches: [
        patch('front', 0.08, 0.5, 0.32, 0.2, '#fff27a'), patch('front', 0.6, 0.5, 0.32, 0.2, '#fff27a'),
        patch('front', 0.04, 0.7, 0.4, 0.1, '#3a0a0e'), patch('front', 0.56, 0.7, 0.4, 0.1, '#3a0a0e'),
        patch('front', 0.14, 0.12, 0.72, 0.24, '#3a0a0e'), patch('front', 0.2, 0.26, 0.1, 0.1, '#ffffff'),
        patch('front', 0.45, 0.26, 0.1, 0.1, '#ffffff'), patch('front', 0.7, 0.26, 0.1, 0.1, '#ffffff'),
        patch('top', 0.36, 0.1, 0.28, 0.5, '#8a0f16'),
      ],
    },
    ...horn(-1), ...horn(1),
    ...(cast > 0 ? [{
      x: 0, y: 14, z: z + 12 + cast * 3, w: 6 + cast * 5, d: 6 + cast * 5, h: 6 + cast * 5, color: '#ff8a1f', top: '#ffe27a', glow: true, bias: 6,
    } satisfies Block] : []),
  ];
}
