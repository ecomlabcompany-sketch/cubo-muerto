/** Recetas de todos los sonidos del juego. Se calculan al arrancar; no hay archivos de audio. */
import { TAU } from './math';
import { Rng } from './rng';

export const SAMPLE_RATE = 32000;

type Wave = 'sine' | 'square' | 'saw' | 'tri' | 'noise';

/** Una capa: onda o ruido, con su envolvente y su filtro. Frecuencias en Hz y tiempos en segundos. */
interface Layer {
  wave: Wave;
  /** Frecuencia inicial y final. */
  f?: readonly [number, number];
  /** Rapidez con la que la frecuencia (y el filtro) caen hacia su valor final. */
  sweep?: number;
  at?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** Caída exponencial: más alto, más corto. */
  decay: number;
  /** Vibrato: velocidad y profundidad. */
  vib?: readonly [number, number];
  low?: readonly [number, number];
  band?: readonly [number, number, number];
  /** Saturación. */
  drive?: number;
}

interface Recipe {
  layers: readonly Layer[];
  /** Volumen relativo en la mezcla. */
  gain: number;
  /** Cuántas veces puede sonar a la vez y espera mínima entre dos. */
  voices: number;
  gap: number;
  /** Versiones con tono distinto. */
  variants?: readonly number[];
  /** De qué lugar de la lista toma su textura. Sin esto, del suyo. */
  seat?: number;
}

const note = (f: number, at: number, dur: number, gain: number, wave: Wave = 'tri', decay = 9): Layer =>
  ({ wave, f: [f, f], at, dur, gain, decay, attack: 0.004, low: [4200, 2400] });

const RECIPES = {
  // Armas
  pistol: { gain: 0.5, voices: 4, gap: 0.03, layers: [
    { wave: 'noise', dur: 0.14, gain: 0.9, decay: 36, low: [7000, 800], sweep: 30 },
    { wave: 'sine', f: [215, 60], sweep: 38, dur: 0.13, gain: 0.85, decay: 25 },
    { wave: 'square', f: [1500, 380], sweep: 90, dur: 0.014, gain: 0.25, decay: 90 },
  ] },
  ak47: { gain: 0.5, voices: 5, gap: 0.03, variants: [1, 1.04, 0.95], layers: [
    { wave: 'noise', dur: 0.15, gain: 1, decay: 30, low: [6400, 560], sweep: 24, drive: 1.7 },
    { wave: 'sine', f: [208, 52], sweep: 32, dur: 0.15, gain: 1.05, decay: 21 },
    { wave: 'square', f: [1180, 340], sweep: 80, dur: 0.016, gain: 0.3, decay: 80 },
    // El cerrojo que va y vuelve.
    { wave: 'noise', at: 0.055, dur: 0.03, gain: 0.2, decay: 80, band: [2700, 1900, 2.4] },
  ] },
  shotgun: { gain: 0.72, voices: 3, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.36, gain: 1, decay: 12, low: [5600, 260], sweep: 13 },
    { wave: 'sine', f: [135, 37], sweep: 20, dur: 0.32, gain: 1, decay: 12, drive: 2 },
    { wave: 'noise', at: 0.25, dur: 0.035, gain: 0.2, decay: 70, band: [2300, 1500, 3] },
    { wave: 'noise', at: 0.34, dur: 0.04, gain: 0.25, decay: 60, band: [1700, 1200, 3] },
  ] },
  rocket: { gain: 0.6, voices: 3, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.55, gain: 0.9, attack: 0.02, decay: 6, band: [380, 1900, 0.8], sweep: 6 },
    { wave: 'saw', f: [96, 52], sweep: 6, dur: 0.4, gain: 0.5, decay: 8, low: [800, 200], drive: 2 },
    { wave: 'noise', dur: 0.05, gain: 0.6, decay: 60, low: [6000, 2000] },
  ] },
  rail: { gain: 0.6, voices: 3, gap: 0.05, layers: [
    { wave: 'saw', f: [2500, 85], sweep: 15, dur: 0.46, gain: 0.55, decay: 7, low: [7000, 500], },
    { wave: 'square', f: [1250, 58], sweep: 11, dur: 0.42, gain: 0.28, decay: 7, vib: [46, 0.12], low: [5000, 700] },
    { wave: 'noise', dur: 0.12, gain: 0.55, decay: 28, low: [9000, 1800] },
    { wave: 'sine', f: [95, 34], sweep: 9, dur: 0.45, gain: 0.8, decay: 8 },
  ] },
  throw: { gain: 0.3, voices: 3, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.2, gain: 1, attack: 0.04, decay: 14, band: [800, 2300, 1.2], sweep: 12 },
  ] },
  placeBarrel: { gain: 0.45, voices: 3, gap: 0.05, layers: [
    { wave: 'sine', f: [150, 86], sweep: 20, dur: 0.18, gain: 0.9, decay: 20 },
    { wave: 'tri', f: [414, 398], dur: 0.24, gain: 0.35, decay: 17 },
    { wave: 'tri', f: [736, 720], dur: 0.18, gain: 0.22, decay: 22 },
    { wave: 'noise', dur: 0.03, gain: 0.4, decay: 80, low: [3200, 900] },
  ] },
  placeBarricade: { gain: 0.42, voices: 3, gap: 0.05, variants: [1, 0.93], layers: [
    { wave: 'noise', dur: 0.05, gain: 0.8, decay: 60, low: [3800, 700] },
    { wave: 'sine', f: [150, 74], sweep: 26, dur: 0.16, gain: 1, decay: 22 },
    { wave: 'tri', f: [508, 498], dur: 0.34, gain: 0.34, decay: 13 },
    { wave: 'tri', f: [1210, 1190], dur: 0.22, gain: 0.2, decay: 20 },
  ] },
  placeTurret: { gain: 0.44, voices: 3, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.05, gain: 0.7, decay: 60, low: [3000, 700] },
    { wave: 'sine', f: [128, 70], sweep: 24, dur: 0.18, gain: 1, decay: 20 },
    { wave: 'tri', f: [392, 384], dur: 0.2, gain: 0.3, decay: 18 },
    // El motor que la despliega y el seguro que la fija.
    { wave: 'saw', f: [150, 320], sweep: 7, at: 0.1, dur: 0.34, gain: 0.3, attack: 0.04, decay: 3, low: [1500, 900] },
    { wave: 'noise', at: 0.44, dur: 0.03, gain: 0.5, decay: 80, band: [2400, 1700, 2] },
  ] },
  dismantle: { gain: 0.36, voices: 2, gap: 0.05, layers: [
    { wave: 'saw', f: [320, 130], sweep: 8, dur: 0.24, gain: 0.4, attack: 0.02, decay: 6, low: [1500, 700] },
    { wave: 'noise', at: 0.2, dur: 0.06, gain: 0.9, decay: 44, low: [2600, 600] },
    { wave: 'tri', f: [440, 420], at: 0.2, dur: 0.16, gain: 0.4, decay: 22 },
  ] },
  sentry: { gain: 0.25, voices: 4, gap: 0.045, variants: [1, 1.07, 0.94], layers: [
    { wave: 'noise', dur: 0.06, gain: 1, decay: 66, band: [3500, 1500, 0.8], sweep: 46 },
    { wave: 'sine', f: [330, 118], sweep: 60, dur: 0.055, gain: 0.7, decay: 50 },
  ] },
  mortar: { gain: 0.5, voices: 3, gap: 0.06, variants: [1, 0.92, 1.08], layers: [
    { wave: 'sine', f: [188, 46], sweep: 21, dur: 0.32, gain: 1.1, decay: 12, drive: 1.6 },
    { wave: 'noise', dur: 0.2, gain: 0.6, decay: 20, low: [1100, 180], sweep: 16 },
    { wave: 'noise', dur: 0.02, gain: 0.4, decay: 90, band: [2600, 1900, 2] },
  ] },
  launcher: { gain: 0.42, voices: 3, gap: 0.06, variants: [1, 1.08], layers: [
    { wave: 'noise', dur: 0.44, gain: 0.9, attack: 0.012, decay: 8, band: [520, 2300, 0.9], sweep: 7 },
    { wave: 'saw', f: [132, 66], sweep: 9, dur: 0.24, gain: 0.45, decay: 12, low: [900, 260], drive: 1.6 },
  ] },
  placeTrap: { gain: 0.32, voices: 3, gap: 0.05, layers: [
    { wave: 'square', f: [880, 880], dur: 0.05, gain: 0.3, decay: 30, low: [3000, 2000] },
    { wave: 'sine', f: [310, 190], sweep: 30, dur: 0.08, gain: 0.7, decay: 30 },
    { wave: 'noise', dur: 0.03, gain: 0.35, decay: 80, band: [2400, 1800, 2] },
  ] },
  armed: { gain: 0.2, voices: 2, gap: 0.05, layers: [note(1480, 0, 0.05, 0.6, 'square', 26), note(1865, 0.07, 0.06, 0.6, 'square', 26)] },
  detonate: { gain: 0.25, voices: 2, gap: 0.05, layers: [note(1175, 0, 0.05, 0.7, 'square', 24)] },
  // Explosiones e impactos
  boom: { gain: 0.95, voices: 5, gap: 0.035, variants: [1, 0.9, 1.1], layers: [
    { wave: 'noise', dur: 1.15, gain: 1, decay: 4.4, low: [3000, 65], sweep: 7, drive: 2.6 },
    { wave: 'sine', f: [96, 25], sweep: 6.5, dur: 0.95, gain: 1.15, decay: 4.6 },
    { wave: 'noise', dur: 0.05, gain: 0.8, decay: 60, low: [9000, 3000] },
  ] },
  boomSmall: { gain: 0.5, voices: 4, gap: 0.04, variants: [1, 1.12, 0.92], layers: [
    { wave: 'noise', dur: 0.5, gain: 1, decay: 9, low: [3400, 130], sweep: 12, drive: 2 },
    { wave: 'sine', f: [128, 40], sweep: 12, dur: 0.4, gain: 0.9, decay: 10 },
  ] },
  flesh: { gain: 0.26, voices: 4, gap: 0.035, variants: [1, 0.86, 1.16], layers: [
    { wave: 'noise', dur: 0.09, gain: 1, decay: 42, low: [1700, 380], sweep: 30 },
    { wave: 'sine', f: [195, 88], sweep: 30, dur: 0.08, gain: 0.6, decay: 38 },
  ] },
  wood: { gain: 0.22, voices: 3, gap: 0.05, variants: [1, 1.12, 0.9], layers: [
    { wave: 'noise', dur: 0.07, gain: 1, decay: 50, band: [1300, 620, 2] },
    { wave: 'sine', f: [240, 150], sweep: 30, dur: 0.06, gain: 0.6, decay: 45 },
  ] },
  metalHit: { gain: 0.2, voices: 3, gap: 0.055, variants: [1, 1.13, 0.9], layers: [
    { wave: 'noise', dur: 0.03, gain: 0.7, decay: 80, band: [3000, 2000, 1.4] },
    { wave: 'tri', f: [936, 912], dur: 0.12, gain: 0.8, decay: 30 },
    { wave: 'tri', f: [1580, 1560], dur: 0.08, gain: 0.45, decay: 42 },
  ] },
  bounce: { gain: 0.2, voices: 3, gap: 0.04, layers: [
    { wave: 'tri', f: [1900, 1680], dur: 0.08, gain: 0.7, decay: 46 },
    { wave: 'tri', f: [3120, 3050], dur: 0.05, gain: 0.35, decay: 62 },
  ] },
  barricadeBreak: { gain: 0.5, voices: 3, gap: 0.06, variants: [1, 0.9], layers: [
    { wave: 'noise', dur: 0.12, gain: 1, decay: 28, low: [3200, 500] },
    { wave: 'sine', f: [140, 60], sweep: 14, dur: 0.2, gain: 0.8, decay: 15 },
    { wave: 'tri', f: [430, 402], dur: 0.4, gain: 0.5, decay: 10 },
    // Las vigas caen al suelo una tras otra.
    { wave: 'tri', f: [690, 668], at: 0.11, dur: 0.26, gain: 0.4, decay: 15 },
    { wave: 'tri', f: [548, 530], at: 0.23, dur: 0.24, gain: 0.32, decay: 17 },
    { wave: 'noise', at: 0.11, dur: 0.05, gain: 0.4, decay: 50, band: [2200, 1200, 1.4] },
  ] },
  turretBreak: { gain: 0.62, voices: 3, gap: 0.06, variants: [1, 0.9], layers: [
    { wave: 'noise', dur: 0.6, gain: 1, decay: 8, low: [3400, 140], sweep: 11, drive: 2 },
    { wave: 'sine', f: [120, 38], sweep: 12, dur: 0.42, gain: 0.9, decay: 9 },
    { wave: 'tri', f: [356, 330], at: 0.02, dur: 0.44, gain: 0.4, decay: 9 },
    { wave: 'tri', f: [812, 784], at: 0.16, dur: 0.22, gain: 0.26, decay: 17 },
  ] },
  // Enemigos
  groan: { gain: 0.24, voices: 3, gap: 0.25, variants: [1, 0.84, 1.18, 0.94], layers: [
    { wave: 'saw', f: [94, 72], sweep: 2, dur: 0.95, gain: 1, attack: 0.14, decay: 2, vib: [5.4, 0.05], band: [540, 420, 4] },
    { wave: 'saw', f: [94, 72], sweep: 2, dur: 0.95, gain: 0.6, attack: 0.14, decay: 2.4, vib: [5.4, 0.05], band: [1020, 860, 6] },
    { wave: 'noise', dur: 0.9, gain: 0.12, attack: 0.16, decay: 2.6, band: [700, 500, 1] },
  ] },
  zombieDie: { gain: 0.36, voices: 4, gap: 0.04, variants: [1, 0.86, 1.14, 0.95], layers: [
    { wave: 'saw', f: [128, 50], sweep: 5, dur: 0.42, gain: 1, attack: 0.01, decay: 6.5, band: [700, 280, 2.6] },
    { wave: 'noise', dur: 0.17, gain: 0.8, decay: 21, low: [2000, 300], sweep: 14 },
  ] },
  swing: { gain: 0.2, voices: 3, gap: 0.07, layers: [
    { wave: 'noise', dur: 0.14, gain: 1, attack: 0.03, decay: 20, band: [560, 1500, 1.3], sweep: 14 },
  ] },
  devilRoar: { gain: 0.6, voices: 2, gap: 0.3, variants: [1, 0.9], layers: [
    { wave: 'saw', f: [66, 42], sweep: 2, dur: 1.35, gain: 1, attack: 0.09, decay: 2.2, vib: [27, 0.2], low: [1100, 280], drive: 4 },
    { wave: 'noise', dur: 1.2, gain: 0.35, attack: 0.1, decay: 2.6, band: [480, 260, 1.6] },
  ] },
  devilHurt: { gain: 0.3, voices: 2, gap: 0.09, variants: [1, 1.1], layers: [
    { wave: 'saw', f: [112, 68], sweep: 14, dur: 0.15, gain: 1, decay: 20, low: [1000, 380], drive: 3 },
  ] },
  devilDie: { gain: 0.8, voices: 2, gap: 0.2, layers: [
    { wave: 'saw', f: [96, 26], sweep: 2.4, dur: 1.6, gain: 1, attack: 0.02, decay: 2, vib: [21, 0.22], low: [1500, 160], drive: 4 },
    { wave: 'noise', dur: 1.2, gain: 0.8, decay: 4, low: [2400, 80], sweep: 5, drive: 2 },
  ] },
  fireball: { gain: 0.42, voices: 3, gap: 0.08, layers: [
    { wave: 'noise', dur: 0.55, gain: 1, attack: 0.03, decay: 6.5, band: [280, 950, 0.8], sweep: 6 },
    { wave: 'saw', f: [150, 62], sweep: 9, dur: 0.32, gain: 0.45, decay: 9, low: [900, 260], drive: 2 },
  ] },
  fireballEnd: { gain: 0.42, voices: 3, gap: 0.06, layers: [
    { wave: 'noise', dur: 0.28, gain: 1, decay: 14, low: [2200, 180], sweep: 12 },
    { wave: 'sine', f: [130, 48], sweep: 14, dur: 0.22, gain: 0.8, decay: 15 },
  ] },
  // Jugadores
  hurt: { gain: 0.42, voices: 2, gap: 0.12, variants: [1, 1.08, 0.94], layers: [
    { wave: 'saw', f: [236, 128], sweep: 12, dur: 0.18, gain: 1, attack: 0.004, decay: 15, band: [860, 480, 1.8] },
    { wave: 'sine', f: [160, 76], sweep: 22, dur: 0.12, gain: 0.9, decay: 22 },
  ] },
  die: { gain: 0.6, voices: 2, gap: 0.1, layers: [
    { wave: 'saw', f: [250, 56], sweep: 3, dur: 0.9, gain: 1, decay: 4, band: [960, 280, 1.8], drive: 1.5 },
    { wave: 'sine', f: [92, 38], sweep: 16, at: 0.4, dur: 0.3, gain: 1, decay: 13 },
    { wave: 'noise', at: 0.4, dur: 0.12, gain: 0.5, decay: 28, low: [900, 240] },
  ] },
  spawn: { gain: 0.3, voices: 2, gap: 0.1, layers: [note(330, 0, 0.1, 0.7), note(494, 0.07, 0.1, 0.7), note(660, 0.14, 0.24, 0.7)] },
  empty: { gain: 0.2, voices: 1, gap: 0.12, layers: [
    { wave: 'square', f: [210, 150], dur: 0.03, gain: 0.5, decay: 60, low: [1800, 900] },
    { wave: 'noise', dur: 0.02, gain: 0.5, decay: 90, band: [2600, 2200, 2] },
  ] },
  switch: { gain: 0.24, voices: 2, gap: 0.03, layers: [
    { wave: 'noise', dur: 0.02, gain: 1, decay: 90, band: [3000, 2600, 2.4] },
    { wave: 'noise', at: 0.04, dur: 0.03, gain: 1, decay: 80, band: [2000, 1600, 2.4] },
  ] },
  // Progreso
  crate: { gain: 0.42, voices: 2, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.06, gain: 0.6, decay: 45, low: [2600, 600] },
    note(587, 0.01, 0.1, 0.7), note(880, 0.085, 0.24, 0.8),
  ] },
  crateSpawn: { gain: 0.14, voices: 2, gap: 0.1, layers: [{ wave: 'sine', f: [420, 720], sweep: 14, dur: 0.16, gain: 1, decay: 14 }] },
  weapon: { gain: 0.5, voices: 1, gap: 0.05, layers: [
    note(523, 0, 0.12, 0.6, 'square'), note(659, 0.08, 0.12, 0.6, 'square'), note(784, 0.16, 0.12, 0.6, 'square'),
    note(1047, 0.24, 0.42, 0.7, 'square', 6), note(523, 0.24, 0.42, 0.5, 'tri', 6),
  ] },
  upgrade: { gain: 0.36, voices: 2, gap: 0.05, layers: [note(784, 0, 0.1, 0.8), note(1175, 0.075, 0.26, 0.8, 'tri', 10)] },
  comboDown: { gain: 0.14, voices: 1, gap: 0.12, layers: [{ wave: 'tri', f: [400, 318], sweep: 16, dur: 0.12, gain: 1, decay: 16 }] },
  wave: { gain: 0.5, voices: 1, gap: 0.2, layers: [
    { wave: 'saw', f: [98, 98], dur: 1.1, gain: 0.6, attack: 0.06, decay: 2.6, low: [1700, 260], sweep: 3 },
    { wave: 'saw', f: [147, 147], dur: 1.1, gain: 0.45, attack: 0.09, decay: 2.8, low: [1700, 260], sweep: 3 },
    { wave: 'sine', f: [92, 42], sweep: 12, dur: 0.5, gain: 1, decay: 7 },
  ] },
  duelKill: { gain: 0.4, voices: 1, gap: 0.05, layers: [note(392, 0, 0.1, 0.8, 'square'), note(588, 0.08, 0.26, 0.8, 'square')] },
  win: { gain: 0.5, voices: 1, gap: 0.5, layers: [
    note(392, 0, 0.14, 0.6, 'square'), note(523, 0.13, 0.14, 0.6, 'square'), note(659, 0.26, 0.14, 0.6, 'square'),
    note(784, 0.39, 0.7, 0.7, 'square', 4), note(392, 0.39, 0.7, 0.5, 'tri', 4),
  ] },
  gameOver: { gain: 0.45, voices: 1, gap: 0.5, layers: [
    note(220, 0, 0.3, 0.7, 'saw', 5), note(185, 0.26, 0.3, 0.7, 'saw', 5), note(156, 0.52, 0.3, 0.7, 'saw', 5),
    note(110, 0.78, 1.1, 0.9, 'saw', 2.6), note(55, 0.78, 1.1, 0.9, 'sine', 2.6),
  ] },
  // Menús
  hover: { gain: 0.1, voices: 2, gap: 0.02, layers: [{ wave: 'tri', f: [640, 600], dur: 0.03, gain: 1, decay: 60 }] },
  click: { gain: 0.24, voices: 2, gap: 0.02, layers: [
    { wave: 'square', f: [330, 520], sweep: 40, dur: 0.06, gain: 0.4, decay: 40, low: [2600, 1400] },
    { wave: 'noise', dur: 0.03, gain: 0.7, decay: 70, low: [2000, 700] },
  ] },
  back: { gain: 0.22, voices: 2, gap: 0.02, layers: [{ wave: 'square', f: [430, 250], sweep: 30, dur: 0.08, gain: 0.5, decay: 32, low: [2400, 900] }] },
  pause: { gain: 0.26, voices: 1, gap: 0.05, layers: [note(523, 0, 0.09, 0.7), note(392, 0.08, 0.18, 0.7)] },
  // Lanzallamas: `flame` se repite encimándose mientras sale el chorro, así suena continuo.
  flame: { gain: 0.21, voices: 5, gap: 0.13, variants: [1, 0.93, 1.07, 0.97], layers: [
    { wave: 'noise', dur: 0.5, gain: 1.6, attack: 0.1, decay: 3.4, low: [520, 240], sweep: 4 },
    { wave: 'noise', dur: 0.42, gain: 0.32, attack: 0.08, decay: 4.2, band: [1300, 800, 1], sweep: 4 },
  ] },
  ignite: { gain: 0.46, voices: 2, gap: 0.2, layers: [
    { wave: 'noise', dur: 0.36, gain: 1, attack: 0.03, decay: 9, band: [400, 1600, 0.8], sweep: 8 },
    { wave: 'sine', f: [126, 58], sweep: 10, dur: 0.28, gain: 0.8, attack: 0.02, decay: 12 },
  ] },
  sizzle: { gain: 0.2, voices: 3, gap: 0.07, variants: [1, 1.12, 0.9], layers: [
    { wave: 'noise', dur: 0.5, gain: 1, attack: 0.02, decay: 7, band: [5200, 3000, 1.1], sweep: 5 },
    { wave: 'noise', dur: 0.2, gain: 0.6, decay: 16, low: [1400, 300], sweep: 12 },
  ] },
  // Apoyo en helicóptero. Los sonidos nuevos van al final: la textura de cada uno depende de su lugar en la lista.
  // `rotor` son cuatro golpes de pala exactos: así se repite sin que se note la unión.
  rotor: { gain: 0.62, voices: 1, gap: 0, layers: [
    ...[0, 1, 2, 3].flatMap((k): Layer[] => [
      { wave: 'noise', at: k / 12, dur: 1 / 12, gain: 1, attack: 0.007, decay: 27, low: [1050, 210], sweep: 19 },
      { wave: 'sine', f: [98, 50], sweep: 22, at: k / 12, dur: 1 / 12, gain: 1.15, attack: 0.004, decay: 23 },
    ]),
    { wave: 'noise', dur: 4 / 12, gain: 0.13, decay: 0, band: [2300, 2300, 7] },
  ] },
  signal: { gain: 0.4, voices: 3, gap: 0.08, layers: [
    { wave: 'sine', f: [460, 150], sweep: 32, dur: 0.09, gain: 0.9, decay: 38 },
    { wave: 'noise', at: 0.03, dur: 1.7, gain: 0.8, attack: 0.05, decay: 2.1, band: [4100, 2300, 0.8], sweep: 2 },
  ] },
  ropes: { gain: 0.34, voices: 2, gap: 0.1, layers: [0, 0.07, 0.14].map((at): Layer => (
    { wave: 'noise', at, dur: 0.2, gain: 1, attack: 0.03, decay: 14, band: [700, 2700, 1.3], sweep: 11 }
  )) },
  boots: { gain: 0.36, voices: 3, gap: 0.05, variants: [1, 1.08, 0.93], layers: [
    { wave: 'sine', f: [156, 60], sweep: 26, dur: 0.15, gain: 1, decay: 23 },
    { wave: 'noise', dur: 0.09, gain: 0.7, decay: 38, low: [1500, 300], sweep: 20 },
    { wave: 'noise', at: 0.05, dur: 0.04, gain: 0.22, decay: 70, band: [2700, 1900, 2] },
  ] },
  // La pistola de los agentes: más seca que la del jugador, y con sus propias voces para no quitarle las suyas.
  sidearm: { gain: 0.27, voices: 4, gap: 0.045, variants: [1, 1.06, 0.95], layers: [
    { wave: 'noise', dur: 0.12, gain: 0.95, decay: 42, low: [6200, 900], sweep: 32 },
    { wave: 'sine', f: [236, 74], sweep: 42, dur: 0.1, gain: 0.8, decay: 30 },
  ] },
  grunt: { gain: 0.24, voices: 2, gap: 0.2, variants: [1, 1.12, 0.9], layers: [
    { wave: 'saw', f: [214, 124], sweep: 13, dur: 0.16, gain: 1, attack: 0.005, decay: 17, band: [920, 560, 2] },
    { wave: 'sine', f: [150, 78], sweep: 22, dur: 0.1, gain: 0.7, decay: 24 },
  ] },
  // La M16 de los soldados: más aguda y seca que la AK-47, para que cada ráfaga se oiga como tres golpes.
  m16: { gain: 0.26, voices: 6, gap: 0.03, variants: [1, 1.05, 0.96], layers: [
    { wave: 'noise', dur: 0.1, gain: 1, decay: 48, low: [8400, 1100], sweep: 38, drive: 1.5 },
    { wave: 'sine', f: [262, 80], sweep: 46, dur: 0.085, gain: 0.85, decay: 35 },
    { wave: 'square', f: [1720, 540], sweep: 96, dur: 0.012, gain: 0.26, decay: 96 },
  ] },
  // La minigun, la del Juggernaut y la del jugador: cada bala es un golpe grave y corto. A diez por segundo se encadenan, y el zumbido de los
  // cañones, que dura más que la espera entre una y otra, los une.
  minigun: { gain: 0.34, voices: 6, gap: 0.045, variants: [1, 1.04, 0.95], layers: [
    { wave: 'noise', dur: 0.14, gain: 1, decay: 30, low: [4400, 300], sweep: 25, drive: 2.2 },
    { wave: 'sine', f: [152, 40], sweep: 28, dur: 0.16, gain: 1.25, decay: 18, drive: 1.4 },
    { wave: 'square', f: [880, 250], sweep: 80, dur: 0.014, gain: 0.26, decay: 88 },
    { wave: 'saw', f: [392, 376], dur: 0.19, gain: 0.16, attack: 0.03, decay: 5, band: [1180, 1120, 6] },
  ] },
  // Su bota: un golpe sordo y, encima, la canillera que suena a metal.
  stomp: { gain: 0.34, voices: 3, gap: 0.09, variants: [1, 0.93, 1.06], layers: [
    { wave: 'sine', f: [94, 36], sweep: 18, dur: 0.22, gain: 1.2, decay: 16 },
    { wave: 'noise', dur: 0.07, gain: 0.6, decay: 44, low: [950, 200], sweep: 20 },
    { wave: 'tri', f: [322, 308], at: 0.012, dur: 0.16, gain: 0.26, decay: 21 },
    { wave: 'tri', f: [764, 742], at: 0.02, dur: 0.1, gain: 0.14, decay: 32 },
  ] },
  // Un golpe contra su armadura.
  clank: { gain: 0.28, voices: 2, gap: 0.12, variants: [1, 1.1, 0.9], layers: [
    { wave: 'noise', dur: 0.03, gain: 0.6, decay: 80, band: [2600, 1700, 1.5] },
    { wave: 'tri', f: [518, 502], dur: 0.2, gain: 0.8, decay: 19 },
    { wave: 'tri', f: [1136, 1112], dur: 0.12, gain: 0.4, decay: 31 },
    { wave: 'sine', f: [142, 70], sweep: 26, dur: 0.1, gain: 0.7, decay: 25 },
  ] },
  // Malacate del Cóndor: el seguro que se suelta y el motor que va soltando cable.
  winch: { gain: 0.3, voices: 2, gap: 0.2, layers: [
    { wave: 'noise', dur: 0.05, gain: 0.8, decay: 60, band: [2200, 1500, 2] },
    { wave: 'saw', f: [104, 158], sweep: 4, at: 0.05, dur: 2.05, gain: 0.5, attack: 0.14, decay: 0.8, vib: [31, 0.025], low: [900, 620] },
    { wave: 'noise', at: 0.05, dur: 2.05, gain: 0.2, attack: 0.12, decay: 0.8, band: [1500, 1250, 4] },
  ] },
  // La UZI, con la textura que tuvo siempre: la del segundo lugar, que ahora es de la AK-47.
  uzi: { gain: 0.38, voices: 5, gap: 0.03, variants: [1, 1.05, 0.96], seat: 1, layers: [
    { wave: 'noise', dur: 0.08, gain: 1, decay: 55, band: [2900, 1100, 0.7], sweep: 40 },
    { wave: 'sine', f: [270, 92], sweep: 55, dur: 0.07, gain: 0.75, decay: 42 },
  ] },
  // El preso gigante al entrar: toma aire, el bramido sube y se va quebrando, y al final le suenan las cadenas.
  convictRoar: { gain: 0.72, voices: 2, gap: 0.4, variants: [1, 0.92], layers: [
    { wave: 'noise', dur: 0.32, gain: 0.3, attack: 0.16, decay: 4, band: [380, 900, 1.4], sweep: 5 },
    { wave: 'saw', f: [62, 104], sweep: 7, at: 0.2, dur: 0.55, gain: 0.95, attack: 0.07, decay: 1.6, vib: [13, 0.06], low: [500, 1500], drive: 4 },
    { wave: 'saw', f: [104, 47], sweep: 1.9, at: 0.62, dur: 1.45, gain: 1.05, attack: 0.05, decay: 1.7, vib: [18, 0.12], low: [1500, 260], drive: 5 },
    { wave: 'sine', f: [58, 36], sweep: 1.6, at: 0.22, dur: 1.75, gain: 0.7, attack: 0.1, decay: 1.5 },
    { wave: 'noise', at: 0.24, dur: 1.7, gain: 0.34, attack: 0.12, decay: 1.9, band: [720, 300, 1.1], sweep: 2 },
    { wave: 'tri', f: [1210, 1170], at: 1.36, dur: 0.12, gain: 0.14, decay: 34 },
    { wave: 'tri', f: [1580, 1520], at: 1.45, dur: 0.1, gain: 0.12, decay: 38 },
    { wave: 'tri', f: [1040, 1010], at: 1.56, dur: 0.14, gain: 0.12, decay: 30 },
  ] },
  // Los dos puños contra el suelo.
  slam: { gain: 0.62, voices: 3, gap: 0.08, variants: [1, 0.93, 1.06], layers: [
    { wave: 'sine', f: [104, 30], sweep: 17, dur: 0.34, gain: 1.3, decay: 11 },
    { wave: 'noise', dur: 0.13, gain: 0.9, decay: 27, low: [1500, 180], sweep: 18, drive: 1.6 },
    { wave: 'tri', f: [640, 612], at: 0.02, dur: 0.14, gain: 0.2, decay: 26 },
    { wave: 'tri', f: [1130, 1090], at: 0.045, dur: 0.1, gain: 0.13, decay: 34 },
  ] },
  // Se queda sin aire, da de rodillas y se desploma de cara.
  convictDie: { gain: 0.78, voices: 2, gap: 0.2, layers: [
    { wave: 'saw', f: [126, 52], sweep: 2.4, dur: 1.05, gain: 0.9, attack: 0.03, decay: 2.3, vib: [15, 0.09], low: [1500, 240], drive: 4 },
    { wave: 'noise', dur: 0.95, gain: 0.26, attack: 0.06, decay: 2.7, band: [640, 300, 1.2] },
    { wave: 'sine', f: [92, 34], sweep: 18, at: 0.5, dur: 0.24, gain: 0.8, decay: 15 },
    { wave: 'sine', f: [110, 26], sweep: 13, at: 1.2, dur: 0.5, gain: 1.4, decay: 8 },
    { wave: 'noise', at: 1.2, dur: 0.22, gain: 0.9, decay: 17, low: [1200, 140], sweep: 14, drive: 1.6 },
    { wave: 'tri', f: [980, 950], at: 1.25, dur: 0.12, gain: 0.16, decay: 30 },
    { wave: 'tri', f: [1330, 1290], at: 1.33, dur: 0.1, gain: 0.12, decay: 34 },
  ] },
  // La puerta de un refugio: rueda por su riel y, al cerrarse, da el golpe y cae la tranca.
  doorSlide: { gain: 0.42, voices: 2, gap: 0.06, layers: [
    { wave: 'noise', dur: 0.34, gain: 0.75, attack: 0.04, decay: 5, band: [500, 900, 1.4], sweep: 4 },
    { wave: 'saw', f: [72, 98], sweep: 5, dur: 0.34, gain: 0.55, attack: 0.03, decay: 5, low: [760, 420], drive: 2 },
    { wave: 'tri', f: [1340, 1190], sweep: 6, at: 0.03, dur: 0.22, gain: 0.1, attack: 0.02, decay: 9, vib: [31, 0.05] },
    { wave: 'noise', at: 0.29, dur: 0.05, gain: 0.7, decay: 60, low: [2400, 500] },
  ] },
  doorShut: { gain: 0.6, voices: 2, gap: 0.06, layers: [
    { wave: 'sine', f: [122, 44], sweep: 22, dur: 0.3, gain: 1.25, decay: 13 },
    { wave: 'noise', dur: 0.09, gain: 0.9, decay: 40, low: [2800, 300], sweep: 24, drive: 1.6 },
    { wave: 'tri', f: [318, 306], dur: 0.5, gain: 0.42, decay: 9 },
    { wave: 'tri', f: [742, 726], dur: 0.36, gain: 0.22, decay: 12 },
    { wave: 'noise', at: 0.14, dur: 0.04, gain: 0.55, decay: 70, band: [2100, 1500, 2.4] },
    { wave: 'tri', f: [980, 955], at: 0.14, dur: 0.16, gain: 0.2, decay: 24 },
  ] },
  // La M16 del jugador: la de los soldados con más cuerpo, y con sus propias voces para que ellos no se las quiten.
  carbine: { gain: 0.42, voices: 5, gap: 0.03, variants: [1, 1.05, 0.96], layers: [
    { wave: 'noise', dur: 0.11, gain: 1, decay: 42, low: [8000, 900], sweep: 34, drive: 1.6 },
    { wave: 'sine', f: [248, 70], sweep: 42, dur: 0.1, gain: 0.95, decay: 30 },
    { wave: 'square', f: [1720, 540], sweep: 96, dur: 0.012, gain: 0.26, decay: 96 },
  ] },
  // Comprar: el broche del baúl y las monedas que caen una sobre otra.
  buy: { gain: 0.4, voices: 2, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.04, gain: 0.5, decay: 70, band: [2400, 1700, 2] },
    note(1568, 0.03, 0.09, 0.5, 'tri', 22), note(2093, 0.09, 0.1, 0.55, 'tri', 20), note(2637, 0.15, 0.3, 0.6, 'tri', 11),
    { wave: 'tri', f: [3950, 3900], at: 0.15, dur: 0.18, gain: 0.2, decay: 18 },
  ] },
  // El premio de la racha: tres monedas que suben.
  bonus: { gain: 0.3, voices: 1, gap: 0.1, layers: [note(988, 0, 0.1, 0.7), note(1319, 0.08, 0.1, 0.7), note(1976, 0.16, 0.34, 0.8, 'tri', 9)] },
  // Recargar: sale el cargador vacío y, al terminar, entra el nuevo y se monta el cerrojo.
  reloadOut: { gain: 0.26, voices: 2, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.03, gain: 0.9, decay: 75, band: [2300, 1700, 2.2] },
    { wave: 'noise', at: 0.05, dur: 0.12, gain: 0.45, attack: 0.02, decay: 22, band: [1500, 700, 1.4] },
    { wave: 'sine', f: [190, 120], sweep: 26, at: 0.05, dur: 0.09, gain: 0.4, decay: 30 },
  ] },
  reloadIn: { gain: 0.34, voices: 2, gap: 0.05, layers: [
    { wave: 'noise', dur: 0.04, gain: 0.9, decay: 62, low: [2600, 600] },
    { wave: 'sine', f: [210, 110], sweep: 30, dur: 0.09, gain: 0.8, decay: 30 },
    { wave: 'noise', at: 0.1, dur: 0.05, gain: 0.7, attack: 0.008, decay: 48, band: [1900, 2700, 2.2] },
    { wave: 'noise', at: 0.17, dur: 0.035, gain: 0.9, decay: 75, band: [3000, 2000, 2.2] },
    { wave: 'tri', f: [890, 860], at: 0.17, dur: 0.09, gain: 0.3, decay: 34 },
  ] },
  // Los platillos del señuelo: el golpe, el brillo que se abre y se apaga, y los tonos torcidos del metal.
  cymbals: { gain: 0.3, voices: 5, gap: 0.04, variants: [1, 1.05, 0.96], layers: [
    { wave: 'noise', dur: 0.014, gain: 0.7, decay: 150, low: [9000, 5000] },
    { wave: 'noise', dur: 0.4, gain: 1, attack: 0.002, decay: 11, band: [7800, 6000, 1.1], sweep: 6 },
    { wave: 'noise', dur: 0.22, gain: 0.7, decay: 22, band: [3900, 3200, 1.6] },
    { wave: 'square', f: [1183, 1174], dur: 0.34, gain: 0.2, decay: 11, band: [4300, 3800, 1.3] },
    { wave: 'square', f: [1741, 1728], dur: 0.3, gain: 0.16, decay: 13, band: [5400, 4700, 1.3] },
    { wave: 'tri', f: [618, 611], dur: 0.18, gain: 0.22, decay: 19 },
  ] },
  // El molotov: la botella se rompe y la gasolina prende de golpe.
  smash: { gain: 0.62, voices: 3, gap: 0.05, variants: [1, 1.07, 0.93], layers: [
    { wave: 'noise', dur: 0.06, gain: 1, decay: 52, band: [5600, 3600, 1.1] },
    // Los vidrios que caen, cada uno con su tono.
    ...[[3120, 0, 0.42], [4310, 0.008, 0.34], [5230, 0.03, 0.3], [3840, 0.062, 0.26], [6100, 0.09, 0.2], [4720, 0.13, 0.16], [5650, 0.18, 0.11]].map(([f, at, gain]): Layer => (
      { wave: 'tri', f: [f, f * 0.97], at, dur: 0.13, gain, decay: 30 }
    )),
    { wave: 'noise', at: 0.035, dur: 0.75, gain: 1.25, attack: 0.07, decay: 5.4, low: [1250, 240], sweep: 5 },
    { wave: 'sine', f: [118, 46], sweep: 9, at: 0.03, dur: 0.42, gain: 1, attack: 0.03, decay: 8 },
  ] },
  // El piso mientras arde: un soplo grave y chasquidos sueltos. Se repite, así que ni sube al empezar ni baja al terminar.
  crackle: { gain: 0.3, voices: 1, gap: 0, layers: [
    { wave: 'noise', dur: 1.6, gain: 0.5, decay: 0, low: [420, 420] },
    { wave: 'noise', dur: 1.6, gain: 0.1, decay: 0, band: [1500, 1500, 0.8] },
    ...[0.05, 0.13, 0.19, 0.34, 0.41, 0.57, 0.62, 0.78, 0.9, 0.97, 1.12, 1.19, 1.33, 1.41, 1.5].map((at, i): Layer => (
      { wave: 'noise', at, dur: 0.03 + (i % 3) * 0.012, gain: 0.5 + ((i * 7) % 5) * 0.16, decay: 95 - (i % 4) * 14, band: [2300 + ((i * 13) % 7) * 420, 1700, 1.6] }
    )),
  ] },
  // Una gaseosa: la tapa salta, el gas se escapa y tres tragos.
  soda: { gain: 0.42, voices: 2, gap: 0.1, layers: [
    { wave: 'tri', f: [1900, 1150], sweep: 40, dur: 0.05, gain: 0.7, decay: 55 },
    { wave: 'noise', dur: 0.02, gain: 0.8, decay: 110, band: [3600, 2600, 1.8] },
    { wave: 'noise', at: 0.012, dur: 0.42, gain: 0.5, attack: 0.012, decay: 8.5, band: [7200, 5200, 0.9], sweep: 5 },
    ...[0.27, 0.51, 0.75].flatMap((at): Layer[] => [
      { wave: 'sine', f: [165, 330], sweep: 22, at, dur: 0.1, gain: 0.85, attack: 0.012, decay: 24 },
      { wave: 'noise', at, dur: 0.05, gain: 0.22, attack: 0.008, decay: 50, band: [900, 520, 1.6] },
    ]),
  ] },
  // Ya hizo efecto: tres notas que suben con un poco de gas.
  boost: { gain: 0.32, voices: 2, gap: 0.1, layers: [
    note(659, 0, 0.12, 0.7), note(988, 0.08, 0.12, 0.7), note(1319, 0.16, 0.4, 0.85, 'tri', 8),
    { wave: 'noise', at: 0.14, dur: 0.3, gain: 0.14, attack: 0.04, decay: 10, band: [7600, 6000, 1] },
  ] },
} satisfies Record<string, Recipe>;

export type SoundId = keyof typeof RECIPES;
export const SOUND_IDS = Object.keys(RECIPES) as SoundId[];
export const recipeOf = (id: SoundId): Recipe => RECIPES[id];

/** Calcula las muestras de un sonido. `pitch` lo hace más agudo o más grave. */
export function renderSound(id: SoundId, pitch = 1): Float32Array {
  const { layers, seat = SOUND_IDS.indexOf(id) } = recipeOf(id);
  const length = Math.max(...layers.map((l) => (l.at ?? 0) + l.dur)) / pitch;
  const out = new Float32Array(Math.ceil(length * SAMPLE_RATE));
  const rng = new Rng(seat * 131 + 17);
  for (const layer of layers) addLayer(out, layer, pitch, rng);
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] *= 0.92 / peak;
  return out;
}

function addLayer(out: Float32Array, l: Layer, pitch: number, rng: Rng): void {
  const start = Math.floor(((l.at ?? 0) / pitch) * SAMPLE_RATE);
  const n = Math.min(out.length - start, Math.floor((l.dur / pitch) * SAMPLE_RATE));
  const [f0, f1] = l.f ?? [0, 0];
  const attack = l.attack ?? 0.001;
  const filter = l.band ?? l.low;
  const damping = l.band ? 1 / l.band[2] : 1.25;
  let phase = 0;
  let low = 0;
  let band = 0;
  for (let i = 0; i < n; i++) {
    const t = (i / SAMPLE_RATE) * pitch;
    const glide = l.sweep ? Math.exp(-l.sweep * t) : 1 - t / l.dur;
    let v: number;
    if (l.wave === 'noise') v = rng.next() * 2 - 1;
    else {
      let f = (f1 + (f0 - f1) * glide) * pitch;
      if (l.vib) f *= 1 + Math.sin(t * l.vib[0] * TAU) * l.vib[1];
      phase = (phase + f / SAMPLE_RATE) % 1;
      v = l.wave === 'sine' ? Math.sin(phase * TAU)
        : l.wave === 'square' ? (phase < 0.5 ? 0.8 : -0.8)
        : l.wave === 'saw' ? phase * 2 - 1
        : 1 - Math.abs(phase * 4 - 2);
    }
    if (filter) {
      // Filtro de estado variable, dos pasadas por muestra para que sea estable en agudos.
      const cutoff = Math.min(SAMPLE_RATE * 0.3, (filter[1] + (filter[0] - filter[1]) * glide) * pitch);
      const k = 2 * Math.sin((Math.PI * cutoff) / (SAMPLE_RATE * 2));
      for (let pass = 0; pass < 2; pass++) {
        low += k * band;
        band += k * (v - low - damping * band);
      }
      v = l.band ? band * damping : low;
    }
    if (l.drive) v = Math.tanh(v * l.drive);
    const tail = Math.min(1, (n - i) / (SAMPLE_RATE * 0.006));
    out[start + i] += v * l.gain * Math.min(1, t / attack) * Math.exp(-l.decay * t) * tail;
  }
}
