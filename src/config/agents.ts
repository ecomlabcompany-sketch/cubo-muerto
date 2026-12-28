/**
 * Quienes bajan del helicóptero. En cada equipo, los tres primeros son el trío de siempre; los demás llegan cuando se
 * pide más apoyo y esos siguen en pie, para que no haya dos iguales. Sus caras están en render/agents.ts y soldiers.ts.
 */
import type { SquadId } from './types';

export const PEOPLE = ['Díaz', 'Tanaka', 'Rossi', 'Ruiz', 'Kim', 'Moss', 'Vega', 'Olsen', 'Brooks'] as const;
export const SOLDIERS = ['Mora', 'Novak', 'Okoro', 'Reyes', 'Chen', 'Walker', 'Silva', 'Zapata', 'Petrov'] as const;

export type PersonName = (typeof PEOPLE)[number];
export type SoldierName = (typeof SOLDIERS)[number];

/** Los Juggernaut van con la cara tapada: todos se llaman igual. */
export const SQUADS: Readonly<Record<SquadId, readonly string[]>> = { fbi: PEOPLE, army: SOLDIERS, heavy: ['Juggernaut'] };
