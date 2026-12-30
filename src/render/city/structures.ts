/** Catálogo de construcciones: cuánto sube cada una, qué sombra da y quién la dibuja. */
import { TAU } from '../../core/math';
import type { Rng } from '../../core/rng';
import type { StructureKind } from '../../world/map';
import { type Block } from '../blocks';
import { drawFigure } from '../raster';
import { casa, comisaria, edificio, hospital, mercado, taller, tienda } from './buildings';
import type { Job } from './paint';
import { arbol, barrera, basura, carpa, contenedor, monumento, muro, sacos, semaforo, torre } from './quarantine';
import { bus, truck } from './vehicles';

export type CityPiece = StructureKind | 'muro';

/** Altura en pantalla. Ninguna tapa entero a quien camina por detrás. */
export const RISE: Readonly<Record<CityPiece, number>> = {
  muro: 20, edificio: 29, tienda: 24, casa: 28, hospital: 31, comisaria: 28, mercado: 27, taller: 26, contenedor: 19, carpa: 28,
  camion: 26, bus: 25, torre: 46, barrera: 10, sacos: 17, basura: 14, arbol: 42, monumento: 62, semaforo: 36,
};

/** Cuánto se sale el dibujo de su base por los lados y por abajo: copas, vientos y defensas. */
export const OVERHANG = 9;

/** Altura que cuenta para la sombra. Lo angosto o calado da menos sombra que lo macizo. */
export const SHADE: Readonly<Record<CityPiece, number>> = {
  ...RISE, casa: 20, carpa: 18, torre: 22, monumento: 30, arbol: 0, semaforo: 0, sacos: 11, camion: 20, bus: 20,
};

const parked = (blocks: (length: number, width: number, facing: boolean) => Block[]) => ({ ctx, w, h }: Job): void => {
  const wide = w >= h;
  drawFigure(ctx, blocks((wide ? w : h) - 8, (wide ? h : w) - 8, !wide), w / 2, h / 2, wide ? 0 : TAU / 4, { outline: 1.6 });
};

const PAINTERS: Readonly<Record<CityPiece, (job: Job) => void>> = {
  muro, edificio, tienda, casa, hospital, comisaria, mercado, taller, contenedor, carpa, torre, barrera, sacos, basura, monumento, semaforo,
  camion: parked(truck), bus: parked(bus),
  // El primer bit de la variante dice si va en maceta.
  arbol: (job) => arbol({ ...job, look: job.look >> 1 }, job.look % 2 === 1),
};

export function paintStructure(ctx: CanvasRenderingContext2D, kind: CityPiece, w: number, h: number, look: number, rng: Rng): void {
  PAINTERS[kind]({ ctx, w, h, rise: RISE[kind], look, rng });
}

/** Cuántos dibujos distintos hay de cada cosa pequeña. Los edificios son todos diferentes. */
export const LOOKS: Readonly<Partial<Record<CityPiece, number>>> = {
  muro: 6, barrera: 1, sacos: 3, basura: 2, contenedor: 40, carpa: 2, camion: 1, bus: 1, torre: 1, arbol: 22, monumento: 1, semaforo: 1,
};
/** Cuántas veces más hay en un mapa con `variedad`: el mismo objeto con otros daños, otras manchas y otra inclinación. */
export const WEARS = 5;
