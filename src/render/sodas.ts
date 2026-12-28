/**
 * Botellas de gaseosa: vidrio retornable, con el color y el símbolo de cada una en la etiqueta y tapa de lata. Medidas en unidades de mundo.
 */
import type { SodaId } from '../config/types';
import type { Block, Frame, Vec } from './blocks';
import { band, patch, pixels } from './parts';

interface Flavor { side: string; top: string; light: string; dark: string; ink: string; sign: readonly string[] }
/** Limón para correr, fresa para la vida y uva para revivir. */
export const FLAVORS: Readonly<Record<SodaId, Flavor>> = {
  runSoda: { side: '#7cc21c', top: '#a6e43c', light: '#d8f98a', dark: '#467a0c', ink: '#2f6a0a', sign: ['XX.XX..', '.XX.XX.', '..XX.XX', '.XX.XX.', 'XX.XX..'] },
  lifeSoda: { side: '#e2386f', top: '#f7638f', light: '#ffb3c8', dark: '#931a43', ink: '#cf1f58', sign: ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'] },
  reviveSoda: { side: '#7a3fc4', top: '#9c62e6', light: '#d3b0ff', dark: '#47207c', ink: '#5b28a4', sign: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', '..XXX..', '.......', 'XXXXXXX'] },
};
/** Con lo que salta al destaparla. */
export const CAP = { side: '#c9ced3', top: '#f2f4f6', groove: '#7d858d' };

const AROUND = ['front', 'back', 'left', 'right'] as const;
const around = (u: number, v: number, w: number, h: number, color: string) => AROUND.map((f) => patch(f, u, v, w, h, color));
/** Dos bloques cruzados: así se ve redondo. */
const round = (z: number, size: number, h: number, look: Partial<Block> & Pick<Block, 'color'>): Block[] => [
  { x: 0, y: 0, z, w: size, d: size * 0.74, h, ...look }, { x: 0, y: 0, z, w: size * 0.74, d: size, h, ...look },
];

/** Alto hasta el pico, sin la tapa. */
const LIP = 14.4;

/** Una botella parada sobre su base. `open`: sin la tapa. */
export function soda(id: SodaId, open = false): Block[] {
  const { side, top, light, dark, ink, sign } = FLAVORS[id];
  return [
    ...round(0, 6.2, 8.6, { color: side, top, floor: [0.88, 0.88], patches: [...band(0, 0.1, dark), ...band(0.14, 0.7, '#fff6e0'), ...AROUND.flatMap((f) => pixels(f, sign, { X: ink }, [0.12, 0.2, 0.76, 0.58]))] }),
    ...round(8.6, 6.2, 2, { color: side, top, roof: [0.44, 0.44], patches: around(0.16, 0, 0.16, 0.84, light) }),
    ...round(10.5, 2.7, 4, { color: side, top, patches: around(0.16, 0, 0.26, 1, light), bias: 0.4 }),
    ...(open ? [] : round(LIP, 3.6, 1.2, { color: CAP.side, top: CAP.top, patches: [0.12, 0.44, 0.76].flatMap((u) => around(u, 0, 0.12, 0.6, CAP.groove)), bias: 0.8 })),
  ];
}

/** Momentos del trago: la lleva abajo, la sube, y tres inclinaciones con el pico en la boca. Cuánto la sube y cuánto la inclina, en radianes. */
const TILTS = [[0, 0], [0.62, 0.95], [1, 1.9], [1, 2.08], [1, 2.26]] as const;
/** Qué momento se ve cuando lleva `k` del trago, de 0 a 1: la sube, da tres sorbos y la baja. */
export function sipAt(k: number): number {
  if (k < 0.08 || k >= 0.94) return 0;
  if (k < 0.17 || k >= 0.87) return 1;
  return 2 + ([0, 1, 2, 1] as const)[Math.floor(((k - 0.17) / 0.7) * 11.99) % 4];
}

/** A qué altura de la botella va la mano, y dónde está la mano cuando la lleva abajo y dónde la boca, sobre la base del torso. */
const GRIP = 4.8;
const LOW: Vec = [6.4, 11.5, 9.2];
const MOUTH: Vec = [0, 7, 15.4];

/** La botella en un momento del trago y la mano que la lleva. `z` es la altura de la base del torso. */
export function sipping(id: SodaId, moment: number, z: number): { hand: Vec; blocks: Block[] } {
  const [lift, tilt] = TILTS[moment];
  // Hacia dónde apunta el pico: de derecho hacia arriba a caer hacia la boca.
  const neck: Vec = [0, -Math.sin(tilt), Math.cos(tilt)];
  const high = MOUTH.map((v, i) => v - neck[i] * (LIP - GRIP));
  const [x, y, up] = LOW.map((v, i) => v + (high[i] - v) * lift);
  const hand: Vec = [x, y, up + z];
  const frame: Frame = { o: [hand[0], hand[1] - neck[1] * GRIP, hand[2] - neck[2] * GRIP], x: [1, 0, 0], y: [0, neck[2], -neck[1]], z: neck };
  return { hand, blocks: soda(id, true).map((b) => ({ ...b, frame, bias: (b.bias ?? 0) + 5 })) };
}
