/**
 * Las armas sueltas, para la caja de armas y la pausa: acostadas de perfil, que es como mejor se reconocen. Las que en la mano se ven con
 * detalle son las mismas, sin los brazos; las que ahí son un bloque sencillo tienen aquí su forma completa, con los mismos colores.
 */
import type { ItemId, WeaponId } from '../config/types';
import { isSoda, SQUAD_OF } from '../config/weapons';
import { TAU } from '../core/math';
import { type Block, figureBounds, type Frame } from './blocks';
import { hedgehog, turretBase, turretHead } from './defenses';
import { armsWith } from './figures';
import { BOTTLE } from './molotov';
import { band, patch, ring, sides, STANDING } from './parts';
import { drawPosed } from './raster';
import { CHARGE, CLAYMORE, GRENADE, SHOTGUN } from './refuge/goods';
import { beacon } from './smoke';
import { soda } from './sodas';
import { titi } from './titi';

const STEEL = { black: '#17181b', dark: '#2b2c31', mid: '#3a3a40', light: '#5a5a62', edge: '#8a8d95' };
const OLIVE = { side: '#5d6b3a', top: '#788a4b', dark: '#3f4a26' };
const RAIL = { side: '#4a5668', top: '#6a7a90', dark: '#2c3544', glow: '#66f0ff', core: '#c9fbff' };

// Todas apuntan hacia la y; la x es su costado derecho y la z, hacia arriba.
const PISTOL: readonly Block[] = [
  { x: 0, y: -3.4, z: -5.2, w: 2.4, d: 3.8, h: 7, color: STEEL.black, pitch: 0.2, pivotY: -3.4, pivotZ: 1.6, patches: sides(0.24, 0.52, 0.16, 0.5, STEEL.mid) },
  { x: 0, y: 0.9, z: -1.4, w: 1.3, d: 4.2, h: 0.9, color: STEEL.dark }, { x: 0, y: 2.6, z: -1.4, w: 1.3, d: 0.9, h: 3, color: STEEL.dark },
  { x: 0, y: 0.6, z: 1.2, w: 2.2, d: 9.6, h: 2, color: STEEL.dark },
  { x: 0, y: 5.8, z: 3.5, w: 1.7, d: 1.4, h: 1.7, color: STEEL.black },
  { x: 0, y: 0.2, z: 2.8, w: 2.7, d: 11, h: 3.1, color: STEEL.light, top: STEEL.edge, patches: [0.06, 0.13, 0.2].flatMap((v) => sides(v, 0.035, 0.1, 0.8, STEEL.dark)) },
];
const UZI: readonly Block[] = [
  { x: 0, y: 0.6, z: -9.4, w: 2.2, d: 2.6, h: 6, color: STEEL.light, patches: sides(0.2, 0.6, 0.06, 0.12, STEEL.black) },
  { x: 0, y: 0.6, z: -4.4, w: 2.8, d: 3.7, h: 6, color: STEEL.black, patches: sides(0.24, 0.52, 0.18, 0.5, STEEL.mid) },
  { x: 0, y: 4, z: -1.5, w: 1.3, d: 3.4, h: 0.9, color: STEEL.dark }, { x: 0, y: 5.4, z: -1.5, w: 1.3, d: 0.9, h: 3, color: STEEL.dark },
  { x: 0, y: 8.8, z: 2.4, w: 1.8, d: 3.6, h: 1.8, color: STEEL.black },
  { x: 0, y: 0.6, z: 0.8, w: 3.4, d: 13.4, h: 4.8, color: STEEL.mid, top: STEEL.light, patches: [...sides(0.06, 0.88, 0.44, 0.12, STEEL.black), ...sides(0.36, 0.2, 0.62, 0.2, STEEL.edge)] },
  { x: 0, y: 2, z: 5.6, w: 1.4, d: 1.8, h: 1.4, color: STEEL.edge }, { x: 0, y: -8, z: 1.4, w: 1.5, d: 4, h: 1.3, color: STEEL.dark }, { x: 0, y: -9.6, z: -2, w: 1.5, d: 1.2, h: 4.6, color: STEEL.dark },
];
const ROCKET: readonly Block[] = [
  { x: 0, y: -3.4, z: -5, w: 2, d: 2.8, h: 5.4, color: STEEL.black, pitch: 0.14, pivotY: -3.4, pivotZ: 0 }, { x: 0, y: 3.4, z: -4.2, w: 2, d: 2.6, h: 4.6, color: STEEL.black },
  { x: 0, y: -12.4, z: -0.6, w: 7, d: 3.4, h: 7, color: '#1c1d18', top: '#34362d', tail: [1.16, 1.16, -0.08] },
  { x: 0, y: -1, z: 0, w: 5.8, d: 20, h: 5.8, color: OLIVE.side, top: OLIVE.top, patches: [...ring(0.1, 0.07, '#f3bd2a'), ...ring(0.8, 0.07, '#f3bd2a'), ...sides(0.3, 0.38, 0.36, 0.26, OLIVE.dark)] },
  { x: 0, y: 11.6, z: 0.2, w: 5.4, d: 5.6, h: 5.4, color: '#d8432f', top: '#f0644a', nose: [0.34, 0.34, 0.33] },
  { x: 0, y: 1.4, z: 5.8, w: 1.6, d: 4.4, h: 2.6, color: STEEL.black, top: STEEL.light },
];
const RIEL: readonly Block[] = [
  { x: 0, y: -5, z: -5, w: 2.2, d: 3.2, h: 6, color: STEEL.black, pitch: 0.24, pivotY: -5, pivotZ: 1 },
  { x: 0, y: -13, z: -1.4, w: 3, d: 6.6, h: 6, color: RAIL.dark, top: RAIL.side, tail: [1, 1, 0], nose: [1, 0.66, 0.3] },
  { x: 0, y: 5.6, z: 1.5, w: 1.6, d: 18, h: 2.2, color: RAIL.glow, top: RAIL.core, glow: true },
  { x: 0, y: 5.4, z: 3.7, w: 3.4, d: 19, h: 1.9, color: RAIL.side, top: RAIL.top }, { x: 0, y: 5.4, z: -0.5, w: 3.4, d: 19, h: 1.9, color: RAIL.side, top: RAIL.top },
  { x: 0, y: -5.6, z: -0.6, w: 4.4, d: 9.4, h: 6.8, color: RAIL.side, top: RAIL.top, patches: [0.22, 0.46, 0.7].flatMap((v) => sides(v, 0.1, 0.16, 0.68, RAIL.glow)) },
  ...[4.6, 11.4].map((y): Block => ({ x: 0, y, z: -0.9, w: 4.2, d: 1.8, h: 6.9, color: RAIL.dark, top: RAIL.side, patches: [patch('right', 0.2, 0.34, 0.6, 0.3, RAIL.glow)] })),
];

/** El barril del mapa, en bloques: ahí es un cilindro. */
const BARREL: readonly Block[] = [
  ...[0, 1, 2, 3].map((i): Block => ({ x: 0, y: 0, z: 0, w: 9.6, d: 23, h: 19, color: '#eaae1e', top: '#ffd65a', yaw: (i * TAU) / 8, patches: band(0.3, 0.28, '#2a221c') })),
  { x: 0, y: 0, z: 19, w: 8, d: 8, h: 0.6, color: '#a3271a', top: '#d8432f', yaw: TAU / 8, bias: 4 },
];

/** Color que marca los brazos, para apartarlos. */
const ARM = '#010203';
const inHand = (id: WeaponId): Block[] => armsWith(id, { sleeve: ARM, hand: ARM }, 0, STANDING).filter((b) => b.color !== ARM);
/** Acostada: el cañón a la derecha, lo alto hacia el fondo y su costado derecho hacia arriba. */
const LYING: Frame = { o: [0, 0, 0], x: [0, 0, 1], y: [1, 0, 0], z: [0, 1, 0] };
const laid = (blocks: readonly Block[]): Block[] => blocks.map((b) => ({ ...b, frame: LYING }));

function blocksOf(id: ItemId): readonly Block[] {
  if (isSoda(id)) return soda(id);
  switch (id) {
    case 'pistol': return laid(PISTOL);
    case 'uzi': return laid(UZI);
    case 'shotgun': return laid(SHOTGUN.blocks);
    case 'rocket': return laid(ROCKET);
    case 'rail': return laid(RIEL);
    // Las granadas y las minas, paradas.
    case 'grenade': return GRENADE;
    case 'molotov': return BOTTLE;
    // De cara a quien compra.
    case 'decoy': return titi(0, 0, 0, TAU / 2);
    case 'claymore': return CLAYMORE;
    case 'charge': return CHARGE;
    case 'smoke':
    case 'armySmoke':
    case 'juggernaut': return beacon(SQUAD_OF[id], true, false);
    // Las defensas, como se ven puestas en el mapa y sin mejoras.
    case 'barrel': return BARREL;
    case 'barricade': return hedgehog(0, 0, 0.3);
    case 'sentry':
    case 'mortar':
    case 'launcher': return [...turretBase(id), ...turretHead(id, 0)];
    default: return laid(inHand(id));
  }
}

/** Hacia el fondo: así su frente queda a la derecha y su costado, de cara a la cámara. */
const FACING = -TAU / 4;
const OUTLINE = 1.2;

interface Gear { blocks: readonly Block[]; x: number; y: number; w: number; h: number }
const known = new Map<ItemId, Gear>();

/** Sus piezas, lo que ocupa ya dibujada y dónde queda su centro. */
function gearOf(id: ItemId): Gear {
  let gear = known.get(id);
  if (!gear) {
    const blocks = blocksOf(id);
    const { left, top, right, bottom } = figureBounds(blocks, FACING, { outline: OUTLINE });
    known.set(id, (gear = { blocks, x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top }));
  }
  return gear;
}

/** Dibuja un arma o una botella centrada en (x, y), del mayor tamaño que quepa en w×h sin pasarse de `most` veces el suyo. */
export function drawGear(ctx: CanvasRenderingContext2D, id: ItemId, x: number, y: number, w: number, h: number, most = 1.5): void {
  const gear = gearOf(id);
  const scale = Math.min(most, w / gear.w, h / gear.h);
  drawPosed(ctx, `gear${id}`, () => gear.blocks, x - gear.x * scale, y - gear.y * scale, FACING, { scale, outline: OUTLINE });
}
