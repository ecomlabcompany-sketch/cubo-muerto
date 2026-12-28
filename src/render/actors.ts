/** Jugadores y enemigos. Los enemigos se dibujan una vez por postura y luego se copian. */
import { BODIES, DEVIL, SODA, ZOMBIE } from '../config/balance';
import type { CharacterId, SodaId, SquadId } from '../config/types';
import { isSoda } from '../config/weapons';
import { clamp, TAU } from '../core/math';
import type { Sprite } from '../core/screen';
import type { Agent, Enemy, Player } from '../entities/entities';
import { Convicts } from './convict';
import {
  AGENT_TURNS, type AnyPose, CAST_FRAMES, type Common, costOf, type CrewPose, type EnemyPose, FALL_FRAMES, FALLEN_TURNS, HERO_FALLS, HERO_FLARES, HERO_KICKS, HERO_SPINS, HERO_STEPS, type HeroPose, isBulky, paintPose, rasterOf, SPIN_CYCLE, SWING_FRAMES, WALK_FRAMES,
} from './poses';
import { type Raster, SLICE } from './raster';
import { sipAt } from './sodas';
import { LOOKS } from './squads';
import { workshop } from './workshop';

/**
 * Dibujos de agentes y soldados que se guardan a la vez; los que hace más que no se usan se vuelven a dibujar. Caben los de todos los
 * equipos juntos: si no, en plena pelea se borrarían y se repetirían sin parar.
 */
const MAX_AGENT_SPRITES = 1500;
/** Posturas de los jugadores que se guardan a la vez. */
const MAX_HERO_SPRITES = 420;
/** Dibujos ya listos que se pueden saltar en un cuadro al preparar los que faltan. */
const MAX_SKIPPED = 60;
/** Unidades que avanza un enemigo en un ciclo completo de pasos. */
const STRIDE: Record<Common, number> = { zombie: 26, devil: 38 };
/** Lo que lleva un encargo a otro hilo: unas ocho posturas simples, o menos si son de cientos de piezas. Sin prisa, más de una vez: va uno solo a la vez. */
const BATCH = { asked: 8, maybe: 32 };

/** Un dibujo que hará falta: su receta, su nombre, si todavía no está y dónde guardarlo. `scale`: si va a otra resolución que los demás. */
export interface Wish { pose: AnyPose; key: string; lacks: () => boolean; keep: (sprite: Sprite) => void; scale?: number }

export class Actors {
  private readonly cache = new Map<number, Sprite>();
  private readonly agents = new Map<string, Sprite>();
  private readonly heroes = new Map<string, Sprite>();
  /** Cómo se vio cada jugador en el último cuadro. */
  private readonly shown = new Map<number, { id: string; weapon: string; dir: number; alive: boolean; sprite: Sprite }>();
  /** Con qué arma y de quién ya se encargaron las posturas. */
  private readonly rehearsed = new Set<string>();
  /** Los jugadores van siempre a la resolución de la pantalla, aunque el mapa se vea de cerca. */
  private readonly sharp: number;
  /** Lo que se verá primero: el helicóptero que ya viene y la torreta recién puesta. */
  private readonly first: Wish[] = [];
  /** Dibujos de quienes vienen en camino: se preparan mientras llega el helicóptero. */
  private readonly arriving: Wish[] = [];
  /** Sus dibujos al recibir un golpe: se preparan al final, cuando ya está listo lo que se ve al bajar. */
  private readonly later: Wish[] = [];
  /** Los que quizá hagan falta: se hacen muy despacio, cuando no hay nada más urgente. */
  private readonly spare: Wish[] = [];
  /** Uno grande a medio pintar: avanza un poco en cada cuadro. */
  private partial: { key: string; wish: Wish; raster: Raster } | null = null;
  /** Cuántos dibujos se han hecho aquí. */
  private drawn = 0;
  private readonly scale: number;
  /** Posturas comunes que faltan por preparar. */
  private readonly pending: Wish[] = [];
  /** Los que ya se encargaron a otro hilo y no han llegado. */
  private readonly ordered = new Set<string>();
  /** No se está jugando: los otros hilos pueden trabajar todos a la vez. */
  private idle = false;
  private resting = false;
  readonly convicts: Convicts;

  constructor(scale: number) {
    this.scale = Math.min(scale, 3);
    this.sharp = scale;
    this.convicts = new Convicts(this.scale);
    for (const [mode, frames] of [[0, WALK_FRAMES], [1, SWING_FRAMES]]) {
      for (let dir = 0; dir < 8; dir++) {
        for (let variant = 0; variant < 4; variant++) {
          for (let frame = 0; frame < frames; frame++) this.pending.push(this.wishEnemy(enemyPose('zombie', variant, dir, mode, frame)));
        }
      }
    }
    // Otro hilo las hace sin quitarle tiempo a la partida: también adelanta las que solo se ven en plena pelea.
    if (!workshop.open) return;
    for (const flash of [false, true]) {
      for (let dir = 0; dir < 8; dir++) {
        for (const [mode, frames] of [[0, WALK_FRAMES], [1, SWING_FRAMES], [2, CAST_FRAMES]]) {
          for (let frame = 0; frame < frames; frame++) {
            this.spare.push(this.wishEnemy(enemyPose('devil', 0, dir, mode, frame, flash)));
            if (flash && mode < 2) for (let variant = 0; variant < 4; variant++) this.spare.push(this.wishEnemy(enemyPose('zombie', variant, dir, mode, frame, flash)));
          }
        }
        if (flash) continue;
        for (let frame = 0; frame < FALL_FRAMES; frame++) {
          for (let variant = 0; variant < 4; variant++) this.spare.push(this.wishEnemy(enemyPose('zombie', variant, dir, 3, frame)));
          this.spare.push(this.wishEnemy(enemyPose('zombie', 0, dir, 3, frame, false, true)));
        }
      }
    }
  }

  /**
   * Adelanta dibujos, para que la horda y los refuerzos no provoquen tirones ni el inicio se congele. Los hacen otros hilos; si el
   * navegador no lo permite, unos pocos en cada cuadro. `idle`: no se está jugando.
   */
  warmUp(idle = false): void {
    this.idle = idle;
    this.resting = false;
    if (workshop.open) this.order();
    else this.paintSome();
  }

  /** Deja de adelantar dibujos: en Duelo no hay enemigos ni refuerzos. */
  rest(): void {
    this.resting = true;
  }

  /** Anota un dibujo que hará falta. `soon`: en un momento; si no, quizá. */
  want(wish: Wish, soon: boolean): void {
    (soon ? this.first : this.spare).push(wish);
  }

  /** Mantiene ocupados a los otros hilos: cada entrega trae el siguiente encargo. */
  private order(): void {
    for (;;) {
      const asked = this.first.length + this.arriving.length > 0 || (this.idle && this.pending.length > 0);
      if (!workshop.hasRoom(asked)) return;
      const batch: Wish[] = [];
      let scale = 0;
      for (let size = 0; size < (asked ? BATCH.asked : BATCH.maybe);) {
        // En Duelo solo hacen falta los jugadores.
        const wish = this.first.shift() ?? (this.resting ? undefined : this.arriving.shift() ?? this.pending.shift() ?? this.later.shift() ?? this.spare.shift());
        if (!wish) break;
        if (!wish.lacks() || this.ordered.has(wish.key)) continue;
        const own = wish.scale ?? this.scale;
        if (batch.length > 0 && own !== scale) {
          this.first.unshift(wish);
          break;
        }
        scale = own;
        this.ordered.add(wish.key);
        batch.push(wish);
        size += costOf(wish.pose);
      }
      if (batch.length === 0) return;
      workshop.order(null, scale, { what: 'poses', list: batch.map((w) => w.pose) }, (list) => {
        // Si mientras tanto hizo falta y se pintó aquí, vale ese: son iguales.
        list.forEach(({ sprite }, i) => {
          this.ordered.delete(batch[i].key);
          if (batch[i].lacks()) batch[i].keep(sprite);
        });
        this.order();
      });
    }
  }

  /** Sin otros hilos, prepara unas pocas posturas por cuadro. */
  private paintSome(): void {
    for (let i = 0; i < 4 && this.pending.length > 0; i++) this.make(this.pending.shift()!);
    if (this.pending.length > 0) return;
    const end = performance.now() + (this.arriving.length + this.later.length > 0 ? SLICE.asked : SLICE.maybe);
    if (!this.carryOn(end)) return;
    // Lo que ya está guardado no cuesta nada: se salta hasta dibujar algo nuevo.
    const { drawn } = this;
    for (let i = 0; i < MAX_SKIPPED && this.drawn === drawn && !this.partial; i++) {
      const wish = this.arriving.shift() ?? this.later.shift() ?? this.spare.shift();
      if (wish) this.make(wish);
    }
    this.carryOn(end);
  }

  /** Pinta uno aquí. Si es grande, lo empieza para irlo pintando por partes. */
  private make(wish: Wish): void {
    if (!wish.lacks()) return;
    this.drawn++;
    if (isBulky(wish.pose)) this.partial = { key: wish.key, wish, raster: rasterOf(wish.pose, this.scale) };
    else wish.keep(paintPose(wish.pose, this.scale));
  }

  /** Sigue con el dibujo grande que esté a medias. Devuelve false si todavía le falta. */
  private carryOn(end: number): boolean {
    if (!this.partial) return true;
    const { wish, raster } = this.partial;
    const sprite = raster.advance(end - performance.now());
    if (!sprite) return false;
    this.partial = null;
    if (wish.lacks()) wish.keep(sprite);
    return true;
  }

  private wishEnemy(pose: EnemyPose): Wish {
    const key = enemyKey(pose);
    return { pose, key: `enemy${key}`, lacks: () => !this.cache.has(key), keep: (sprite) => { this.cache.set(key, sprite); } };
  }

  private wishCrew(pose: CrewPose): Wish {
    const key = crewKey(pose);
    return { pose, key, lacks: () => !this.agents.has(key), keep: (sprite) => { this.keep(key, sprite); } };
  }

  /**
   * Alguien viene en camino: prepara sus dibujos poco a poco, para que al bajar no haya tirones. `seat` y `rope` son hacia
   * dónde mirará. `maybe`: todavía no lo han pedido, así que no hay prisa.
   */
  expect(squad: SquadId, person: number, seat: number, rope: number, maybe = false): void {
    const { spins } = LOOKS[squad];
    const list = maybe ? this.spare : this.arriving;
    const first = (pose: CrewPose): void => { list.push(this.wishCrew(pose)); };
    const last = (pose: CrewPose): void => { (maybe ? this.spare : this.later).push(this.wishCrew(pose)); };
    if (squad === 'heavy') {
      // Primero hacia donde mira al llegar; después, colgado hacia todos los lados y, por último, de pie.
      const turns = Array.from({ length: AGENT_TURNS }, (_, turn) => turn);
      for (const turn of [rope, ...turns]) for (let spin = 0; spin < spins; spin++) first({ of: 'hanging', person, turn, spin });
      for (const turn of turns) {
        for (let spin = 0; spin < spins; spin++) first({ of: 'upper', squad, person, turn, flash: false, spin });
        for (let frame = 0; frame <= WALK_FRAMES; frame++) first({ of: 'legs', squad, turn, frame });
        last({ of: 'upper', squad, person, turn, flash: true, spin: 0 });
      }
      return;
    }
    first({ of: 'passenger', squad, person, seated: true, turn: seat });
    first({ of: 'passenger', squad, person, seated: false, turn: rope });
    for (let turn = 0; turn < AGENT_TURNS; turn++) {
      first({ of: 'upper', squad, person, turn, flash: false, spin: 0 });
      last({ of: 'upper', squad, person, turn, flash: true, spin: 0 });
      for (let frame = 0; frame <= WALK_FRAMES; frame++) first({ of: 'legs', squad, turn, frame });
    }
  }

  enemy(e: Enemy, kind: Common): Sprite {
    const flash = e.flash > 0;
    if (e.casting > 0) {
      const k = 1 - e.casting / DEVIL.fireball.windup;
      return this.pose(kind, e.variant, e.dir, 2, Math.floor(clamp(k, 0, 0.99) * CAST_FRAMES), flash);
    }
    if (e.attacking) {
      const every = kind === 'zombie' ? ZOMBIE.attackEvery : DEVIL.attackEvery;
      const k = clamp(1 - e.attack / every, 0, 0.99);
      return this.pose(kind, e.variant, e.dir, 1, Math.floor(k * SWING_FRAMES), flash);
    }
    const cycle = (e.walk / STRIDE[kind]) % 1;
    return this.pose(kind, e.variant, e.dir, 0, Math.floor(cycle * WALK_FRAMES), flash);
  }

  fallen(kind: Common, variant: number, dir: number, age: number, burnt: boolean): Sprite {
    const k = clamp(age / 0.3, 0, 1);
    // Carbonizados se ven todos iguales: basta con dibujar uno.
    return this.pose(kind, burnt ? 0 : variant, dir, 3, Math.round(k * k * (FALL_FRAMES - 1)), false, burnt);
  }

  /** mode: 0 caminar, 1 golpear, 2 lanzar fuego, 3 caer. */
  private pose(kind: Common, variant: number, dir: number, mode: number, frame: number, flash: boolean, burnt = false): Sprite {
    const key = poseKey(kind, variant, dir, mode, frame, flash, burnt);
    let sprite = this.cache.get(key);
    if (!sprite) this.cache.set(key, (sprite = paintPose(enemyPose(kind, variant, dir, mode, frame, flash, burnt), this.scale)));
    return sprite;
  }

  // ───────────────────────────── Agentes ─────────────────────────────

  /**
   * Piernas de un agente. Puede haber muchos a la vez, así que se dibujan una vez por postura y en dos partes: como
   * las piernas son iguales en todo su equipo, hacen falta muchos menos dibujos.
   */
  legsOf(a: Agent): Sprite {
    return this.agentLegs(a.squad, a.aim, a.moving ? Math.floor(((a.walk / BODIES[a.squad].stride) % 1) * WALK_FRAMES) : WALK_FRAMES);
  }

  /** De la cintura para arriba. */
  upperOf(a: Agent): Sprite {
    return this.agentUpper(a.squad, a.person, a.aim, a.flash > 0, spinOf(a));
  }

  /** El Juggernaut colgado del cable, apuntando hacia cualquier lado. */
  hangingOf(a: Agent): Sprite {
    return this.hanging(a.person, a.aim, spinOf(a));
  }

  hanging(person: number, aim: number, spin: number): Sprite {
    return this.agentSprite({ of: 'hanging', person, turn: turnOf(aim, AGENT_TURNS), spin });
  }

  /** `frame` es el paso; el último es de pie. */
  private agentLegs(squad: SquadId, aim: number, frame: number): Sprite {
    return this.agentSprite({ of: 'legs', squad, turn: turnOf(aim, AGENT_TURNS), frame });
  }

  private agentUpper(squad: SquadId, person: number, aim: number, flash: boolean, spin = 0): Sprite {
    // Al recibir un golpe basta con una postura de los cañones: dura un instante.
    return this.agentSprite({ of: 'upper', squad, person, turn: turnOf(aim, AGENT_TURNS), flash, spin: flash ? 0 : spin });
  }

  /** Un agente que cae de espaldas. `k` va de 0, de pie, a 1, en el suelo. */
  fallenAgent(squad: SquadId, person: number, aim: number, k: number): Sprite {
    return this.agentSprite({ of: 'fallen', squad, person, turn: turnOf(aim, FALLEN_TURNS), frame: Math.round(k * (FALL_FRAMES - 1)) });
  }

  /** Un agente en el helicóptero o bajando por la cuerda, mirando hacia `turn` dieciseisavos de vuelta. */
  passenger(squad: SquadId, person: number, seated: boolean, turn: number): Sprite {
    return this.agentSprite({ of: 'passenger', squad, person, seated, turn });
  }

  private agentSprite(pose: CrewPose): Sprite {
    const key = crewKey(pose);
    const sprite = this.agents.get(key);
    if (sprite) {
      // Vuelve al final: el recién usado es el último en borrarse.
      this.agents.delete(key);
      this.agents.set(key, sprite);
      return sprite;
    }
    // Si estaba a medias, se termina.
    const { partial } = this;
    if (partial?.key !== key) return this.keep(key, paintPose(pose, this.scale));
    this.partial = null;
    return this.keep(key, partial.raster.finish());
  }

  private keep(key: string, sprite: Sprite): Sprite {
    this.drawn++;
    if (this.agents.size >= MAX_AGENT_SPRITES) this.agents.delete(this.agents.keys().next().value!);
    this.agents.set(key, sprite);
    return sprite;
  }

  // ───────────────────────────── Jugadores ─────────────────────────────

  /**
   * Un jugador en su postura de este momento. Se guardan como las de todos: dibujarlo en vivo eran cientos de trazos por cuadro, lo que
   * más le costaba a la tarjeta gráfica. Al estrenar un arma, otros hilos van haciendo las que se verán.
   */
  player(p: Player, time: number): Sprite {
    const { drinking } = p;
    const current = drinking?.id ?? p.arsenal.current;
    const pose: HeroPose = {
      of: 'hero', id: p.character, weapon: current, dir: p.dir, flash: p.flash > 0,
      step: p.moving && p.alive ? Math.round((p.walk / 40) * HERO_STEPS) % HERO_STEPS : -1, kick: drinking ? sipAt(1 - drinking.left / SODA.drink) : Math.round(p.recoil * HERO_KICKS),
      spin: current === 'minigun' ? Math.floor((((p.spin / SPIN_CYCLE) % 1) + 1) * HERO_SPINS) % HERO_SPINS : 0,
      flare: current === 'flamethrower' ? Math.floor(time * 18) % HERO_FLARES : 0,
      fall: p.alive ? 0 : Math.round(clamp(p.deadFor / 0.42, 0, 1) * HERO_FALLS),
    };
    this.rehearse(pose);
    const sprite = this.heroIn(pose) ?? this.nearly(p, pose) ?? this.keepHero(heroKey(pose), paintPose(pose, this.sharp));
    this.shown.set(p.index, { id: p.character, weapon: current, dir: p.dir, alive: p.alive, sprite });
    return sprite;
  }

  /** Alguien está frente a las botellas: adelanta cómo se le verá beber una, siempre hacia la cámara. */
  toast(id: CharacterId, weapon: SodaId): void {
    const name = `${id}${weapon}`;
    if (this.rehearsed.has(name) || !workshop.open) return;
    this.rehearsed.add(name);
    for (const flash of [false, true]) for (let kick = 0; kick <= HERO_KICKS; kick++) this.want(this.wishHero({ of: 'hero', id, weapon, dir: 2, step: -1, kick, spin: 0, flare: 0, fall: 0, flash }), true);
  }

  private heroIn(pose: HeroPose): Sprite | undefined {
    const key = heroKey(pose);
    const sprite = this.heroes.get(key);
    if (sprite) {
      // Vuelve al final: el recién usado es el último en borrarse.
      this.heroes.delete(key);
      this.heroes.set(key, sprite);
    }
    return sprite;
  }

  /** Falta esa postura: se encarga ya mismo y, el cuadro o dos que tarda, se ve la más parecida. Pintarla aquí detendría la partida. */
  private nearly(p: Player, pose: HeroPose): Sprite | undefined {
    if (!workshop.open) return undefined;
    this.first.unshift(this.wishHero(pose));
    this.order();
    const last = this.shown.get(p.index);
    const same = last && last.id === pose.id && last.weapon === pose.weapon && last.dir === pose.dir && last.alive === p.alive ? last.sprite : undefined;
    return this.heroIn({ ...pose, kick: 0, spin: 0, flare: 0, flash: false }) ?? same;
  }

  private wishHero(pose: HeroPose): Wish {
    const key = heroKey(pose);
    return { pose, key, lacks: () => !this.heroes.has(key), keep: (sprite) => { this.keepHero(key, sprite); }, scale: this.sharp };
  }

  private keepHero(key: string, sprite: Sprite): Sprite {
    if (this.heroes.size >= MAX_HERO_SPRITES) this.heroes.delete(this.heroes.keys().next().value!);
    this.heroes.set(key, sprite);
    return sprite;
  }

  /** La primera vez que alguien lleva un arma, encarga cómo se le ve quieto y caminando hacia todos lados, empezando por donde mira. */
  private rehearse({ id, weapon, dir }: HeroPose): void {
    if (isSoda(weapon)) return; // esas las adelanta `toast`
    const name = `${id}${weapon}`;
    if (this.rehearsed.has(name) || !workshop.open) return;
    this.rehearsed.add(name);
    const add = (turn: number, step: number, kick: number): void => {
      this.first.push(this.wishHero({ of: 'hero', id, weapon, dir: turn, step, kick, spin: 0, flare: 0, fall: 0, flash: false }));
    };
    for (const around of [0, 1, 7, 2, 6, 4, 3, 5]) {
      const turn = (dir + around) % 8;
      for (let step = 0; step < HERO_STEPS; step += 2) add(turn, step, 0);
      for (let kick = 0; kick <= HERO_KICKS; kick++) add(turn, -1, kick);
    }
    this.order();
  }
}

const heroKey = (p: HeroPose): string => `hero${p.id}${p.weapon}${p.dir}:${p.step}:${p.kick}:${p.spin}${p.flare}:${p.fall}${p.flash ? 'f' : ''}`;

const enemyPose = (kind: Common, variant: number, dir: number, mode: number, frame: number, flash = false, burnt = false): EnemyPose => ({ of: 'enemy', kind, variant, dir, mode, frame, flash, burnt });
const poseKey = (kind: Common, variant: number, dir: number, mode: number, frame: number, flash: boolean, burnt: boolean): number =>
  (kind === 'zombie' ? variant : 7) | (dir << 3) | (mode << 6) | (frame << 8) | (flash ? 1 << 12 : 0) | (burnt ? 1 << 13 : 0);
const enemyKey = (p: EnemyPose): number => poseKey(p.kind, p.variant, p.dir, p.mode, p.frame, p.flash, p.burnt);

/** Cómo se guarda cada dibujo de alguien del apoyo. */
function crewKey(p: CrewPose): string {
  switch (p.of) {
    case 'legs': return `${p.squad}legs${p.turn}:${p.frame}`;
    case 'upper': return `${p.squad}upper${p.person}:${p.turn}:${p.flash}:${p.spin}`;
    case 'hanging': return `heavyhanging${p.person}:${p.turn}:${p.spin}`;
    case 'fallen': return `${p.squad}fallen${p.person}:${p.turn}:${p.frame}`;
    case 'passenger': return `${p.squad}passenger${p.person}:${p.seated}:${p.turn}`;
  }
}

/** En cuál de sus posturas van los cañones de alguien. */
const spinOf = (a: Agent): number => Math.floor(((a.spin / SPIN_CYCLE) % 1) * LOOKS[a.squad].spins);

/** Un ángulo cualquiera, redondeado a una de `n` direcciones. */
const turnOf = (angle: number, n: number): number => ((Math.round((angle / TAU) * n) % n) + n) % n;
