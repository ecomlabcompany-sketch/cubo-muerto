/**
 * El preso gigante en movimiento: lo que cuelga de su cuerpo y cómo pasa de un gesto a otro. Sus cadenas y jirones se calculan de
 * antemano para cada movimiento, con peso y roce contra el suelo, y se guardan junto a la postura. Cada postura se pinta una vez por
 * dirección y luego se copia; de pintarlas se encarga otro hilo, para que la partida nunca se detenga. Cómo es por fuera está en
 * bozal.ts.
 */
import { CONVICT } from '../config/balance';
import { clamp, TAU, turnTo } from '../core/math';
import type { Sprite } from '../core/screen';
import type { Enemy } from '../entities/entities';
import type { Block, Vec } from './blocks';
import { BOZAL, portrait, type Pose, TURNS } from './bozal';
import type { DeepRaster } from './deep';
import { add, type Build, mingle, type Skeleton, skeleton, smooth, type Stance } from './rig';
import { easel } from './workshop';

/** Algo que cuelga: una cadena o un jirón de tela. */
export interface Dangler {
  /** De dónde cuelga. */
  from: (bones: Skeleton) => Vec;
  /** Cuántos tramos tiene y cuánto mide cada uno. */
  links: number;
  length: number;
  /** Lo que se frena en el aire en cada paso de cálculo: la tela, más; la cadena, menos. */
  drag?: number;
  /** Altura mínima a la que queda. */
  floor?: number;
  /** Hacia dónde tira, además de caer: para que un jirón no se meta dentro del cuerpo. */
  push?: Vec;
  /** Bolas del cuerpo en las que no puede entrar: el puño, la rodilla. */
  clear?: (bones: Skeleton) => readonly Ball[];
}

export interface Ball { at: Vec; radius: number }

/** Puntos de cada cosa que cuelga, desde donde nace hasta la punta. */
export type Hanging = readonly (readonly Vec[])[];

/** Todo lo que hace falta para dibujarlo. */
export interface ConvictLook {
  build: Build;
  dangling: readonly Dangler[];
  /** Las piezas del cuerpo. `wounds`: cuántas veces se le ha roto el uniforme, de 0 a 2. */
  body: (bones: Skeleton, wounds: number, hanging: Hanging) => Block[];
  /** Unidades que avanza en un ciclo completo de pasos, y su postura en cada momento del ciclo, de 0 a 1. */
  stride: number;
  walk: (phase: number) => Stance;
  /** Postura según los segundos que pasaron desde el golpe anterior: en 0 y en 1 los puños dan abajo. */
  strike: (t: number) => Stance;
  /** Cómo cae, en segundos desde que muere. */
  fall: (t: number) => Stance;
}

/** Una postura con sus huesos y con lo que cuelga ya en su lugar. */
interface Figure { stance: Stance; bones: Skeleton; hanging: Hanging }

const STEP = 1 / 120;
const GRAVITY = 420;
/** Veces que se repasan los eslabones en cada paso, para que todos queden a su largo. */
const PASSES = 8;

/**
 * Una cadena o un jirón que cae durante un movimiento. Sus puntos van en una sola lista de números, x, y, z uno tras otro: preparar
 * los tres movimientos son cientos de miles de cuentas.
 */
class Rope {
  private readonly now: Float64Array;
  private readonly before: Float64Array;

  constructor(private readonly d: Dangler, start: Vec) {
    const { links, length, floor = 0.8 } = d;
    this.now = new Float64Array((links + 1) * 3);
    for (let i = 0; i <= links; i++) this.now.set([start[0], start[1], Math.max(floor, start[2] - length * i)], i * 3);
    this.before = this.now.slice();
  }

  /** Avanza un paso. `ground` es a qué velocidad pasa el suelo por debajo de la figura. */
  step(anchor: Vec, ground: number, balls: readonly Ball[] = []): void {
    const { now: p, before: q } = this;
    const { length, drag = 0.02, floor = 0.8, push = [0, 0, 0] } = this.d;
    const slide = ground * STEP;
    p.set(anchor);
    for (let i = 3; i < p.length; i += 3) {
      const x = p[i];
      const y = p[i + 1];
      const z = p[i + 2];
      const nx = x + (x - q[i]) * (1 - drag) + push[0] * STEP * STEP;
      const ny = y + (y - q[i + 1]) * (1 - drag) + push[1] * STEP * STEP;
      const nz = z + (z - q[i + 2]) * (1 - drag) + (push[2] - GRAVITY) * STEP * STEP;
      if (nz > floor) {
        p[i] = nx;
        p[i + 1] = ny;
        p[i + 2] = nz;
        q[i] = x;
        q[i + 1] = y;
        q[i + 2] = z;
      } else {
        // En el suelo casi no resbala: se queda atrás mientras la figura avanza.
        p[i] = q[i] = x + (nx - x) * 0.3;
        p[i + 1] = y - slide * 0.85 + (ny - y) * 0.12;
        q[i + 1] = p[i + 1] + slide * 0.6;
        p[i + 2] = q[i + 2] = floor;
      }
    }
    for (let pass = 0; pass < PASSES; pass++) {
      for (let i = 3; i < p.length; i += 3) {
        const dx = p[i] - p[i - 3];
        const dy = p[i + 1] - p[i - 2];
        const dz = p[i + 2] - p[i - 1];
        const gap = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const fix = (gap - length) / gap;
        // El primero no se mueve: va sujeto al cuerpo.
        const share = i === 3 ? 0 : 0.5;
        p[i - 3] += dx * fix * share;
        p[i - 2] += dy * fix * share;
        p[i - 1] += dz * fix * share;
        p[i] -= dx * fix * (1 - share);
        p[i + 1] -= dy * fix * (1 - share);
        p[i + 2] -= dz * fix * (1 - share);
        for (const { at, radius } of balls) {
          const ax = p[i] - at[0];
          const ay = p[i + 1] - at[1];
          const az = p[i + 2] - at[2];
          const away = Math.sqrt(ax * ax + ay * ay + az * az) || 1e-6;
          if (away >= radius) continue;
          p[i] = at[0] + (ax * radius) / away;
          p[i + 1] = at[1] + (ay * radius) / away;
          p[i + 2] = at[2] + (az * radius) / away;
        }
        if (p[i + 2] < floor) p[i + 2] = floor;
      }
    }
  }

  /** Sus puntos, corridos lo justo para que nazca exactamente de ese lugar. */
  from(at: Vec): Vec[] {
    const { now: p } = this;
    return Array.from({ length: p.length / 3 }, (_, i): Vec => [p[i * 3] + at[0] - p[0], p[i * 3 + 1] + at[1] - p[1], p[i * 3 + 2] + at[2] - p[2]]);
  }
}

/** Pasos de cálculo de las cadenas entre una pausa posible y la siguiente. */
const REST = 6;

/** Prepara las posturas de un movimiento con lo que cuelga ya en su lugar. Cada `yield` es un buen momento para dejarlo a medias. */
function* rehearse(
  { build, dangling }: ConvictLook, pose: (t: number) => Stance, moments: readonly number[], length: number, options: { loop: boolean; ground?: number },
): Generator<void, Figure[]> {
  const { loop, ground = 0 } = options;
  const ticks = Math.max(1, Math.round(length / STEP));
  // De dónde cuelga cada cosa en cada instante: en los movimientos que se repiten sirve para todas las vueltas.
  const anchors: { at: Vec; balls?: readonly Ball[] }[][] = [];
  for (let i = 0; i <= ticks; i++) {
    const bones = skeleton(build, pose((i / ticks) * length));
    anchors.push(dangling.map((d) => ({ at: d.from(bones), balls: d.clear?.(bones) })));
    yield;
  }
  const ropes = dangling.map((d, k) => new Rope(d, anchors[0][k].at));
  const advance = (i: number): void => ropes.forEach((r, k) => r.step(anchors[i][k].at, ground, anchors[i][k].balls));
  // Antes de empezar se dejan asentar: unas vueltas completas, o un rato quieto.
  for (let i = 0; i < (loop ? ticks * 4 : 90); i++) {
    advance(loop ? (i % ticks) + 1 : 0);
    if (i % REST === 0) yield;
  }
  const out: Figure[] = [];
  let tick = 0;
  for (const moment of moments) {
    const to = Math.min(ticks, Math.round(moment / STEP));
    while (tick < to) advance(++tick);
    const stance = pose(moment);
    const bones = skeleton(build, stance);
    // El cálculo va a pasos fijos, y la postura es la del momento exacto.
    out.push({ stance, bones, hanging: ropes.map((r, k) => r.from(dangling[k].from(bones))) });
    yield;
  }
  return out;
}

// ───────────────────────────── En la partida ─────────────────────────────

const WALK_FRAMES = 28;
/** Lo que tarda en pasar de un movimiento a otro. */
const BLEND = 0.17;
/** Cuadros por segundo mientras cambia de movimiento. */
const BLEND_RATE = 36;
/** Dibujos que se guardan a la vez; al llenarse se borra el que lleva más tiempo sin usarse. */
const MAX_SPRITES = 520;
/**
 * Milisegundos que se trabaja en cada cuadro, como mucho, cuando no hay otro hilo que pinte: si algún preso lo necesita ya, y si
 * solo se adelanta. Una postura cuesta más que eso, así que se hace en varios cuadros; mientras tanto se ve la anterior.
 */
const SLICE = { busy: 5, idle: 2 };
/** Posturas que se adelantan del movimiento que lleva cada uno. */
const AHEAD = 7;
/** Segundos que se queda en el suelo antes de deshacerse, contados desde que muere. */
export const CONVICT_LIFE = 2.5;

/** Momentos que se dibujan de un movimiento: más seguidos donde va más rápido. */
function moments(length: number, parts: readonly (readonly [from: number, to: number, perSecond: number])[]): number[] {
  const out: number[] = [];
  for (const [from, to, rate] of parts) {
    const n = Math.max(1, Math.round((to - from) * rate));
    for (let i = 0; i < n; i++) out.push(from + ((to - from) * i) / n);
  }
  return out.filter((t) => t < length);
}
const STRIKE_TIMES = moments(1, [[0, 0.14, 50], [0.14, 0.45, 26], [0.45, 0.78, 30], [0.78, 0.88, 16], [0.88, 1, 60]]);
const FALL_TIMES = [...moments(1.45, [[0, 0.62, 32], [0.62, 0.92, 20], [0.92, 1.3, 44], [1.3, 1.45, 20]]), 1.45];

type Act = 'walk' | 'strike' | 'fall';
type Clips = Record<Act, readonly Figure[]>;

/** Los tres movimientos, uno tras otro. */
function* rehearseAll(look: ConvictLook): Generator<void, Clips> {
  const pace = look.stride / CONVICT.speed;
  return {
    walk: yield* rehearse(look, (t) => look.walk(t / pace), Array.from({ length: WALK_FRAMES }, (_, i) => (i / WALK_FRAMES) * pace), pace, { loop: true, ground: CONVICT.speed }),
    strike: yield* rehearse(look, look.strike, STRIKE_TIMES, 1, { loop: true }),
    fall: yield* rehearse(look, look.fall, FALL_TIMES, 1.45, { loop: false }),
  };
}
const rehearsal = rehearseAll(BOZAL);
/** Los tres movimientos, cuando ya están. Son siempre los mismos: se preparan una vez y sirven para todas las partidas. */
let clips: Clips | null = null;

/** Sigue preparándolos hasta que llegue esa hora. */
function prepare(until: number): Clips | null {
  while (!clips && performance.now() < until) {
    const { done, value } = rehearsal.next();
    if (done) clips = value;
  }
  return clips;
}

/** Los adelanta un poco en cada cuadro de los menús: así ya están listos cuando empieza la primera partida. */
export const rehearseAhead = (): void => { prepare(performance.now() + SLICE.busy); };

/** El cuadro que toca en un momento: el último que ya empezó. */
function frameAt(times: readonly number[], t: number): number {
  let i = times.length - 1;
  while (i > 0 && times[i] > t) i--;
  return i;
}

/** Lo que hace un preso ahora mismo en pantalla. La partida no sabe nada de esto. */
interface Motion {
  act: Act;
  frame: number;
  /** Postura de la que viene, y segundos que lleva dejándola atrás. */
  from: Figure | null;
  since: number;
  /** Número propio de cada cambio de movimiento: sus posturas intermedias no se repiten en otro. */
  serial: number;
  /** La postura que toca en este cuadro y el nombre con que se guarda su dibujo. */
  shown: Figure;
  key: string;
  /** El último dibujo suyo que se vio, y las posturas que debieron verse después y aún no llegan, en orden. */
  last: Sprite | null;
  readonly late: Set<string>;
  turn: number;
  wounds: number;
  /** Murió quemado: cae negro. */
  burnt: boolean;
  /** Último cuadro en que se le vio. */
  seen: number;
}

/** Una postura que falta pintar y el nombre con que se guarda. */
interface Request { key: string; pose: Pose }

/** Los dibujos que se están usando. Al cambiar el tamaño de la ventana se rehacen, y los de antes ya no encargan nada. */
let current: Convicts | null = null;

/** Qué postura lleva cada preso gigante, y sus dibujos, que se conservan de una partida a otra. */
export class Convicts {
  private readonly cache = new Map<string, Sprite>();
  private readonly motions = new Map<number, Motion>();
  private tick = 0;
  private serial = 0;
  /** Las que ya se encargaron al otro hilo y no han llegado. */
  private readonly ordered = new Set<string>();
  /** Sin otro hilo, la que se está pintando aquí, a medias. */
  private job: { key: string; raster: DeepRaster } | null = null;
  /** Los que se ven ahora, y si además hay que adelantar el caminado. */
  private active: readonly Motion[] = [];
  private spare = false;

  constructor(private readonly scale: number) {}

  /** Empieza otra partida: los de la anterior ya no están. */
  forget(): void {
    this.motions.clear();
    this.active = [];
  }

  /** Avanza lo que se ve de cada preso. `wounds` es cuánto se le nota el daño. */
  update(dt: number, enemies: readonly Enemy[], count: number, wounds: (e: Enemy) => number): void {
    this.tick++;
    if (!clips) return;
    for (let i = 0; i < count; i++) if (enemies[i].kind === 'convict' && !enemies[i].dead) this.follow(clips, enemies[i], dt, wounds(enemies[i]));
    for (const [id, m] of this.motions) if (m.seen < this.tick - 240) this.motions.delete(id);
  }

  /** Lo que está haciendo según la partida: a qué movimiento y a qué cuadro corresponde. */
  private wanted(e: Enemy): readonly [Act, number] {
    const { attackEvery, recover } = CONVICT;
    if (e.attacking) return ['strike', frameAt(STRIKE_TIMES, clamp(attackEvery - e.attack, 0, 0.9999))];
    if (e.rest > attackEvery - recover) return ['strike', frameAt(STRIKE_TIMES, attackEvery - e.rest)];
    return ['walk', Math.floor((((e.walk / BOZAL.stride) % 1) + 1) * WALK_FRAMES) % WALK_FRAMES];
  }

  private fresh(moves: Clips, act: Act, frame: number, turn: number, wounds: number): Motion {
    return { act, frame, from: null, since: 0, serial: 0, shown: moves[act][frame], key: '', last: null, late: new Set(), turn, wounds, burnt: false, seen: 0 };
  }

  private follow(moves: Clips, e: Enemy, dt: number, wounds: number): void {
    const [act, frame] = this.wanted(e);
    let m = this.motions.get(e.id);
    if (!m) {
      m = this.fresh(moves, act, frame, Math.round((e.turn / TAU) * TURNS), wounds);
      this.motions.set(e.id, m);
    }
    m.seen = this.tick;
    m.wounds = wounds;
    // Con un poco de terquedad, para no temblar entre dos direcciones vecinas.
    const off = turnTo((m.turn / TURNS) * TAU, e.turn) / (TAU / TURNS);
    if (Math.abs(off) > 0.62) m.turn = Math.round((e.turn / TAU) * TURNS);
    this.play(moves, m, act, frame, dt);
  }

  /** Lleva a alguien a un cuadro de un movimiento, dejando atrás poco a poco el que tenía. */
  private play(moves: Clips, m: Motion, act: Act, frame: number, dt: number): void {
    if (act !== m.act) {
      m.from = m.shown;
      m.serial = ++this.serial;
      m.since = 0;
      m.act = act;
    }
    m.frame = frame;
    const target = moves[act][frame];
    const turn = ((m.turn % TURNS) + TURNS) % TURNS;
    if (m.from) {
      m.since += dt;
      const step = Math.floor(m.since * BLEND_RATE);
      const k = step / (BLEND * BLEND_RATE);
      if (k < 1) {
        const key = `${act}${frame}<${m.serial}.${step}:${turn}:${m.wounds}${m.burnt ? 'q' : ''}`;
        if (key !== m.key) m.shown = this.between(m.from, target, smooth(k));
        m.key = key;
        return;
      }
      m.from = null;
    }
    m.shown = target;
    m.key = this.keyOf(m, act, frame);
  }

  private between(a: Figure, b: Figure, k: number): Figure {
    const stance = mingle(a.stance, b.stance, k);
    const bones = skeleton(BOZAL.build, stance);
    const hanging = a.hanging.map((points, i) => {
      const at = BOZAL.dangling[i].from(bones);
      return points.map((p, j) => add(at, mingle(add(p, points[0], -1), add(b.hanging[i][j], b.hanging[i][0], -1), k)));
    });
    return { stance, bones, hanging };
  }

  /** El dibujo de un preso en pie, o null en los pocos cuadros en que todavía se pinta su primera postura. */
  sprite(e: Enemy): Sprite | null {
    const m = this.motions.get(e.id);
    return m ? this.latest(m) : null;
  }

  /** El dibujo de su postura o, si todavía se está pintando, el último que tuvo. */
  private latest(m: Motion): Sprite | null {
    const ready = this.cache.get(m.key);
    if (ready) {
      // Vuelve al final: el recién usado es el último en borrarse.
      this.cache.delete(m.key);
      this.cache.set(m.key, ready);
      m.last = ready;
      m.late.clear();
    } else m.late.add(m.key);
    return m.last;
  }

  /** Se llama una vez por cuadro: pide lo que falte pintar. Con `spare` se adelanta también el caminado completo. */
  work(spare: boolean): void {
    current = this;
    const moves = prepare(performance.now() + SLICE.busy);
    this.active = [...this.motions.values()].filter((m) => m.seen >= this.tick - 1);
    this.spare = spare;
    if (!moves || (this.active.length === 0 && !spare)) return;
    if (easel.open) this.order(moves);
    else this.paint(moves);
  }

  /** Mantiene ocupado al otro hilo: cada vez que entrega un dibujo recibe otro encargo. */
  private order(moves: Clips): void {
    while (easel.hasRoom(true)) {
      const next = this.next(moves);
      if (!next) return;
      const { key, pose } = next;
      this.ordered.add(key);
      easel.order(null, this.scale, { what: 'convict', pose }, ([{ sprite }]) => {
        this.ordered.delete(key);
        this.keep(key, sprite);
        if (current === this) this.order(moves);
      });
    }
  }

  /** Sin otro hilo: pinta aquí un rato, por partes. */
  private paint(moves: Clips): void {
    this.ordered.clear(); // si lo había y se cerró, lo encargado ya no llega
    const until = performance.now() + (this.active.length > 0 ? SLICE.busy : SLICE.idle);
    while (performance.now() < until) {
      if (!this.job) {
        const next = this.next(moves);
        if (!next) return;
        this.job = { key: next.key, raster: portrait(next.pose, this.scale) };
      }
      const sprite = this.job.raster.advance(until);
      if (!sprite) return;
      this.keep(this.job.key, sprite);
      this.job = null;
    }
  }

  private keep(key: string, sprite: Sprite): void {
    if (this.cache.size >= MAX_SPRITES) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, sprite);
    for (const m of this.active) {
      if (!m.late.has(key)) continue;
      // Llega tarde, pero es lo más reciente que hay de él: se ve con un poco de retraso en vez de quedarse quieto.
      m.last = sprite;
      for (const old of m.late) {
        m.late.delete(old);
        if (old === key) break;
      }
    }
  }

  /** Lo más urgente que falta: lo que ya se debería ver, después lo que viene y al final el resto del caminado. */
  private next(moves: Clips): Request | null {
    const lacks = (key: string): boolean => !this.cache.has(key) && !this.ordered.has(key);
    const request = (key: string, { bones, hanging }: Figure, { turn, wounds, burnt }: Motion): Request => ({ key, pose: { bones, hanging, turn, wounds, burnt } });
    for (const m of this.active) if (lacks(m.key)) return request(m.key, m.shown, m);
    // Lo que viene, repartido: primero el siguiente cuadro de cada uno, luego el que le sigue.
    for (let i = 1; i <= AHEAD; i++) {
      for (const m of this.active) {
        const figures = moves[m.act];
        if (m.act === 'fall' && m.frame + i >= figures.length) continue;
        const frame = (m.frame + i) % figures.length;
        const key = this.keyOf(m, m.act, frame);
        if (lacks(key)) return request(key, figures[frame], m);
      }
    }
    // Las de caminar sin heridas se preparan antes de que entre el primero.
    while (this.spare && this.waiting > 0) {
      const i = --this.waiting;
      const m = this.fresh(moves, 'walk', Math.floor(i / TURNS), i % TURNS, 0);
      const key = this.keyOf(m, 'walk', m.frame);
      if (lacks(key)) return request(key, m.shown, m);
    }
    return null;
  }
  /** Cuántas de esas faltan por mirar. */
  private waiting = WALK_FRAMES * TURNS;

  private keyOf({ turn, wounds, burnt }: Motion, act: Act, frame: number): string {
    return `${act}${frame}:${((turn % TURNS) + TURNS) % TURNS}:${wounds}${burnt ? 'q' : ''}`;
  }

  /** El dibujo de uno que cae. `id` es el que tenía en vida: así sigue desde la postura en que murió. */
  fallen(id: number, turn: number, age: number, burnt: boolean): Sprite | null {
    if (!clips) return null;
    let m = this.motions.get(id);
    if (!m) {
      m = this.fresh(clips, 'fall', 0, Math.round((turn / TAU) * TURNS), 2);
      this.motions.set(id, m);
    }
    m.seen = this.tick;
    m.wounds = 2;
    m.burnt = burnt;
    this.play(clips, m, 'fall', frameAt(FALL_TIMES, age), Math.max(0, age - m.since));
    return this.latest(m);
  }

  /** Cuánto hay que bajar en pantalla para que los puños queden encima de quien golpean. */
  overlap(e: Enemy): number {
    const t = e.attacking ? CONVICT.attackEvery - e.attack : e.rest > 0 ? CONVICT.attackEvery - e.rest : 0.5;
    return t > 0.94 || t < 0.09 ? Math.max(0, Math.sin(e.turn)) * 42 : 0;
  }

}
