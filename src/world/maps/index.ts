/** Todos los mapas, en el orden de sus archivos (01-…, 02-…). */
import { type GameMap, parseMap } from '../map';

const sources = import.meta.glob<string>('./*.txt', { query: '?raw', import: 'default', eager: true });

const paths = Object.keys(sources).sort();
const idOf = (path: string): string => path.replace(/^.*\/\d+-(.*)\.txt$/, '$1');
const read = (path: string): GameMap => parseMap(idOf(path), sources[path]);

/** En los demás hilos queda vacía: leerlos todos los haría empezar tarde, y a cada uno le basta con `mapNamed`. */
export const MAPS: readonly GameMap[] = 'DedicatedWorkerGlobalScope' in globalThis ? [] : paths.map(read);

const known = new Map(MAPS.map((m) => [m.id, m]));
/** Con qué nombre se le pide un mapa a otro hilo. El que tiene los refugios levantados lleva una marca. */
export const nameOf = (map: GameMap): string => (map.refuges.length > 0 ? `${map.id}+` : map.id);
/** Un mapa por ese nombre. Si no se ha leído, lee solo ese. */
export function mapNamed(name: string): GameMap {
  const id = name.replace('+', '');
  let map = known.get(id);
  if (!map) known.set(id, (map = read(paths.find((p) => idOf(p) === id)!)));
  return name === id ? map : map.sheltered!;
}
