/** Los refuerzos no pisan el fuego de un molotov: lo rodean, esperan a que se apague o, si les cayó encima, salen corriendo por lo más corto. */
import { BODIES, MOLOTOV } from '../config/balance';
import { TAU, turnTo } from '../core/math';
import type { World } from '../modes/world';
import { licks } from '../weapons/molotov';
import { isFree } from '../world/terrain';
import type { Agent } from './entities';

/** Desvíos que prueban por cada lado, en radianes. */
const TURNS = [0.4, 0.8, 1.2, 1.6, 2] as const;
/** Para salir: cuántos rumbos miran, hasta qué distancia y de a cuánto. */
const EXIT = { headings: 16, far: 220, step: 10 };

/** ¿Hay fuego en ese lugar, o tan cerca que a un cuerpo de ese radio lo alcanzaría la orilla? */
export const nearFire = (w: World, x: number, y: number, r: number, berth: number = MOLOTOV.berth): boolean => w.fires.some((f) => licks(f, x, y, r / 2 + berth));

/** Corrige la velocidad que alguien quiere llevar. `goal`: a dónde va, si va a alguna parte; null si solo se está apartando. */
export function shunFire(w: World, a: Agent, vx: number, vy: number, goal: { x: number; y: number } | null): [number, number] {
  const { radius, run } = BODIES[a.squad];
  const speed = Math.hypot(vx, vy);
  const base = speed > 1 ? Math.atan2(vy, vx) : goal ? Math.atan2(goal.y - a.y, goal.x - a.x) : a.aim;
  // Entre donde ya quema y donde se detienen queda una franja: ahí no hacen nada, y así no tiemblan en la orilla.
  if (nearFire(w, a.x, a.y, radius, MOLOTOV.berth / 2)) {
    a.veer = 0;
    const heading = wayOut(w, a, radius, base);
    return heading === null ? [vx, vy] : [Math.cos(heading) * run, Math.sin(heading) * run];
  }
  if (speed <= 1) return [vx, vy];

  const ahead = (heading: number): [number, number] => [a.x + Math.cos(heading) * MOLOTOV.lookout, a.y + Math.sin(heading) * MOLOTOV.lookout];
  if (!nearFire(w, ...ahead(base), radius)) {
    a.veer = 0;
    return [vx, vy];
  }
  // Lo que busca está en el fuego: espera en la orilla.
  if (goal && nearFire(w, goal.x, goal.y, radius)) return [0, 0];
  const side = a.veer || awayFrom(w, a, base);
  for (const s of [side, -side]) {
    for (const turn of TURNS) {
      const [x, y] = ahead(base + s * turn);
      if (nearFire(w, x, y, radius) || !isFree(w.terrain, x, y, radius, true, true)) continue;
      a.veer = s;
      return [Math.cos(base + s * turn) * speed, Math.sin(base + s * turn) * speed];
    }
  }
  a.veer = 0;
  return [0, 0];
}

/** Por qué lado conviene rodear el fuego más cercano: el contrario a donde queda su centro. */
function awayFrom(w: World, a: Agent, heading: number): number {
  let nearest = Infinity;
  let side = 1;
  for (const f of w.fires) {
    const d = Math.hypot(f.x - a.x, f.y - a.y) - f.radius;
    if (d >= nearest) continue;
    nearest = d;
    side = turnTo(heading, Math.atan2(f.y - a.y, f.x - a.x)) > 0 ? -1 : 1;
  }
  return side;
}

/** El rumbo por el que se sale antes. Entre dos parecidos, el que lleva hacia donde iba. null si está encerrado. */
function wayOut(w: World, a: Agent, radius: number, wanted: number): number | null {
  let best: number | null = null;
  let least = Infinity;
  for (let i = 0; i < EXIT.headings; i++) {
    const heading = (i / EXIT.headings) * TAU;
    const [dx, dy] = [Math.cos(heading), Math.sin(heading)];
    for (let d = EXIT.step; d <= EXIT.far; d += EXIT.step) {
      const [x, y] = [a.x + dx * d, a.y + dy * d];
      if (!isFree(w.terrain, x, y, radius, true, true)) break;
      if (nearFire(w, x, y, radius)) continue;
      const cost = d * (1 - 0.2 * Math.cos(heading - wanted));
      if (cost < least) {
        least = cost;
        best = heading;
      }
      break;
    }
  }
  return best;
}
