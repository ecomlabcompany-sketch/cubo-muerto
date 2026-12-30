/**
 * Explorador de las ciudades: mira qué falta por dibujar alrededor de lo que muestran las vistas y se lo encarga al taller, lo más
 * cercano primero. Con él, una ciudad realista nunca se dibuja en el hilo de la partida. Cuarentena, que es la más chica, además pinta
 * todo su suelo antes de empezar y lo guarda comprimido. En una ciudad de cartón, lo que no alcance a llegar se pinta en el momento, y
 * hay piezas que el taller devuelve porque no le saldrían iguales.
 */
import { CAR, CELL } from '../config/balance';
import type { World } from '../modes/world';
import type { Obstacle } from '../world/terrain';
import { OVERHANG } from './city/structures';
import { CAR_LOOKS, type Wear } from './city/vehicles';
import { CHUNK, type Ground, MAX_CHUNKS, type View } from './ground';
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
interface Lack {
  key: string;
  away: number;
  job: Job;
  keep: (list: Drawing[], packed?: Blob) => void;
  paint?: () => void;
}
/** Un trozo de suelo que falta. */
interface Patch { cx: number; cy: number; key: string; away: number }

/** A qué distancia queda un rectángulo de la vista más cercana; 0 si se alcanza a ver. */
function awayFrom(views: readonly View[], left: number, top: number, right: number, bottom: number): number {
  let away = Infinity;
  for (const v of views) away = Math.min(away, Math.max(left - v.x - v.w, v.x - right, top - v.y - v.h, v.y - bottom, 0));
  return away;
}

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

  /** ¿Se carga la ciudad completa? Solo antes de empezar: si la pantalla cambia de tamaño a mitad de partida, basta con lo cercano. */
  private get whole(): boolean {
    return this.world.map.loadsAll && this.world.time === 0;
  }

  /** Cuánto falta para poder empezar. */
  pendingIn(views: readonly View[]): number {
    return this.lacking(views, DOORSTEP, this.whole ? Infinity : DOORSTEP).length;
  }

  /** Encarga lo que está por verse, de a poco: así el orden sigue valiendo aunque el jugador cambie de rumbo. `waiting`: la partida no corre. */
  order(views: readonly View[], waiting = false): void {
    const { real, ahead } = this.world.map;
    const { whole } = this;
    const { ordered, own } = this.desk;
    own.shift()?.(); // de a una por vez
    if (!workshop.open) return;
    const near = ahead > 0 && views.length === 1;
    const reach = near ? ahead * CELL : views.length > 1 ? REACH_DUEL : REACH;
    this.trim(near ? views[0] : null, reach);
    this.unstow(views, reach, waiting);
    if (!workshop.hasRoom(true, real)) return;
    // Con todo lo cercano listo, sigue con los autos del resto de la ciudad: son lo que más tarda y ocupan poco.
    for (const { key, away, job, keep, paint } of this.lacking(views, reach, Infinity)) {
      if (ordered.has(key) || this.shelf.ground.isStowed(key)) continue;
      if (!workshop.hasRoom(away <= (!waiting ? DOORSTEP : whole ? Infinity : reach), real)) return;
      ordered.add(key);
      workshop.order(this.world.map, this.shelf.scale, job, (list, packed) => {
        const done = (): void => { ordered.delete(key); };
        if (list.length > 0 || packed) {
          done();
          keep(list, packed);
        } else own.push(() => { done(); paint!(); });
      });
    }
  }

  /** Con menos adelanto hacen falta menos trozos de suelo a la vez: los que tocan la vista y su orilla, caiga donde caiga. */
  private trim(v: View | null, reach: number): void {
    const { ground } = this.shelf;
    const span = (size: number): number => Math.ceil((size + reach * 2) / CHUNK) + 1;
    ground.most = v ? Math.min(MAX_CHUNKS, span(v.w) * span(v.h)) : MAX_CHUNKS;
    if (v) ground.hold({ x: v.x - reach, y: v.y - reach, w: v.w + reach * 2, h: v.h + reach * 2 });
  }

  /** Abre el suelo guardado que está por verse. No ocupa al taller: lo descomprime el navegador. */
  private unstow(views: readonly View[], reach: number, waiting: boolean): void {
    const { shelf: { ground }, desk: { ordered } } = this;
    let opened = 0;
    for (const { key, away } of this.patches(views, reach).sort((a, b) => a.away - b.away)) {
      if (ordered.has(key) || !ground.isStowed(key)) continue;
      // De a uno por vez, si todavía no se ve: pasarlos todos a la tarjeta gráfica en un mismo cuadro se notaría.
      if (!waiting && away > 0 && opened > 0) return;
      opened++;
      ordered.add(key);
      void ground.open(key).finally(() => ordered.delete(key));
    }
  }

  /** Trozos de suelo que faltan hasta `reach` unidades de lo que muestran las vistas. */
  private patches(views: readonly View[], reach: number): Patch[] {
    const found = new Map<string, Patch>();
    for (const v of views) {
      for (const { cx, cy, key } of this.shelf.ground.missing({ x: v.x - reach, y: v.y - reach, w: v.w + reach * 2, h: v.h + reach * 2 })) {
        found.set(key, { cx, cy, key, away: awayFrom(views, cx * CHUNK, cy * CHUNK, (cx + 1) * CHUNK, (cy + 1) * CHUNK) });
      }
    }
    return [...found.values()];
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
    const list = new Map<string, Lack>();
    const add = (key: string, away: number, job: Job, keep: Lack['keep'], paint?: () => void): void => {
      if (away < (list.get(key)?.away ?? Infinity)) list.set(key, { key, away, job, keep, paint });
    };
    const { loadsAll: pack } = world.map;
    for (const { cx, cy, key, away } of this.patches(views, reach)) {
      add(key, away, pack ? { what: 'chunk', cx, cy, pack } : { what: 'chunk', cx, cy }, ([d], packed) => {
        ground.keep(key, d.sprite.image);
        if (packed) ground.stow(key, packed);
      }, () => ground.paint(cx, cy));
    }
    // El resto del suelo, solo para guardarlo.
    if (this.whole) for (const { cx, cy, key } of ground.unstowed()) add(key, reach, { what: 'chunk', cx, cy, pack, bare: true }, (_none, packed) => ground.stow(key, packed!));
    pieces.forEach((p, index) => {
      const side = p.strip ? Math.max(OVERHANG, p.strip.left, p.strip.right) : OVERHANG;
      const away = awayFrom(views, p.cx * CELL - side, p.cy * CELL - p.rise - OVERHANG, (p.cx + p.w) * CELL + side, p.baseY + (p.strip?.below ?? OVERHANG));
      if (away > reach || !walls.isPending(p)) return;
      // Todos los tramos de una pieza salen de un mismo dibujo: se encarga una sola vez.
      add(p.piece ? `pieza${p.piece.line}:${p.piece.cx},${p.piece.cy}` : `muro${index}`, away, { what: 'wall', index }, (d) => walls.keep(d), () => { walls.sprite(p); });
    });
    for (const o of world.terrain.obstacles) {
      if (!o.car || !world.map.real) continue; // los de cartón se dibujan en un instante
      const away = awayFrom(views, o.x - CAR_SIDE, o.y - CAR_SIDE, o.x + CAR_SIDE, o.y + CAR_SIDE);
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
