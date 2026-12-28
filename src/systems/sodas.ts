/**
 * Botellas de gaseosa. Se compran en la caja de apoyo aéreo y se beben ahí mismo: durante un segundo el jugador no se mueve ni dispara, y al
 * terminar gana su efecto, que dura hasta que muera. Solo puede tener una de cada una, menos la de revivir: de esa, las que quiera.
 */
import { PLAYER, SODA } from '../config/balance';
import type { SodaId } from '../config/types';
import type { Player } from '../entities/entities';
import type { World } from '../modes/world';

/** Hacia la cámara: así se ve lo que bebe. */
const TO_CAMERA = 2;

/** La vida que cabe en su barra. */
export const healthOf = (p: Player): number => PLAYER.maxHealth * (p.sodas.has('lifeSoda') ? SODA.health : 1);

/** Gana el efecto de una botella. */
export function gain(p: Player, id: SodaId): void {
  p.sodas.set(id, (p.sodas.get(id) ?? 0) + 1);
  if (id === 'lifeSoda') p.health = healthOf(p);
}

/** Destapa una botella y empieza a beberla. */
export function uncap(w: World, p: Player, id: SodaId): void {
  // El botón con el que la compró no dispara cuando termine.
  p.arsenal.holdFire();
  p.drinking = { id, left: SODA.drink };
  p.dir = TO_CAMERA;
  p.turnDelay = 0;
  w.emit({ type: 'drink', player: p.index, id, done: false, x: p.x, y: p.y });
}

/** Un tick bebiendo. */
export function drink(w: World, p: Player, dt: number): void {
  const { id } = p.drinking!;
  p.drinking!.left -= dt;
  if (p.drinking!.left > 1e-9) return;
  p.drinking = null;
  gain(p, id);
  w.emit({ type: 'drink', player: p.index, id, done: true, x: p.x, y: p.y });
}
