/**
 * Las granadas de humo y su señal: una columna de cubitos, como el fuego y las explosiones, del color de cada equipo. El
 * viento del helicóptero la aplasta y la abre en remolino. Cada cubito se pinta una vez por tono y por giro, y luego se copia.
 */
import type { SquadId } from '../config/types';
import { TAU } from '../core/math';
import { Pool } from '../core/pool';
import { Rng } from '../core/rng';
import { makeCanvas } from '../core/screen';
import { type Block, LIFT } from './blocks';
import { alpha, mix } from './color';
import { patch } from './parts';
import { dot } from './soft';

/** Violeta para el FBI, amarillo para los soldados y blanco para el Juggernaut. */
export const SIGNAL: Readonly<Record<SquadId, string>> = { fbi: '#a457e6', army: '#fad42b', heavy: '#e4e9ee' };
/** La sombra del humo blanco es azulada: con la de los de color se vería sucio. */
export const WHITE_SHADOW = '#1d2c40';

// ───────────────────────────── Granada ─────────────────────────────

/** Alto de la granada parada sobre su base: por arriba sale el humo. */
export const BEACON_HEIGHT = 10;

/** Dos bloques cruzados: así se ve redonda. */
const round = (z: number, size: number, h: number, look: Partial<Block> & Pick<Block, 'color'>): Block[] => [
  { x: 0, y: 0, z, w: size, d: size * 0.72, h, ...look }, { x: 0, y: 0, z, w: size * 0.72, d: size, h, ...look },
];

interface BeaconLook {
  base: string;
  body: string;
  /** Ranuras de arriba y abajo, y fondo de las salidas de humo. */
  groove: string;
  vent: string;
  /** Las dos partes que se cierran hacia la luz: costado y cara de arriba. */
  shell: readonly [side: string, top: string];
  cap: readonly [side: string, top: string];
  pin: readonly [light: string, dark: string];
}
const BEACONS: Readonly<Record<SquadId, BeaconLook>> = {
  fbi: { base: '#434955', body: '#5a616e', groove: '#23262c', vent: '#15171b', shell: ['#59606d', '#69717f'], cap: ['#666e7c', '#7a8391'], pin: ['#ffd75e', '#e9b024'] },
  army: { base: '#434d28', body: '#68753f', groove: '#2a301a', vent: '#15170f', shell: ['#68753f', '#7d8b4e'], cap: ['#7d8b4e', '#8d9c5c'], pin: ['#dfe3e6', '#98a1ab'] },
  heavy: { base: '#17181c', body: '#2a2d34', groove: '#0c0d0f', vent: '#060708', shell: ['#2a2d34', '#3c4049'], cap: ['#3c4049', '#505660'], pin: ['#dfe3e6', '#98a1ab'] },
};

/** Baliza de esquinas redondeadas con una luz arriba, del color de su humo. `pinned`: con palanca y anilla. `lit`: ya suelta humo. */
export function beacon(squad: SquadId, pinned: boolean, lit: boolean): Block[] {
  const { base, body, groove, vent, shell, cap, pin } = BEACONS[squad];
  const tint = SIGNAL[squad];
  const vents = (['front', 'back', 'left', 'right'] as const).flatMap((f) => [
    patch(f, 0, 0, 1, 0.16, groove), patch(f, 0, 0.84, 1, 0.16, groove), patch(f, 0.3, 0.16, 0.4, 0.68, vent), patch(f, 0.38, 0.28, 0.24, 0.44, tint),
  ]);
  return [
    ...round(0, 9.4, 2.8, { color: base, floor: [0.5, 0.5] }),
    ...round(2.8, 9.4, 2.6, { color: body, patches: vents }),
    ...round(5.4, 9.4, 2, { color: shell[0], top: shell[1], roof: [0.76, 0.76] }),
    ...round(7.4, 7.1, 1.3, { color: cap[0], top: cap[1], roof: [0.6, 0.6] }),
    { x: 0, y: 0, z: 8.5, w: 3, d: 3, h: 1.5, color: tint, glow: lit, bias: 1, roof: [0.7, 0.7] },
    ...(pinned ? [
      { x: 3, y: 0, z: 8.4, w: 3.4, d: 1.8, h: 0.8, color: '#98a1ab', top: '#cdd3d9', bias: 1 },
      { x: -3, y: 0, z: 9.2, w: 0.7, d: 3.2, h: 0.7, color: pin[0], bias: 1 }, { x: -3, y: 0, z: 6.2, w: 0.7, d: 3.2, h: 0.7, color: pin[1], bias: 1 },
      { x: -3, y: -1.4, z: 6.6, w: 0.7, d: 0.7, h: 3, color: pin[1], bias: 1 }, { x: -3, y: 1.4, z: 6.6, w: 0.7, d: 0.7, h: 3, color: pin[1], bias: 1 },
    ] : []),
  ];
}

// ───────────────────────────── Humo ─────────────────────────────

interface Puff {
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
  tone: number;
}

/** Viento que cae del rotor: dónde, con cuánta fuerza (0 a 1) y hasta dónde se siente. */
export interface Wash { x: number; y: number; power: number; radius: number }

const MAX_PUFFS = 420;
/** De recién salido a disuelto: del color vivo a uno más pálido. */
const TONES = 4;
/** Lado de cada cubito ya pintado, en píxeles, y giros distintos en un cuarto de vuelta. */
const STAMP = 72;
const TURNS = 8;

const stamps = new Map<string, HTMLCanvasElement>();

/** Todos los cubitos de un color en un solo dibujo, por tono y por giro. */
function sheet(color: string, shadow: string): HTMLCanvasElement {
  const known = stamps.get(color);
  if (known) return known;
  const [canvas, ctx] = makeCanvas(STAMP * TURNS, STAMP * TONES);
  for (let tone = 0; tone < TONES; tone++) {
    const base = mix(color, '#f1ece4', tone * 0.11);
    for (let turn = 0; turn < TURNS; turn++) {
      const x = (turn + 0.5) * STAMP;
      const y = (tone + 0.5) * STAMP;
      const angle = (turn / TURNS) * (TAU / 4);
      // La luz viene de arriba a la derecha, como en todo el juego. Cada giro cambia un poco el centro: así no se ven todas iguales.
      const [dx, dy] = [Math.cos(angle * 4) * 1.6, Math.sin(angle * 4) * 1.6];
      const r = STAMP / 2 - 2;
      const dark = mix(base, shadow, 0.17);
      const g = ctx.createRadialGradient(x + 4 + dx, y - 6 + dy, 0, x, y, r);
      g.addColorStop(0, mix(base, '#ffffff', 0.17));
      g.addColorStop(0.32, mix(base, '#ffffff', 0.1));
      g.addColorStop(0.58, base);
      g.addColorStop(0.84, dark);
      g.addColorStop(1, alpha(dark, 0));
      ctx.fillStyle = g;
      dot(ctx, x, y, r);
    }
  }
  stamps.set(color, canvas);
  return canvas;
}

export class SignalSmoke {
  private readonly rng = new Rng(8123);
  private readonly pool = new Pool<Puff>(() => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, angle: 0, spin: 0, tone: 0 }));
  private debt = 0;

  /** `shadow`: hacia qué color se oscurecen sus bordes. */
  constructor(private readonly color: string, private readonly shadow = '#2a1518') {}

  /** Bocanada del momento en que se enciende. */
  burst(x: number, y: number, z: number): void {
    for (let i = 0; i < 22; i++) {
      const a = this.rng.next() * TAU;
      const v = this.rng.range(20, 95);
      this.add(x, y, z, Math.cos(a) * v, Math.sin(a) * v, this.rng.range(10, 60), this.rng.range(1, 2), this.rng.range(6, 12));
    }
  }

  /** Suelta humo durante `dt`. `strength` va de 0 a 1 y `breeze` es cuánto lo inclina la brisa. */
  feed(x: number, y: number, z: number, strength: number, dt: number, breeze: number): void {
    const { rng } = this;
    this.debt += 62 * strength * dt;
    while (this.debt >= 1) {
      this.debt--;
      const a = rng.next() * TAU;
      const v = rng.range(1, 17);
      this.add(
        x + rng.range(-2, 2), y + rng.range(-1.5, 1.5), z + rng.range(0, 3),
        Math.cos(a) * v + 8 * breeze, Math.sin(a) * v - 2 * breeze, rng.range(34, 62), rng.range(2, 3.4), rng.range(6.5, 13),
      );
    }
  }

  private add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number): void {
    if (this.pool.count >= MAX_PUFFS) return;
    const p = this.pool.obtain();
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.angle = this.rng.next() * TAU;
    p.spin = this.rng.range(-1.6, 1.6);
    p.tone = this.rng.next();
  }

  update(dt: number, washes: readonly Wash[]): void {
    const { pool } = this;
    const drag = Math.exp(-0.95 * dt);
    const rise = Math.exp(-0.5 * dt);
    for (let i = pool.count - 1; i >= 0; i--) {
      const p = pool.items[i];
      p.age += dt;
      if (p.age >= p.life) {
        pool.releaseAt(i);
        continue;
      }
      for (const w of washes) {
        const dx = p.x - w.x;
        const dy = p.y - w.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > w.radius) continue;
        const push = w.power * (1 - d / w.radius) * 190 * dt;
        // Hacia fuera y un poco en remolino, siguiendo a las palas.
        p.vx += (dx / d) * push - (dy / d) * push * 0.45;
        p.vy += (dy / d) * push + (dx / d) * push * 0.45;
        // Lo aplasta contra el suelo y lo deshace antes.
        p.vz -= w.power * 62 * dt;
        p.age += w.power * 0.5 * dt;
      }
      p.vx *= drag;
      p.vy *= drag;
      p.vz *= rise;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(2, p.z + p.vz * dt);
      p.angle += p.spin * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const { items, count } = this.pool;
    if (count === 0) return;
    const image = sheet(this.color, this.shadow);
    // De lo más viejo a lo más nuevo: el color vivo de la base siempre se ve.
    for (let tone = TONES - 1; tone >= 0; tone--) {
      for (let i = 0; i < count; i++) {
        const p = items[i];
        const k = p.age / p.life;
        if (Math.min(TONES - 1, Math.floor((k * 0.85 + p.tone * 0.15) * TONES)) !== tone) continue;
        // Crece al subir y al final se encoge, como los cubitos de las explosiones.
        const r = p.size * (0.3 + 0.7 * Math.min(1, k * 2.4)) * (k > 0.55 ? 1 - (k - 0.55) * 1.25 : 1);
        const quarter = (((p.angle / (TAU / 4)) % 1) + 1) % 1;
        const side = (r * STAMP) / (STAMP / 2 - 2);
        ctx.globalAlpha = k > 0.7 ? 0.95 * (1 - k) * 3.33 : 0.95;
        ctx.drawImage(image, Math.floor(quarter * TURNS) * STAMP, tone * STAMP, STAMP, STAMP, p.x - side / 2, p.y - p.z * LIFT - side / 2, side, side);
      }
    }
    ctx.globalAlpha = 1;
  }
}
