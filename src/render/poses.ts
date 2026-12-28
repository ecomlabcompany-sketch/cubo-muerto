/**
 * La receta de cada postura de los enemigos, de los equipos de apoyo, de sus helicópteros, de las torretas y del molotov. Son unos pocos datos: con ellos se dibuja
 * aquí o en otro hilo, y sale siempre igual. El preso gigante lleva las suyas: ver convict.ts.
 */
import type { CharacterId, EnemyKind, ItemId, SquadId, TurretId } from '../config/types';
import { TAU } from '../core/math';
import { makeSprite, type Sprite } from '../core/screen';
import { headingOf } from '../weapons/airlift';
import { type Block, drawShadow, type FigureOptions } from './blocks';
import { turretHead } from './defenses';
import { character, devil, STANDING, zombie } from './figures';
import { BLAZE, paintBlaze } from './flames';
import { tiltOf } from './helicopter';
import { BOTTLE, MIDDLE, paintTongues, TONGUE } from './molotov';
import { Raster } from './raster';
import { LOOKS, member } from './squads';
import { paintPlaying, paintTumbling } from './titi';

export const WALK_FRAMES = 8;
export const SWING_FRAMES = 5;
export const CAST_FRAMES = 4;
export const FALL_FRAMES = 6;
/** Direcciones distintas en las que se dibuja un agente: apunta a donde sea, no solo a los ocho lados. */
export const AGENT_TURNS = 16;
/** Direcciones en las que puede caer. */
export const FALLEN_TURNS = 8;
/** Los seis cañones de la minigun se ven igual cada sexto de vuelta. */
export const SPIN_CYCLE = TAU / 6;
/** Direcciones en las que se dibuja lo que gira libremente: torretas, misiles y granadas. */
export const TURNS = 32;
/** Momentos en que se parte la vuelta de una botella en el aire. */
export const ROLLS = 12;
/** El fuselaje se dibuja una vez por cada uno de estos pasos de inclinación, en radianes; el resto se gira al copiarlo. */
export const TILT_STEP = 0.06;

/** Los que se dibujan con pocas posturas fijas. */
export type Common = Exclude<EnemyKind, 'convict'>;

/** Un enemigo. mode: 0 caminar, 1 golpear, 2 lanzar fuego, 3 caer. */
export interface EnemyPose { of: 'enemy'; kind: Common; variant: number; dir: number; mode: number; frame: number; flash: boolean; burnt: boolean }
/** En cuántos momentos se parte el paso de un jugador: a toda velocidad avanza dos por tick, así que no se pierde ninguno. */
export const HERO_STEPS = 32;
/** Partes en que se divide el retroceso de su arma, y posturas de lo que se mueve solo: los cañones de la minigun y la llama piloto. */
export const HERO_KICKS = 4;
export const HERO_SPINS = 4;
export const HERO_FLARES = 8;
/** Cuadros de su caída. */
export const HERO_FALLS = 20;

/** Un jugador. `step` es el momento del paso, o -1 si está quieto; `kick`, su retroceso; `spin`, los cañones; `flare`, la llama piloto; `fall`, cuánto ha caído. Si bebe, `weapon` es la botella y `kick`, el momento del trago. */
export interface HeroPose { of: 'hero'; id: CharacterId; weapon: ItemId; dir: number; step: number; kick: number; spin: number; flare: number; fall: number; flash: boolean }
/** Alguien del apoyo. `turn` es hacia dónde mira, en partes de vuelta, y `spin`, cómo van los cañones. */
export type CrewPose =
  /** `frame` es el paso; el último es de pie. */
  | { of: 'legs'; squad: SquadId; turn: number; frame: number }
  | { of: 'upper'; squad: SquadId; person: number; turn: number; flash: boolean; spin: number }
  | { of: 'hanging'; person: number; turn: number; spin: number }
  | { of: 'fallen'; squad: SquadId; person: number; turn: number; frame: number }
  | { of: 'passenger'; squad: SquadId; person: number; seated: boolean; turn: number };
/** Un fuselaje: de quién, hacia qué lado vuela y sus pasos de inclinación. */
export interface HullPose { of: 'hull'; squad: SquadId; side: 1 | -1; pitch: number; roll: number }
/** Su silueta en el suelo. */
export interface ShadePose { of: 'shade'; squad: SquadId; side: 1 | -1 }
/** Lo que gira de una torreta: hacia dónde apunta, en partes de vuelta, y su retroceso, de 0 a 2. */
export interface HeadPose { of: 'head'; id: TurretId; step: number; kick: number; hit: boolean }
/** Una botella encendida en el aire: hacia dónde va, en partes de vuelta, y cuánto ha girado de punta a punta. */
export interface BottlePose { of: 'bottle'; turn: number; roll: number }
/** Una llama del piso: cuál es y en qué momento de su vaivén va. */
export interface TonguePose { of: 'tongue'; shape: number; frame: number }
/** Lo mismo, de las llamas que envuelven a quien arde. */
export interface BlazePose { of: 'blaze'; look: number; frame: number }
/** El señuelo tocando en el suelo, a los `frame` cuadros de caer, o en el aire, a los `step` pasos de su voltereta hacia `dir`, en octavos de vuelta. */
export type DecoyPose = { of: 'playing'; frame: number } | { of: 'tumbling'; dir: number; step: number };
export type AnyPose = HeroPose | EnemyPose | CrewPose | HullPose | ShadePose | HeadPose | BottlePose | TonguePose | BlazePose | DecoyPose;
/** Las que se arman y se pintan como todas: las demás tienen su propio pincel. */
type Common3D = Exclude<AnyPose, ShadePose | TonguePose | BlazePose | DecoyPose>;

/** Con qué piezas se arma una postura, hacia dónde mira y cómo se pinta. */
interface Model { blocks: () => readonly Block[]; angle: number; options: FigureOptions }

function modelOf(p: Common3D): Model {
  switch (p.of) {
    case 'hero': return {
      blocks: () => character(p.id, p.weapon, {
        step: (Math.max(0, p.step) / HERO_STEPS) * TAU, moving: p.step >= 0, recoil: p.kick / HERO_KICKS, swing: 0, cast: 0, time: p.flare * 0.137, spin: (p.spin / HERO_SPINS) * SPIN_CYCLE,
      }),
      angle: (p.dir / 8) * TAU, options: { fall: (p.fall / HERO_FALLS) ** 2, outline: 1.5, tint: p.flash ? '#ff5a48' : undefined, tintAmount: 0.55 },
    };
    case 'enemy': {
      const pose = { ...STANDING };
      let fall = 0;
      if (p.mode === 0) {
        pose.moving = true;
        pose.step = (p.frame / WALK_FRAMES) * TAU;
      } else if (p.mode === 1) pose.swing = Math.max(0.01, 1 - p.frame / (SWING_FRAMES - 1));
      else if (p.mode === 2) pose.cast = (p.frame + 1) / CAST_FRAMES;
      else fall = p.frame / (FALL_FRAMES - 1);
      return {
        blocks: () => (p.kind === 'zombie' ? zombie(p.variant, pose) : devil(pose)), angle: (p.dir / 8) * TAU,
        options: { fall, outline: 1.35, tint: p.burnt ? '#17110e' : p.flash ? '#ffffff' : undefined, tintAmount: p.burnt ? 0.84 : 0.62 },
      };
    }
    case 'legs': {
      const pose = { ...STANDING, moving: p.frame < WALK_FRAMES, step: (p.frame / WALK_FRAMES) * TAU };
      return { blocks: () => LOOKS[p.squad].legs(pose), angle: (p.turn / AGENT_TURNS) * TAU, options: { outline: 1.5 } };
    }
    case 'upper': {
      const { upper, spins } = LOOKS[p.squad];
      return {
        blocks: () => upper(p.person, STANDING, (p.spin / spins) * SPIN_CYCLE), angle: (p.turn / AGENT_TURNS) * TAU,
        options: { outline: 1.5, tint: p.flash ? '#ff5a48' : undefined, tintAmount: 0.55 },
      };
    }
    case 'hanging': {
      const { onRope, spins } = LOOKS.heavy;
      return { blocks: () => onRope(p.person, (p.spin / spins) * SPIN_CYCLE), angle: (p.turn / AGENT_TURNS) * TAU, options: { outline: 1.5 } };
    }
    case 'fallen': return { blocks: () => member(p.squad, p.person, STANDING), angle: (p.turn / FALLEN_TURNS) * TAU, options: { outline: 1.5, fall: p.frame / (FALL_FRAMES - 1) } };
    case 'passenger': {
      const { seated, onRope } = LOOKS[p.squad];
      return { blocks: () => (p.seated ? seated(p.person) : onRope(p.person, 0)), angle: (p.turn / 16) * TAU, options: { outline: 1.5 } };
    }
    case 'bottle': return { blocks: () => BOTTLE, angle: (p.turn / TURNS) * TAU, options: { outline: 1.1, pitch: (p.roll / ROLLS) * TAU, pivotZ: MIDDLE } };
    case 'head': return { blocks: () => turretHead(p.id, p.kick / 2), angle: (p.step / TURNS) * TAU, options: struck(p.hit) };
    case 'hull': return {
      blocks: () => LOOKS[p.squad].craft.fuselage(false, p.side), angle: headingOf(p),
      options: { outline: 1.5, ...tiltOf({ pitch: p.pitch * TILT_STEP, roll: p.roll * TILT_STEP }) },
    };
  }
}

/** Aclara un objeto en el instante en que recibe un golpe. */
export const struck = (hit: boolean): FigureOptions => ({ outline: 1.35, tint: hit ? '#ffffff' : undefined, tintAmount: 0.5 });

/** El Juggernaut y su helicóptero tienen cientos de piezas: se pintan aparte, mucho más rápido. */
export const isBulky = (p: AnyPose): p is CrewPose | HullPose => p.of === 'hanging' || ('squad' in p && p.of !== 'shade' && p.squad === 'heavy');

/** Lo que cuesta dibujar una postura, en proporción a la de un zombie. */
export const costOf = (p: AnyPose): number => (p.of === 'hull' || p.of === 'shade' ? 8 : isBulky(p) ? 4 : p.of === 'hero' || p.of === 'playing' || p.of === 'tumbling' ? 2 : 1);

/** Empieza una postura de muchas piezas, para irla pintando por partes. */
export function rasterOf(p: Common3D, scale: number): Raster {
  const { blocks, angle, options } = modelOf(p);
  return new Raster(blocks, angle, scale, options);
}

/** Dibuja una postura recortada a su contorno: con 200 enemigos, el borde transparente pesa más que el dibujo. */
export function paintPose(p: AnyPose, scale: number): Sprite {
  if (p.of === 'shade') return paintShade(p, scale);
  if (p.of === 'tongue') return makeSprite(TONGUE.w, TONGUE.h, TONGUE.ax, TONGUE.ay, scale, (ctx) => paintTongues(ctx, p.shape, p.frame));
  if (p.of === 'blaze') return makeSprite(BLAZE.w, BLAZE.h, BLAZE.ax, BLAZE.ay, scale, (ctx) => paintBlaze(ctx, p.look, p.frame));
  if (p.of === 'playing') return paintPlaying(p.frame, scale);
  if (p.of === 'tumbling') return paintTumbling(p.dir, p.step, scale);
  return rasterOf(p, scale).finish();
}

/** Silueta maciza del fuselaje: se copia con transparencia. Desde el aire se alarga poco, para que se lea. */
function paintShade(p: ShadePose, scale: number): Sprite {
  const { craft } = LOOKS[p.squad];
  const flat = craft.fuselage(false, p.side).map((b) => ({ ...b, z: b.z * 0.3, h: b.h * 0.3, pivotZ: b.pivotZ === undefined ? undefined : b.pivotZ * 0.3 }));
  const [w, h] = craft.shade;
  return makeSprite(w * 2, h * 2, w, h, Math.min(scale, 1.5), (ctx) => {
    ctx.fillStyle = '#080c0e';
    drawShadow(ctx, flat, headingOf(p));
  });
}
