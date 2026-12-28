/** Cómo se ve cada equipo de apoyo: su gente y su helicóptero. */
import type { SquadId } from '../config/types';
import { TAU } from '../core/math';
import { agentLegs, agentOnRope, agentSeated, agentUpper } from './agents';
import type { Block } from './blocks';
import { COLIBRI } from './colibri';
import { CONDOR } from './condor';
import { CUERVO } from './cuervo';
import type { Craft } from './helicopter';
import { heavyLegs, heavyOnRope, heavyUpper } from './juggernaut';
import type { Pose } from './parts';
import { soldierLegs, soldierOnRope, soldierSeated, soldierUpper } from './soldiers';

export interface SquadLook {
  /** Piernas. Son iguales en todo el equipo: basta con dibujarlas una vez para cualquiera. */
  legs(pose: Pose): Block[];
  /** De la cintura para arriba, con su arma en las manos. `spin` es cuánto han girado sus cañones, en radianes. */
  upper(person: number, pose: Pose, spin: number): Block[];
  onRope(person: number, spin: number): Block[];
  seated(person: number): Block[];
  /** Dibujos distintos que hacen falta para ver girar su arma: 1 si no gira. */
  spins: number;
  /** Altura de su nombre sobre el suelo y ancho de su barra de vida. */
  tag: { height: number; bar: number };
  craft: Craft;
  /** Color de sus nombres cuando juega uno solo. */
  name: string;
}

export const LOOKS: Readonly<Record<SquadId, SquadLook>> = {
  fbi: { legs: agentLegs, upper: agentUpper, onRope: agentOnRope, seated: agentSeated, spins: 1, tag: { height: 44, bar: 23 }, craft: COLIBRI, name: '#ffe07a' },
  army: { legs: soldierLegs, upper: soldierUpper, onRope: soldierOnRope, seated: soldierSeated, spins: 1, tag: { height: 44, bar: 23 }, craft: CUERVO, name: '#c6e58a' },
  // Llega ya colgado de su cable: no viaja sentado.
  heavy: { legs: heavyLegs, upper: heavyUpper, onRope: heavyOnRope, seated: (person) => heavyOnRope(person, 0), spins: 3, tag: { height: 60, bar: 36 }, craft: CONDOR, name: '#e6eef5' },
};

/** Una persona completa, de pie o andando. */
export const member = (squad: SquadId, person: number, pose: Pose): Block[] => [...LOOKS[squad].legs(pose), ...LOOKS[squad].upper(person, pose, 0)];

/** El helicóptero con quienes siguen sentados, en una sola figura. `side` es hacia dónde vuela: a la izquierda, los asientos se intercambian. */
export function aircraft(squad: SquadId, blink: boolean, side: 1 | -1, seated: readonly (number | null | undefined)[]): Block[] {
  const { craft, seated: sit } = LOOKS[squad];
  return [
    ...craft.fuselage(blink, side),
    ...craft.seats.flatMap(([seat, y], i) => {
      const person = seated[i];
      const x = seat * side;
      return person == null ? [] : sit(person).map((b): Block => ({ ...b, at: { x: x * craft.seat.out, y, z: craft.seat.z, turn: (-x * TAU) / 4 }, bias: (b.bias ?? 0) + (seat > 0 ? 9 : 0) }));
    }),
  ];
}
