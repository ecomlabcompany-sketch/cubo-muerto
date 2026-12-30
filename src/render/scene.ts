/** Dibuja la partida vista por una cámara, con todo ordenado por profundidad. */
import { SQUADS } from '../config/agents';
import { BARREL, BODIES, CAR, CELL, CRATE, DECOY, PLAYER, SODA, TURRET, WAVES, WEAPONS } from '../config/balance';
import { INK, PLAYER_COLORS, THEMES } from '../config/palette';
import type { TurretId } from '../config/types';
import { isTurret, SODAS, SQUAD_OF, WEAPON_INFO } from '../config/weapons';
import { clamp, lerp, TAU } from '../core/math';
import { makeCanvas, type Sprite, VIEW_H, VIEW_W } from '../core/screen';
import type { Agent, Crate, Enemy, Player, Shot, Trap } from '../entities/entities';
import { woundsOf } from '../entities/enemies';
import type { World } from '../modes/world';
import { forSale } from '../systems/shop';
import { healthOf } from '../systems/sodas';
import { canPlace, cellInFront, removable } from '../weapons/fire';
import { type GameMap, Tile } from '../world/map';
import type { Piece } from '../world/pieces';
import type { Obstacle } from '../world/terrain';
import { Actors } from './actors';
import { LIFT } from './blocks';
import { AMBER } from './city/quarantine';
import { OVERHANG } from './city/structures';
import type { Wear } from './city/vehicles';
import { Decals } from './decals';
import { textFont } from './font';
import { FireView, type Lick } from './fires';
import { type Corpse, Fx } from './fx';
import { Ground, type View } from './ground';
import { GRASP, MIDDLE, WICK } from './molotov';
import { ROLLS } from './poses';
import { Props } from './props';
import { RefugeView } from './refuge/view';
import { carLook, carWear, Scout } from './scout';
import { dot } from './soft';
import { LOOKS } from './squads';
import { type Fallen, FALLEN_LIFE, type Rider, Support } from './support';
import { isHot } from './titi';
import { beaconAt } from './villa/cars';
import { splitWalls, WallArt, type WallPiece } from './walls';
import { workshop } from './workshop';

/** Zona de la pantalla (en unidades lógicas) y punto del mundo que muestra su esquina. */
export interface Viewport extends View {
  screenX: number;
  screenY: number;
}

const enum Kind { Wall, Enemy, Player, Obstacle, Crate, Trap, Shot, Corpse, Agent, Rider, Fallen, Lick }

/** ¿Es de la gasolinera? Arde y humea sin capó. */
const isGas = (o: Obstacle): boolean => o.car!.kind === 'surtidor' || o.car!.kind === 'tanque';

let shared: { scale: number; actors: Actors; props: Props } | null = null;
/** Figuras y objetos a cierta escala. Son iguales en todos los mapas: se conservan de una partida a otra. */
function castAt(scale: number): { actors: Actors; props: Props } {
  if (shared?.scale !== scale) shared = { scale, actors: new Actors(scale), props: new Props(Math.min(scale, 3)) };
  return shared;
}
/** Mientras se pasa por los menús, otros hilos van dibujando las figuras: así ya están cuando empieza la partida. */
export const warmCast = (scale: number): void => castAt(scale).actors.warmUp(true);
/** Suelo y edificios de la última ciudad: al volver a jugarla, o si ya se ensayó, están dibujados. */
let town: { map: GameMap; scale: number; ground: Ground; walls: WallArt } | null = null;

/** Renglones de profundidad para una vista de 480 de alto; una más alta usa los que le falten. */
const ROWS = 900;
/** Margen alrededor de la vista para no cortar figuras altas. */
const MARGIN = 60;
/** Resplandores de fuego que se dibujan a la vez como mucho. */
const MAX_LIGHTS = 50;
/** Segundos que arde un auto después de estallar. */
const CAR_FIRE = 7;
/** Tamaño de la sombra de cada enemigo. */
const SHADOW = { zombie: 13, devil: 20, convict: 27 } as const;
/** Segundos que un señuelo pasa en el aire: en ellos da su voltereta y cae parado. */
const TOSS = 0.61;
/** Con cuánta distancia se dibujan las construcciones antes de que se vean. */
const AHEAD = 260;

export class Scene {
  readonly fx: Fx;
  readonly support: Support;
  private readonly pieces: readonly WallPiece[];
  private ground!: Ground;
  private walls!: WallArt;
  private actors!: Actors;
  private props!: Props;
  private lamp: HTMLCanvasElement | null = null;
  private scale = 1;
  private epoch = -1;
  // Orden por profundidad con cubetas: una por unidad de altura en pantalla.
  private heads = new Int32Array(ROWS);
  private readonly links = new Int32Array(2048);
  private readonly kinds = new Uint8Array(2048);
  private readonly refs: unknown[] = new Array<unknown>(2048).fill(null);
  private count = 0;
  private time = 0;
  private turn = false;
  /** Clases de torreta con sus dibujos ya encargados, y también el molotov y el señuelo. */
  private readonly stocked = new Set<TurretId | 'molotov' | 'decoy'>();
  /** Encarga las ciudades al taller. null en los demás mapas. */
  readonly scout: Scout | null;

  /** Pasos que lleva dados cada jugador: al correr, cada uno levanta polvo. */
  private readonly strides = [0, 0];
  /** Lo que arde en el piso por los molotov. */
  private readonly fires: FireView;
  /** Dibujos pequeños que conviene tener listos antes de que hagan falta: se hace uno por cuadro. */
  private chores: ((ctx: CanvasRenderingContext2D) => void)[] = [];
  /** Techos y puertas de los refugios. */
  private readonly refuges: RefugeView;
  /** Fogatas del mapa: las llamas y el humo los pone la escena. */
  private readonly bonfires: readonly Piece[];

  constructor(readonly world: World) {
    this.pieces = splitWalls(world.map);
    this.scout = world.map.theme === 'ciudad' ? new Scout(world, this.pieces) : null;
    this.refuges = new RefugeView(world, this.pieces);
    this.bonfires = world.map.pieces.filter((p) => p.kind === 'incendio');
    this.fx = new Fx(new Decals(1.5));
    this.support = new Support(world);
    this.fires = new FireView(world);
    shared?.actors.convicts.forget();
  }

  /** Rehace los dibujos en caché cuando cambia el tamaño de la pantalla. */
  prepare(scale: number, epoch: number): void {
    if (epoch === this.epoch) return;
    this.epoch = epoch;
    this.scale = scale;
    const { map } = this.world;
    if (town?.map !== map || town.scale !== scale) {
      town = { map, scale, ground: new Ground(map, this.pieces, scale), walls: new WallArt(THEMES[map.theme], Math.min(scale, 3), map.real) };
    }
    ({ ground: this.ground, walls: this.walls } = town);
    if (map.theme !== 'ciudad') town = null;
    ({ actors: this.actors, props: this.props } = castAt(scale));
    this.support.use(this.actors, scale);
    this.stocked.clear();
    this.scout?.use({ scale, ground: this.ground, walls: this.walls, props: this.props });
  }

  update(dt: number): void {
    this.time += dt;
    this.fx.update(dt);
    this.support.update(dt);
    this.refuges.update(dt);
    const { enemies } = this.world;
    this.actors?.convicts.update(dt, enemies.items, enemies.count, woundsOf);
    for (const f of this.world.fires) {
      if (Math.random() < dt * 13) this.fx.smoke(...this.fires.anySpot(f), 1, 6, 26);
      if (Math.random() < dt * 12) this.fx.cinder(...this.fires.anySpot(f));
    }
    // Quien corre levanta polvo a cada paso.
    for (const p of this.world.players) {
      const steps = Math.floor(p.walk / 20);
      if (p.running && p.moving && steps !== this.strides[p.index]) this.fx.stride(p.x, p.y);
      this.strides[p.index] = steps;
    }
    // De la mecha de un señuelo saltan chispas.
    for (const s of this.world.decoys) if (Math.random() < dt * 22) this.fx.fizz(s.x, s.y, 17);
    // Una torreta a punto de romperse echa humo.
    for (const o of this.world.terrain.turrets) {
      if (o.health < o.maxHealth * 0.4 && Math.random() < dt * 6) this.fx.smoke(o.x, o.y, 1, 12, 20);
    }
    // El humo de los autos lejanos no se ve y gastaría las partículas de los que sí.
    const { view } = this.world;
    const near = 520 * Math.max(1, view.w / VIEW_W, view.h / VIEW_H);
    for (const o of this.world.terrain.obstacles) if (o.car && this.world.distanceToPlayers(o.x, o.y) < near) this.fumeCar(o, dt);
    for (const p of this.bonfires) {
      const [x, y] = [(p.cx + p.w / 2) * CELL, (p.cy + p.h / 2) * CELL];
      if (this.world.distanceToPlayers(x, y) < near && Math.random() < dt * 5) this.fx.smoke(x, y, 1, 22, 18);
    }
  }

  /** Un auto dañado echa humo por el capó; uno recién quemado, una columna que se va apagando. */
  private fumeCar(o: Obstacle, dt: number): void {
    const { dir, wreck } = o.car!;
    const age = this.world.time - o.born;
    const rate = !wreck ? (o.health < o.maxHealth * CAR.smokesBelow ? 9 : 0) : age < CAR_FIRE ? 12 : age < CAR_FIRE * 2.5 ? 4 : 0;
    if (rate === 0 || Math.random() >= dt * rate) return;
    const angle = (dir / 8) * TAU;
    const reach = wreck || isGas(o) ? 0 : 20;
    this.fx.smoke(o.x + Math.cos(angle) * reach, o.y + Math.sin(angle) * reach, 1, wreck ? 26 : 10, 16);
  }

  draw(ctx: CanvasRenderingContext2D, view: Viewport, alpha: number): void {
    const { scale, world } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(Math.round(view.screenX * scale), Math.round(view.screenY * scale), Math.round(view.w * scale), Math.round(view.h * scale));
    ctx.clip();
    // El origen cae siempre en un píxel entero: el suelo no tiembla al moverse.
    ctx.setTransform(scale, 0, 0, scale, Math.round((view.screenX - view.x) * scale), Math.round((view.screenY - view.y) * scale));

    if (world.survival) {
      this.stock();
      this.actors.warmUp();
      // Una oleada antes de que entre el primero ya se van preparando sus dibujos.
      this.actors.convicts.work(world.survival.level >= WAVES.convictsFromLevel - 1);
      this.support.warmUp();
    } else this.actors.rest();
    const blit = (s: Sprite, x: number, y: number): void => this.blit(ctx, s, x, y);
    this.ground.draw(ctx, view, this.scout?.on);
    this.fx.decals.draw(ctx, view);
    this.drawMarks(ctx, view, alpha);
    this.fx.drawLow(ctx);
    this.support.drawLow(ctx, this.props, blit, alpha);

    this.count = 0;
    const rows = ROWS + Math.max(0, Math.ceil(view.h) - VIEW_H);
    if (this.heads.length !== rows) this.heads = new Int32Array(rows);
    this.heads.fill(-1);
    this.collect(view, alpha);
    for (let row = 0; row < this.heads.length; row++) {
      for (let i = this.heads[row]; i >= 0; i = this.links[i]) this.drawItem(ctx, i, alpha);
    }
    this.support.drawSmoke(ctx);
    this.fx.drawHigh(ctx);
    this.support.drawHigh(ctx, alpha, blit);

    ctx.setTransform(scale, 0, 0, scale, Math.round(view.screenX * scale), Math.round(view.screenY * scale));
    this.drawLamp(ctx, view);
    ctx.setTransform(scale, 0, 0, scale, Math.round((view.screenX - view.x) * scale), Math.round((view.screenY - view.y) * scale));
    for (const o of world.terrain.turrets) this.drawTurretBar(ctx, o);
    // Las barricadas solo muestran la barra mientras alguien las quita.
    for (const { dismantling: o } of world.players) if (o && !o.turret) this.drawTurretBar(ctx, o);
    this.refuges.drawMarks(ctx, this.time);
    for (const a of world.agents) if (a.alive && a.z <= 0 && !this.refuges.hides(a.x, a.y)) this.drawAgentTag(ctx, a, alpha);
    for (const p of world.players) if (p.alive) this.drawTag(ctx, p, alpha);
    this.drawTexts(ctx);
    this.chores.shift()?.(ctx);
    ctx.restore();
    this.prepareAhead(view);
  }

  /** Al poner la primera torreta de cada clase, otros hilos dibujan hacia dónde puede girar y cómo retrocede. */
  private stock(): void {
    for (const p of this.world.players) if (p.counter?.chest === 'apoyo') for (const id of SODAS) if (forSale(p, id)) this.actors.toast(p.character, id);
    if (!workshop.open) return;
    for (const { turret } of this.world.terrain.turrets) {
      const { id } = turret!;
      if (this.stocked.has(id)) continue;
      this.stocked.add(id);
      for (const hit of [false, true]) for (const wish of this.props.headsOf(id, hit)) this.actors.want(wish, !hit);
    }
    // Al comprar el primer molotov, su vuelo y sus llamas; con el primer señuelo, todo su vuelo y su función.
    for (const id of ['molotov', 'decoy'] as const) {
      if (this.stocked.has(id) || !this.world.players.some((p) => p.arsenal.ammo[id] > 0)) continue;
      this.stocked.add(id);
      for (const wish of id === 'molotov' ? this.props.molotovWishes() : this.props.decoyWishes()) this.actors.want(wish, true);
      if (id === 'molotov') this.chores.push(() => this.fires.glow(this.props, this.world.unlocks.stats.molotov.blastRadius), ...this.fx.smashParts());
    }
  }

  /** Dibuja de antemano el suelo o la construcción que está por verse: la más cercana, un cuadro sí y otro no. */
  private prepareAhead(view: View): void {
    if (this.scout?.helps) return;
    this.turn = !this.turn;
    if (this.turn || this.world.map.structures.length === 0 || this.ground.warm(view)) return;
    let next: WallPiece | null = null;
    let nearest = Infinity;
    for (const p of this.pieces) {
      const dx = Math.max(p.cx * CELL - view.x - view.w, view.x - (p.cx + p.w) * CELL, 0);
      const dy = Math.max(p.cy * CELL - p.rise - view.y - view.h, view.y - p.baseY, 0);
      const d = Math.max(dx, dy);
      if (d >= Math.min(nearest, AHEAD) || !this.walls.isPending(p)) continue;
      nearest = d;
      next = p;
    }
    if (next) this.walls.sprite(next);
  }

  // ───────────────────────────── Orden ─────────────────────────────

  private add(view: View, kind: Kind, ref: unknown, y: number): void {
    if (this.count >= this.links.length) return;
    const row = clamp(Math.floor(y - view.y) + MARGIN, 0, this.heads.length - 1);
    const i = this.count++;
    this.kinds[i] = kind;
    this.refs[i] = ref;
    this.links[i] = this.heads[row];
    this.heads[row] = i;
  }

  private collect(view: View, alpha: number): void {
    const { world } = this;
    const seen = (x: number, y: number): boolean => x > view.x - MARGIN && x < view.x + view.w + MARGIN
      && y > view.y - MARGIN && y < view.y + view.h + MARGIN;
    for (const p of this.pieces) {
      if (!RefugeView.leads(p)) continue;
      if (p.baseY + (p.strip?.below ?? OVERHANG) < view.y || p.cy * CELL - p.rise - OVERHANG > view.y + view.h) continue;
      const side = p.strip ? Math.max(OVERHANG, p.strip.left, p.strip.right) : OVERHANG;
      if ((p.cx + p.w) * CELL + side < view.x || p.cx * CELL - side > view.x + view.w) continue;
      this.add(view, Kind.Wall, p, p.baseY);
    }
    for (const c of this.fx.corpses) if (seen(c.x, c.y)) this.add(view, Kind.Corpse, c, c.y - 4);
    for (const l of this.fires.licks(view, this.scale)) this.add(view, Kind.Lick, l, l.y);
    for (let i = 0; i < world.enemies.count; i++) {
      const e = world.enemies.items[i];
      if (e.dead || !seen(e.x, e.y)) continue;
      this.add(view, Kind.Enemy, e, lerp(e.py, e.y, alpha) + (e.kind === 'convict' ? this.actors.convicts.overlap(e) : 0));
    }
    for (const p of world.players) if (seen(p.x, p.y)) this.add(view, Kind.Player, p, lerp(p.py, p.y, alpha));
    for (const a of world.agents) if (a.alive && a.z <= 0 && seen(a.x, a.y)) this.add(view, Kind.Agent, a, lerp(a.py, a.y, alpha));
    for (const f of this.support.fallen) if (seen(f.x, f.y)) this.add(view, Kind.Fallen, f, f.y - 4);
    for (const r of this.support.riders(alpha)) if (this.support.isLow(r)) this.add(view, Kind.Rider, r, r.lift.spots[r.rope].y);
    // Un auto se apoya en su borde de abajo: a lo ancho o a lo largo, según hacia dónde mire.
    const foot = (o: Obstacle): number => {
      if (!o.car) return 8;
      const { kind, dir } = o.car;
      if (kind === 'surtidor') return 14;
      if (kind === 'tanque') return 33;
      return dir % 4 === 0 ? 14 : dir % 2 === 0 ? 32 : 14 + 18 * Math.abs(Math.sin((dir / 8) * TAU));
    };
    for (const o of world.terrain.obstacles) if (seen(o.x, o.y)) this.add(view, Kind.Obstacle, o, o.y + foot(o));
    for (const c of world.crates) if (c.active && seen(c.x, c.y)) this.add(view, Kind.Crate, c, c.y + 8);
    for (let i = 0; i < world.traps.count; i++) {
      const t = world.traps.items[i];
      if (seen(t.x, t.y)) this.add(view, Kind.Trap, t, t.y);
    }
    for (let i = 0; i < world.shots.count; i++) {
      const s = world.shots.items[i];
      // El proyectil del mortero vuela por encima de todo.
      if (seen(s.x, s.y)) this.add(view, Kind.Shot, s, s.kind === 'shell' ? Infinity : s.y + 2);
    }
  }

  private drawItem(ctx: CanvasRenderingContext2D, i: number, alpha: number): void {
    const ref = this.refs[i];
    switch (this.kinds[i] as Kind) {
      case Kind.Wall: {
        const p = ref as WallPiece;
        if (p.refuge) {
          this.refuges.draw(ctx, p, (part, dx) => this.drawWall(ctx, part, dx));
          break;
        }
        if (!this.drawWall(ctx, p)) break;
        if (p.piece?.kind === 'incendio') this.drawBonfire(ctx, p.piece);
        if (p.style === 'semaforo' && !this.world.map.real && (this.time + p.variant * 0.13) % 1.1 < 0.55) {
          this.blit(ctx, this.props.glow('rgba(255,190,60,0.95)', 11), p.cx * CELL + AMBER.x, p.cy * CELL + AMBER.y);
        }
        break;
      }
      case Kind.Enemy: this.drawEnemy(ctx, ref as Enemy, alpha); break;
      case Kind.Player: this.drawPlayer(ctx, ref as Player, alpha); break;
      case Kind.Obstacle: this.drawObstacle(ctx, ref as Obstacle); break;
      case Kind.Crate: this.drawCrate(ctx, ref as Crate); break;
      case Kind.Trap: this.drawTrap(ctx, ref as Trap); break;
      case Kind.Shot: this.drawShot(ctx, ref as Shot, alpha); break;
      case Kind.Agent: this.drawAgent(ctx, ref as Agent, alpha); break;
      case Kind.Fallen: this.drawFallen(ctx, ref as Fallen); break;
      case Kind.Lick: this.fires.drawLick(ctx, ref as Lick, this.props, this.time); break;
      case Kind.Rider: this.support.drawRider(ctx, ref as Rider, alpha, (s, x, y) => this.blit(ctx, s, x, y)); break;
      case Kind.Corpse: {
        const c = ref as Corpse;
        const { kind } = c;
        const convict = kind === 'convict' && this.actors.convicts.fallen(c.id, c.turn, c.age, c.burnt);
        if (convict) this.blit(ctx, convict, c.x, c.y);
        else if (kind !== 'convict') this.blit(ctx, this.actors.fallen(kind, c.variant, c.dir, c.age, c.burnt), c.x, c.y);
        break;
      }
    }
  }

  /** Dibuja una pieza del mapa. Devuelve false si todavía está por llegar del taller. */
  private drawWall(ctx: CanvasRenderingContext2D, p: WallPiece, dx = 0): boolean {
    if (this.scout?.on && this.walls.isPending(p)) return false;
    this.blit(ctx, this.walls.sprite(p), p.cx * CELL + dx, p.cy * CELL);
    return true;
  }

  /** Copia un dibujo alineado a píxeles enteros para que se vea nítido. */
  private blit(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number): void {
    const k = this.scale;
    ctx.drawImage(s.image, Math.round((x - s.ax) * k) / k, Math.round((y - s.ay) * k) / k, s.w, s.h);
  }

  // ───────────────────────────── Piezas ─────────────────────────────

  /** Sombras y marcas a ras de suelo. */
  private drawMarks(ctx: CanvasRenderingContext2D, view: View, alpha: number): void {
    const { world, props } = this;
    this.fires.drawLow(ctx, view, props, this.scale, this.time);
    const shadow = (x: number, y: number, size: number): void => {
      if (x < view.x - 40 || x > view.x + view.w + 40 || y < view.y - 40 || y > view.y + view.h + 40) return;
      this.blit(ctx, props.shadow(size), x - size * 0.42, y + size * 0.3);
    };
    for (const p of world.players) {
      const x = lerp(p.px, p.x, alpha);
      const y = lerp(p.py, p.y, alpha);
      shadow(x, y, 14);
      if (!p.alive || world.players.length < 2) continue;
      ctx.strokeStyle = PLAYER_COLORS[p.index];
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 12, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const a of world.agents) if (a.alive && a.z <= 0) shadow(lerp(a.px, a.x, alpha), lerp(a.py, a.y, alpha), a.squad === 'heavy' ? 20 : 14);
    for (let i = 0; i < world.enemies.count; i++) {
      const e = world.enemies.items[i];
      if (!e.dead && !e.entering) shadow(lerp(e.px, e.x, alpha), lerp(e.py, e.y, alpha), SHADOW[e.kind]);
    }
    for (const c of this.fx.corpses) if (c.kind === 'convict') shadow(c.x, c.y, SHADOW.convict);
    this.drawFireLights(ctx, view, alpha);
    for (const p of this.bonfires) {
      const [x, y] = [(p.cx + p.w / 2) * CELL, (p.cy + p.h / 2) * CELL];
      if (x < view.x - 80 || x > view.x + view.w + 80 || y < view.y - 80 || y > view.y + view.h + 80) continue;
      ctx.globalAlpha = 0.62 + 0.12 * Math.sin(this.time * 17 + p.cx);
      this.blit(ctx, props.glow('rgba(255,138,40,0.8)', 62), x, y);
      ctx.globalAlpha = 1;
    }
    for (const o of world.terrain.obstacles) {
      if (o.car) {
        this.drawCarMarks(ctx, view, o);
        continue;
      }
      if (o.kind !== 'barricade') {
        shadow(o.x - 2, o.y + 2, o.turret ? 21 : 17);
        continue;
      }
      if (o.x < view.x - 60 || o.x > view.x + view.w + 60 || o.y < view.y - 40 || o.y > view.y + view.h + 40) continue;
      ctx.globalAlpha = 0.34;
      this.blit(ctx, props.barricadeShadow(o.cell, armorOf(o), wearOf(o)), o.x, o.y);
      ctx.globalAlpha = 1;
    }
    for (const p of world.players) if (p.alive) this.drawTargetCell(ctx, p);
    for (const c of world.crates) {
      if (!c.active) {
        // Marca de cinta donde volverá a aparecer.
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = '#fff1cf';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.roundRect(c.x - 11, c.y - 10, 22, 20, 4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        continue;
      }
      const pulse = 0.55 + 0.2 * Math.sin(this.time * 4 + c.x);
      ctx.globalAlpha = pulse;
      this.blit(ctx, props.glow('rgba(255,120,50,0.75)', 34), c.x, c.y);
      ctx.globalAlpha = 1;
      shadow(c.x, c.y + 3, 14);
    }
    for (let i = 0; i < world.shots.count; i++) {
      const s = world.shots.items[i];
      shadow(lerp(s.px, s.x, alpha), lerp(s.py, s.y, alpha), s.kind === 'decoy' ? 9 : 6);
      if (s.ringing >= 0) this.drawNoise(ctx, view, s);
    }
  }

  /** El ruido de un señuelo, a ras de suelo: ondas que salen una tras otra. La primera llega hasta donde se oye. */
  private drawNoise(ctx: CanvasRenderingContext2D, view: View, { x, y, ringing }: Shot): void {
    const ring = (r: number, strength: number, width: number): void => {
      if (x + r < view.x || x - r > view.x + view.w || y + r < view.y || y - r > view.y + view.h) return;
      ctx.globalAlpha = strength;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
    };
    ctx.strokeStyle = '#fff6dc';
    const first = ringing / 0.8;
    if (first < 1) ring(DECOY.lure * (0.06 + 0.94 * Math.sqrt(first)), 0.34 * (1 - first), 3.4 * (1 - first) + 0.6);
    for (const late of [0, 0.5]) {
      const age = (ringing * 1.7 + late) % 1;
      ring(12 + 44 * age, 0.5 * (1 - age), 2.4 * (1 - age) + 0.5);
    }
    ctx.globalAlpha = 1;
  }

  /** Desgaste con que se dibuja un auto. null si todavía está por llegar del taller. */
  private shownWear = (o: Obstacle): Wear | null => (this.scout?.on ? this.scout.shownWear(o) : carWear(o));

  /** Sombra de un auto, luz de su sirena y resplandor si arde. */
  private drawCarMarks(ctx: CanvasRenderingContext2D, view: View, o: Obstacle): void {
    if (o.x < view.x - 80 || o.x > view.x + view.w + 80 || o.y < view.y - 80 || o.y > view.y + view.h + 80) return;
    const { kind, dir, wreck } = o.car!;
    const wear = this.shownWear(o);
    if (wear === null) return;
    const { real } = this.world.map;
    ctx.globalAlpha = real ? 0.46 : 0.34;
    this.blit(ctx, this.props.carShadow(kind, carLook(o), wear, dir, real), o.x, o.y);
    ctx.globalAlpha = 1;
    if (!wreck && (kind === 'patrulla' || kind === 'ambulancia')) {
      const red = this.sirenOf(o) === 0;
      this.blit(ctx, this.props.glow(red ? 'rgba(255,60,44,0.42)' : 'rgba(70,160,255,0.42)', 58), o.x, o.y);
    }
    const fire = this.fireOf(o);
    if (fire <= 0) return;
    ctx.globalAlpha = fire * (0.7 + 0.14 * Math.sin(this.time * 19 + o.cell));
    this.blit(ctx, this.props.glow('rgba(255,138,40,0.8)', kind === 'tanque' ? 96 : 62), o.x, o.y);
    ctx.globalAlpha = 1;
  }

  /** Luz encendida de la sirena: 0 roja, 1 azul. Cada auto lleva su propio compás. */
  private sirenOf = (o: Obstacle): number => Math.floor(this.time * 3.2 + o.cell * 0.37) % 2;

  /** Cuánto arde un auto, de 0 a 1: a punto de estallar o recién quemado. */
  private fireOf(o: Obstacle): number {
    if (o.car!.wreck) return clamp((CAR_FIRE - (this.world.time - o.born)) / 2.5, 0, 1);
    return o.health < o.maxHealth * CAR.burnsBelow ? 1 : 0;
  }

  private drawCar(ctx: CanvasRenderingContext2D, o: Obstacle, hop: number): void {
    const { kind, dir, wreck } = o.car!;
    const wear = this.shownWear(o);
    if (wear === null) return;
    const siren = !wreck && (kind === 'patrulla' || kind === 'ambulancia') ? this.sirenOf(o) : -1;
    // Con la mecha encendida, destella.
    const hit = o.flash > 0 || (o.fuse >= 0 && Math.floor(o.fuse * 18) % 2 === 0);
    const { real } = this.world.map;
    this.blit(ctx, this.props.car(kind, carLook(o), wear, dir, siren, hit, real), o.x, o.y - hop);
    if (real && siren >= 0) {
      // En los autos realistas la luz va aparte: un destello sobre la barra del techo.
      const [bx, by, bz] = beaconAt(kind);
      const turn = (dir / 8) * TAU - TAU / 4;
      const side = siren === 0 ? -5 : 5;
      const [lx, ly] = [(bx + side) * Math.cos(turn) - by * Math.sin(turn), (bx + side) * Math.sin(turn) + by * Math.cos(turn)];
      this.blit(ctx, this.props.glow(siren === 0 ? 'rgba(255,70,50,0.95)' : 'rgba(90,170,255,0.95)', 9), o.x + lx, o.y + ly - bz * LIFT - hop);
    }
    const fire = this.fireOf(o);
    if (fire <= 0) return;
    ctx.globalAlpha = fire;
    const angle = (dir / 8) * TAU;
    const frame = Math.floor(this.time * 16) + o.cell * 5;
    // El surtidor arde por la manguera y el tanque, por la tapa y los costados.
    if (isGas(o)) {
      const spots = kind === 'surtidor' ? [[2, -13]] : wreck ? [[-17, -8], [1, -17], [18, -6], [0, 9]] : [[-6, -40], [9, -37]];
      for (const [dx, dy] of spots) this.blit(ctx, this.props.blaze(o.cell + dx, frame + Math.abs(dx)), o.x + dx, o.y + dy);
      ctx.globalAlpha = 1;
      return;
    }
    // Chasis: tres llamas a lo largo. Antes de estallar, solo el capó.
    for (const along of wreck ? [-17, 3, 20] : [20]) {
      this.blit(ctx, this.props.blaze(o.cell + along, frame + Math.abs(along)), o.x + Math.cos(angle) * along, o.y + Math.sin(angle) * along - 5);
    }
    ctx.globalAlpha = 1;
  }

  /** Resplandor en el suelo de quienes arden. Si son muchos, solo lo llevan algunos: juntos ya lo iluminan todo. */
  private drawFireLights(ctx: CanvasRenderingContext2D, view: View, alpha: number): void {
    const { enemies, players } = this.world;
    const light = (o: { x: number; y: number; px: number; py: number; burn: number }): void => {
      const x = lerp(o.px, o.x, alpha);
      const y = lerp(o.py, o.y, alpha);
      if (x < view.x - 30 || x > view.x + view.w + 30 || y < view.y - 30 || y > view.y + view.h + 30) return;
      ctx.globalAlpha = clamp(o.burn / 0.4, 0, 1) * (0.62 + 0.12 * Math.sin(this.time * 21 + x));
      this.blit(ctx, this.props.glow('rgba(255,138,40,0.8)', 24), x, y + 2);
    };
    let burning = 0;
    for (let i = 0; i < enemies.count; i++) if (enemies.items[i].burn > 0) burning++;
    const every = Math.max(1, Math.ceil(burning / MAX_LIGHTS));
    for (let i = 0; i < enemies.count; i++) {
      const e = enemies.items[i];
      if (e.burn > 0 && !e.dead && e.id % every === 0) light(e);
    }
    for (const p of players) if (p.burn > 0) light(p);
    ctx.globalAlpha = 1;
  }

  /** Fogata de escombros: arde siempre, igual que un auto recién quemado. */
  private drawBonfire(ctx: CanvasRenderingContext2D, p: Piece): void {
    const frame = Math.floor(this.time * 16) + p.cx * 5;
    const spots = p.w > 1 ? [0.28, 0.62, 0.8] : [0.36, 0.64];
    for (const [i, u] of spots.entries()) this.blit(ctx, this.props.blaze(p.cx + i, frame + i * 3), (p.cx + u * p.w) * CELL, (p.cy + 0.5 * p.h + (i % 2) * 0.16) * CELL);
  }

  /** Llamas sobre el cuerpo de quien arde. Se apagan poco a poco. */
  private drawBlaze(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, left: number): void {
    ctx.globalAlpha = clamp(left / 0.4, 0, 1);
    this.blit(ctx, this.props.blaze(id, Math.floor(this.time * 16) + id * 5), x, y);
    ctx.globalAlpha = 1;
  }

  /** Con algo que colocar en la mano, marca la casilla donde quedará: blanca si cabe, roja si no. */
  private drawTargetCell(ctx: CanvasRenderingContext2D, p: Player): void {
    const { current } = p.arsenal;
    if (current !== 'barrel' && current !== 'barricade' && !isTurret(current)) return;
    const { world } = this;
    const [cx, cy] = cellInFront(p);
    const x = cx * CELL + 3;
    const y = cy * CELL + 3;
    const s = CELL - 6;
    const arm = 8;
    ctx.strokeStyle = removable(world, p) ? '#ffcf4a' : p.arsenal.ammo[current] > 0 && canPlace(world, cx, cy, p) ? '#fff8e8' : '#ff5a3c';
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) {
      ctx.moveTo(px + dx * arm, py);
      ctx.lineTo(px, py);
      ctx.lineTo(px, py + dy * arm);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    const x = lerp(e.px, e.x, alpha);
    const y = lerp(e.py, e.y, alpha);
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    const tile = this.world.terrain.tile(cx, cy);
    // Salen de la oscuridad de la entrada poco a poco.
    if (tile === Tile.Outside) return;
    if (tile === Tile.Gate && e.entering) {
      const depth = (x - (cx + 0.5) * CELL) * e.inX + (y - (cy + 0.5) * CELL) * e.inY;
      ctx.globalAlpha = clamp((depth + CELL / 2) / (CELL / 2), 0, 1);
    }
    const { kind } = e;
    if (kind === 'convict') {
      this.drawConvict(ctx, e, x, y);
      return;
    }
    const twitch = kind === 'devil' && e.stun > 0 ? Math.sin(this.time * 70) * 1.2 : 0;
    this.blit(ctx, this.actors.enemy(e, kind), x + twitch, y);
    ctx.globalAlpha = 1;
    if (e.burn > 0) this.drawBlaze(ctx, e.id, x, y, e.burn);
  }

  /** El preso gigante. Aguanta tantos tiros que el destello de cada uno es más tenue que el de los demás. */
  private drawConvict(ctx: CanvasRenderingContext2D, e: Enemy, x: number, y: number): void {
    const sprite = this.actors.convicts.sprite(e);
    if (sprite) this.blit(ctx, sprite, x, y);
    if (sprite && e.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= 0.3;
      this.blit(ctx, sprite, x, y);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    if (e.burn <= 0) return;
    for (const [dx, dy] of [[-11, -20], [10, -27], [1, -6]]) this.drawBlaze(ctx, e.id + dx, x + dx, y + dy, e.burn);
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: Player, alpha: number): void {
    if (p.alive && p.invulnerable > 0 && Math.floor(p.invulnerable * 11) % 2 === 1) return;
    const x = lerp(p.px, p.x, alpha);
    const y = lerp(p.py, p.y, alpha);
    const lit = p.alive && p.arsenal.current === 'molotov' && !p.drinking;
    // Mirando hacia el fondo, su cuerpo tapa la llamita.
    if (lit && p.dir > 3) this.drawWick(ctx, p, x, y);
    this.blit(ctx, this.actors.player(p, this.time), x, y);
    if (lit && p.dir <= 3) this.drawWick(ctx, p, x, y);
    // El marcador, que va después, cuenta con las uniones redondas.
    ctx.lineJoin = 'round';
    if (p.burn > 0) this.drawBlaze(ctx, p.index, x, y, p.burn);
  }

  /** La llamita del molotov que alguien lleva en la mano: sube y baja con él a cada paso. */
  private drawWick(ctx: CanvasRenderingContext2D, p: Player, x: number, y: number): void {
    const angle = (p.dir / 8) * TAU;
    const [fx, fy] = [Math.cos(angle), Math.sin(angle)];
    const z = 8 + (p.moving ? Math.abs(Math.cos((p.walk / 40) * TAU)) * 1.1 : 0) + GRASP.height + WICK;
    this.drawFlame(ctx, x + fx * GRASP.ahead - fy * GRASP.side, y + fy * GRASP.ahead + fx * GRASP.side - z * LIFT, 0.42);
  }

  /** Una llamita con su resplandor. (x, y) es la punta del trapo, ya en pantalla. */
  private drawFlame(ctx: CanvasRenderingContext2D, x: number, y: number, glow: number): void {
    this.blit(ctx, this.props.glow(`rgba(255,150,60,${glow})`, 18), x, y - 3);
    this.blit(ctx, this.props.wick(Math.floor(this.time * 18)), x, y);
  }

  private drawAgent(ctx: CanvasRenderingContext2D, a: Agent, alpha: number): void {
    const x = lerp(a.px, a.x, alpha);
    const y = lerp(a.py, a.y, alpha);
    this.blit(ctx, this.actors.legsOf(a), x, y);
    // El cuerpo sube y baja con cada paso, y el retroceso de la pistola lo echa un poco hacia atrás.
    const hop = a.moving ? Math.abs(Math.cos((a.walk / BODIES[a.squad].stride) * TAU)) * (a.squad === 'heavy' ? 1.7 : 1.1) * LIFT : 0;
    this.blit(ctx, this.actors.upperOf(a), x - Math.cos(a.aim) * a.recoil * 1.5, y - Math.sin(a.aim) * a.recoil * 1.5 - hop);
  }

  /** Cae de espaldas, se queda un momento en el suelo y se desvanece. */
  private drawFallen(ctx: CanvasRenderingContext2D, { squad, person, x, y, aim, age }: Fallen): void {
    ctx.globalAlpha = clamp((FALLEN_LIFE - age) / 0.7, 0, 1);
    this.blit(ctx, this.actors.fallenAgent(squad, person, aim, clamp(age / 0.42, 0, 1) ** 2), x, y);
    ctx.globalAlpha = 1;
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle): void {
    // Al colocarlo cae desde un poco más arriba.
    const age = this.world.time - o.born;
    const drop = age < 0.12 ? (1 - age / 0.12) * 12 : 0;
    const hit = o.flash > 0;
    if (o.car) this.drawCar(ctx, o, drop);
    else if (o.turret) {
      const { id, angle, recoil } = o.turret;
      this.blit(ctx, this.props.turretBase(id, hit), o.x, o.y - drop);
      this.blit(ctx, this.props.turretHead(id, angle, recoil, hit), o.x, o.y - drop);
    } else if (o.kind === 'barrel') this.blit(ctx, this.props.barrel(o.fuse >= 0 || hit), o.x, o.y + 2 - drop);
    else this.blit(ctx, this.props.barricade(o.cell, armorOf(o), wearOf(o), hit), o.x, o.y - drop);
  }

  /** Vida de una torreta: se ve al acercarse o si está dañada. Mientras se desmonta, muestra cuánto falta. */
  private drawTurretBar(ctx: CanvasRenderingContext2D, o: Obstacle): void {
    const { world } = this;
    const worker = world.players.find((p) => p.dismantling === o);
    const near = world.distanceToPlayers(o.x, o.y);
    const shown = worker || o.health < o.maxHealth ? 1 : clamp((120 - near) / 40, 0, 0.8);
    if (shown <= 0) return;
    const w = 26;
    const x = o.x - w / 2;
    const y = o.y - 37;
    const k = worker ? worker.dismantled / TURRET.dismantleTime : clamp(o.health / o.maxHealth, 0, 1);
    ctx.globalAlpha = shown;
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1.1, y - 1.1, w + 2.2, 5.2);
    ctx.fillStyle = worker ? '#4a3d20' : '#4a2320';
    ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = worker ? '#ffcf4a' : k > 0.4 ? '#4fd63f' : '#ff5a3c';
    ctx.fillRect(x, y, w * k, 3);
    ctx.globalAlpha = 1;
  }

  private drawCrate(ctx: CanvasRenderingContext2D, c: Crate): void {
    const age = this.world.time - c.born;
    const grow = clamp(age / 0.25, 0, 1);
    const hover = 3 + Math.sin(this.time * 3.4 + c.x) * 2;
    if (grow >= 1) {
      this.blit(ctx, this.props.crate(), c.x, c.y - hover);
      return;
    }
    const s = this.props.crate();
    const k = 0.3 + 0.7 * grow;
    ctx.drawImage(s.image, c.x - s.ax * k, c.y - hover - s.ay * k - (1 - grow) * 26, s.w * k, s.h * k);
  }

  private drawTrap(ctx: CanvasRenderingContext2D, t: Trap): void {
    const armed = t.kind === 'charge' || t.age >= 0.6;
    const on = armed && Math.sin(this.time * (t.kind === 'charge' ? 14 : 8)) > 0;
    this.blit(ctx, this.props.trap(t, on), t.x, t.y);
  }

  private drawShot(ctx: CanvasRenderingContext2D, s: Shot, alpha: number): void {
    const x = lerp(s.px, s.x, alpha);
    const y = lerp(s.py, s.y, alpha);
    const z = lerp(s.pz, s.z, alpha) * LIFT;
    if (s.kind === 'grenade') {
      const hot = s.age > 0.7 && Math.floor(s.age * 16) % 2 === 0;
      if (hot) this.blit(ctx, this.props.glow('rgba(255,90,40,0.8)', 14), x, y - z - 3);
      this.blit(ctx, this.props.grenade(Math.floor((s.spin * 4) / Math.PI) & 7), x, y - z);
    } else if (s.kind === 'molotov') {
      const angle = Math.atan2(s.vy, s.vx);
      const roll = Math.floor((s.spin / TAU) * ROLLS) % ROLLS;
      // La punta del trapo da vueltas con la botella, alrededor de su mitad.
      const turned = (roll / ROLLS) * TAU;
      const [ahead, up] = [Math.sin(turned) * (WICK - MIDDLE), Math.cos(turned) * (WICK - MIDDLE)];
      const [tx, ty] = [x + Math.cos(angle) * ahead, y + Math.sin(angle) * ahead];
      const flame = (): void => this.drawFlame(ctx, tx, ty - z - up * LIFT, 0.6);
      if (up < 0) flame();
      this.blit(ctx, this.props.bottle(angle, roll), x, y - z + MIDDLE * LIFT);
      if (up >= 0) flame();
      this.fx.trail(tx, ty, z / LIFT + up);
    } else if (s.kind === 'decoy') {
      if (s.ringing >= 0) {
        if (isHot(s.ringing)) this.blit(ctx, this.props.glow('rgba(255,70,30,0.85)', 26), x, y - z - 8);
        this.blit(ctx, this.props.playing(s.ringing), x, y - z);
      } else this.blit(ctx, this.props.tumbling(Math.atan2(s.vy, s.vx), clamp(s.age / TOSS, 0, 1)), x, y - z);
    } else if (s.kind === 'smoke' || s.kind === 'armySmoke' || s.kind === 'juggernaut') {
      this.blit(ctx, this.props.beacon(SQUAD_OF[s.kind], Math.atan2(s.vy, s.vx), s.spin), x, y - z);
    } else if (s.kind === 'rocket' || s.kind === 'missile') {
      const small = s.kind === 'missile';
      const angle = Math.atan2(s.vy, s.vx);
      const sprite = small ? this.props.missile(angle) : this.props.rocket((Math.round((angle / TAU) * 8) + 8) % 8);
      this.blit(ctx, this.props.glow('rgba(255,150,50,0.9)', small ? 11 : 16), x - s.vx * 0.03, y - z - s.vy * 0.03);
      this.blit(ctx, sprite, x, y - z);
      this.fx.smoke(x - s.vx * 0.04, y - s.vy * 0.04, 1, small ? 3 : 5, small ? s.z : undefined);
    } else if (s.kind === 'shell') {
      this.blit(ctx, this.props.shell(Math.atan2(s.vy - s.vz * LIFT, s.vx)), x, y - z);
    } else {
      this.blit(ctx, this.props.glow('rgba(255,110,30,0.95)', 24), x, y - z);
      // Bola de fuego: tres capas que se mecen al girar.
      for (const [color, r, sway, turn] of [['#ff7a1f', 7, 0, 0], ['#ffd34d', 4.9, 0.9, -s.spin * 1.4], ['#fff6c9', 2.6, 1.3, s.spin * 2]] as const) {
        ctx.fillStyle = color;
        dot(ctx, x + Math.cos(turn) * sway, y - z + Math.sin(turn) * sway, r);
      }
    }
  }

  /** Arma con su munición y barra de vida, sobre la cabeza. */
  private drawTag(ctx: CanvasRenderingContext2D, p: Player, alpha: number): void {
    const x = Math.round(lerp(p.px, p.x, alpha) * 4) / 4;
    const y = Math.round((lerp(p.py, p.y, alpha) - 47) * 4) / 4;
    const w = 32;
    ctx.fillStyle = INK;
    ctx.fillRect(x - w / 2 - 1.2, y - 1.2, w + 2.4, 6.4);
    ctx.fillStyle = '#4a2320';
    ctx.fillRect(x - w / 2, y, w, 4);
    const k = clamp(p.health / healthOf(p), 0, 1);
    ctx.fillStyle = k > 0.3 ? '#4fd63f' : Math.sin(this.time * 12) > 0 ? '#ff5a3c' : '#c7301f';
    ctx.fillRect(x - w / 2, y, w * k, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x - w / 2, y, w * k, 1.2);
    // Con la botella de vida, tres tramos: cada uno es una vida de las normales.
    ctx.fillStyle = INK;
    if (p.sodas.has('lifeSoda')) for (let i = 1; i < SODA.health; i++) ctx.fillRect(x - w / 2 + (w * i) / SODA.health - 0.6, y, 1.2, 4);

    const { current, ammo } = p.arsenal;
    const label = WEAPON_INFO[current].label;
    // Con munición infinita se muestra solo el nombre, como siempre en la pistola.
    const text = Number.isFinite(ammo[current]) ? `${label}:${Math.max(0, ammo[current])}` : label;
    ctx.font = textFont(10.5, 700);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText(text, x, y - 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, y - 4);
    ctx.textAlign = 'left';
  }

  /**
   * Nombre y barra de vida de un agente, más chicos que los del jugador. En Cooperativo, del color de quien lo pidió. Con
   * un escudo si cuida un punto.
   */
  private drawAgentTag(ctx: CanvasRenderingContext2D, a: Agent, alpha: number): void {
    const x = Math.round(lerp(a.px, a.x, alpha) * 4) / 4;
    const { height, bar: w } = LOOKS[a.squad].tag;
    const y = Math.round((lerp(a.py, a.y, alpha) - height) * 4) / 4;
    const h = 2.9;
    const k = clamp(a.health / BODIES[a.squad].maxHealth, 0, 1);
    ctx.fillStyle = INK;
    ctx.fillRect(x - w / 2 - 1.1, y - 1.1, w + 2.2, h + 2.2);
    ctx.fillStyle = '#4a2320';
    ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = k > 0.3 ? '#4fd63f' : '#ff5a3c';
    ctx.fillRect(x - w / 2, y, w * k, h);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x - w / 2, y, w * k, 0.9);
    const color = this.world.players.length > 1 ? PLAYER_COLORS[a.owner] : LOOKS[a.squad].name;
    this.blit(ctx, this.props.nameTag(SQUADS[a.squad][a.person], color, a.guard !== null), x, y - 3.4);
  }

  private drawTexts(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = textFont(12, 700);
    for (const t of this.fx.texts) {
      ctx.globalAlpha = clamp((1.5 - t.age) * 3, 0, 1);
      const y = t.y - 28 - Math.min(1, t.age * 3) * 14 - t.age * 6;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = INK;
      ctx.strokeText(t.text, t.x, y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  /** Luz de lámpara: cálida al centro y oscura en las orillas. */
  private drawLamp(ctx: CanvasRenderingContext2D, view: Viewport): void {
    if (!this.lamp) {
      const [canvas, c] = makeCanvas(160, 120);
      const g = c.createRadialGradient(80, 56, 26, 80, 60, 104);
      // Con sol de mediodía la orilla apenas se oscurece.
      const day = this.world.map.real;
      g.addColorStop(0, day ? 'rgba(255,232,186,0.12)' : 'rgba(255,214,150,0.09)');
      g.addColorStop(0.45, day ? 'rgba(255,226,176,0.05)' : 'rgba(120,80,50,0.03)');
      g.addColorStop(0.72, day ? 'rgba(20,14,14,0.08)' : 'rgba(14,10,14,0.24)');
      g.addColorStop(1, day ? 'rgba(12,8,10,0.36)' : 'rgba(8,6,10,0.62)');
      c.fillStyle = g;
      c.fillRect(0, 0, 160, 120);
      this.lamp = canvas;
    }
    ctx.drawImage(this.lamp, 0, 0, view.w, view.h);
  }

  /** Ayudas del modo depuración: colisiones y campo de flujo. */
  drawDebug(ctx: CanvasRenderingContext2D, view: Viewport, show: { collisions: boolean; flow: boolean }): void {
    const { scale, world } = this;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, Math.round((view.screenX - view.x) * scale), Math.round((view.screenY - view.y) * scale));
    ctx.lineWidth = 1;
    const x0 = Math.max(0, Math.floor(view.x / CELL));
    const y0 = Math.max(0, Math.floor(view.y / CELL));
    const x1 = Math.min(world.map.cols - 1, Math.ceil((view.x + view.w) / CELL));
    const y1 = Math.min(world.map.rows - 1, Math.ceil((view.y + view.h) / CELL));
    if (show.flow) {
      if (world.enemies.count === 0) world.updateHunt();
      const flow = world.hunt.zombie;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const n = flow.next[cy * world.map.cols + cx];
          if (n < 0) continue;
          const dx = (n % world.map.cols) - cx;
          const dy = Math.floor(n / world.map.cols) - cy;
          const mx = (cx + 0.5) * CELL;
          const my = (cy + 0.5) * CELL;
          ctx.beginPath();
          ctx.moveTo(mx - dx * 7, my - dy * 7);
          ctx.lineTo(mx + dx * 7, my + dy * 7);
          ctx.arc(mx + dx * 7, my + dy * 7, 1.6, 0, TAU);
          ctx.stroke();
        }
      }
    }
    if (show.collisions) {
      ctx.strokeStyle = '#ff3df2';
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (world.terrain.isWall(cx, cy) || world.terrain.obstacleAt(cx, cy)?.kind === 'barricade') ctx.strokeRect(cx * CELL, cy * CELL, CELL, CELL);
        }
      }
      const circle = (x: number, y: number, r: number): void => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.stroke();
      };
      for (const o of world.terrain.obstacles) if (o.kind !== 'barricade') circle(o.x, o.y, o.turret ? TURRET.radius : BARREL.radius);
      for (let i = 0; i < world.enemies.count; i++) circle(world.enemies.items[i].x, world.enemies.items[i].y, world.enemies.items[i].radius);
      ctx.strokeStyle = '#3dff6e';
      for (const p of world.players) circle(p.x, p.y, PLAYER.radius);
      for (const a of world.agents) if (a.z <= 0) circle(a.x, a.y, BODIES[a.squad].radius);
      for (const c of world.crates) if (c.active) circle(c.x, c.y, CRATE.radius);
      ctx.strokeStyle = 'rgba(255,207,74,0.6)';
      for (const o of world.terrain.turrets) circle(o.x, o.y, world.unlocks.stats[o.turret!.id].range);
    }
    ctx.restore();
  }
}

/** Refuerzo con el que se colocó una barricada: 0 normal, 1 reforzada, 2 blindada. */
const armorOf = (o: Obstacle): number => clamp(Math.round(Math.log2(o.maxHealth / WEAPONS.barricade.health)), 0, 2);

/** Desgaste de una barricada, de 0 (nueva) a 3 (a punto de romperse). */
const wearOf = (o: Obstacle): number => clamp(Math.ceil((1 - o.health / o.maxHealth) * 4) - 1, 0, 3);

