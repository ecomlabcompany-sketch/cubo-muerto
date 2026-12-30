/** Efectos visuales. Escucha los avisos de la partida y no influye en ella. */
import { SQUAD_GUNS } from '../config/balance';
import { DARK_RED, KRAFT } from '../config/palette';
import type { EnemyKind, WeaponId } from '../config/types';
import { isSmoke, SODA_INFO, WEAPON_INFO } from '../config/weapons';
import { clamp, DIR_X, DIR_Y, TAU } from '../core/math';
import { Pool } from '../core/pool';
import { Rng } from '../core/rng';
import type { GameEvent } from '../entities/events';
import { LIFT } from './blocks';
import { CONVICT_LIFE } from './convict';
import { FALL } from './convict-moves';
import { shade } from './color';
import type { Decals } from './decals';
import { ZOMBIE_LOOKS } from './figures';
import { Flames } from './flames';
import { RIFLE_TIP } from './guns';
import { SHARDS } from './molotov';
import { CAP, FLAVORS } from './sodas';
import { blob, dot, paintCrumb, paintEmber, paintPuff, ROUND } from './soft';

const enum P { Cube, Drop, Spark, Smoke, Puff, Shell }

interface Particle {
  kind: P;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: string;
  angle: number;
  spin: number;
}

/** `z`: altura de más con la que sale. */
interface Trace { x0: number; y0: number; x1: number; y1: number; z: number; weapon: WeaponId; age: number; life: number }
/** `angle`: hacia dónde apunta el fogonazo; null si es un destello redondo. `lift`: cuánto sube en pantalla. */
interface Flash { x: number; y: number; angle: number | null; lift: number; age: number; size: number; color: string }
interface Ring { x: number; y: number; radius: number; age: number }

export interface FloatText { text: string; x: number; y: number; age: number; color: string; player: number }

export interface Corpse {
  kind: EnemyKind;
  variant: number;
  x: number;
  y: number;
  dir: number;
  /** Número que tenía en vida y hacia dónde miraba, en radianes. */
  id: number;
  turn: number;
  age: number;
  /** Murió quemado: cae negro y se deshace en ceniza. */
  burnt: boolean;
}

const MAX_PARTICLES = 700;
const BLOOD = ['#8c1320', '#a31925', '#74101b'];
const GUN_HEIGHT = 16;
const FIRE = ['#fff6c9', '#ffd34d', '#ff9326', '#e8481a', '#6b3a2c', '#3d3532'];
const ASH = ['#2a211c', '#17110e', '#3d3532', '#241a16'];
const DUST = ['#b9aa90', '#9f9078', '#cbbfa6'];
/** Jirones del overol del preso gigante. */
const RAGS = ['#f07c26', '#c55d17', '#ff9a44', '#97481a'];
/** Con lo que se deshace: overol, piel, hierro y sangre. */
const REMAINS = [...RAGS, '#92b1a5', '#74958a', '#666e78', '#7d1420'];

export class Fx {
  readonly corpses: Corpse[] = [];
  readonly texts: FloatText[] = [];
  /** Sacudida de cámara, en unidades. */
  shake = 0;
  private readonly rng = new Rng(20071);
  private readonly flames = new Flames(new Rng(4711));
  private readonly particles = new Pool<Particle>(() => ({
    kind: P.Cube, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, color: '#fff', angle: 0, spin: 0,
  }));
  private traces: Trace[] = [];
  private flashes: Flash[] = [];
  private rings: Ring[] = [];

  constructor(public decals: Decals) {}

  // ───────────────────────────── Avisos ─────────────────────────────

  consume(events: readonly GameEvent[]): void {
    for (const e of events) this.react(e);
  }

  private react(e: GameEvent): void {
    const { rng } = this;
    switch (e.type) {
      case 'flame': this.flames.spray(e); break;
      case 'shoot':
        if (e.weapon === 'grenade' || e.weapon === 'molotov' || e.weapon === 'decoy' || isSmoke(e.weapon) || e.weapon === 'flamethrower') break;
        if (e.weapon === 'ak47') {
          // El fogonazo sale de la punta del cañón, que va a la derecha del cuerpo.
          this.muzzle(e.x + DIR_X[e.dir] * 5 - DIR_Y[e.dir] * RIFLE_TIP.side, e.y + DIR_Y[e.dir] * 5 + DIR_X[e.dir] * RIFLE_TIP.side, (e.dir / 8) * TAU, 14, '#ffcf57');
          this.shell(e.x, e.y, (e.dir / 8) * TAU, false);
          this.bump(0.6);
          break;
        }
        if (e.weapon === 'm16') {
          // El de los soldados, en la punta de su cañón.
          const { side } = SQUAD_GUNS.army;
          this.muzzle(e.x + DIR_X[e.dir] * 9 - DIR_Y[e.dir] * side, e.y + DIR_Y[e.dir] * 9 + DIR_X[e.dir] * side, (e.dir / 8) * TAU, 12, '#ffd86b');
          this.shell(e.x, e.y, (e.dir / 8) * TAU, false);
          this.bump(0.5);
          break;
        }
        if (e.weapon === 'minigun') {
          // El mismo fogonazo que la del Juggernaut, en la boca de los cañones.
          const { side } = SQUAD_GUNS.heavy;
          this.muzzle(e.x + DIR_X[e.dir] * 19 - DIR_Y[e.dir] * side, e.y + DIR_Y[e.dir] * 19 + DIR_X[e.dir] * side, (e.dir / 8) * TAU, rng.range(15, 19), '#ffd86b');
          this.shell(e.x, e.y, (e.dir / 8) * TAU, false, 0, 2.3);
          this.bump(0.6);
          break;
        }
        this.muzzle(
          e.x, e.y, (e.dir / 8) * TAU, e.weapon === 'shotgun' ? 15 : e.weapon === 'rail' ? 17 : e.weapon === 'rocket' ? 16 : 10,
          e.weapon === 'rail' ? '#9ff6ff' : '#ffd86b',
        );
        if (e.weapon === 'rocket') this.smoke(e.x - DIR_X[e.dir] * 34, e.y - DIR_Y[e.dir] * 34, 5, 26);
        else if (e.weapon !== 'rail') this.shell(e.x, e.y, (e.dir / 8) * TAU, e.weapon === 'shotgun');
        this.bump(e.weapon === 'shotgun' ? 1.6 : e.weapon === 'rail' ? 3 : e.weapon === 'rocket' ? 2 : 0.35);
        break;
      case 'turretFire': this.turretFire(e); break;
      case 'trace':
        this.traces.push({ ...e, age: 0, life: e.weapon === 'rail' ? 0.36 : 0.07 });
        if (e.end === 'wall') this.chips(e.x1, e.y1, e.x0 - e.x1, e.y0 - e.y1, e.weapon === 'rail' ? 10 : 3, KRAFT.light);
        break;
      case 'enemyHit':
        this.blood(e.x, e.y, e.dx, e.dy, Math.min(7, 2 + e.damage / 14), 90);
        break;
      case 'enemyDied': this.enemyDied(e); break;
      case 'explosion':
        this.explosion(e.x, e.y, e.radius, e.source === 'cluster', e.automatic);
        if (e.source === 'car') this.wreckage(e.x, e.y);
        if (e.source === 'tank') this.fireball(e.x, e.y, e.radius);
        break;
      case 'obstacleHit':
        this.chips(e.x - e.dx * 14, e.y - e.dy * 14, -e.dx, -e.dy, 2, e.kind === 'barrel' ? '#ffd457' : '#c9ced3');
        if (e.kind !== 'barrel') for (let i = 0; i < 3; i++) this.spark(e.x - e.dx * 14, e.y - e.dy * 14, 14, 130, '#ffe08a');
        break;
      case 'obstacleBroken': this.obstacleBroken(e.x, e.y, e.kind === 'turret'); break;
      case 'dismantle':
        this.smoke(e.x, e.y, 7, 24);
        for (let i = 0; i < 5; i++) this.cube(e.x, e.y, 12, 60, rng.pick(e.what === 'turret' ? ['#363a41', '#425b4b'] : ['#7f868e', '#c9ced3']), 3.2);
        break;
      case 'place': this.smoke(e.x, e.y + 8, 3, 12); break;
      case 'fireballEnd':
        this.glare(e.x, e.y, 18, '#ffa53a');
        for (let i = 0; i < 7; i++) this.puff(e.x, e.y, 14, rng.range(2.5, 5), 0.3, 40);
        break;
      case 'bounce': this.chips(e.x, e.y, 0, 0, 2, '#d8dcd6'); break;
      case 'smash': this.smash(e.x, e.y, e.radius); break;
      case 'decoy': this.dust(e.x, e.y + 2, 6, 14, 46); break;
      case 'pickup':
        this.texts.push({
          text: `Recogiste: ${e.weapon ? WEAPON_INFO[e.weapon].label : 'Botiquín'}`,
          x: e.x, y: e.y, age: 0, color: '#fff3d2', player: e.player,
        });
        for (let i = 0; i < 10; i++) this.cube(e.x, e.y, 10, 95, rng.pick(['#f4491c', '#ff7a3c', '#fff1cf']), 3.6);
        break;
      case 'drink': {
        const { side, top, light } = FLAVORS[e.id];
        if (!e.done) {
          // La tapa salta y sale la espuma.
          this.cube(e.x + 6, e.y + 10, 20, 70, CAP.side, 2.6);
          for (let i = 0; i < 6; i++) this.cube(e.x + 6, e.y + 10, 19, 34, i % 2 ? '#ffffff' : light, rng.range(1.2, 2));
          break;
        }
        this.rings.push({ x: e.x, y: e.y, radius: 40, age: 0 });
        this.texts.push({ text: SODA_INFO[e.id].name, x: e.x, y: e.y, age: 0, color: light, player: e.player });
        for (let i = 0; i < 12; i++) this.cube(e.x, e.y, 14, 90, rng.pick([side, top, light]), 3);
        break;
      }
      case 'crateSpawn': this.smoke(e.x, e.y, 5, 22); break;
      case 'door': if (e.state === 'shut') this.smoke(e.x, e.y + 3, 4, 30); break;
      case 'playerHurt':
        if (e.burnt) {
          this.bump(0.8);
          break;
        }
        this.blood(e.x, e.y, rng.range(-1, 1), rng.range(-1, 1), 4, 70);
        this.bump(Math.min(5, 1 + e.damage * 0.09));
        break;
      case 'playerDied':
        this.blood(e.x, e.y, 0, 0, 26, 130);
        this.splat(e.x, e.y, 26, 0, 0);
        this.bump(6);
        break;
      case 'playerSpawned': this.rings.push({ x: e.x, y: e.y, radius: 46, age: 0 }); break;
      case 'devilArrives':
      case 'convictArrives': this.bump(2.5); break;
      case 'convictTorn': {
        // Le saltan pedazos de overol y se le abren heridas nuevas.
        for (let i = 0; i < 16; i++) this.cube(e.x + rng.range(-14, 14), e.y + rng.range(-6, 8), rng.range(16, 42), 120, rng.pick(RAGS), rng.range(2.6, 5));
        this.blood(e.x, e.y, Math.cos(e.turn), Math.sin(e.turn), 18, 120);
        this.splat(e.x + Math.cos(e.turn) * 14, e.y + Math.sin(e.turn) * 14, 17, Math.cos(e.turn), Math.sin(e.turn));
        break;
      }
      case 'enemySwing':
        if (e.kind !== 'convict') break;
        // Los dos puños dan contra el suelo.
        this.dust(e.x + Math.cos(e.turn) * 29, e.y + Math.sin(e.turn) * 29, 7, 20, 62);
        break;
      case 'agentFire': {
        // El arma va un poco a la derecha del cuerpo. No sacude la cámara: pueden ser muchos a la vez.
        const [dx, dy] = [Math.cos(e.angle), Math.sin(e.angle)];
        const { length, side } = SQUAD_GUNS[e.squad];
        const ahead = length - 5;
        const heavy = e.squad === 'heavy';
        this.muzzle(e.x + dx * ahead - dy * side, e.y + dy * ahead + dx * side, e.angle, heavy ? rng.range(15, 19) : e.squad === 'army' ? 11.5 : 9, '#ffd86b', e.z);
        this.shell(e.x + dx * 16, e.y + dy * 16, e.angle, false, e.z, heavy ? 2.3 : 1.5);
        break;
      }
      case 'agentHurt':
        if (e.burnt) {
          for (let i = 0; i < 3; i++) this.cinder(e.x + rng.range(-7, 7), e.y + rng.range(-4, 5));
          break;
        }
        if (e.squad === 'heavy') {
          // Los golpes le sacan chispas a la armadura.
          for (let i = 0; i < 4; i++) this.spark(e.x + rng.range(-9, 9), e.y + rng.range(-4, 6), rng.range(14, 30), 170, '#ffe08a');
          this.chips(e.x, e.y, rng.range(-1, 1), rng.range(-1, 1), 2, '#6a717b');
          break;
        }
        this.blood(e.x, e.y, rng.range(-1, 1), rng.range(-1, 1), 3, 60);
        break;
      case 'agentDied':
        if (e.squad === 'heavy') {
          for (let i = 0; i < 12; i++) this.cube(e.x + rng.range(-10, 10), e.y + rng.range(-6, 6), rng.range(10, 34), 120, rng.pick(['#2b2d33', '#454951', '#dccb9b', '#1b1c20']), rng.range(3.4, 6));
          for (let i = 0; i < 10; i++) this.spark(e.x, e.y, 22, 240, '#ffe08a');
          this.smoke(e.x, e.y, 8, 26, 14);
        }
        this.blood(e.x, e.y, 0, 0, 18, 110);
        this.splat(e.x, e.y, 20, 0, 0);
        break;
      default: break;
    }
  }

  private enemyDied(e: Extract<GameEvent, { type: 'enemyDied' }>): void {
    const { rng } = this;
    const devil = e.kind === 'devil';
    if (e.kind === 'convict') {
      this.blood(e.x, e.y, e.dx, e.dy, 16, 120);
      this.splat(e.x, e.y, 20, e.dx, e.dy);
      this.corpses.push({ kind: e.kind, variant: e.variant, x: e.x, y: e.y, dir: e.dir, id: e.id, turn: e.turn, age: 0, burnt: e.burnt });
      return;
    }
    if (e.burnt && !devil) {
      this.flames.collapse(e.x, e.y);
      this.scorch(e.x, e.y + 2, 17);
      this.corpses.push({ kind: e.kind, variant: e.variant, x: e.x, y: e.y, dir: e.dir, id: e.id, turn: e.turn, age: 0, burnt: true });
      return;
    }
    this.blood(e.x, e.y, e.dx, e.dy, devil ? 26 : 12, e.blown ? 190 : 120);
    this.splat(e.x + e.dx * 8, e.y + e.dy * 8, devil ? 30 : rng.range(13, 20), e.dx, e.dy);
    if (devil) {
      this.bump(6);
      this.rings.push({ x: e.x, y: e.y, radius: 90, age: 0 });
      for (let i = 0; i < 26; i++) this.cube(e.x + rng.range(-10, 10), e.y + rng.range(-6, 6), rng.range(8, 34), 150, rng.pick(['#cf1d1a', '#8a0f16', '#ffb52e', '#f6ecd4']), rng.range(4, 8));
      return;
    }
    if (e.blown) {
      const look = ZOMBIE_LOOKS[e.variant % ZOMBIE_LOOKS.length];
      const parts = [look.skin, look.skin, look.shirt, look.shirt, look.pants, look.hair, look.skin];
      for (const color of parts) this.cube(e.x, e.y, rng.range(6, 26), 150, color, rng.range(4.5, 7.5), e.dx * 120, e.dy * 120);
      return;
    }
    this.corpses.push({ kind: e.kind, variant: e.variant, x: e.x, y: e.y, dir: e.dir, id: e.id, turn: e.turn, age: 0, burnt: false });
  }

  /**
   * `small`: una de las cinco del racimo. `automatic`: la disparó una torreta. Con muchas a la vez saturarían
   * la pantalla, así que son más sobrias y casi no sacuden la cámara.
   */
  private explosion(x: number, y: number, radius: number, small: boolean, automatic: boolean): void {
    const { rng } = this;
    this.rings.push({ x, y, radius: radius * 1.05, age: 0 });
    this.glare(x, y, radius * 1.15, '#ffe6a0');
    const n = small ? 9 : automatic ? 13 : 20;
    for (let i = 0; i < n; i++) this.puff(x, y, radius * 0.62, radius * rng.range(0.14, 0.32), rng.range(0.28, 0.6), radius * 1.5);
    this.smoke(x, y, small ? 3 : automatic ? 4 : 8, radius * 0.6);
    for (let i = 0; i < (small ? 4 : automatic ? 5 : 12); i++) {
      this.cube(x, y, 6, radius * 2.6, rng.pick(['#3d3532', '#6b4a30', '#ff9326', '#2a2523']), rng.range(2.5, 5));
      this.spark(x, y, 10, radius * 5, '#ffd86b');
    }
    this.scorch(x, y, automatic ? radius * 0.7 : radius);
    this.bump((small ? 1.5 : 2.5 + radius * 0.035) * (automatic ? 0.2 : 1));
  }

  /** Un molotov que se rompe: vidrios, la bocanada con la que prende la gasolina y la quemadura que quedará en el piso. */
  private smash(x: number, y: number, radius: number): void {
    const { rng } = this;
    this.glare(x, y, radius * 1.15, '#ffd27a');
    for (let i = 0; i < 15; i++) this.puff(x, y, radius * 0.5, radius * rng.range(0.09, 0.19), rng.range(0.22, 0.46), radius * 2.1);
    for (let i = 0; i < 13; i++) this.cube(x + rng.range(-3, 3), y + rng.range(-3, 3), rng.range(3, 9), 165, rng.pick(SHARDS), rng.range(1.7, 3.1));
    for (let i = 0; i < 11; i++) this.spark(x, y, 8, 340, i % 2 ? '#ffffff' : '#ffe9a8');
    this.smoke(x, y, 4, radius * 0.6);
    this.scorch(x, y, radius * 0.94);
    this.bump(2.2);
  }

  /** Lo que una rotura pinta por primera vez, para irlo preparando de a poco. */
  smashParts(): ((ctx: CanvasRenderingContext2D) => void)[] {
    const away = -9999;
    return [
      ...FIRE.map((color, i) => (ctx: CanvasRenderingContext2D): void => paintEmber(ctx, away, away, 9, color, FIRE[Math.min(FIRE.length - 1, i + 1)])),
      ...SHARDS.map((color) => (ctx: CanvasRenderingContext2D): void => paintCube(ctx, away, away, 3, 0, color, 1)),
    ];
  }

  /** Polvo que levanta quien va corriendo, a cada paso. */
  stride(x: number, y: number): void {
    this.dust(x, y + 3, 2, 5, 24);
  }

  /** Brasa suelta del piso encendido. */
  cinder(x: number, y: number): void {
    this.flames.cinder(x, y);
  }

  /** Estela de una botella encendida en el aire. */
  trail(x: number, y: number, z: number): void {
    this.flames.trail(x, y, z);
  }

  /** Lo que vuela al estallar un auto: latas, vidrios, una llanta y mucho humo. */
  private wreckage(x: number, y: number): void {
    const { rng } = this;
    for (let i = 0; i < 13; i++) this.cube(x + rng.range(-16, 16), y + rng.range(-12, 12), rng.range(6, 24), 175, rng.pick(['#7d858d', '#3a3e44', '#c8432f', '#1c1d21', '#4b3a30']), rng.range(3.6, 6.4));
    for (let i = 0; i < 12; i++) this.spark(x, y, 18, 330, i % 2 ? '#cfe6f2' : '#ffd86b');
    for (let i = 0; i < 10; i++) this.puff(x, y, 34, rng.range(9, 20), rng.range(0.35, 0.75), 95);
    this.smoke(x, y, 9, 46, 20);
  }

  /** El tanque de la gasolinera: una bola de fuego que sube, latas por todas partes y una columna de humo. */
  private fireball(x: number, y: number, radius: number): void {
    const { rng } = this;
    this.rings.push({ x, y, radius: radius * 1.35, age: -0.05 });
    this.glare(x, y - 30, radius * 1.5, '#ffd27a');
    for (let i = 0; i < 34; i++) this.puff(x, y, radius * 0.9, radius * rng.range(0.1, 0.24), rng.range(0.5, 1.15), radius * 1.1);
    // La columna: sube más rápido por el centro.
    for (let i = 0; i < 26; i++) {
      const p = this.emit(P.Puff, x + rng.range(-20, 20), y + rng.range(-12, 12), rng.range(6, 40), rng.range(0.55, 1.2), rng.range(14, 32), '');
      if (!p) break;
      p.vx = rng.range(-26, 26);
      p.vy = rng.range(-14, 14);
      p.vz = rng.range(60, 210);
    }
    for (let i = 0; i < 26; i++) this.cube(x + rng.range(-22, 22), y + rng.range(-16, 16), rng.range(10, 40), 290, rng.pick(['#c8402f', '#efe6d2', '#3a3e44', '#8d949b', '#5d3a2a']), rng.range(4, 8));
    for (let i = 0; i < 22; i++) this.spark(x, y, 26, 520, i % 2 ? '#fff1b8' : '#ffb347');
    this.smoke(x, y, 16, 90, 34);
    this.scorch(x, y, radius * 0.8);
    this.bump(9);
  }

  private turretFire({ turret, x, y, angle }: Extract<GameEvent, { type: 'turretFire' }>): void {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    if (turret === 'sentry') {
      this.muzzle(x - dx * 6, y - dy * 6, angle, 9, '#ffd86b');
      this.shell(x - dx * 12, y - dy * 12, angle, false);
    } else if (turret === 'mortar') {
      this.glare(x, y, 15, '#ffcf7a', 23);
      this.smoke(x, y, 4, 10, 30);
    } else {
      this.muzzle(x, y, angle, 12, '#ffb04a');
      this.smoke(x - dx * 34, y - dy * 34, 4, 18, 14);
    }
  }

  private obstacleBroken(x: number, y: number, turret: boolean): void {
    const { rng } = this;
    const colors = turret ? ['#32463a', '#26292e', '#4d535b', '#b8932f'] : ['#a9b0b7', '#7f868e', '#4b5057', '#7b4f36'];
    for (let i = 0; i < (turret ? 18 : 12); i++) this.cube(x + rng.range(-13, 13), y + rng.range(-10, 10), rng.range(4, 24), 95, rng.pick(colors), rng.range(3.4, 5.6));
    for (let i = 0; i < 8; i++) this.spark(x, y, 14, 210, '#ffe08a');
    this.smoke(x, y, turret ? 9 : 4, 24);
    if (!turret) return;
    this.glare(x, y, 34, '#ffc070');
    for (let i = 0; i < 8; i++) this.puff(x, y, 18, rng.range(4, 9), rng.range(0.25, 0.5), 60);
    this.scorch(x, y, 30);
    this.bump(1.6);
  }

  /** Fogonazo en punta en la boca de un arma. */
  private muzzle(x: number, y: number, angle: number, size: number, color: string, z = 0): void {
    this.flashes.push({ x: x + Math.cos(angle) * 9, y: y + Math.sin(angle) * 9, angle, lift: (GUN_HEIGHT + z) * LIFT, age: 0, size, color });
  }

  /** Destello redondo. */
  private glare(x: number, y: number, size: number, color: string, lift = 6): void {
    this.flashes.push({ x, y, angle: null, lift, age: 0, size, color });
  }

  private bump(amount: number): void {
    this.shake = Math.min(9, Math.max(this.shake, amount) + amount * 0.25);
  }

  // ───────────────────────────── Partículas ─────────────────────────────

  private emit(kind: P, x: number, y: number, z: number, life: number, size: number, color: string): Particle | null {
    if (this.particles.count >= MAX_PARTICLES) return null;
    const p = this.particles.obtain();
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = p.vy = p.vz = 0;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.color = color;
    p.angle = this.rng.next() * TAU;
    p.spin = this.rng.range(-9, 9);
    return p;
  }

  private cube(x: number, y: number, z: number, speed: number, color: string, size: number, dx = 0, dy = 0): void {
    const p = this.emit(P.Cube, x, y, z, this.rng.range(0.7, 1.2), size, color);
    if (!p) return;
    const a = this.rng.next() * TAU;
    const v = speed * this.rng.range(0.3, 1);
    p.vx = Math.cos(a) * v + dx;
    p.vy = Math.sin(a) * v + dy;
    p.vz = this.rng.range(70, 190);
  }

  private blood(x: number, y: number, dx: number, dy: number, n: number, speed: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.emit(P.Drop, x, y, this.rng.range(10, 24), 1.2, this.rng.range(1.4, 3), this.rng.pick(BLOOD));
      if (!p) return;
      const v = speed * this.rng.range(0.25, 1);
      p.vx = dx * v + this.rng.range(-46, 46);
      p.vy = dy * v + this.rng.range(-46, 46);
      p.vz = this.rng.range(10, 110);
    }
  }

  private chips(x: number, y: number, dx: number, dy: number, n: number, color: string): void {
    const d = Math.hypot(dx, dy) || 1;
    for (let i = 0; i < n; i++) {
      const p = this.emit(P.Cube, x, y, GUN_HEIGHT, this.rng.range(0.3, 0.5), this.rng.range(1.4, 2.6), color);
      if (!p) return;
      p.vx = (dx / d) * this.rng.range(20, 90) + this.rng.range(-50, 50);
      p.vy = (dy / d) * this.rng.range(20, 90) + this.rng.range(-50, 50);
      p.vz = this.rng.range(20, 90);
    }
  }

  private spark(x: number, y: number, z: number, speed: number, color: string): void {
    const p = this.emit(P.Spark, x, y, z, this.rng.range(0.16, 0.34), 1.4, color);
    if (!p) return;
    const a = this.rng.next() * TAU;
    const v = speed * this.rng.range(0.4, 1);
    p.vx = Math.cos(a) * v;
    p.vy = Math.sin(a) * v;
    p.vz = this.rng.range(0, 60);
  }

  /** Una chispa de mecha. */
  fizz(x: number, y: number, z: number): void {
    this.spark(x + this.rng.range(-3, 3), y, z, 70, this.rng.chance(0.5) ? '#ffd34d' : '#fff6c9');
  }

  smoke(x: number, y: number, n: number, spread: number, z = 6): void {
    for (let i = 0; i < n; i++) {
      const p = this.emit(P.Smoke, x + this.rng.range(-spread, spread) * 0.5, y + this.rng.range(-spread, spread) * 0.4, z, this.rng.range(0.5, 1), this.rng.range(5, 10), '#4a4440');
      if (!p) return;
      p.vx = this.rng.range(-14, 14);
      p.vy = this.rng.range(-10, 10);
      p.vz = this.rng.range(14, 34);
    }
  }

  private puff(x: number, y: number, spread: number, size: number, life: number, speed: number): void {
    const a = this.rng.next() * TAU;
    const r = Math.sqrt(this.rng.next()) * spread;
    const p = this.emit(P.Puff, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, 8, life, size, '');
    if (!p) return;
    p.vx = Math.cos(a) * speed * this.rng.range(0.2, 1);
    p.vy = Math.sin(a) * speed * this.rng.range(0.2, 1);
    p.vz = this.rng.range(8, 40);
  }

  /** Casquillo que salta hacia la derecha del arma. */
  private shell(x: number, y: number, angle: number, big: boolean, z = 0, size = big ? 2.4 : 1.5): void {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const p = this.emit(P.Shell, x - dx * 10, y - dy * 10, GUN_HEIGHT + z, z > 0 ? 1.1 : 0.55, size, big ? '#d8432f' : '#f3c64a');
    if (!p) return;
    p.vx = -dy * this.rng.range(40, 75);
    p.vy = dx * this.rng.range(40, 75);
    p.vz = this.rng.range(60, 100);
  }

  // ───────────────────────────── Manchas ─────────────────────────────

  /** Salpicadura de pintura: un charco irregular y gotas que siguen la dirección del golpe. */
  private splat(x: number, y: number, size: number, dx: number, dy: number): void {
    const { rng } = this;
    const color = rng.pick(BLOOD);
    const facing = Math.atan2(dy, dx);
    this.decals.stamp(x, y, size * 2.8, (ctx) => {
      ctx.globalAlpha = 0.74;
      ctx.fillStyle = color;
      const n = 13;
      const edge: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const r = size * 0.64 * (0.66 + 0.5 * hash(i + size));
        edge.push(Math.cos(a) * r, Math.sin(a) * r * 0.86);
      }
      blob(ctx, edge);
      ctx.fill();
      for (let i = 0; i < 9; i++) {
        const a = facing + (hash(i * 3 + size) - 0.5) * (dx || dy ? 1.9 : TAU);
        const d = size * (0.7 + hash(i * 5 + size) * 1.7);
        const r = size * (0.05 + 0.13 * hash(i * 7 + size));
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 1.7, r, a, 0, TAU);
        ctx.fill();
      }
    });
  }

  private scorch(x: number, y: number, radius: number): void {
    const seed = radius + x;
    this.decals.stamp(x, y, radius, (ctx) => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.85);
      g.addColorStop(0, 'rgba(18,13,10,0.72)');
      g.addColorStop(0.45, 'rgba(18,13,10,0.42)');
      g.addColorStop(1, 'rgba(18,13,10,0)');
      ctx.fillStyle = g;
      const edge: number[] = [];
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU;
        const r = radius * (i % 2 ? 0.98 : 0.5 + 0.2 * hash(i + seed));
        edge.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      blob(ctx, edge);
      ctx.fill();
    });
  }

  private settle(p: Particle): void {
    // La partícula se vuelve a usar para otra cosa: lo suyo se anota aparte.
    const { kind, size: r, color, angle } = p;
    this.decals.stamp(p.x, p.y, r * 2 + 2, (ctx) => {
      ctx.globalAlpha = kind === P.Drop ? 0.7 : 0.85;
      if (kind === P.Drop) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.2, r * 0.9, 0, 0, TAU);
        ctx.fill();
      } else paintCube(ctx, 0, 0, r, angle, color, 0.74);
    });
  }

  // ───────────────────────────── Avance ─────────────────────────────

  update(dt: number): void {
    this.shake = this.shake < 0.05 ? 0 : this.shake * Math.exp(-9 * dt);
    this.flames.update(dt);
    this.decals.update(dt);
    const { particles } = this;
    for (let i = particles.count - 1; i >= 0; i--) {
      const p = particles.items[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.angle += p.spin * dt;
      const falls = p.kind === P.Cube || p.kind === P.Drop || p.kind === P.Shell;
      if (falls) {
        p.vz -= 460 * dt;
        if (p.z <= 0) {
          p.z = 0;
          if (p.kind === P.Drop) {
            this.settle(p);
            particles.releaseAt(i);
            continue;
          }
          p.vz = p.vz < -50 ? -p.vz * 0.35 : 0;
          p.vx *= 0.6;
          p.vy *= 0.6;
          p.spin *= 0.6;
        }
      } else {
        const drag = Math.exp(-(p.kind === P.Puff ? 5 : 2.4) * dt);
        p.vx *= drag;
        p.vy *= drag;
      }
      if (p.age < p.life) continue;
      // Los cubos grandes quedan en el suelo como restos; los pequeños desaparecen.
      if (p.kind === P.Cube && p.size > 3.4) this.settle(p);
      particles.releaseAt(i);
    }
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      const before = c.age;
      c.age += dt;
      if (c.kind === 'convict') {
        if (this.collapse(c, before)) this.corpses.splice(i, 1);
        continue;
      }
      if (c.age < 0.95) continue;
      const look = ZOMBIE_LOOKS[c.variant % ZOMBIE_LOOKS.length];
      for (const color of c.burnt ? ASH : [look.skin, look.shirt, look.pants, look.hair]) this.cube(c.x - DIR_X[c.dir] * 12, c.y - DIR_Y[c.dir] * 12, 4, 40, color, this.rng.range(3.6, 5.4));
      this.corpses.splice(i, 1);
    }
    this.traces = advance(this.traces, dt, (t) => t.life);
    this.flashes = advance(this.flashes, dt, (f) => (f.angle === null ? 0.14 : 0.055));
    this.rings = advance(this.rings, dt, () => 0.36);
    for (let i = this.texts.length - 1; i >= 0; i--) {
      this.texts[i].age += dt;
      if (this.texts[i].age > 1.5) this.texts.splice(i, 1);
    }
  }

  /** Lo que levanta el preso gigante al caer. Devuelve true cuando ya se deshizo. */
  private collapse(c: Corpse, before: number): boolean {
    const { rng } = this;
    const [dx, dy] = [Math.cos(c.turn), Math.sin(c.turn)];
    const passes = (t: number): boolean => before < t && c.age >= t;
    if (passes(FALL.knees)) this.dust(c.x + dx * 4, c.y + dy * 4, 6, 24, 40);
    if (passes(FALL.face)) {
      for (const along of [0, 14, 28, 40]) this.dust(c.x + dx * along, c.y + dy * along, 7, 34, 92);
      this.blood(c.x + dx * 36, c.y + dy * 36, dx, dy, 14, 110);
      this.splat(c.x + dx * 34, c.y + dy * 34, 25, 0, 0);
      this.bump(3);
    }
    if (c.age < CONVICT_LIFE) return false;
    // Se deshace a lo largo de donde quedó tendido.
    for (let i = 0; i < 30; i++) {
      const along = rng.range(-14, 42);
      const across = rng.range(-14, 14);
      this.cube(c.x + dx * along - dy * across, c.y + dy * along + dx * across, rng.range(3, 14), 46, rng.pick(c.burnt ? ASH : REMAINS), rng.range(3.8, 7.4));
    }
    this.dust(c.x + dx * 14, c.y + dy * 14, 5, 40, 30);
    return true;
  }

  /** Polvo que se abre a ras de suelo. */
  private dust(x: number, y: number, n: number, spread: number, speed: number): void {
    for (let i = 0; i < n; i++) {
      const a = this.rng.next() * TAU;
      const p = this.emit(P.Smoke, x + Math.cos(a) * spread * 0.4, y + Math.sin(a) * spread * 0.3, this.rng.range(1, 5), this.rng.range(0.4, 0.85), this.rng.range(4.5, 9.5), this.rng.pick(DUST));
      if (!p) return;
      p.vx = Math.cos(a) * speed * this.rng.range(0.4, 1);
      p.vy = Math.sin(a) * speed * this.rng.range(0.3, 0.75);
      p.vz = this.rng.range(4, 20);
    }
  }

  // ───────────────────────────── Dibujo ─────────────────────────────

  /** Restos, gotas y la luz del fuego: van a ras de suelo, por debajo de las figuras. */
  drawLow(ctx: CanvasRenderingContext2D): void {
    this.flames.drawLight(ctx);
    const { particles } = this;
    for (let i = 0; i < particles.count; i++) {
      const p = particles.items[i];
      if (p.kind === P.Cube && p.z < 3) paintCube(ctx, p.x, p.y - p.z * LIFT, p.size, p.angle, p.color, 1);
    }
    for (const r of this.rings) {
      const k = r.age / 0.36;
      ctx.globalAlpha = (1 - k) * 0.6;
      ctx.strokeStyle = '#fff3d2';
      ctx.lineWidth = 5 * (1 - k) + 0.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * (0.35 + 0.65 * Math.sqrt(k)), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Fuego, humo, trazos y chispas: van por encima de todo. */
  drawHigh(ctx: CanvasRenderingContext2D): void {
    const { particles } = this;
    for (let i = 0; i < particles.count; i++) {
      const p = particles.items[i];
      const sy = p.y - p.z * LIFT;
      const k = p.age / p.life;
      switch (p.kind) {
        case P.Cube:
          if (p.z >= 3) paintCube(ctx, p.x, sy, p.size, p.angle, p.color, 1);
          break;
        case P.Drop:
          ctx.fillStyle = p.color;
          dot(ctx, p.x, sy, p.size * 0.58);
          break;
        case P.Shell:
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.min(1, (1 - k) * 4);
          ctx.beginPath();
          ctx.ellipse(p.x, sy, p.size * 1.12, p.size * 0.6, 0, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
          break;
        case P.Smoke: {
          ctx.globalAlpha = 0.34 * (1 - k);
          paintPuff(ctx, p.x, sy, p.size * (0.7 + k * 1.3) * ROUND * 1.18, p.color);
          ctx.globalAlpha = 1;
          break;
        }
        case P.Puff: {
          const grow = Math.min(1, k * 5) * (1 - Math.max(0, k - 0.45) * 1.1);
          const tone = Math.min(FIRE.length - 1, Math.floor(k * FIRE.length));
          ctx.globalAlpha = k > 0.7 ? (1 - k) * 3 : 1;
          paintEmber(ctx, p.x, sy, p.size * grow * ROUND * 1.12, FIRE[tone], FIRE[Math.min(FIRE.length - 1, tone + 1)]);
          ctx.globalAlpha = 1;
          break;
        }
        case P.Spark:
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, sy);
          ctx.lineTo(p.x - p.vx * 0.022, sy - p.vy * 0.022);
          ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.globalAlpha = 1;
          break;
      }
    }
    this.flames.draw(ctx);
    for (const t of this.traces) this.drawTrace(ctx, t);
    for (const f of this.flashes) this.drawFlash(ctx, f);
  }

  private drawTrace(ctx: CanvasRenderingContext2D, t: Trace): void {
    const k = clamp(t.age / t.life, 0, 1);
    const lift = GUN_HEIGHT * LIFT;
    const line = (width: number, color: string, a: number): void => {
      ctx.globalAlpha = a;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(t.x0, t.y0 - lift - t.z * LIFT);
      ctx.lineTo(t.x1, t.y1 - lift);
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    if (t.weapon === 'rail') {
      line(15 * (1 - k), '#2fb8d8', 0.35 * (1 - k));
      line(7 * (1 - k), '#8df4ff', 0.8 * (1 - k));
      line(2.6 * (1 - k * 0.6), '#ffffff', 1 - k);
      const d = Math.hypot(t.x1 - t.x0, t.y1 - t.y0) || 1;
      const nx = -(t.y1 - t.y0) / d;
      const ny = (t.x1 - t.x0) / d;
      ctx.fillStyle = '#c9fbff';
      ctx.globalAlpha = 1 - k;
      for (let s = 0; s < d; s += 9) {
        const off = Math.sin(s * 0.16) * (4 + k * 11);
        const x = t.x0 + ((t.x1 - t.x0) * s) / d + nx * off;
        const y = t.y0 + ((t.y1 - t.y0) * s) / d + ny * off - lift;
        dot(ctx, x, y, 1.1);
      }
    } else if (t.weapon === 'minigun') {
      // Calibre .50: el trazo más grueso y más claro de todos.
      line(6, '#ff8a1f', 0.4 * (1 - k));
      line(3.4, '#ffc247', 0.7 * (1 - k));
      line(1.6, '#fffbe6', 1 - k);
    } else {
      line(t.weapon === 'ak47' || t.weapon === 'm16' ? 3.4 : t.weapon === 'pistol' ? 3 : 2.4, '#ff9d2e', 0.45 * (1 - k));
      line(1.3, '#fff4c4', 0.95 * (1 - k));
    }
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
  }

  private drawFlash(ctx: CanvasRenderingContext2D, f: Flash): void {
    const y = f.y - f.lift;
    if (f.angle === null) {
      const k = f.age / 0.14;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(f.x, y, 0, f.x, y, f.size);
      g.addColorStop(0, f.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.85 * (1 - k);
      ctx.fillStyle = g;
      ctx.fillRect(f.x - f.size, y - f.size, f.size * 2, f.size * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      return;
    }
    // Fogonazo en forma de llama, hacia donde apunta el arma. Al suavizar las puntas se acortan: por eso salen un poco más largas.
    const a = f.angle;
    const spike = (color: string, s: number): void => {
      ctx.fillStyle = color;
      blob(ctx, [[0, 1.2], [0.5, 0.42], [1.25, 0.76], [2, 0.32], [Math.PI, 0.27], [-2, 0.32], [-1.25, 0.76], [-0.5, 0.42]].flatMap(([turn, reach]) => [f.x + Math.cos(a + turn) * s * reach, y + Math.sin(a + turn) * s * reach]));
      ctx.fill();
    };
    spike(f.color, f.size);
    spike('#ffffff', f.size * 0.55);
  }
}

function advance<T extends { age: number }>(list: T[], dt: number, life: (item: T) => number): T[] {
  if (list.length === 0) return list;
  for (const item of list) item.age += dt;
  return list.filter((item) => item.age < life(item));
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

/** Cubito de escombro. Los más pequeños son solo una bolita con su contorno. */
function paintCube(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number, color: string, light: number): void {
  if (size > 2.7) {
    paintCrumb(ctx, x, y, size, angle, color, light, DARK_OUTLINE);
    return;
  }
  ctx.fillStyle = DARK_OUTLINE;
  dot(ctx, x, y - size * 0.2, size * 0.62 + 0.55);
  ctx.fillStyle = shade(color, light * 0.94);
  dot(ctx, x, y - size * 0.24, size * 0.62);
}

const DARK_OUTLINE = shade(DARK_RED, 0.22);
