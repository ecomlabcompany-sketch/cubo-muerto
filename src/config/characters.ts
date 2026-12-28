/** Los personajes. Solo cambian por fuera. */
import type { CharacterId } from './types';

export interface CharacterInfo {
  id: CharacterId;
  name: string;
  role: string;
}

export const CHARACTERS: readonly CharacterInfo[] = [
  { id: 'tito', name: 'TITO', role: 'Motociclista' },
  { id: 'nina', name: 'NINA', role: 'Bombera' },
  { id: 'leo', name: 'LEO', role: 'Cocinero' },
  { id: 'vera', name: 'VERA', role: 'Astronauta' },
  { id: 'beto', name: 'BETO', role: 'Soldado' },
  { id: 'toro', name: 'TORO', role: 'Comando' },
  { id: 'lupe', name: 'LUPE', role: 'Agente del FBI' },
  { id: 'octavio', name: 'OCTAVIO MESA', role: 'Arriero' },
];
