/** Un refugio se dibuja por partes, cada una en su lienzo: así el techo se puede quitar y las hojas de la puerta se pueden correr. */
import { makeSprite, type Sprite } from '../../core/screen';
import type { Refuge } from '../../world/refuges';
import { DeepRaster } from '../deep';
import { renderMesh } from '../villa/mesh';
import { BRICK } from './brick';
import { chest } from './goods';
import { PAPER } from './paper';
import { ENTRY, LOW, type Painter, type Room, roomOf, TALL, WALL } from './room';
import { steelChest } from './steel';

/** Las de adentro se ven sin techo, y las de afuera, con él. Van en el orden en que se dibujan. */
export const INSIDE = ['fondo', 'baul', 'baja0', 'baja1', 'frente'] as const;
export const OUTSIDE = ['hoja0', 'hoja1', 'casa'] as const;
export type RefugePart = (typeof INSIDE)[number] | (typeof OUTSIDE)[number];

const painterOf = (real: boolean): Painter => (real ? BRICK : PAPER);

/** Lo que ocupa cada parte alrededor de la esquina del refugio: x, y, ancho y alto. */
function frameOf(part: Exclude<RefugePart, 'baul'>, { w, h, door, wide }: Room): readonly [x: number, y: number, w: number, h: number] {
  switch (part) {
    case 'fondo': return [-4, -TALL - 4, w + 8, h - WALL - LOW + TALL + 8];
    case 'frente': return [-4, h - WALL - LOW - 22, w + 8, WALL + LOW + 26];
    case 'casa': return [-6, -TALL - 8, w + 12, h + TALL + 14];
    default: {
      const tall = part.startsWith('hoja') ? ENTRY + 6 : LOW + 14;
      return [door - 2 + (part.endsWith('1') ? wide / 2 : 0), h - tall, wide / 2 + 4, tall];
    }
  }
}

/** Dibuja una parte. Su punto de apoyo es la esquina de arriba a la izquierda de la base del refugio. */
export function paintPart(plan: Refuge, part: RefugePart, scale: number, real: boolean): Sprite {
  const room = roomOf(plan);
  if (part === 'baul') {
    const s = real ? renderMesh(steelChest(room.kind), Math.PI / 2, scale) : new DeepRaster(() => chest(room.kind), -Math.PI / 2, scale, { outline: 1.5 }).finish();
    return { ...s, ax: s.ax - room.w / 2, ay: s.ay - (WALL * 2 - 1) };
  }
  const [x, y, w, h] = frameOf(part, room);
  const painter = painterOf(real);
  return makeSprite(w, h, -x, -y, Math.min(scale, 2.5), (ctx) => {
    if (part === 'fondo') painter.back(ctx, room);
    else if (part === 'frente') painter.front(ctx, room);
    else if (part === 'casa') painter.shell(ctx, room);
    else painter[part.startsWith('hoja') ? 'leaf' : 'stump'](ctx, room, part.endsWith('1') ? 1 : 0);
  });
}

/** Pinta el piso de adentro, con el origen en la esquina del refugio. */
export const paintFloor = (ctx: CanvasRenderingContext2D, plan: Refuge, real: boolean): void => painterOf(real).floor(ctx, roomOf(plan));
