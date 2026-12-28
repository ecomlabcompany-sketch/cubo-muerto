/** Recarga del arma que un jugador lleva en la mano. Solo en los mapas con refugios, contra zombies. */
import { magazineOf } from '../config/weapons';
import type { Player } from '../entities/entities';
import type { World } from '../modes/world';

/** Los tiempos se suman tick a tick: menos que esto ya es cero. */
const DONE = 1e-9;

/**
 * Un tick. Recarga sola al vaciarse o cuando el jugador lo pide, y no se puede disparar hasta que termine. Si cambia de arma, la
 * recarga se queda en pausa y sigue donde iba al volver a sacarla.
 */
export function reloadWeapon(w: World, p: Player, asked: boolean, dt: number): void {
  const { arsenal } = p;
  const { current: id, rounds, reloading } = arsenal;
  const magazine = magazineOf(id);
  if (!rounds || !magazine) return;
  if (reloading[id] <= 0) {
    if (rounds[id] > 0 && !(asked && rounds[id] < w.unlocks.stats[id].magazine)) return;
    reloading[id] = magazine.reload;
    arsenal.burst = 0;
    w.emit({ type: 'reload', player: p.index, weapon: id, done: false, x: p.x, y: p.y });
  }
  reloading[id] -= dt;
  if (reloading[id] > DONE) return;
  arsenal.load(id);
  w.emit({ type: 'reload', player: p.index, weapon: id, done: true, x: p.x, y: p.y });
}

/** Qué parte de la recarga lleva, de 0 a 1, o null si no está recargando. */
export function reloadProgress({ arsenal }: Player): number | null {
  const left = arsenal.reloading[arsenal.current];
  const magazine = magazineOf(arsenal.current);
  return magazine && left > 0 ? 1 - left / magazine.reload : null;
}
