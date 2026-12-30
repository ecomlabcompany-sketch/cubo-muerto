/** Quién dibuja cada pieza de la segunda sección de un mapa, cuánto asoma y qué sombra da. */
import { CELL } from '../../config/balance';
import type { Rng } from '../../core/rng';
import { occupies, type Piece, type PieceKind } from '../../world/pieces';
import { type CityPiece, LOOKS } from '../city/structures';
import { casa, edificio, tienda } from '../cuarentena/buildings';
import { comisaria } from '../cuarentena/police';
import { hospital as clinic, mercado, taller } from '../cuarentena/public';
import * as street from '../cuarentena/street';
import { ceiba, guayacan, jardinera, seto, tree } from './trees';
import { vecindad } from './hillside';
import { antena, comando, contenedor, restos, torrecaida } from './outpost';
import { alcaldia, biblioteca, fuente, iglesia, policia, trinchera } from './square';
import * as clutter from './clutter';
import { gradas, pilon } from './stadium';
import { carreta, desarmado, galpon, puesto } from './market';
import { casas, tribuna } from './houses';
import { comercio } from './commerce';
import { gasolinera, totem } from './fuel';
import { hospital } from './hospital';
import { apartamentos, contencion } from './apartments';
import { renderMesh } from './mesh';
import { cola, helicoptero, invernadero, quiosco, tronco } from './park';
import { armyTruck, deadLight, jersey, perimeter, sandbags, tent, watchtower } from './army';
import { rngOf } from './flats';
import { NORMAL_RISE, oval, renderAt, type Ring, type Work } from './work';

type Ctx = CanvasRenderingContext2D;

interface Art {
  paint: (work: Work) => void;
  /** Lo que asoma por encima de su orilla norte. Ninguna tapa entero a quien camina por detrás. */
  rise?: number;
  /** Lo que se sale por los lados y por abajo. */
  over?: number;
  /** Largo de su sombra; 0 si la lleva dibujada. Si es redonda, `round` es su radio. */
  shade?: number;
  round?: number;
  /** Planta de su sombra, si no llena su base. */
  cast?: (w: number, h: number) => Ring[];
}

const ART: Readonly<Partial<Record<PieceKind, Art>>> = {
  vecindad: { paint: vecindad, rise: NORMAL_RISE + 18, shade: 40 },
  contencion: { paint: contencion, rise: 34, shade: 34 }, apartamentos: { paint: apartamentos, rise: NORMAL_RISE + 16, shade: 58 },
  helicoptero: { paint: helicoptero, rise: 78, over: 60 }, cola: { paint: cola, rise: 60, over: 50 }, tronco: { paint: tronco, rise: 60, over: 26 },
  invernadero: { paint: invernadero, rise: 66, over: 14, shade: 34 }, quiosco: { paint: quiosco, rise: 70, over: 10, shade: 0 },
  casas: { paint: casas, rise: NORMAL_RISE + 4, shade: 34 }, tribuna: { paint: tribuna, rise: 24, shade: 16 }, hospital: { paint: hospital, rise: NORMAL_RISE + 28, shade: 60 },
  gasolinera: { paint: gasolinera, rise: NORMAL_RISE + 16, shade: 34 }, totem: { paint: totem, rise: 96, over: 16, shade: 0 },
  galpon: { paint: galpon, rise: NORMAL_RISE + 6, shade: 40 }, puesto: { paint: puesto, rise: 14, over: 10, shade: 20 }, desarmado: { paint: desarmado, rise: 26, over: 16 }, carreta: { paint: carreta, rise: 28, over: 26 },
  comercio: { paint: comercio, rise: NORMAL_RISE + 16, shade: 58 },
  iglesia: { paint: iglesia, rise: 46, over: 12, shade: 62, cast: (w, h) => [[[w * 0.3, 14], [w * 0.7, 14], [w * 0.78, 44], [w * 0.78, 232], [w - 4, 232], [w - 4, h - 3], [4, h - 3], [4, 232], [w * 0.22, 232], [w * 0.22, 44]]] }, alcaldia: { paint: alcaldia, rise: NORMAL_RISE + 6, shade: 52 }, policia: { paint: policia, rise: 74, shade: 46 },
  biblioteca: { paint: biblioteca, rise: 34, shade: 46, cast: (w, h) => [[[14, h * 0.32], [w * 0.34, h * 0.32], [w * 0.34, h * 0.5], [w * 0.66, h * 0.5], [w * 0.66, h * 0.34], [w * 0.94, h * 0.34], [w * 0.94, h * 0.7], [w * 0.68, h * 0.7], [w * 0.68, h - 4], [w * 0.33, h - 4], [w * 0.33, h * 0.69], [14, h * 0.69]]] }, fuente: { paint: fuente, rise: 14, shade: 13, cast: (w, h) => [oval(w / 2, h * 0.6, w * 0.46, w * 0.27, 28)] }, trinchera: { paint: trinchera, rise: 22, shade: 14, cast: (w, h) => [[[3, h * 0.55], [w - 5, h * 0.55], [w - 5, h - 4], [3, h - 4]]] },
  autobus: { paint: clutter.autobus, rise: 40, over: 44 }, tanqueta: { paint: clutter.tanqueta, rise: 34, over: 34 }, moto: { paint: clutter.moto, rise: 20, over: 20 },
  barricada: { paint: clutter.barricada, rise: 44, over: 30 }, alambre: { paint: clutter.alambre, rise: 22, over: 14 }, incendio: { paint: clutter.incendio, rise: 14, over: 26 },
  escombros: { paint: clutter.escombros, rise: 20, shade: 10, cast: (w, h) => [oval(w / 2, h * 0.58, w * 0.42, h * 0.32, 20)] }, colchon: { paint: clutter.colchon, rise: 16, over: 22 }, sofa: { paint: clutter.sofa, rise: 24, over: 22 },
  nevera: { paint: clutter.nevera, rise: 34, over: 30 }, mesa: { paint: clutter.mesa, rise: 18, over: 14 }, silla: { paint: clutter.silla, rise: 22, over: 16 },
  bidones: { paint: clutter.bidones, rise: 26, over: 16 }, cajas: { paint: clutter.cajas, rise: 26, over: 16 }, suministros: { paint: clutter.suministros, rise: 26, over: 16 },
  planta: { paint: clutter.planta, rise: 28, over: 16 }, camilla: { paint: clutter.camilla, rise: 18, over: 16 }, catres: { paint: clutter.catres, rise: 14, over: 12 },
  suero: { paint: clutter.suero, rise: 34, over: 34 }, foco: { paint: clutter.foco, rise: 40, over: 34 },
  maletas: { paint: clutter.maletas, rise: 18, over: 14 }, costales: { paint: clutter.costales, rise: 18, over: 14 },
  comando: { paint: comando, rise: 48, over: 12, shade: 26 }, antena: { paint: antena, rise: 112, over: 34, shade: 0 }, contenedor: { paint: contenedor, rise: 40, over: 40 },
  torrecaida: { paint: torrecaida, rise: 40, over: 40 }, restos: { paint: restos, rise: 24, over: 22 },
  aviso: { paint: clutter.aviso, rise: 24, over: 14 }, convoy: { paint: clutter.convoy, rise: 40, over: 44 },
  carrito: { paint: clutter.carrito, rise: 20, over: 18 }, arco: { paint: clutter.arco, rise: 30, over: 26 },
  gradas: { paint: gradas, rise: 60, shade: 30 }, pilon: { paint: pilon, rise: NORMAL_RISE + 12, shade: 48 },
  guayacan: { paint: guayacan, rise: 50, over: 12, round: 20 }, ceiba: { paint: ceiba, rise: 40, over: 16, round: 50 },
  seto: { paint: seto, rise: 22, over: 8, shade: 12, cast: (w, h) => [[[6, 6], [w - 7, 6], [w - 7, h - 5], [6, h - 5]]] }, jardinera: { paint: jardinera, rise: 20, shade: 9 },
};

/** Altura de las construcciones de letra que cambian de tamaño en este estilo. */
export const BLOCK_RISE: Readonly<Partial<Record<CityPiece, number>>> = { muro: 26 };

/** Planta de la sombra de una construcción de letra que no llena sus casillas. Las demás la dan con todas. */
export const castOf = (kind: CityPiece, w: number, h: number): Ring[] | undefined => (
  kind === 'barrera' && h > w ? [[[w / 2 - 10, 1], [w / 2 + 10, 1], [w / 2 + 10, h - 1], [w / 2 - 10, h - 1]]] : undefined
);

/** Pinta una construcción de letra. */
export function paintBlock(ctx: Ctx, kind: CityPiece, w: number, h: number, rise: number, look: number, rng: Rng): boolean {
  switch (kind) {
    case 'muro': perimeter(ctx, w, h, rise, look, rng); return true;
    case 'sacos': sandbags(ctx, w, h, rng); return true;
    case 'barrera':
      if (h > w) street.barreras({ ctx, w, h, rise, look, rng });
      else jersey(ctx, w, h, rng);
      return true;
    case 'torre': watchtower(ctx, w, h, rng); return true;
    case 'carpa': tent(ctx, w, h, look % 2 === 0, rng); return true;
    case 'basura': street.basura({ ctx, w, h, rise, look, rng }); return true;
    case 'semaforo': deadLight(ctx, w, h, rng); return true;
    // El primer bit de la variante dice si va en el andén, y el resto, su especie. Lo que pase de ahí solo le cambia la copa.
    case 'arbol': tree(ctx, w, h, (look % LOOKS.arbol!) >> 1, rng, look % 2 === 1); return true;
    case 'camion': {
      const long = w >= h;
      renderAt(ctx, w / 2, h / 2, (scale) => renderMesh(armyTruck((long ? w : h) - 6, (long ? h : w) - 12, look), long ? 0 : Math.PI / 2, scale));
      return true;
    }
    case 'edificio': edificio({ ctx, w, h, rise, look, rng }); return true;
    case 'tienda': tienda({ ctx, w, h, rise, look, rng }); return true;
    case 'casa': casa({ ctx, w, h, rise, look, rng }); return true;
    case 'comisaria': comisaria({ ctx, w, h, rise, look, rng }); return true;
    case 'hospital': clinic({ ctx, w, h, rise, look, rng }); return true;
    case 'mercado': mercado({ ctx, w, h, rise, look, rng }); return true;
    case 'taller': taller({ ctx, w, h, rise, look, rng }); return true;
    case 'contenedor': street.contenedor({ ctx, w, h, rise, look, rng }); return true;
    case 'bus': street.bus({ ctx, w, h, rise, look, rng }); return true;
    case 'monumento': street.monumento({ ctx, w, h, rise, look, rng }); return true;
  }
}

/** ¿Es una pieza que se levanta? Lo que no está aquí va pintado en el suelo o es un vehículo. */
export const stands = (p: Piece): boolean => p.kind in ART;

export function artOf(p: Piece): Required<Omit<Art, 'round' | 'shade' | 'cast'>> & { shade: number; round?: number; cast?: Art['cast'] } {
  const art = ART[p.kind]!;
  return { paint: art.paint, rise: art.rise ?? NORMAL_RISE + 3, over: art.over ?? 9, round: art.round, cast: art.cast, shade: art.shade ?? 0 };
}

/** Variante de una pieza: la que pide su renglón o la que sale de sus datos. */
export const variantOf = (p: Piece): number => (p.o.n === undefined ? rngOf(p).int(997) : Number(p.o.n));

export interface Strip { x: number; y: number; w: number; h: number; /** Cuánto se puede salir por cada lado, en unidades. */ left: number; right: number; above: number; below: number }

/**
 * Tramos de una pieza, en casillas: cada grupo de columnas con su propia orilla de abajo. Se dibuja entera de una vez, pero
 * cada tramo se ordena por su base: quien está en el hueco de una U o en un patio queda bien delante o detrás.
 */
export function stripsOf(p: Piece, rise: number, over: number): Strip[] {
  const runs = (x: number): string => {
    const out: string[] = [];
    let from = -1;
    for (let y = 0; y <= p.h; y++) {
      const full = occupies(p, x, y);
      if (full && from < 0) from = y;
      if (!full && from >= 0) {
        out.push(`${from}:${y}`);
        from = -1;
      }
    }
    return out.join(' ');
  };
  const columns = Array.from({ length: p.w }, (_, x) => runs(x));
  const strips: Strip[] = [];
  for (let x = 0; x < p.w;) {
    let end = x + 1;
    while (end < p.w && columns[end] === columns[x]) end++;
    const list = columns[x].split(' ').filter(Boolean);
    // El primer tramo de una columna llega hasta lo más alto del dibujo y el último, hasta lo más bajo: así una torre redonda no queda recortada.
    let above = -(rise + over);
    for (const [i, run] of list.entries()) {
      const [from, to] = run.split(':').map(Number);
      strips.push({
        x, y: from, w: end - x, h: to - from, left: x === 0 || !columns[x - 1] ? over : 0, right: end === p.w || !columns[end] ? over : 0,
        above: i === 0 ? from * CELL - above : Math.min(rise + over, from * CELL - above), below: over + (i === list.length - 1 ? (p.h - to) * CELL : 0),
      });
      above = to * CELL + over;
    }
    x = end;
  }
  return strips;
}
