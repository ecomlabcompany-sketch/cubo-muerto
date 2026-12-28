/** Fuego del lanzallamas: chorro, brasas y llamas sobre quien arde, con los mismos cubitos que las explosiones. */
import { DIR_X, DIR_Y, TAU } from '../core/math';
import { Pool } from '../core/pool';
import type { Rng } from '../core/rng';
import { makeCanvas } from '../core/screen';
import type { GameEvent } from '../entities/events';
import { LIFT } from './blocks';
import { FLAME_TIP } from './guns';
import { blob, dot, ember, paintPuff, ROUND } from './soft';

const enum F { Jet, Lick, Ember, Smoke }

interface Flame {
  kind: F;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  angle: number;
  spin: number;
}

/** Chorro encendido: se conserva un instante para dibujar su luz y la lengua blanca de la boca. */
interface Jet { x: number; y: number; dir: number; length: number; age: number }

/** Colores de cada cubito, de recién nacido a apagado. */
const TONES = ['#fffbe6', '#fff1a6', '#ffd34d', '#ffb02e', '#ff8420', '#e8481a', '#9c2f1a', '#4a332b'];
const STAGES = TONES.length - 1;
/** Frenado y duración de cada cubito del chorro: juntos deciden la velocidad con la que llega justo a su alcance. */
const DRAG = 3.1;
const LIFE = 0.44;
/** Lo que recorre un cubito por cada unidad de velocidad con la que sale. */
const TRAVEL = (1 - Math.exp(-DRAG * LIFE)) / DRAG;
const PER_TICK = 4;
const MAX_PER_TICK = 7;
/** Con menos espacio que este delante, el chorro se ahoga: solo asoma un poco de fuego. */
const CRAMPED = 14;
const MAX_FLAMES = 340;
/** Lo que dura encendido un chorro después de su último aviso. */
const JET_LIFE = 0.05;

export class Flames {
  private readonly pool = new Pool<Flame>(() => ({
    kind: F.Jet, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, angle: 0, spin: 0,
  }));
  /** Un chorro por jugador. */
  private readonly jets = new Map<number, Jet>();

  constructor(private readonly rng: Rng) {}

  /** Añade el fuego que sale en un tick, sin que atraviese muros ni barricadas. */
  spray({ player, x, y, dir, spread, reach }: Extract<GameEvent, { type: 'flame' }>): void {
    const { rng } = this;
    const aim = (dir / 8) * TAU;
    const middle = reach[reach.length >> 1];
    // Pegado a un muro, el fuego nace antes de la boca: si no, saldría del otro lado.
    const start = (limit: number): number => Math.max(6, Math.min(FLAME_TIP.ahead, limit - 10));
    const sx = x - DIR_Y[dir] * FLAME_TIP.side;
    const sy = y + DIR_X[dir] * FLAME_TIP.side;
    const from = start(middle);
    const length = Math.max(6, middle - from);
    const cramped = length < CRAMPED;
    this.jets.set(player, { x: sx + DIR_X[dir] * from, y: sy + DIR_Y[dir] * from, dir, length, age: 0 });

    // Con las mejoras de alcance y de apertura hay más espacio que llenar: salen más cubitos.
    const room = Math.max(1, (middle / 140) * (0.55 + spread));
    const amount = cramped ? 1 : Math.min(MAX_PER_TICK, Math.round(PER_TICK * room));
    for (let i = 0; i < amount; i++) {
      // Suma de tres dados: más fuego al centro que en las orillas.
      const off = (rng.next() + rng.next() + rng.next()) / 3 - 0.5;
      const slot = (off + 0.5) * (reach.length - 1);
      const limit = Math.min(reach[Math.floor(slot)], reach[Math.ceil(slot)]);
      const near = start(limit);
      const speed = (Math.max(5, limit - near) / TRAVEL) * rng.range(0.8, 1.04);
      const a = aim + off * spread;
      const p = this.add(F.Jet, sx + DIR_X[dir] * near, sy + DIR_Y[dir] * near, FLAME_TIP.height, LIFE * rng.range(0.7, 1.12), rng.range(6.5, 11.5) * (cramped ? 0.55 : 1));
      if (!p) return;
      this.launch(p, Math.cos(a) * speed, Math.sin(a) * speed, rng.range(-16, 10));
      // Cada uno nace en un momento distinto del tick: el chorro no se ve a golpes.
      this.move(p, rng.next() / 60);
    }
    if (rng.chance(0.35)) {
      const a = aim + rng.range(-0.5, 0.5) * spread;
      const speed = ((middle - from) / TRAVEL) * rng.range(0.9, 1.2);
      this.launch(this.add(F.Ember, sx + DIR_X[dir] * from, sy + DIR_Y[dir] * from, FLAME_TIP.height, rng.range(0.4, 0.8), rng.range(1, 1.7)), Math.cos(a) * speed, Math.sin(a) * speed, rng.range(10, 60));
    }
    if (rng.chance(0.25)) {
      const d = middle * rng.range(0.75, 1);
      this.launch(this.add(F.Smoke, x + DIR_X[dir] * d, y + DIR_Y[dir] * d, 16, rng.range(0.6, 1), rng.range(5, 9)), rng.range(-12, 12), rng.range(-12, 12), rng.range(24, 46));
    }
  }

  /** Bocanada cuando alguien cae carbonizado. */
  collapse(x: number, y: number): void {
    const { rng } = this;
    for (let i = 0; i < 6; i++) {
      this.launch(this.add(F.Lick, x + rng.range(-9, 9), y + rng.range(-5, 6), rng.range(3, 22), rng.range(0.3, 0.55), rng.range(4, 7.5)), rng.range(-30, 30), rng.range(-24, 24), rng.range(20, 60));
    }
    for (let i = 0; i < 4; i++) this.launch(this.add(F.Ember, x, y, 14, rng.range(0.4, 0.9), rng.range(1, 1.8)), rng.range(-90, 90), rng.range(-80, 80), rng.range(40, 120));
    for (let i = 0; i < 2; i++) this.launch(this.add(F.Smoke, x + rng.range(-6, 6), y, 12, rng.range(0.7, 1.2), rng.range(6, 10)), rng.range(-10, 10), rng.range(-8, 8), rng.range(18, 38));
  }

  /** Brasa que salta del piso encendido por un molotov. */
  cinder(x: number, y: number): void {
    const { rng } = this;
    this.launch(this.add(F.Ember, x, y, rng.range(8, 24), rng.range(0.5, 1), rng.range(0.9, 1.6)), rng.range(-26, 26), rng.range(-20, 20), rng.range(50, 120));
  }

  /** Estela de una botella encendida en el aire. */
  trail(x: number, y: number, z: number): void {
    const { rng } = this;
    this.launch(this.add(F.Lick, x + rng.range(-1, 1), y + rng.range(-1, 1), z, rng.range(0.16, 0.32), rng.range(2.6, 4.4)), rng.range(-8, 8), rng.range(-8, 8), rng.range(6, 26));
    if (rng.chance(0.3)) this.launch(this.add(F.Ember, x, y, z, rng.range(0.3, 0.6), rng.range(0.8, 1.3)), rng.range(-30, 30), rng.range(-30, 30), rng.range(0, 40));
  }

  private add(kind: F, x: number, y: number, z: number, life: number, size: number): Flame | null {
    if (this.pool.count >= MAX_FLAMES) return null;
    const p = this.pool.obtain();
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.z = z;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.angle = this.rng.next() * TAU;
    p.spin = this.rng.range(-7, 7);
    return p;
  }

  private launch(p: Flame | null, vx: number, vy: number, vz: number): void {
    if (!p) return;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
  }

  private move(p: Flame, dt: number): void {
    p.age += dt;
    const drag = Math.exp(-(p.kind === F.Jet ? DRAG : p.kind === F.Ember ? 1.8 : 2.4) * dt);
    p.vx *= drag;
    p.vy *= drag;
    // El fuego sube; las brasas caen.
    if (p.kind === F.Jet) p.vz += 46 * dt;
    else if (p.kind === F.Ember) p.vz -= 170 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z = Math.max(0.5, p.z + p.vz * dt);
    p.angle += p.spin * dt;
  }

  update(dt: number): void {
    for (const [player, jet] of this.jets) if ((jet.age += dt) > JET_LIFE) this.jets.delete(player);
    const { pool } = this;
    for (let i = pool.count - 1; i >= 0; i--) {
      this.move(pool.items[i], dt);
      if (pool.items[i].age >= pool.items[i].life) pool.releaseAt(i);
    }
  }

  /** Luz del chorro sobre el tapete: va por debajo de las figuras. */
  drawLight(ctx: CanvasRenderingContext2D): void {
    if (this.jets.size === 0) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const j of this.jets.values()) {
      for (const [at, size, strength] of [[0.3, 46, 0.2], [0.75, 62, 0.24]]) {
        const x = j.x + DIR_X[j.dir] * j.length * at;
        const y = j.y + DIR_Y[j.dir] * j.length * at;
        const r = size * (0.95 + 0.1 * Math.random());
        ctx.globalAlpha = strength;
        ctx.drawImage(halo(), x - r, y - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const { items, count } = this.pool;
    if (count === 0 && this.jets.size === 0) return;
    for (let i = 0; i < count; i++) {
      const p = items[i];
      if (p.kind !== F.Smoke) continue;
      const k = p.age / p.life;
      ctx.globalAlpha = 0.26 * (1 - k);
      paintPuff(ctx, p.x, p.y - p.z * LIFT, p.size * (0.7 + k * 1.3) * ROUND * 1.18, '#3f3a37');
    }
    // De lo más apagado a lo más vivo: el centro del chorro siempre queda encima.
    for (let tone = STAGES - 1; tone >= 0; tone--) {
      for (let i = 0; i < count; i++) {
        const p = items[i];
        if (p.kind > F.Lick) continue;
        const k = p.age / p.life;
        if (Math.min(STAGES - 1, Math.floor(k * STAGES)) !== tone) continue;
        ctx.globalAlpha = k > 0.84 ? (1 - k) * 6 : 1;
        stamp(ctx, p.x, p.y - p.z * LIFT, p.kind === F.Jet ? jetSize(p.size, k) : lickSize(p.size, k), p.angle, tone);
      }
    }
    for (let i = 0; i < count; i++) {
      const p = items[i];
      if (p.kind !== F.Ember) continue;
      const k = p.age / p.life;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = k < 0.4 ? '#ffe27a' : '#ff8420';
      dot(ctx, p.x, p.y - p.z * LIFT, p.size * 0.58);
    }
    ctx.globalAlpha = 1;
    for (const j of this.jets.values()) if (j.length >= CRAMPED) this.tongue(ctx, j);
  }

  /** Lengua blanca pegada a la boca. */
  private tongue(ctx: CanvasRenderingContext2D, j: Jet): void {
    const dx = DIR_X[j.dir];
    const dy = DIR_Y[j.dir];
    const y = j.y - FLAME_TIP.height * LIFT;
    const spike = (color: string, length: number, width: number): void => {
      ctx.fillStyle = color;
      blob(ctx, [[-3, 0], [2, -width * 1.2], [length * 0.45, -width * 0.85], [length * 1.14, 0], [length * 0.45, width * 0.85], [2, width * 1.2]].flatMap(([along, aside]) => [j.x + dx * along - dy * aside, y + dy * along + dx * aside]));
      ctx.fill();
    };
    const l = Math.min(24 + 8 * Math.random(), j.length);
    spike('#ffb02e', l, 5.4);
    spike('#fff1a6', l * 0.78, 3.8);
    spike('#ffffff', l * 0.5, 2.2);
  }
}

/** Crece al alejarse de la boca y al final se encoge: la punta del chorro se deshace sola. */
const jetSize = (size: number, k: number): number =>
  size * (0.26 + 0.74 * Math.min(1, k * 1.7)) * (k > 0.62 ? 1 - ((k - 0.62) / 0.38) ** 1.4 * 0.72 : 1);
const lickSize = (size: number, k: number): number => size * Math.min(1, k * 6) * (1 - k * 0.75);

/** Lado de cada cubito ya pintado, en píxeles, y giros distintos en un cuarto de vuelta. */
const STAMP = 72;
const TURNS = 8;
let stamps: HTMLCanvasElement | null = null;
let glow: HTMLCanvasElement | null = null;

/** Todos los cubitos en un solo dibujo, por tono y por giro: copiarlos cuesta mucho menos que trazarlos. */
function sheet(): HTMLCanvasElement {
  if (stamps) return stamps;
  const [canvas, ctx] = makeCanvas(STAMP * TURNS, STAMP * STAGES);
  for (let tone = 0; tone < STAGES; tone++) {
    for (let turn = 0; turn < TURNS; turn++) paint(ctx, (turn + 0.5) * STAMP, (tone + 0.5) * STAMP, STAMP / 2 - 2, (turn / TURNS) * (TAU / 4), tone);
  }
  return (stamps = canvas);
}

/** Mancha de luz cálida. */
function halo(): HTMLCanvasElement {
  if (glow) return glow;
  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgb(255,150,50)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return (glow = canvas);
}

/** Copia un cubito de fuego de radio `r`. */
function stamp(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number, tone: number): void {
  const quarter = ((angle / (TAU / 4)) % 1 + 1) % 1;
  const size = (r * STAMP) / (STAMP / 2 - 2);
  ctx.drawImage(sheet(), Math.floor(quarter * TURNS) * STAMP, tone * STAMP, STAMP, STAMP, x - size / 2, y - size / 2, size, size);
}

/** Bolita de fuego: orilla del tono siguiente, que se desvanece, y centro más claro, algo corrido según el giro. */
function paint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number, tone: number): void {
  if (r <= 0) return;
  ctx.fillStyle = ember(ctx, x, y, r, Math.cos(angle) * r * 0.1, Math.sin(angle) * r * 0.1, TONES[tone], TONES[tone + 1]);
  dot(ctx, x, y, r);
}

// ───────────────────────────── Cuerpos en llamas ─────────────────────────────

/** Medidas del dibujo de un cuerpo en llamas, con el punto de apoyo a sus pies. */
export const BLAZE = { w: 30, h: 46, ax: 15, ay: 38, frames: 12, looks: 3 };

/** Llamas que envuelven a quien arde, con los pies en el origen. Tras el último cuadro sigue el primero sin salto. */
export function paintBlaze(ctx: CanvasRenderingContext2D, look: number, frame: number): void {
  const cubes = Array.from({ length: 12 }, (_, i) => {
    const seed = i + look * 40;
    const k = (frame / BLAZE.frames + noise(seed)) % 1;
    const aside = (noise(seed + 0.31) * 2 - 1) * 8;
    return {
      k,
      x: aside * (1 - k * 0.45) + Math.sin((k + noise(seed)) * TAU) * 1.3,
      y: noise(seed + 0.57) * 7 - 1 - (3 + noise(seed + 0.83) * 15 + k * 19) * LIFT,
      r: (3.4 + noise(seed + 0.11) * 3) * Math.min(1, k * 5) * (1 - k * 0.78),
      angle: noise(seed + 0.69) * TAU + k * 2.4,
    };
  }).sort((a, b) => b.k - a.k);
  for (const c of cubes) {
    ctx.globalAlpha = c.k > 0.8 ? (1 - c.k) * 5 : 1;
    paint(ctx, c.x, c.y, c.r, c.angle, Math.min(STAGES - 2, Math.floor(c.k * (STAGES - 1))));
  }
  ctx.globalAlpha = 1;
}

function noise(n: number): number {
  const s = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return s - Math.floor(s);
}
