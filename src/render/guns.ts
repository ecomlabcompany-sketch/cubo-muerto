/** AK-47, M16, minigun y lanzallamas, armados con bloques en las manos de un personaje. Medidas en unidades de mundo. */
import { SQUAD_GUNS } from '../config/balance';
import type { Block } from './blocks';
import { limb, type Point } from './joints';
import { m16 } from './m16';
import { minigun } from './minigun';
import { type ArmLook, band, dressArm, patch, pixels, ring, sides } from './parts';

/** Lo que hace falta para poner un arma en las manos de alguien. */
export interface Grip extends ArmLook {
  /** Altura de la base del torso. */
  z: number;
  /** Retroceso del arma, 0 a 2. */
  recoil: number;
  /** Segundos, para que tiemble la llama piloto. */
  time: number;
}

/** Boca de cada arma vista desde el centro de quien la lleva: a su derecha, hacia delante y sobre el suelo. */
export const RIFLE_TIP = { side: 3, ahead: 29, height: 16 };
export const FLAME_TIP = { side: 3.6, ahead: 28, height: 15 };

const STEEL = { black: '#1b1d21', dark: '#26292e', mid: '#363a41', edge: '#4d535b', light: '#7f868e', shine: '#a9b0b7', cut: '#c9ced3' };
const WOOD = { side: '#b4622a', top: '#d07f3c', dark: '#8d4a1e' };
const GREEN = { dark: '#243229', side: '#32463a', top: '#425b4b', cap: '#5a7a66' };
const RUBBER = { side: '#1f1b18', top: '#4a423a' };
const PAINT = '#b8932f';
const HAZARD = '#efb51f';
const HOT = '#ff9326';

const arm = (g: Grip, x: number, y: number, z: number, length: number, yaw = 0): Block => dressArm({
  x, y: y - g.recoil * 1.3, z, w: 4.4, d: length, h: 4.4, color: g.sleeve, yaw, pivotY: yaw ? 0 : undefined,
  patches: [patch('front', 0, 0, 1, 1, g.hand), patch('top', 0, 0.68, 1, 0.32, g.hand), ...sides(0.68, 0.32, 0, 1, g.hand)],
}, g);

// ───────────────────────────── AK-47 ─────────────────────────────

/** Cargador curvo: tramos que siguen un arco hacia delante. */
function magazine(x: number, y: number, top: number): Block[] {
  const parts = 4;
  const length = 2.5;
  const blocks: Block[] = [];
  let py = y;
  let pz = top;
  for (let i = 0; i < parts; i++) {
    const lean = 0.06 + (0.76 * i) / (parts - 1);
    blocks.push({
      x, y: py, z: pz - length * 1.12, w: 2.5, d: 3.5, h: length * 1.24, color: STEEL.mid, pitch: -lean, pivotY: py, pivotZ: pz, bias: 2 - i * 0.15,
      patches: [
        ...sides(0.2, 0.12, 0, 1, STEEL.edge), ...sides(0.66, 0.12, 0, 1, STEEL.edge), patch('front', 0.38, 0, 0.24, 1, STEEL.edge),
        ...(i === parts - 1 ? band(0, 0.3, STEEL.light) : []),
      ],
    });
    py += Math.sin(lean) * length;
    pz -= Math.cos(lean) * length;
  }
  return blocks;
}

/** Acero oscuro, madera rojiza y cargador curvo, con la mano izquierda cruzada hasta el guardamanos. */
export function rifle(g: Grip): Block[] {
  const o = -g.recoil * 2.2;
  const h = g.z + 6;
  const x = RIFLE_TIP.side;
  return [
    arm(g, -6.4, 6.6, g.z + 4.4, 12.5, -0.44), arm(g, 6.5, 4.6, g.z + 4.2, 9.5),
    // Culata: cuello delgado que se ensancha y cae hacia atrás, con cantonera de acero.
    {
      x, y: 4.6 + o, z: h - 1.6, w: 2.8, d: 5, h: 4.6, color: WOOD.side, top: WOOD.top, pitch: -0.1, pivotY: 7 + o, pivotZ: h + 2, bias: 1,
      patches: [patch('top', 0.4, 0.2, 0.2, 0.8, WOOD.dark), ...sides(0.24, 0.76, 0.42, 0.12, WOOD.dark), ...ring(0, 0.18, STEEL.mid)],
    },
    {
      x, y: 8 + o, z: h + 0.1, w: 2.6, d: 3, h: 2.8, color: WOOD.side, top: WOOD.top, pitch: -0.1, pivotY: 9 + o, pivotZ: h + 2, bias: 1.4,
      patches: [patch('top', 0.4, 0, 0.2, 1, WOOD.dark)],
    },
    { x, y: 11 + o, z: h - 3.8, w: 2.1, d: 2.3, h: 4, color: WOOD.dark, top: WOOD.side, pitch: 0.26, pivotY: 11 + o, pivotZ: h, bias: 1 },
    ...magazine(x, 15 + o, h + 0.8),
    // Caja de mecanismos, con selector y palanca de carga, y su tapa nervada.
    {
      x, y: 13 + o, z: h, w: 3.4, d: 7.4, h: 3.3, color: STEEL.dark, top: STEEL.mid, bias: 3,
      patches: [...sides(0.08, 0.6, 0.6, 0.14, STEEL.light), ...sides(0.72, 0.1, 0.2, 0.18, STEEL.edge), ...sides(0.1, 0.1, 0.2, 0.18, STEEL.edge)],
    },
    { x: x + 2.1, y: 14.6 + o, z: h + 2.2, w: 1.3, d: 1, h: 1, color: STEEL.light, top: STEEL.shine, bias: 4 },
    {
      x, y: 12.5 + o, z: h + 3.3, w: 2.7, d: 6.4, h: 1.2, color: STEEL.mid, top: STEEL.edge, bias: 4,
      patches: [0.14, 0.36, 0.58, 0.8].map((v) => patch('top', 0, v, 1, 0.08, STEEL.dark)),
    },
    { x, y: 16.4 + o, z: h + 3.1, w: 2.4, d: 1.7, h: 2, color: STEEL.black, top: STEEL.mid, bias: 4 },
    // Guardamanos de madera, abajo y arriba.
    {
      x, y: 19 + o, z: h + 0.1, w: 3.9, d: 4.6, h: 2.6, color: WOOD.side, top: WOOD.top, bias: 3,
      patches: [...sides(0.1, 0.8, 0.44, 0.18, WOOD.dark), ...ring(0.88, 0.12, STEEL.edge)],
    },
    { x, y: 18.8 + o, z: h + 2.6, w: 2.7, d: 4, h: 1.6, color: WOOD.side, top: WOOD.top, bias: 4, patches: [patch('top', 0.4, 0.1, 0.2, 0.8, WOOD.dark)] },
    // Tubo de gas, cañón fino, punto de mira y boca.
    { x, y: 22 + o, z: h + 2.5, w: 1.5, d: 2.8, h: 1.4, color: STEEL.mid, top: STEEL.light, bias: 4 },
    { x, y: 25 + o, z: h + 0.9, w: 1.6, d: 7.6, h: 1.6, color: STEEL.black, top: STEEL.light, bias: 3 },
    { x, y: 26 + o, z: h + 2.4, w: 1.3, d: 1.5, h: 3, color: STEEL.black, top: STEEL.light, bias: 4 },
    { x, y: 29 + o, z: h + 0.6, w: 2.1, d: 1.5, h: 2.1, color: STEEL.dark, top: STEEL.edge, bias: 3.4, patches: [patch('front', 0.26, 0.26, 0.48, 0.48, '#060708')] },
  ];
}

// ───────────────────────────── M16 ─────────────────────────────

/** La misma de los soldados y agarrada igual que ellos: la mano izquierda va hasta el guardamanos. */
export function carbine(g: Grip): Block[] {
  const kick = { x: 0, y: -g.recoil * 2.2, z: 0, turn: 0 };
  return [
    arm(g, -6.4, 7, g.z + 4.4, 13.4, -0.42), arm(g, 6.5, 4.8, g.z + 4.2, 10),
    ...m16(SQUAD_GUNS.army.side, g.z + 6).map((b): Block => ({ ...b, at: kick })),
  ];
}

// ───────────────────────────── Minigun ─────────────────────────────

/** La misma del Juggernaut: la mano derecha en la empuñadura trasera y la izquierda, por delante del pecho, en el asa de arriba. */
export function heavyGun(g: Grip, spin: number): Block[] {
  const { z } = g;
  const reach = (from: Point, to: Point, bias: number): Block => dressArm(limb(from, to, 4.4, 4.4, {
    color: g.sleeve, bias, patches: [patch('front', 0, 0, 1, 1, g.hand), patch('top', 0, 0.7, 1, 0.3, g.hand), ...sides(0.7, 0.3, 0, 1, g.hand)],
  }), g);
  const kick = { x: 0, y: -g.recoil * 1.2, z: 0, turn: 0 };
  return [
    reach([7, -0.6, z + 6.6], [6.8, 11 + kick.y, z + 7.8], 3), reach([-7, 0.6, z + 6.4], [4, 17.6 + kick.y, z + 12.6], 7),
    ...minigun({ x: SQUAD_GUNS.heavy.side, h: z + 3, spin }).map((b): Block => ({ ...b, at: kick })),
  ];
}

// ───────────────────────────── Lanzallamas ─────────────────────────────

/** Dos tanques a la espalda, manguera y lanza larga con la llama piloto encendida. */
export function flamethrower(g: Grip): Block[] {
  const o = -g.recoil * 0.9;
  const h = g.z + 5;
  const x = FLAME_TIP.side;
  const vents = [[0.16, 0.18], [0.58, 0.18], [0.16, 0.56], [0.58, 0.56]];
  return [
    ...tanks(g.z),
    arm(g, -6.4, 6.4, g.z + 3.8, 12, -0.4), arm(g, 6.8, 4.4, g.z + 3.4, 9.5),
    { x, y: 9.4 + o, z: h - 3.4, w: 2.2, d: 2.4, h: 4, color: STEEL.black, pitch: 0.2, pivotY: 9.4 + o, pivotZ: h, bias: 1 },
    {
      x, y: 10 + o, z: h, w: 3.8, d: 7, h: 3.6, color: GREEN.side, top: GREEN.top, bias: 2,
      patches: [...ring(0.62, 0.16, PAINT), ...sides(0.1, 0.4, 0.3, 0.3, GREEN.dark)],
    },
    // Tubo con aros, segunda empuñadura y anillo amarillo.
    { x, y: 18 + o, z: h + 0.7, w: 2.2, d: 10, h: 2.2, color: STEEL.dark, top: STEEL.light, bias: 2, patches: [...ring(0.24, 0.08, STEEL.black), ...ring(0.62, 0.08, STEEL.black)] },
    { x, y: 16.4 + o, z: h - 3, w: 2, d: 2.1, h: 3.8, color: STEEL.black, bias: 1.6 },
    { x, y: 21.8 + o, z: h - 0.1, w: 3.8, d: 1.2, h: 3.8, color: HAZARD, bias: 3 },
    // Boquilla perforada, al rojo por dentro.
    {
      x, y: 24.6 + o, z: h - 0.5, w: 4.8, d: 4.4, h: 4.6, color: STEEL.black, top: STEEL.mid, bias: 3,
      patches: [
        ...vents.map(([u, v]) => patch('top', u, v, 0.26, 0.2, HOT)), ...sides(0.2, 0.2, 0.4, 0.26, HOT), ...sides(0.58, 0.2, 0.4, 0.26, HOT),
        patch('front', 0.18, 0.18, 0.64, 0.64, '#3a1408'), patch('front', 0.32, 0.32, 0.36, 0.36, HOT),
      ],
    },
    ...pilot(g.time, x, FLAME_TIP.ahead + o, h + 0.4),
  ];
}

/** Llama piloto: dos cubitos que tiemblan. */
function pilot(time: number, x: number, y: number, z: number): Block[] {
  const beat = 0.5 + 0.5 * Math.sin(time * 23) * Math.sin(time * 13.7 + 1);
  const s = 2.2 * (0.8 + beat * 0.45);
  return [
    { x, y, z, w: s, d: s, h: s * 1.2, color: '#ff8a1f', top: '#ffb347', glow: true, bias: 6 },
    { x, y: y + 0.2, z: z + s * 0.35, w: s * 0.6, d: s * 0.7, h: s * 1.3, color: '#ffe27a', top: '#fff6c9', glow: true, bias: 7 },
  ];
}

/** Llamita pintada en cada tanque: filas de arriba abajo, naranja por fuera y amarilla por dentro. */
const EMBLEM = pixels('back', ['...O...', '..OO...', '..OYO..', '.OYYO..', '.OYYYO.', '..OYO..'], { O: '#ff7a1f', Y: '#ffd34d' }, [0, 1 - 9 / 11, 1, 6 / 11]);

function tanks(base: number): Block[] {
  const z = base - 1.8;
  const y = -8.9;
  const wrap = [...band(0.7, 0.13, HAZARD), ...band(0.08, 0.1, GREEN.dark)];
  // Cada tanque son dos bloques cruzados: así se ve redondo.
  const tank = (x: number): Block[] => [
    { x, y, z, w: 6, d: 4.4, h: 10.4, color: GREEN.side, top: GREEN.top, patches: wrap, bias: -2 },
    { x, y, z, w: 4.4, d: 6, h: 10.4, color: GREEN.side, top: GREEN.top, patches: [...wrap, ...EMBLEM], bias: -1.9 },
    { x, y, z: z + 10.4, w: 4, d: 4, h: 1.5, color: GREEN.top, top: GREEN.cap, bias: -1.6 },
    { x, y, z: z + 11.9, w: 1.7, d: 1.7, h: 1.3, color: STEEL.light, top: STEEL.cut, bias: -1.2 },
  ];
  const strap = (x: number): Block => ({ x, y: 4.9, z: base + 0.6, w: 1.9, d: 0.7, h: 10.6, color: '#3a2c1e', bias: 0.6 });
  return [
    ...tank(-3.9), ...tank(3.9),
    // Botella de presión en medio, con su llave roja.
    { x: 0, y: y - 1.9, z: z + 0.6, w: 2.6, d: 2.6, h: 8, color: STEEL.light, top: STEEL.cut, bias: -1.4, patches: band(0.64, 0.14, STEEL.dark) },
    { x: 0, y: y - 1.9, z: z + 8.8, w: 3.6, d: 1.4, h: 1.4, color: '#d4261c', top: '#ff6a45', bias: -1 },
    strap(-4.6), strap(4.6),
    // Manguera: baja del tanque y llega al arma por la derecha.
    { x: 8, y: -7.2, z: base + 0.2, w: 1.8, d: 3.4, h: 1.8, color: RUBBER.side, top: RUBBER.top, bias: 0 },
    { x: 9.2, y: -3.2, z: base - 0.6, w: 1.8, d: 6.4, h: 1.8, color: RUBBER.side, top: RUBBER.top, bias: 1 },
    { x: 9, y: 2.8, z: base + 0.3, w: 1.8, d: 6.6, h: 1.8, color: RUBBER.side, top: RUBBER.top, pitch: -0.24, bias: 2 },
    { x: 6.8, y: 6.6, z: base + 2.8, w: 5, d: 1.8, h: 1.8, color: RUBBER.side, top: RUBBER.top, bias: 2 },
  ];
}
