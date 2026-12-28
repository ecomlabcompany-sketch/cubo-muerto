/**
 * Esqueleto de las figuras articuladas. Una postura dice dónde están la cadera, el pecho, la cabeza, las manos y los pies; de ahí
 * salen los huesos, con codos y rodillas doblados para llegar justo a su sitio. Medidas en unidades de mundo: x a la derecha de
 * la figura, y hacia delante, z altura. En los pares, primero va el lado izquierdo.
 */
import { type Frame, placed, type Vec } from './blocks';

export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const distance = (a: Vec, b: Vec): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (a: Vec): Vec => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const between = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Giros de un hueso, en radianes: hacia su izquierda, inclinado hacia delante y ladeado hacia su derecha. */
type Turn = readonly [yaw: number, pitch: number, roll: number];

const ROOT: Frame = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** Un hueso dentro de otro: en qué punto del padre nace y cuánto gira respecto a él. Primero se ladea, luego se inclina y al final gira. */
function joint(parent: Frame, at: Vec, [yaw, pitch, roll]: Turn = [0, 0, 0]): Frame {
  const [cw, sw, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const axis = (a: number, b: number, c: number): Vec => sub(placed(parent, a, b, c), parent.o);
  return {
    o: placed(parent, at[0], at[1], at[2]),
    x: axis(cw * cr + sw * sp * sr, sw * cr - cw * sp * sr, -cp * sr),
    y: axis(-sw * cp, cw * cp, -sp),
    z: axis(cw * sr - sw * sp * cr, sw * sr + cw * sp * cr, cp * cr),
  };
}

/** El mismo marco, visto desde fuera de aquel en el que está. */
export const inside = (parent: Frame, { o, x, y, z }: Frame): Frame => {
  const axis = (v: Vec): Vec => sub(placed(parent, ...v), parent.o);
  return { o: placed(parent, ...o), x: axis(x), y: axis(y), z: axis(z) };
};

/** Marco con lo alto hacia `z` y el frente lo más cerca posible de `y`. */
function facing(o: Vec, z: Vec, y: Vec): Frame {
  const up = unit(z);
  const front = unit(add(y, up, -dot(y, up)));
  return { o, x: cross(front, up), y: front, z: up };
}

/** Marco intermedio entre dos. */
const halfway = (o: Vec, a: Frame, b: Frame, t: number): Frame => facing(o, between(a.z, b.z, t), between(a.y, b.y, t));

/** Un hueso largo: nace en su extremo de arriba y baja por -z hasta su largo. */
interface Bone extends Frame { length: number }
interface Arm { upper: Bone; fore: Bone; fist: Frame }
interface Leg { thigh: Bone; shin: Bone; foot: Frame }

/** Medidas de un cuerpo. */
export interface Build {
  /** Del centro a cada pierna. */
  hip: number;
  thigh: number;
  shin: number;
  /** Altura del tobillo, y largo del pie desde ahí hasta donde se dobla y hasta el talón. */
  ankle: number;
  ball: number;
  heel: number;
  /** De la cadera a donde se dobla la espalda, y de ahí a la base del pecho. */
  waist: number;
  spine: number;
  /** Hombro derecho, visto desde la base del pecho. El izquierdo es su espejo. */
  shoulder: Vec;
  upper: number;
  fore: number;
  /** Base de la cabeza, vista desde la base del pecho. */
  neck: Vec;
}

export type Side<T> = readonly [left: T, right: T];

export interface Stance {
  /** Lugar de la cadera y sus giros. */
  hips: Vec;
  sway: Turn;
  /** Giros del pecho y de la cabeza respecto al suelo, no a la cadera: así se lee enseguida cómo queda. */
  chest: Turn;
  head: Turn;
  /** Cuánto se corre la cabeza de su sitio. */
  neck: Vec;
  /** Cuánto se encogen los hombros. */
  shrug: Side<number>;
  /** Dónde quedan las muñecas y cuánto se endereza cada puño: 0 sigue al antebrazo y 1 queda plano, para apoyarse en el suelo. */
  hands: Side<Vec>;
  flat: Side<number>;
  /** Hacia dónde asoman codos y rodillas. */
  elbows: Side<Vec>;
  knees: Side<Vec>;
  /** Planta de cada pie, y sus giros: hacia la izquierda y con la punta hacia abajo. Al inclinarse se apoya en la punta o en el talón. */
  feet: Side<Vec>;
  tilt: Side<readonly [yaw: number, pitch: number]>;
}

export interface Skeleton { hips: Frame; belly: Frame; chest: Frame; head: Frame; arms: Side<Arm>; legs: Side<Leg> }

/**
 * Dos huesos seguidos que van de un punto a otro, con la articulación asomando hacia `bend`. Si no alcanza, se estira un poco.
 * `side` es la derecha del cuerpo: los dos la conservan, así el brazo no se retuerce por mucho que suba.
 */
function reach(from: Vec, to: Vec, a: number, b: number, bend: Vec, side: Vec): [Bone, Bone] {
  const line = sub(to, from);
  const full = Math.hypot(...line);
  const d = Math.max(Math.abs(a - b) + 0.05, full);
  const stretch = Math.max(1, d / ((a + b) * 0.999));
  const [la, lb] = [a * stretch, b * stretch];
  const u = unit(line);
  const along = (la * la + d * d - lb * lb) / (2 * d);
  const out = unit(add(bend, u, -dot(bend, u)));
  const middle = add(add(from, u, along), out, Math.sqrt(Math.max(0, la * la - along * along)));
  const bone = (top: Vec, end: Vec, length: number): Bone => ({ ...facing(top, sub(top, end), cross(sub(top, end), side)), length });
  return [bone(from, middle, la), bone(middle, to, lb)];
}

const mirrored = ([x, y, z]: Vec, side: number): Vec => [x * side, y, z];

export function skeleton(b: Build, s: Stance): Skeleton {
  const hips = joint(ROOT, s.hips, s.sway);
  const bend = placed(hips, 0, 0, b.waist);
  const upright = joint(ROOT, bend, s.chest);
  const chest: Frame = { ...upright, o: placed(upright, 0, 0, b.spine) };
  const head = joint(ROOT, add(placed(chest, ...b.neck), s.neck), s.head);

  const arm = (i: 0 | 1): Arm => {
    const [x, y, z] = mirrored(b.shoulder, i === 0 ? -1 : 1);
    const [upper, fore] = reach(placed(chest, x, y, z + s.shrug[i]), s.hands[i], b.upper, b.fore, s.elbows[i], chest.x);
    // Plano en el suelo mira hacia donde mira la figura.
    return { upper, fore, fist: halfway(s.hands[i], fore, ROOT, s.flat[i]) };
  };
  const leg = (i: 0 | 1): Leg => {
    const [yaw, pitch] = s.tilt[i];
    const pivot = pitch > 0 ? b.ball : -b.heel;
    const sole = joint(joint(ROOT, s.feet[i], [yaw, 0, 0]), [0, pivot, 0], [0, pitch, 0]);
    const foot: Frame = { ...sole, o: placed(sole, 0, -pivot, 0) };
    const [thigh, shin] = reach(placed(hips, i === 0 ? -b.hip : b.hip, 0, 0), placed(foot, 0, 0, b.ankle), b.thigh, b.shin, s.knees[i], hips.x);
    return { thigh, shin, foot };
  };
  return { hips, belly: halfway(bend, hips, chest, 0.5), chest, head, arms: [arm(0), arm(1)], legs: [leg(0), leg(1)] };
}

// ───────────────────────────── Mezcla de posturas ─────────────────────────────

/** Mezcla dos posturas, o cualquier par de datos con la misma forma, número por número. */
export function mingle<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return (a + ((b as number) - a) * t) as T;
  if (Array.isArray(a)) return a.map((v, i) => mingle(v, (b as unknown[])[i], t)) as T;
  return Object.fromEntries(Object.entries(a as object).map(([k, v]) => [k, mingle(v, (b as Record<string, unknown>)[k], t)])) as T;
}

// ───────────────────────────── Curvas de movimiento ─────────────────────────────

const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
/** Arranca y termina suave. */
export const smooth = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
/** Parte de un intervalo que ya pasó, de 0 a 1. */
export const span = (t: number, from: number, to: number): number => clamp01((t - from) / (to - from));

/**
 * Curva que pasa por varios momentos, cada uno con su valor, sin frenarse en los intermedios que van de paso. Con `loop` es cíclica
 * y ese es su periodo. Los valores pueden ser números, puntos o posturas completas.
 */
export function track<T>(keys: readonly (readonly [at: number, value: T])[], t: number, loop?: number): T {
  const n = keys.length;
  const at = (i: number): number => {
    if (loop === undefined) return keys[Math.max(0, Math.min(n - 1, i))][0];
    const turns = Math.floor(i / n);
    return keys[i - turns * n][0] + turns * loop;
  };
  const value = (i: number): T => keys[loop === undefined ? Math.max(0, Math.min(n - 1, i)) : ((i % n) + n) % n][1];
  if (loop === undefined) {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
  } else t = keys[0][0] + ((((t - keys[0][0]) % loop) + loop) % loop);
  let i = 0;
  while (at(i + 1) <= t) i++;
  const [t0, t1] = [at(i), at(i + 1)];
  const k = (t - t0) / (t1 - t0);
  return curve(value(i - 1), value(i), value(i + 1), value(i + 2), [at(i - 1), t0, t1, at(i + 2)], k);
}

/** Tramo cúbico entre b y c que no se pasa de largo: si el valor cambia de sentido en un punto, ahí se detiene. */
function curve<T>(a: T, b: T, c: T, d: T, at: readonly number[], k: number): T {
  if (Array.isArray(b)) return b.map((_, i) => curve((a as unknown[])[i], (b as unknown[])[i], (c as unknown[])[i], (d as unknown[])[i], at, k)) as T;
  if (typeof b === 'object') {
    const pick = (o: T, key: string): unknown => (o as Record<string, unknown>)[key];
    return Object.fromEntries(Object.keys(b as object).map((key) => [key, curve(pick(a, key), pick(b, key), pick(c, key), pick(d, key), at, k)])) as T;
  }
  const [va, vb, vc, vd] = [a, b, c, d] as unknown as number[];
  const h = at[2] - at[1];
  const slope = (vc - vb) / h;
  const before = at[1] > at[0] ? (vb - va) / (at[1] - at[0]) : 0;
  const after = at[3] > at[2] ? (vd - vc) / (at[3] - at[2]) : 0;
  const ease = (p: number, q: number): number => (p * q <= 0 ? 0 : (2 * p * q) / (p + q));
  const m0 = ease(before, slope) * h;
  const m1 = ease(slope, after) * h;
  const k2 = k * k;
  const k3 = k2 * k;
  return ((2 * k3 - 3 * k2 + 1) * vb + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * vc + (k3 - k2) * m1) as T;
}
