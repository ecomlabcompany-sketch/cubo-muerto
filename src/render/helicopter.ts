/** Helicópteros en vuelo: su recorrido, su viento y sus rotores. Cada modelo está en su archivo: colibri.ts y cuervo.ts. */
import { PLAYER, SUPPORT } from '../config/balance';
import type { SquadId } from '../config/types';
import { clamp, lerp, TAU } from '../core/math';
import { makeSprite, type Sprite, VIEW_W } from '../core/screen';
import type { Airlift } from '../entities/entities';
import { headingOf, TIMES } from '../weapons/airlift';
import { type Block, type FigureOptions, lean, LIFT } from './blocks';
import type { View } from './ground';

/** Un modelo: su dibujo y sus medidas. La nariz mira hacia +y y z = 0 es lo más bajo de su tren de aterrizaje. */
export interface Craft {
  /** Fuselaje sin rotores. `blink` enciende la luz de la cola y `near` es el costado que da a la cámara. */
  fuselage(blink: boolean, near: 1 | -1): Block[];
  main: Rotor;
  /** El de cola gira de canto. En los de dos rotores es el de atrás: va acostado y gira al revés. */
  tail: Rotor;
  /** Giro del rotor principal, en radianes por segundo. */
  turn: number;
  /** Asientos, en el mismo orden que las cuerdas. Dos van del lado de la cámara. */
  seats: readonly (readonly [side: 1 | -1, ahead: number])[];
  /** Cuánto sale cada asiento del centro y a qué altura está. */
  seat: { out: number; z: number };
  /** Altura de la que cuelgan las cuerdas y en qué parte de ellas se agarra quien baja: 0 es arriba y 1, el suelo. */
  hook: number;
  grab: number;
  /** Lugar de la luz de la cola. */
  light: { ahead: number; z: number };
  /** Cuánto ocupa alrededor de su centro, para saber qué tapa. */
  reach: { nose: number; tail: number; up: number; down: number };
  /** Mitad del ancho y del alto del dibujo de su sombra. */
  shade: readonly [w: number, h: number];
}

// ───────────────────────────── Vuelo ─────────────────────────────

/** Altura a la que se queda flotando el de cada equipo. */
const HOVER: Readonly<Record<SquadId, number>> = { fbi: 150, army: 158, heavy: 158 };

const smooth = (a: number, b: number, v: number): number => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

export interface Flight {
  /** Punto del suelo sobre el que está. */
  x: number;
  y: number;
  height: number;
  pitch: number;
  roll: number;
}

/** Desde qué distancia llega y cuánto más lejos se va el que cruza una pantalla ancha. Los demás usan lo de siempre. */
interface Route { from: number; exit: number }
const USUAL: Route = { from: 590, exit: 1 };
const routes = new WeakMap<Airlift, Route>();
/** Lo que recorre al irse. */
const DEPARTURE = 175 * SUPPORT.leave ** 2 + 24 * SUPPORT.leave;
/** Lo que sobresale de su centro, con la cola y las palas. */
const BULK = 160;
/** Lo que puede avanzar la vista, siguiendo al jugador, mientras se va. */
const FOLLOW = PLAYER.speed * SUPPORT.leave;

/**
 * Ajusta su recorrido a lo que se está viendo, para que aparezca y desaparezca siempre fuera de la pantalla. La llegada
 * se decide hasta que entra en escena, y la salida, hasta que empieza a irse: así nunca da un salto en pleno vuelo.
 */
export function planRoute(lift: Airlift, views: readonly View[]): void {
  if (lift.flight >= TIMES[lift.squad].leave || !views.some((v) => v.w > VIEW_W)) return;
  const route = routes.get(lift) ?? { ...USUAL };
  routes.set(lift, route);
  // Distancia desde donde baja a la gente hasta cada orilla: la de por donde viene y la de por donde se va.
  const behind = Math.max(...views.map((v) => (lift.side > 0 ? lift.x - v.x : v.x + v.w - lift.x)));
  const ahead = Math.max(...views.map((v) => (lift.side > 0 ? v.x + v.w - lift.x : lift.x - v.x)));
  if (lift.flight < 0) route.from = Math.max(USUAL.from, behind + BULK);
  route.exit = Math.max(USUAL.exit, (ahead + BULK + FOLLOW) / DEPARTURE);
}

/** Dónde está y cómo se inclina a los `t` segundos de vuelo: llega rápido, levanta la nariz para frenar, flota y se va. */
export function flightAt(lift: Airlift, t: number): Flight {
  const u = clamp(t / SUPPORT.arrive, 0, 1);
  const away = Math.max(0, t - TIMES[lift.squad].leave);
  const still = smooth(0.8, 1, u) * (1 - smooth(0, 0.5, away));
  const { from, exit } = routes.get(lift) ?? USUAL;
  const along = -from * (1 - u) ** 2.2 + (175 * away * away + 24 * away) * exit;
  const flare = lerp(0.13, -0.24, smooth(0.08, 0.5, u)) * (1 - smooth(0.7, 1, u));
  return {
    x: lift.x + lift.side * along + Math.sin(t * 1.9) * 1.8 * still,
    y: lift.y - 74 * (1 - u) ** 2 - 16 * away * away + Math.sin(t * 1.3) * 1.3 * still,
    height: HOVER[lift.squad] + 52 * (1 - u) ** 1.6 + 13 * away * away + Math.sin(t * 2.4) * 2.2 * still,
    pitch: flare + 0.3 * smooth(0, 0.7, away) + Math.sin(t * 1.7) * 0.012 * still,
    roll: lift.side * -0.13 * smooth(0.1, 0.9, away) + Math.sin(t * 2.1) * 0.02 * still,
  };
}

/** ¿Está en escena? */
export const inFlight = (lift: Airlift): boolean => lift.flight >= 0 && lift.flight < TIMES[lift.squad].gone;

/** Fuerza de su viento contra el suelo, de 0 a 1. */
export const washOf = (lift: Airlift): number => {
  const { leave } = TIMES[lift.squad];
  return smooth(SUPPORT.arrive * 0.62, SUPPORT.arrive, lift.flight) * (1 - smooth(leave + 0.15, leave + 1, lift.flight));
};

/** Altura alrededor de la que se inclina. */
export const PIVOT = 34;
export const tiltOf = ({ pitch, roll }: Pick<Flight, 'pitch' | 'roll'>): FigureOptions => ({ pitch, roll, pivotZ: PIVOT });

/** Lugar en el mundo de un punto del helicóptero: a la derecha, hacia delante y de alto. */
export function placeOn(lift: Airlift, f: Flight, right: number, ahead: number, z: number): { x: number; y: number; z: number } {
  const [px, py, pz] = lean(right, ahead, z, f.pitch, f.roll, PIVOT);
  const a = headingOf(lift);
  return { x: f.x - Math.sin(a) * px + Math.cos(a) * py, y: f.y + Math.cos(a) * px + Math.sin(a) * py, z: pz + f.height };
}

// ───────────────────────────── Rotores ─────────────────────────────

export interface Rotor { x: number; y: number; z: number; r: number; blades: number; chord: number; upright: boolean }

/** Discos ya pintados: el de cada rotor y el de su sombra. */
const discs = new Map<Rotor, Sprite>();
const shadows = new Map<Rotor, Sprite>();

/** Un disco visto de frente, con la primera pala hacia la derecha. Se pinta una vez y luego se gira al copiarlo: con 30 palas borrosas, dibujarlo en cada cuadro era lo más lento del vuelo. */
function disc(list: Map<Rotor, Sprite>, rotor: Rotor, sharpness: number, paint: (ctx: CanvasRenderingContext2D) => void): Sprite {
  const { r } = rotor;
  let s = list.get(rotor);
  if (!s) list.set(rotor, (s = makeSprite(r * 2 + 4, r * 2 + 4, r + 2, r + 2, sharpness, paint)));
  return s;
}

/** Copia un disco girado, con su centro en el origen. */
function spin(ctx: CanvasRenderingContext2D, s: Sprite, turn: number): void {
  ctx.rotate(turn);
  ctx.drawImage(s.image, -s.ax, -s.ay, s.w, s.h);
}

export function drawRotors(ctx: CanvasRenderingContext2D, craft: Craft, lift: Airlift, f: Flight, t: number, opacity: number): void {
  drawRotor(ctx, craft.tail, lift, f, t * craft.turn * (craft.tail.upright ? 1.7 : -1), opacity);
  drawRotor(ctx, craft.main, lift, f, t * craft.turn, opacity);
}

function drawRotor(ctx: CanvasRenderingContext2D, rotor: Rotor, lift: Airlift, f: Flight, turn: number, opacity: number): void {
  // Su plano, inclinado con el helicóptero, proyectado en la pantalla: el centro y sus dos direcciones.
  const at = (along: number, across: number): [number, number] => {
    const p = placeOn(lift, f, rotor.x + (rotor.upright ? 0 : across), rotor.y + along, rotor.z + (rotor.upright ? across : 0));
    return [p.x, p.y - p.z * LIFT];
  };
  const [ox, oy] = at(0, 0);
  const [ux, uy] = at(1, 0);
  const [vx, vy] = at(0, 1);
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.transform(ux - ox, uy - oy, vx - ox, vy - oy, ox, oy);
  spin(ctx, disc(discs, rotor, 3, (c) => paintRotor(c, rotor)), turn);
  ctx.restore();
}

/** Palas borrosas por el giro sobre un disco casi transparente. */
function paintRotor(ctx: CanvasRenderingContext2D, { r, blades, chord, upright }: Rotor): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = upright ? 'rgba(14,16,20,0.3)' : 'rgba(14,16,20,0.13)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,222,232,0.13)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // Cada pala deja una estela que se apaga: se ve girar aunque vaya más rápido que la pantalla.
  const ghosts = 6;
  const c = chord / 2;
  for (let g = ghosts - 1; g >= 0; g--) {
    ctx.fillStyle = `rgba(12,13,16,${0.5 * (1 - g / ghosts) ** 1.6})`;
    ctx.beginPath();
    for (let k = 0; k < blades; k++) {
      const a = (k / blades) * TAU - g * 0.075;
      const at = (out: number, aside: number): [number, number] => [Math.cos(a) * out - Math.sin(a) * aside, Math.sin(a) * out + Math.cos(a) * aside];
      ctx.moveTo(...at(r * 0.05, -c * 0.8));
      ctx.lineTo(...at(r * 0.97, -c));
      ctx.lineTo(...at(r, c * 0.4));
      ctx.lineTo(...at(r * 0.05, c * 0.8));
      ctx.closePath();
    }
    ctx.fill();
  }
}

/** Sombra de los rotores en el suelo, con el centro del helicóptero en (x, y): un disco tenue y sus palas. */
export function drawRotorShadow(ctx: CanvasRenderingContext2D, craft: Craft, lift: Airlift, x: number, y: number, t: number): void {
  const { main, tail, turn } = craft;
  if (tail.upright) drawDiscShadow(ctx, main, x, y, t * turn);
  else {
    // Con dos rotores, cada sombra queda bajo el suyo.
    const a = headingOf(lift);
    for (const [rotor, way] of [[tail, -1], [main, 1]] as const) drawDiscShadow(ctx, rotor, x + Math.cos(a) * rotor.y, y + Math.sin(a) * rotor.y, t * turn * way);
  }
}

function drawDiscShadow(ctx: CanvasRenderingContext2D, rotor: Rotor, x: number, y: number, turn: number): void {
  const { r, blades } = rotor;
  const s = disc(shadows, rotor, 1.5, (c) => {
    c.fillStyle = 'rgba(8,12,14,0.1)';
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(8,12,14,0.14)';
    c.beginPath();
    for (let k = 0; k < blades; k++) {
      const a = (k / blades) * TAU;
      c.moveTo(0, 0);
      c.arc(0, 0, r, a, a + 0.2);
      c.closePath();
    }
    c.fill();
  });
  ctx.save();
  ctx.translate(x, y);
  spin(ctx, s, turn);
  ctx.restore();
}
