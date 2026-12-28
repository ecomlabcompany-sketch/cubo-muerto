/**
 * Explorador de las ciudades: mira qué falta por dibujar alrededor de lo que muestran las vistas y se lo encarga al taller, lo más
 * cercano primero. Con él, Villa Guayacán nunca se dibuja en el hilo de la partida. En Cuarentena, lo que no alcance a llegar se
 * pinta en el momento, y hay piezas que el taller devuelve porque no le saldrían iguales.
 */
import { CAR, CELL } from '../config/balance';
import type { World } from '../modes/world';
import type { Obstacle } from '../world/terrain';
import { OVERHANG } from './city/structures';
import { CAR_LOOKS, type Wear } from './city/vehicles';
import { CHUNK, type Ground, type View } from './ground';
import type { Props } from './props';
import type { Drawing, WallArt, WallPiece } from './walls';
import { type Job, workshop } from './workshop';

export const carLook = (o: Obstacle): number => (o.car!.look ?? o.cell * 7) % CAR_LOOKS;
export const carWear = (o: Obstacle): Wear => (o.car!.wreck ? 2 : o.health < o.maxHealth * CAR.smokesBelow ? 1 : 0);

/** Hasta dónde se adelanta, en unidades: unas doce casillas, y menos en Duelo, que muestra varias zonas a la vez. */
const REACH = 420;
const REACH_DUEL = 240;
/** Lo que debe estar listo para empezar: lo que se ve y unos pasos más. En plena partida, lo que esté así de cerca es urgente. */
const DOORSTEP = 100;
/** Lo que ocupa un auto alrededor de su centro, con su sombra. */
const CAR_SIDE = 80;

/** Un dibujo que falta, a qué distancia está de lo que se ve, cómo encargarlo, qué hacer al recibirlo y cómo pintarlo aquí. */
interface Lack { key: string; away: number; job: Job; keep: (list: Drawing[]) => void; paint?: () => void }

/** Dónde se guarda lo que llega del taller. Cambia con el tamaño de la pantalla. */
export interface Shelf { scale: number; ground: Ground; walls: WallArt; props: Props }

/** Lo encargado que aún no llega y lo que devolvió el taller para pintarlo aquí. */
interface Desk { ordered: Set<string>; own: (() => void)[] }
/** Lo comparten el ensayo de los menús y la partida, que usan el mismo suelo. */
const desks = new WeakMap<Ground, Desk>();

export class Scout {
  private shelf!: Shelf;
  private desk: Desk = { ordered: new Set(), own: [] };

  constructor(private readonly world: World, private readonly pieces: readonly WallPiece[]) {}

  /** ¿Lo dibuja todo el taller? Si se cierra por una falla, la partida vuelve a dibujar por su cuenta. */
  get on(): boolean {
    return this.world.map.real && workshop.open;
  }

  /** ¿Hay quien adelante lo que está por verse? */
  get helps(): boolean {
    return workshop.open;
  }

  use(shelf: Shelf): void {
    this.shelf = shelf;
    let desk = desks.get(shelf.ground);
    if (!desk) desks.set(shelf.ground, (desk = { ordered: new Set(), own: [] }));
    this.desk = desk;
  }

  /** Cuánto falta para poder empezar. */
  pendingIn(views: readonly View[]): number {
    return this.lacking(views, DOORSTEP).length;
  }

  /** Encarga lo que está por verse, de a poco: así el orden sigue valiendo aunque el jugador cambie de rumbo. `waiting`: la partida no corre. */
  order(views: readonly View[], waiting = false): void {
    const { real } = this.world.map;
    const { ordered, own } = this.desk;
    own.shift()?.(); // de a una por vez
    if (!workshop.open || !workshop.hasRoom(true, real)) return;
    // Con todo lo cercano listo, sigue con los autos del resto de la ciudad: son lo que más tarda y ocupan poco.
    const reach = views.length > 1 ? REACH_DUEL : REACH;
    for (const { key, away, job, keep, paint } of this.lacking(views, reach, Infinity)) {
      if (ordered.has(key)) continue;
      if (!workshop.hasRoom(away <= (waiting ? reach : DOORSTEP), real)) return;
      ordered.add(key);
      workshop.order(this.world.map, this.shelf.scale, job, (list) => {
        const done = (): void => { ordered.delete(key); };
        if (list.length > 0) {
          done();
          keep(list);
        } else own.push(() => { done(); paint!(); });
      });
    }
  }

  /** Desgaste con que se muestra un auto: el suyo o, mientras el taller lo termina, el que tenía. null si no hay ninguno listo. */
  shownWear(o: Obstacle): Wear | null {
    const { kind, dir } = o.car!;
    const wear = carWear(o);
    return ([2, 1, 0] as const).find((w) => w <= wear && this.shelf.props.hasCar(kind, carLook(o), w, dir)) ?? null;
  }

  /** Lo que falta hasta `reach` unidades de lo que muestran las vistas, y los autos hasta `carReach`. */
  private lacking(views: readonly View[], reach: number, carReach = reach): Lack[] {
    const { world, pieces, shelf: { ground, walls, props } } = this;
    const awayFrom = (left: number, top: number, right: number, bottom: number): number => {
      let away = Infinity;
      for (const v of views) away = Math.min(away, Math.max(left - v.x - v.w, v.x - right, top - v.y - v.h, v.y - bottom, 0));
      return away;
    };
    const list = new Map<string, Lack>();
    const add = (key: string, away: number, job: Job, keep: Lack['keep'], paint?: () => void): void => {
      if (away < (list.get(key)?.away ?? Infinity)) list.set(key, { key, away, job, keep, paint });
    };
    for (const v of views) {
      for (const { cx, cy, key } of ground.missing({ x: v.x - reach, y: v.y - reach, w: v.w + reach * 2, h: v.h + reach * 2 })) {
        add(key, awayFrom(cx * CHUNK, cy * CHUNK, (cx + 1) * CHUNK, (cy + 1) * CHUNK), { what: 'chunk', cx, cy }, ([d]) => ground.keep(key, d.sprite.image), () => ground.paint(cx, cy));
      }
    }
    pieces.forEach((p, index) => {
      const side = p.strip ? Math.max(OVERHANG, p.strip.left, p.strip.right) : OVERHANG;
      const away = awayFrom(p.cx * CELL - side, p.cy * CELL - p.rise - OVERHANG, (p.cx + p.w) * CELL + side, p.baseY + (p.strip?.below ?? OVERHANG));
      if (away > reach || !walls.isPending(p)) return;
      // Todos los tramos de una pieza salen de un mismo dibujo: se encarga una sola vez.
      add(p.piece ? `pieza${p.piece.line}:${p.piece.cx},${p.piece.cy}` : `muro${index}`, away, { what: 'wall', index }, (d) => walls.keep(d), () => { walls.sprite(p); });
    });
    for (const o of world.terrain.obstacles) {
      if (!o.car || !world.map.real) continue; // los de Cuarentena se dibujan en un instante
      const away = awayFrom(o.x - CAR_SIDE, o.y - CAR_SIDE, o.x + CAR_SIDE, o.y + CAR_SIDE);
      if (away > carReach) continue;
      const { kind, dir } = o.car;
      const look = carLook(o);
      const wear = carWear(o);
      // Uno golpeado está por estallar: se alista también el chasis.
      for (const w of o.health < o.maxHealth && wear < 2 ? [wear, 1, 2] as const : [wear]) {
        if (!props.hasCar(kind, look, w, dir)) add(`auto${kind}${look}:${w}${dir}`, away, { what: 'car', kind, look, wear: w, dir }, (d) => props.keep(d));
      }
    }
    return [...list.values()].sort((a, b) => a.away - b.away);
  }
}
