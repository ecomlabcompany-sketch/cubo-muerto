/** Lo que se ve del apoyo: la señal de humo, el viento del rotor, el helicóptero, sus cuerdas y quienes bajan o caen. */
import { BODIES, DT, SUPPORT } from '../config/balance';
import type { SquadId } from '../config/types';
import { clamp, lerp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import type { Sprite } from '../core/screen';
import type { Agent, Airlift } from '../entities/entities';
import type { GameEvent } from '../entities/events';
import type { World } from '../modes/world';
import { facingOf, loweredBy, ROPES, slideOf, TIMES } from '../weapons/airlift';
import type { Actors } from './actors';
import { LIFT } from './blocks';
import { type Craft, drawRotors, drawRotorShadow, type Flight, flightAt, inFlight, PIVOT, placeOn, planRoute, washOf } from './helicopter';
import type { View } from './ground';
import { type HullPose, paintPose, rasterOf, TILT_STEP } from './poses';
import type { Props } from './props';
import { type Raster, SLICE } from './raster';
import { RING } from './juggernaut';
import { BEACON_HEIGHT, SIGNAL, SignalSmoke, WHITE_SHADOW } from './smoke';
import { dot } from './soft';
import { LOOKS } from './squads';
import { workshop } from './workshop';

/** Agente que baja por su cuerda. */
export interface Rider {
  lift: Airlift;
  /** Qué cuerda usa. */
  rope: number;
  x: number;
  y: number;
  z: number;
  /** El Juggernaut, que ya apunta y dispara mientras baja. */
  agent: Agent | null;
}

/** Agente caído: se queda un momento en el suelo y se desvanece. */
export interface Fallen { squad: SquadId; person: number; x: number; y: number; aim: number; age: number }

interface Speck { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string }

export const FALLEN_LIFE = 2.6;
/** Por debajo de esta altura los muros pueden tapar a quien baja: se ordena con las demás figuras. */
const WALL_TOP = 48;
/** Hasta dónde se siente el viento del rotor. */
const WASH_RADIUS = 175;
const DUST = ['#dcb385', '#c7d8cf', '#8fb3a6'];
/** Lo que se ve de un helicóptero que tapa a un jugador. */
const FADED = 0.4;
/** Tramo de cable con el que llega colgado el Juggernaut. */
const SLACK = 2;
/** Segundos que tarda en recogerse el cable cuando ya lo soltó. */
const REEL = 0.55;
/** Cuadros entre un fuselaje preparado de antemano y el siguiente. */
const WARM_EVERY = 5;

const craftOf = (lift: Pick<Airlift, 'squad'>): Craft => LOOKS[lift.squad].craft;

const hullKey = ({ squad, side, pitch, roll }: Tilt): string => `${squad}${side}:${pitch}:${roll}`;

const shadeKey = ({ squad, side }: Pick<Airlift, 'squad' | 'side'>): string => `shadow${squad}${side}`;

/** Copia un dibujo de forma que su punto de apoyo quede en (x, y). */
export type Blit = (s: Sprite, x: number, y: number) => void;

/** Un fuselaje: de quién, hacia qué lado vuela y sus pasos de inclinación. */
type Tilt = Omit<HullPose, 'of'>;

export class Support {
  readonly fallen: Fallen[] = [];
  private readonly smoke: Readonly<Record<SquadId, SignalSmoke>> = {
    fbi: new SignalSmoke(SIGNAL.fbi), army: new SignalSmoke(SIGNAL.army), heavy: new SignalSmoke(SIGNAL.heavy, WHITE_SHADOW),
  };
  private readonly rng = new Rng(77);
  private specks: Speck[] = [];
  private waves: { x: number; y: number; age: number }[] = [];
  private waveIn = 0;
  /** Cuánto se ve cada helicóptero. */
  private readonly opacity = new WeakMap<Airlift, number>();
  private readonly hulls = new Map<string, Sprite>();
  /** Fuselajes que harán falta cuando llegue el que ya se pidió, y los que solo se preparan por si acaso. */
  private readonly ahead: Tilt[] = [];
  private readonly spare: Tilt[] = [];
  /** Los que ya se encargaron a otro hilo por si acaso. */
  private readonly asked: Tilt[] = [];
  /** El del Cóndor que está a medio pintar: avanza un poco en cada cuadro. */
  private partial: { key: string; raster: Raster } | null = null;
  /** Cuáles ya se prepararon, y hacia qué lado. */
  private readonly ready = new Set<string>();
  private actors: Actors | null = null;
  private frame = 0;
  /** Ya empezó a preparar los dibujos del Juggernaut, por si lo piden. */
  private stocked = false;
  private scale = 1;

  constructor(private readonly world: World) {}

  consume(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'signal') {
        this.smoke[e.squad].burst(e.x, e.y, 6);
        this.world.airlifts.filter((l) => l.x === e.x && l.y === e.y).forEach((l) => this.prepare(l));
      } else if (e.type === 'agentLanded') this.kickUp(e.x, e.y, e.squad === 'heavy' ? 20 : 9);
      else if (e.type === 'agentStep') this.kickUp(e.x, e.y, 4);
      else if (e.type === 'agentDied') this.fallen.push({ squad: e.squad, person: e.person, x: e.x, y: e.y, aim: e.aim, age: 0 });
    }
  }

  /** Con cada tamaño de pantalla cambian los dibujos guardados. */
  use(actors: Actors, scale: number): void {
    this.actors = actors;
    this.scale = Math.min(scale, 3);
    this.hulls.clear();
    this.ready.clear();
    this.ahead.length = this.spare.length = this.asked.length = 0;
    this.partial = null;
    this.stocked = false;
  }

  /** Con lo que se está viendo, decide desde dónde entran y hasta dónde se van los helicópteros. */
  watch(views: readonly View[]): void {
    for (const lift of this.world.airlifts) planRoute(lift, views);
  }

  /** Mientras la granada echa humo, deja listos los dibujos de quienes vienen y del helicóptero en cada inclinación. */
  private prepare(lift: Airlift, maybe = false): void {
    const { squad, side } = lift;
    lift.people.forEach((person, i) => this.actors?.expect(squad, person, seatTurn(lift, i), ropeTurn(lift, i), maybe));
    const list = maybe ? this.spare : this.ahead;
    if (this.ready.has(`${squad}${side}`)) {
      // Lo que faltaba preparar por si acaso ya hace falta de verdad.
      for (const t of this.asked) if (t.squad === squad && t.side === side && !this.hulls.has(hullKey(t))) list.push(t);
      for (let i = 0; i < this.spare.length; i++) if (this.spare[i].squad === squad && this.spare[i].side === side) list.push(...this.spare.splice(i--, 1));
      return;
    }
    this.ready.add(`${squad}${side}`);
    // Hasta la inclinación que solo dura un instante: el del Cóndor es muy caro para hacerlo a última hora.
    const every = squad === 'heavy' ? DT / 4 : DT * 2;
    for (let t = 0; t < TIMES[squad].gone; t += every) {
      const { pitch, roll } = flightAt(lift, t);
      const step = { squad, side, pitch: Math.round(pitch / TILT_STEP), roll: Math.round(roll / TILT_STEP) };
      if (!list.some((o) => o.squad === squad && o.side === side && o.pitch === step.pitch && o.roll === step.roll)) list.push(step);
    }
  }

  /** El Juggernaut es lo que más cuesta dibujar: se prepara de a poco desde que se gana o se compra su granada, sin esperar a que lo pidan. */
  private stock(): void {
    const { economy, players, unlocks } = this.world;
    if (this.stocked || !(economy ? players.some((p) => p.arsenal.ammo.juggernaut > 0) : unlocks.weapons.has('juggernaut'))) return;
    this.stocked = true;
    for (const side of [1, -1] as const) this.prepare({ squad: 'heavy', side, x: 0, y: 0, people: [0] } as unknown as Airlift, true);
  }

  /** Pide a los otros hilos los fuselajes que faltan. Se hacen junto con los dibujos de quienes vienen. */
  private order(): void {
    const { scale, actors } = this;
    for (const list of [this.ahead, this.spare]) {
      for (const tilt of list.splice(0)) {
        const key = hullKey(tilt);
        if (list === this.spare) this.asked.push(tilt);
        actors!.want({ pose: { of: 'hull', ...tilt }, key, lacks: () => this.scale === scale && !this.hulls.has(key), keep: (s) => { this.hulls.set(key, s); } }, list === this.ahead);
        const shade = shadeKey(tilt);
        actors!.want({ pose: { of: 'shade', squad: tilt.squad, side: tilt.side }, key: shade, lacks: () => this.scale === scale && !this.hulls.has(shade), keep: (s) => { this.hulls.set(shade, s); } }, list === this.ahead);
      }
    }
  }

  /** Prepara un fuselaje de los que faltan, sin apurar ningún cuadro. */
  warmUp(): void {
    this.stock();
    if (workshop.open) {
      this.order();
      return;
    }
    if (this.ahead[0] && this.ahead[0].squad !== 'heavy') {
      if (++this.frame % WARM_EVERY === 0) this.hull(this.ahead.shift()!);
      return;
    }
    if (!this.partial) {
      const next = this.ahead.shift() ?? this.spare.shift();
      if (!next || this.hulls.has(hullKey(next))) return;
      this.partial = { key: hullKey(next), raster: this.paintHull(next) };
    }
    const sprite = this.partial.raster.advance(this.ahead.length > 0 ? SLICE.asked : SLICE.maybe);
    if (!sprite) return;
    this.hulls.set(this.partial.key, sprite);
    this.partial = null;
  }

  // ───────────────────────────── Avance ─────────────────────────────

  update(dt: number): void {
    const { airlifts } = this.world;
    for (let i = this.fallen.length - 1; i >= 0; i--) if ((this.fallen[i].age += dt) >= FALLEN_LIFE) this.fallen.splice(i, 1);
    // Con muchas señales a la vez, cada una echa menos: el total siempre alcanza para todas.
    const share = 1 / Math.max(1, airlifts.length / 4);
    for (const lift of airlifts) {
      const strength = Math.min(1, lift.age * 2) * clamp((TIMES[lift.squad].leave + 2 - lift.flight) / 2.4, 0, 1);
      const { x, y } = mouthOf(lift);
      const wash = washOf(lift);
      // Con el Juggernaut bajando, la granada ya cumplió: echa menos humo para que se le vea.
      const thin = lift.squad === 'heavy' ? 1 - wash * 0.72 : 1;
      if (strength > 0) this.smoke[lift.squad].feed(x, y, 4, strength * share * thin, dt, 1 - wash);
      const seen = this.opacity.get(lift) ?? 1;
      this.opacity.set(lift, seen + ((this.covers(lift) ? FADED : 1) - seen) * Math.min(1, dt * 9));
    }
    this.blow(dt);
  }

  /** El viento abre el humo y levanta polvo en círculos. */
  private blow(dt: number): void {
    const { rng } = this;
    const active = this.world.airlifts.filter((l) => washOf(l) > 0);
    const washes = active.map((l) => ({ ...mouthOf(l), power: washOf(l), radius: WASH_RADIUS }));
    for (const smoke of Object.values(this.smoke)) smoke.update(dt, washes);
    this.waveIn -= dt;
    const ripple = this.waveIn <= 0;
    if (ripple) this.waveIn = 0.25;
    for (const lift of active) {
      const power = washOf(lift);
      if (power < 0.15) continue;
      if (ripple) this.waves.push({ x: lift.x, y: lift.y, age: 0 });
      for (let i = 0; i < 2; i++) {
        if (!rng.chance(power * dt * 48)) continue;
        const a = rng.next() * TAU;
        const r = rng.range(16, 70);
        this.dust(lift.x + Math.cos(a) * r, lift.y + Math.sin(a) * r, a, rng.range(110, 230) * power, 0.4);
      }
    }
    const drag = Math.exp(-1.5 * dt);
    for (const s of this.specks) {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= drag;
      s.vy *= drag;
    }
    this.specks = this.specks.filter((s) => s.age < s.life);
    for (const v of this.waves) v.age += dt;
    this.waves = this.waves.filter((v) => v.age < 0.8);
  }

  private dust(x: number, y: number, a: number, speed: number, swirl: number): void {
    const { rng } = this;
    this.specks.push({
      x, y, vx: (Math.cos(a) - Math.sin(a) * swirl) * speed, vy: (Math.sin(a) + Math.cos(a) * swirl) * speed,
      age: 0, life: rng.range(0.4, 0.9), size: rng.range(1.2, 3.2), color: rng.pick(DUST),
    });
  }

  /** Polvo que levantan las botas al tocar el suelo. */
  private kickUp(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) this.dust(x, y + 3, (i / n) * TAU + this.rng.range(-0.2, 0.2), this.rng.range(40, n > 9 ? 150 : 95), 0);
  }

  /** ¿Tapa el helicóptero a algún jugador? */
  private covers(lift: Airlift): boolean {
    if (!inFlight(lift)) return false;
    const f = flightAt(lift, lift.flight);
    const y = f.y - f.height * LIFT;
    const { nose, tail, up, down } = craftOf(lift).reach;
    const [back, front] = lift.side > 0 ? [tail, nose] : [nose, tail];
    return this.world.players.some((p) => p.alive && p.x > f.x - back - 8 && p.x < f.x + front + 8 && p.y > y - up && p.y - 34 < y + down);
  }

  // ───────────────────────────── Al ras del suelo ─────────────────────────────

  /** Viento, granada gastada, y las sombras de quienes bajan y del helicóptero: es lo primero que se ve de él. */
  drawLow(ctx: CanvasRenderingContext2D, props: Props, blit: Blit, alpha: number): void {
    const { airlifts } = this.world;
    if (airlifts.length === 0 && this.specks.length === 0) return;
    ctx.strokeStyle = '#eaf3ee';
    for (const v of this.waves) {
      const k = v.age / 0.8;
      ctx.globalAlpha = 0.2 * (1 - k);
      ctx.lineWidth = 2.4 * (1 - k) + 0.4;
      ctx.beginPath();
      ctx.arc(v.x, v.y, 26 + 150 * Math.sqrt(k), 0, TAU);
      ctx.stroke();
    }
    for (const s of this.specks) {
      ctx.globalAlpha = 0.75 * (1 - s.age / s.life);
      ctx.fillStyle = s.color;
      dot(ctx, s.x, s.y, s.size * 0.58);
    }
    for (const lift of airlifts) {
      const { leave, gone } = TIMES[lift.squad];
      const left = clamp((gone + 1.5 - lift.flight) / 0.6, 0, 1);
      ctx.globalAlpha = left * clamp((leave + 3 - lift.flight) / 2, 0, 1) * Math.min(1, lift.age * 3);
      blit(props.glow(`${SIGNAL[lift.squad]}5c`, 58), lift.x, lift.y);
      ctx.globalAlpha = left;
      blit(props.shadow(6), lift.x - 2, lift.y + 2);
      blit(props.beacon(lift.squad, lift.heading, 'resting'), lift.x, lift.y);
    }
    for (const r of this.riders(alpha)) {
      const { x, y } = r.lift.spots[r.rope];
      ctx.globalAlpha = clamp(slideOf(r.lift, r.rope), 0, 1);
      const size = BODIES[r.lift.squad].radius + 3;
      blit(props.shadow(size), x - size * 0.42, y + size * 0.3);
    }
    ctx.globalAlpha = 1;
    for (const lift of airlifts) if (inFlight(lift)) this.drawShadow(ctx, lift, blit, alpha);
  }

  private drawShadow(ctx: CanvasRenderingContext2D, lift: Airlift, blit: Blit, alpha: number): void {
    const t = timeOf(lift, alpha);
    const f = flightAt(lift, t);
    const x = f.x - f.height * 0.2;
    const y = f.y + f.height * 0.14;
    drawRotorShadow(ctx, craftOf(lift), lift, x, y, t);
    ctx.globalAlpha = 0.3;
    blit(this.silhouette(lift), x, y);
    ctx.globalAlpha = 1;
  }

  /** Silueta maciza del fuselaje en el suelo: se copia con transparencia. Desde el aire se alarga poco, para que se lea. */
  private silhouette(lift: Airlift): Sprite {
    const key = shadeKey(lift);
    let s = this.hulls.get(key);
    if (!s) this.hulls.set(key, (s = paintPose({ of: 'shade', squad: lift.squad, side: lift.side }, this.scale)));
    return s;
  }

  /** Fuselaje visto con cierta inclinación, en pasos. */
  private hull(tilt: Tilt): Sprite {
    const key = hullKey(tilt);
    let s = this.hulls.get(key);
    if (!s) {
      // Si estaba a medias, se termina.
      const { partial } = this;
      if (partial?.key === key) this.partial = null;
      s = partial?.key === key ? partial.raster.finish() : paintPose({ of: 'hull', ...tilt }, this.scale);
      this.hulls.set(key, s);
    }
    return s;
  }

  /** El del Cóndor es enorme: se pinta por partes. */
  private paintHull(tilt: Tilt): Raster {
    return rasterOf({ of: 'hull', ...tilt }, this.scale);
  }

  // ───────────────────────────── Cuerdas ─────────────────────────────

  /** Quienes van bajando en este momento. */
  riders(alpha: number): Rider[] {
    const out: Rider[] = [];
    for (const lift of this.world.airlifts) {
      if (lift.squad === 'heavy') {
        if (lift.hanging) out.push(this.hanging(lift, timeOf(lift, alpha)));
        continue;
      }
      const { slide } = SUPPORT.crews[lift.squad];
      for (let rope = lift.landed; rope < lift.spots.length; rope++) {
        const k = slideOf(lift, rope) - ((1 - alpha) * DT) / slide;
        if (k < 0) continue;
        // Sale de golpe y frena al llegar.
        const { grab } = craftOf(lift);
        const at = this.along(lift, rope, timeOf(lift, alpha), grab + (1 - grab) * (1 - (1 - Math.min(1, k)) ** 1.7) * 0.985);
        out.push({ lift, rope, x: at[0], y: at[1], z: at[2], agent: null });
      }
    }
    return out;
  }

  isLow(r: Rider): boolean {
    return r.z < WALL_TOP;
  }

  /** Punto de una cuerda: `s` va de 0, arriba, a 1, en el suelo. */
  private along(lift: Airlift, rope: number, t: number, s: number): [x: number, y: number, z: number] {
    const [right, ahead] = ROPES[lift.squad][rope];
    const top = placeOn(lift, flightAt(lift, t), right * lift.side, ahead, craftOf(lift).hook);
    // Al final se sueltan y caen.
    const { ropes, drop: dropAt } = TIMES[lift.squad];
    const drop = Math.max(0, t - dropAt) ** 2 * 900;
    const loose = 1 - clamp((t - ropes) / 0.5, 0, 1) * 0.7;
    const riding = slideOf(lift, rope);
    const sway = Math.sin(t * 7 + rope * 2) * 3 * loose + (riding > 0 && riding < 1 ? Math.sin(t * 11 + rope) * 1.2 : 0);
    const foot = lift.spots[rope];
    return [lerp(top.x, foot.x, s) + Math.sin(s * Math.PI) * sway, lerp(top.y, foot.y, s), lerp(top.z - drop, 0, s)];
  }

  private drawRope(ctx: CanvasRenderingContext2D, lift: Airlift, rope: number, t: number): void {
    const { ropes, drop } = TIMES[lift.squad];
    if (rope >= lift.spots.length || t > drop + 0.5 || this.along(lift, rope, t, 0)[2] <= 0) return;
    const k = clamp((t - ropes - rope * 0.05) / SUPPORT.crews[lift.squad].ropes, 0, 1);
    const fallen = k * k * (3 - 2 * k);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let n = 0; n <= 14; n++) {
      const [x, y, z] = this.along(lift, rope, t, (n / 14) * fallen);
      ctx.lineTo(x, y - z * LIFT);
    }
    for (const [width, color] of [[3.6, '#1b1714'], [1.7, '#caa464']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // ───────────────────────────── Cable del Juggernaut ─────────────────────────────

  /** Dónde va el Juggernaut, medido en sus pies: junto a la puerta mientras llega y, después, bajando a plomo. */
  private hanging(lift: Airlift, t: number): Rider {
    const f = flightAt(lift, t);
    const top = this.pulley(lift, f);
    const s = loweredBy((t - TIMES.heavy.slide) / SUPPORT.crews.heavy.slide);
    const foot = lift.spots[0] ?? top;
    // El peso lo deja un poco atrás cuando el helicóptero frena o acelera; al bajar, el cable largo se mece despacio.
    const lag = f.pitch * -26 * lift.side;
    const sway = Math.sin(t * 2.3) * (1.2 + 3.4 * Math.sin(Math.PI * s));
    return {
      lift, rope: 0, agent: lift.hanging,
      x: lerp(top.x + lag, foot.x, s) + sway, y: lerp(top.y, foot.y, s), z: lerp(top.z - RING - SLACK, 0, s),
    };
  }

  private pulley(lift: Airlift, f: Flight): { x: number; y: number; z: number } {
    const [right, ahead] = ROPES.heavy[0];
    return placeOn(lift, f, right * lift.side, ahead, craftOf(lift).hook);
  }

  /** Cable de acero hasta la argolla del arnés o, cuando ya lo soltó, recogiéndose con su gancho. */
  private drawCable(ctx: CanvasRenderingContext2D, lift: Airlift, t: number, opacity: number): void {
    const top = this.pulley(lift, flightAt(lift, t));
    let end = lift.landed > 0 ? null : this.hanging(lift, t);
    if (!end) {
      const up = clamp((t - TIMES.heavy.slide - SUPPORT.crews.heavy.slide) / REEL, 0, 1);
      const foot = lift.spots[0];
      if (up >= 1) return;
      end = { lift, rope: 0, agent: null, x: lerp(foot.x, top.x, up), y: lerp(foot.y, top.y, up), z: lerp(0, top.z - RING, up * up) };
    }
    const y = end.y - (end.z + RING) * LIFT;
    ctx.globalAlpha = opacity;
    ctx.lineCap = 'round';
    for (const [width, color] of [[3, '#1b1714'], [1.2, '#aab1b8']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y - top.z * LIFT);
      ctx.lineTo(end.x, y);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    if (lift.landed > 0) {
      ctx.fillStyle = '#1b1714';
      ctx.beginPath();
      ctx.roundRect(end.x - 2.6, y - 1, 5.2, 6.4, 1.8);
      ctx.fill();
      ctx.fillStyle = '#d9a02c';
      ctx.beginPath();
      ctx.roundRect(end.x - 1.5, y, 3, 4.4, 1);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** El Juggernaut colgado, con su cable. El retroceso de la minigun lo empuja un poco hacia atrás. */
  private drawHanging(ctx: CanvasRenderingContext2D, r: Rider, t: number, opacity: number, blit: Blit): void {
    this.drawCable(ctx, r.lift, t, opacity);
    const { agent } = r;
    const aim = agent?.aim ?? facingOf(r.lift);
    const kick = (agent?.recoil ?? 0) * 1.6;
    ctx.globalAlpha = opacity;
    blit(agent ? this.actors!.hangingOf(agent) : this.actors!.hanging(0, aim, 0), r.x - Math.cos(aim) * kick, r.y - Math.sin(aim) * kick - r.z * LIFT);
    ctx.globalAlpha = 1;
  }

  /** Un agente con su cuerda detrás. */
  drawRider(ctx: CanvasRenderingContext2D, r: Rider, alpha: number, blit: Blit): void {
    const t = timeOf(r.lift, alpha);
    if (r.lift.squad === 'heavy') {
      this.drawHanging(ctx, r, t, 1, blit);
      return;
    }
    this.drawRope(ctx, r.lift, r.rope, t);
    const turn = ropeTurn(r.lift, r.rope);
    const face = (turn / 16) * TAU;
    blit(this.actors!.passenger(r.lift.squad, r.lift.people[r.rope], false, turn), r.x - Math.cos(face) * 7 + Math.sin(t * 9 + r.rope) * 0.7, r.y - Math.sin(face) * 7 - r.z * LIFT);
  }

  // ───────────────────────────── En el aire ─────────────────────────────

  drawSmoke(ctx: CanvasRenderingContext2D): void {
    for (const smoke of Object.values(this.smoke)) smoke.draw(ctx);
  }

  /** Helicópteros con sus cuerdas y quienes acaban de saltar: van por encima de todo. */
  drawHigh(ctx: CanvasRenderingContext2D, alpha: number, blit: Blit): void {
    const { airlifts } = this.world;
    if (!airlifts.some(inFlight)) return;
    const riders = this.riders(alpha);
    for (const lift of airlifts) {
      if (!inFlight(lift)) continue;
      const t = timeOf(lift, alpha);
      const f = flightAt(lift, t);
      const opacity = this.opacity.get(lift) ?? 1;
      if (lift.squad === 'heavy') {
        this.drawHull(ctx, lift, f, t, opacity);
        const man = lift.landed > 0 ? null : this.hanging(lift, t);
        // Si ya va abajo, se dibujó con las demás figuras: aquí solo falta el cable, que pasa por delante del fuselaje.
        if (man && !this.isLow(man)) this.drawHanging(ctx, man, t, man.agent ? 1 : opacity, blit);
        else this.drawCable(ctx, lift, t, opacity);
        drawRotors(ctx, craftOf(lift), lift, f, t, opacity);
        continue;
      }
      // Lo del otro costado queda detrás del fuselaje.
      this.drawRopes(ctx, lift, riders, t, alpha, blit, false);
      this.drawSeated(ctx, lift, f, opacity, blit, false);
      this.drawHull(ctx, lift, f, t, opacity);
      this.drawSeated(ctx, lift, f, opacity, blit, true);
      this.drawRopes(ctx, lift, riders, t, alpha, blit, true);
      drawRotors(ctx, craftOf(lift), lift, f, t, opacity);
    }
  }

  private drawRopes(ctx: CanvasRenderingContext2D, lift: Airlift, riders: readonly Rider[], t: number, alpha: number, blit: Blit, near: boolean): void {
    ROPES[lift.squad].forEach(([right], rope) => {
      if (right > 0 !== near) return;
      const rider = riders.find((r) => r.lift === lift && r.rope === rope);
      // Si ya va abajo, su cuerda se dibujó con él.
      if (!rider) this.drawRope(ctx, lift, rope, t);
      else if (!this.isLow(rider)) this.drawRider(ctx, rider, alpha, blit);
    });
  }

  /** Quienes siguen sentados en un costado, con las piernas colgando hacia fuera. */
  private drawSeated(ctx: CanvasRenderingContext2D, lift: Airlift, f: Flight, opacity: number, blit: Blit, near: boolean): void {
    ctx.globalAlpha = opacity;
    const { seats, seat: { out, z } } = craftOf(lift);
    seats.forEach(([seat, ahead], i) => {
      if (seat > 0 !== near || slideOf(lift, i) >= 0) return;
      const at = placeOn(lift, f, seat * lift.side * out, ahead, z);
      blit(this.actors!.passenger(lift.squad, lift.people[i], true, seatTurn(lift, i)), at.x, at.y - at.z * LIFT);
    });
    ctx.globalAlpha = 1;
  }

  private drawHull(ctx: CanvasRenderingContext2D, lift: Airlift, f: Flight, t: number, opacity: number): void {
    const pitch = Math.round(f.pitch / TILT_STEP);
    const s = this.hull({ squad: lift.squad, side: lift.side, pitch, roll: Math.round(f.roll / TILT_STEP) });
    // Lo que falta entre un paso y el siguiente se gira al copiarlo: así cabecea sin saltos.
    const rest = (f.pitch - pitch * TILT_STEP) * LIFT * lift.side;
    const y = f.y - (f.height + PIVOT) * LIFT;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(f.x, y);
    ctx.rotate(rest);
    ctx.drawImage(s.image, -s.ax, PIVOT * LIFT - s.ay, s.w, s.h);
    ctx.restore();
    if (Math.floor(t * 2.6) % 2 !== 0) return;
    const { ahead, z } = craftOf(lift).light;
    const light = placeOn(lift, f, 0, ahead, z);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = '#ff4a35';
    dot(ctx, light.x, light.y - light.z * LIFT, 1.8);
    ctx.globalAlpha = 1;
  }
}

/** Hacia dónde mira quien va sentado, en dieciseisavos de vuelta: siempre hacia fuera. */
const seatTurn = (lift: Airlift, i: number): number => (craftOf(lift).seats[i][0] > 0 ? 4 : 12) + lift.side;
/** Hacia dónde mira quien baja por una cuerda: a la cámara, y el del otro costado un poco de lado. */
const ropeTurn = (lift: Airlift, i: number): number => (lift.squad === 'heavy' ? Math.round((facingOf(lift) / TAU) * 16) : ROPES[lift.squad][i][0] > 0 ? 4 : 4 + lift.side);

/** Segundos de vuelo en el instante que se dibuja, entre un tick y el siguiente. */
const timeOf = (lift: Airlift, alpha: number): number => lift.flight - (1 - alpha) * DT;

/** Por dónde sale el humo: la granada queda acostada. */
const mouthOf = (lift: Airlift): { x: number; y: number } =>
  ({ x: lift.x + Math.cos(lift.heading) * BEACON_HEIGHT * 0.6, y: lift.y + Math.sin(lift.heading) * BEACON_HEIGHT * 0.6 });
