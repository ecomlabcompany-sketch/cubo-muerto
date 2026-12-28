/**
 * Cómo se mueve el preso gigante: camina sobre los puños, golpea con los dos desde arriba y cae de rodillas. En el ciclo de pasos el
 * momento va de 0 a 1. Mientras un pie o un puño está apoyado retrocede justo lo que avanza el cuerpo: por eso no resbala.
 */
import type { Vec } from './blocks';
import { type Side, smooth, span, type Stance, track } from './rig';

const TAU = Math.PI * 2;
const sin = (p: number, lag = 0): number => Math.sin(TAU * (p - lag));
const cos = (p: number, lag = 0): number => Math.cos(TAU * (p - lag));
const part = (p: number): number => p - Math.floor(p);

interface Step { y: number; z: number; pitch: number }

/**
 * Un paso: apoyado hasta `duty` y luego por el aire. `half` es la mitad de lo que recorre apoyado. Al levantarse y al posarse lleva
 * la misma velocidad del suelo, así que no da tirones.
 */
function step(phase: number, half: number, duty: number, lift: number, toe = 0.5, heel = 0.26): Step {
  const p = part(phase);
  if (p < duty) {
    const k = p / duty;
    return { y: half - 2 * half * k, z: 0, pitch: -heel * (1 - smooth(span(k, 0, 0.16))) + toe * span(k, 0.7, 1) ** 1.6 };
  }
  const s = (p - duty) / (1 - duty);
  const slope = (-2 * half * (1 - duty)) / duty;
  const [s2, s3] = [s * s, s * s * s];
  return {
    y: (2 * s3 - 3 * s2 + 1) * -half + (s3 - 2 * s2 + s) * slope + (3 * s2 - 2 * s3) * half + (s3 - s2) * slope,
    z: lift * Math.sin(Math.PI * s ** 0.82), pitch: toe + (-heel - toe) * smooth(s * 1.15),
  };
}

const pair = <T>(make: (side: 0 | 1, sign: -1 | 1) => T): Side<T> => [make(0, -1), make(1, 1)];

// ───────────────────────────── Caminado ─────────────────────────────

/** Como gorila: a cuatro apoyos, cada puño avanza casi a la vez que el pie contrario y la espalda se mece sobre el brazo cargado. */
export function knuckles(rest: Stance, stride: number) {
  const duty = 0.62;
  const half = (stride * duty) / 2;
  return (phase: number): Stance => {
    const beat = part(phase * 2);
    const foot = pair((side) => step(phase - side * 0.5, half, duty, 3, 0.55, 0.1));
    // El puño derecho se apoya un poco antes que el pie izquierdo.
    const hand = pair((side) => step(phase + 0.07 - (1 - side) * 0.5, half, duty, 5.4, 0, 0));
    const drop = track([[0.0, -0.2], [0.18, -1.1], [0.64, 0.6]], beat, 1);
    const [hx, hy, hz] = rest.hips;
    const x = hx - 1.2 * sin(phase);
    return {
      ...rest,
      hips: [x, hy + 0.5 * sin(phase * 2, 0.1), hz + drop],
      sway: [-0.17 * cos(phase), rest.sway[1], 0.07 * sin(phase, 0.03)],
      chest: [0.17 * cos(phase, -0.05), rest.chest[1] + 0.05 * track([[0.0, 0], [0.2, 1], [0.7, -0.4]], beat, 1), 0.105 * sin(phase, -0.02)],
      head: [-0.04 * cos(phase, 0.04), rest.head[1] + 0.08 * track([[0.02, 0], [0.26, 1], [0.72, -0.4]], beat, 1), 0.05 * sin(phase, 0.03)],
      neck: [1.1 * sin(phase, 0.02), 0, 0.7 * track([[0.0, 0], [0.24, -1], [0.7, 0.5]], beat, 1)],
      // El omóplato del brazo que carga sube; el otro baja mientras avanza.
      shrug: pair((side) => 1.5 * sin(phase - (1 - side) * 0.5, -0.02)),
      hands: pair((side, sign): Vec => [
        sign * (Math.abs(rest.hands[side][0]) - 0.16 * hand[side].z) + x * 0.3, rest.hands[side][1] + hand[side].y, rest.hands[side][2] + hand[side].z,
      ]),
      flat: pair((side) => 1 - 0.13 * hand[side].z),
      feet: pair((side): Vec => [rest.feet[side][0], rest.feet[side][1] + foot[side].y, foot[side].z]),
      tilt: pair((side) => [rest.tilt[side][0], foot[side].pitch] as const),
    };
  };
}

// ───────────────────────────── Golpe ─────────────────────────────

/**
 * Dos puños desde arriba, una vez por segundo. En 0 y en 1 dan en el suelo. Se endereza, los sube por los lados, los sostiene un
 * instante detrás de la cabeza, y los descarga con todo el cuerpo. `ready` es la postura de la que sale.
 */
export function smash(ready: Stance) {
  const outward: Side<Vec> = [[-1, -0.25, 0.25], [1, -0.25, 0.25]];
  const both = (x: number, y: number, z: number): Side<Vec> => [[-x, y, z], [x, y, z]];
  const planted: Side<Vec> = [[ready.feet[0][0] - 0.6, 4.6, 0], [ready.feet[1][0] + 0.6, -4.6, 0]];
  const base: Stance = { ...ready, elbows: outward, feet: planted, neck: [0, 0, 0] };
  const yaw = (toe: number): Side<readonly [number, number]> => [[ready.tilt[0][0], toe * 0.4], [ready.tilt[1][0], toe]];
  const hit: Stance = {
    ...base, hips: [0, 4.4, 13.6], sway: [0, 0.42, 0], chest: [0, 1, 0], head: [0, 0.34, 0], neck: [0, 1.4, 0.4], shrug: [1, 1], hands: both(6.8, 32, 9.8), flat: [0.75, 0.75], tilt: yaw(0.3),
  };
  const deep: Stance = { ...hit, hips: [0, 4.6, 12.7], chest: [0, 1.07, 0], head: [0, 0.46, 0], neck: [0, 1.2, -0.4], hands: both(7, 31.6, 9.6) };
  const lifting: Stance = { ...base, hips: [0, 1.8, 15.4], sway: [0, 0.22, 0], chest: [0, 0.56, 0], head: [0, 0.16, 0], shrug: [0.4, 0.4], hands: both(11.5, 21, 14), flat: [0.2, 0.2], tilt: yaw(0.16) };
  const gather: Stance = { ...base, hips: [0, 0, 15.2], sway: [0, 0.08, 0], chest: [0, 0.2, 0], head: [0, 0.04, 0], shrug: [0.6, 0.6], hands: both(18, 13, 23.5), flat: [0, 0], tilt: yaw(0.06) };
  const rising: Stance = { ...base, hips: [0, -1.4, 16.3], sway: [0, 0, 0], chest: [0, -0.1, 0], head: [0, -0.04, 0], shrug: [2, 2], hands: both(15.4, 6.5, 53), flat: [0, 0], tilt: yaw(0.14) };
  const top: Stance = { ...base, hips: [0, -2.6, 16.9], sway: [0, -0.06, 0], chest: [0, -0.27, 0], head: [0, -0.1, 0], neck: [0, -0.8, 0], shrug: [3, 3], hands: both(8.2, -4, 63), flat: [0, 0], tilt: yaw(0.34) };
  const held: Stance = { ...top, hips: [0, -3, 17.1], chest: [0, -0.33, 0], head: [0, -0.14, 0], hands: both(7.4, -6.6, 62.6), tilt: yaw(0.4) };
  const over: Stance = { ...base, hips: [0, 1.6, 15.4], sway: [0, 0.16, 0], chest: [0, 0.26, 0], head: [0, 0.16, 0], shrug: [2.4, 2.4], hands: both(7, 17, 54), flat: [0.1, 0.1], tilt: yaw(0.36) };
  const keys: readonly (readonly [number, Stance])[] = [[0, hit], [0.06, deep], [0.25, lifting], [0.43, gather], [0.62, rising], [0.75, top], [0.86, held], [0.945, over]];
  return (t: number): Stance => track(keys, t, 1);
}

// ───────────────────────────── Caída ─────────────────────────────

/** Segundos en que da de rodillas, en que da de cara y en que ya queda quieto. */
export const FALL = { knees: 0.5, face: 1.2, still: 1.42 };

/** De rodillas y luego de cara. */
export function collapse(rest: Stance) {
  const limbs = (x: number, y: number, z: number): Side<Vec> => [[-x, y, z], [x, y, z]];
  const back: Side<Vec> = [[-0.4, -1, 0.1], [0.4, -1, 0.1]];
  const ahead: Side<Vec> = [[-0.3, 1, -0.3], [0.3, 1, -0.3]];
  const soles = (y: number, pitch: number): Pick<Stance, 'feet' | 'tilt'> => ({
    feet: [[rest.feet[0][0], y, 0], [rest.feet[1][0], y, 0]], tilt: [[rest.tilt[0][0] * 0.6, pitch], [rest.tilt[1][0] * 0.6, pitch]],
  });
  const base: Stance = { ...rest, neck: [0, 0, 0], elbows: back, knees: ahead, flat: [0, 0] };
  const struck: Stance = { ...base, hips: [0, -1.2, 17], sway: [0, -0.04, 0], chest: [0.1, -0.16, 0], head: [0.1, -0.42, 0], neck: [0, -0.8, 0], shrug: [1.4, 1.4], hands: limbs(20, 1, 19), ...soles(0, 0) };
  const buckle: Stance = { ...base, hips: [0, -1, 14.4], sway: [0, 0.02, 0], chest: [0.05, 0.04, 0], head: [0, 0, 0], shrug: [0.4, 0.4], hands: limbs(19, 3, 13), ...soles(-4, 0.5) };
  const kneel: Stance = { ...base, hips: [0, -2.2, 12.2], sway: [0, 0.06, 0], chest: [0, 0.26, 0], head: [0, 0.5, 0], neck: [0, 0.6, -1], shrug: [-1.6, -1.6], hands: limbs(17.6, 5, 9.6), ...soles(-14.4, 1.42) };
  const sunk: Stance = { ...kneel, hips: [0, -4, 10], chest: [0, 0.34, 0], head: [0, 0.62, 0], neck: [0, 0.8, -1.4], shrug: [-2, -2], hands: limbs(17, 5.5, 9.8) };
  const last: Stance = { ...kneel, hips: [0, -3.4, 10.8], chest: [0, 0.1, 0], head: [0.06, 0.12, 0.08], neck: [0, 0, 0], shrug: [-1, -1], hands: limbs(17.6, 3.6, 9.6) };
  const tipping: Stance = { ...last, hips: [0, -1.4, 11.4], sway: [0, 0.3, 0], chest: [0, 0.44, 0], head: [0, 0.4, 0], hands: limbs(18, 6, 10) };
  const falling: Stance = { ...last, hips: [0, 2.6, 10.8], sway: [0, 0.82, 0], chest: [0, 1.04, 0], head: [0, 0.86, 0], shrug: [0.6, 0.6], hands: [[-20.5, 22, 15], [20.5, 5, 12.6]], ...soles(-13.4, 1.4) };
  const down: Stance = { ...last, hips: [0, 5, 8.2], sway: [0, 1.46, 0], chest: [0, 1.56, 0], head: [0, 1.52, 0], neck: [0, 0, 0.4], shrug: [1.4, 1.4], hands: [[-22.6, 43, 6], [22.6, 5.6, 6]], flat: [0.25, 0.25], elbows: [[-1, -0.2, 0.25], [1, 0.2, 0.25]], ...soles(-15.6, 1.3) };
  const bounce: Stance = { ...down, hips: [0, 5, 8.9], chest: [0, 1.48, 0], head: [0, 1.36, 0], neck: [0, 0, 1.2], hands: [[-22.8, 43.2, 7.2], [22.8, 5.4, 7]] };
  // Un brazo le queda hacia delante y el otro junto al cuerpo.
  const rested: Stance = { ...down, head: [0.25, 1.56, 0.04], hands: [[-23.4, 43, 5.4], [23.2, 5.2, 5.4]] };
  const keys: readonly (readonly [number, Stance])[] = [
    [0, struck], [0.14, struck], [0.34, buckle], [FALL.knees, kneel], [0.6, sunk], [0.76, last], [0.93, tipping], [1.08, falling], [FALL.face, down], [1.28, bounce], [FALL.still, rested],
  ];
  return (t: number): Stance => track(keys, t);
}
