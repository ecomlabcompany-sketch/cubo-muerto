/** Objetos de la partida dibujados una sola vez: barriles, barricadas, torretas, cajas, trampas y proyectiles. */
import { DECOY } from '../config/balance';
import { INK, ORANGE } from '../config/palette';
import type { SquadId, TurretId } from '../config/types';
import { TAU } from '../core/math';
import { makeCanvas, makeSprite, type Sprite } from '../core/screen';
import type { Trap } from '../entities/entities';
import type { CarKind } from '../world/map';
import { type Block, drawShadow, figureBounds, type FigureOptions, LIFT } from './blocks';
import { drawFigure } from './raster';
import { car, type Wear } from './city/vehicles';
import type { Wish } from './actors';
import { hedgehog, MISSILE, turretBase } from './defenses';
import { BLAZE } from './flames';
import { textFont } from './font';
import { paintWick, TONGUE, WICK_FRAMES } from './molotov';
import { type BlazePose, type BottlePose, type DecoyPose, type HeadPose, paintPose, ROLLS, struck, type TonguePose, TURNS } from './poses';
import { beacon, BEACON_HEIGHT } from './smoke';
import { RATE, TUMBLES } from './titi';
import { carMesh } from './villa/cars';
import { gasMesh } from './villa/fuel';
import { meshShadow, renderMesh } from './villa/mesh';
import type { Drawing } from './walls';

/** Giros, en radianes, con los que puede quedar una barricada. */
const HEDGEHOG_TURNS = [0.06, -0.14, 0.2, -0.04];

const headKey = ({ id, step, kick, hit }: HeadPose): string => `head${id}${step}:${kick}:${hit}`;
const bottleKey = ({ turn, roll }: BottlePose): string => `bottle${turn}:${roll}`;
const blazeKey = ({ look, frame }: BlazePose): string => `blaze${look}:${frame}`;
const tongueKey = ({ shape, frame }: TonguePose): string => `tongue${shape}:${frame}`;

const decoyKey = (p: DecoyPose): string => (p.of === 'playing' ? `decoy${p.frame}` : `toss${p.dir}:${p.step}`);

/** Clave de un vehículo realista. */
const carKey = (kind: CarKind, look: number, wear: Wear, dir: number): string => `real${kind}${look}:${wear}${dir}`;

const carShade = (scale: number, draw: (ctx: CanvasRenderingContext2D) => void): Sprite => makeSprite(130, 110, 74, 50, Math.min(scale, 1.5), (ctx) => {
  ctx.fillStyle = '#080c0e';
  draw(ctx);
});

/** El mismo dibujo, encandilado por un impacto: se le suma luz por dentro, sin tocar el contorno. */
function flashed(s: Sprite): Sprite {
  const { width: w, height: h } = s.image;
  const line = w / s.w; // el contorno mide una unidad
  const [light, lit] = makeCanvas(w, h);
  lit.drawImage(s.image, 0, 0);
  lit.globalCompositeOperation = 'destination-in';
  for (let k = 0; k < 8; k++) lit.drawImage(s.image, Math.cos((k * TAU) / 8) * line, Math.sin((k * TAU) / 8) * line);
  lit.globalCompositeOperation = 'source-in';
  lit.fillStyle = '#6b6b6b';
  lit.fillRect(0, 0, w, h);
  const [image, ctx] = makeCanvas(w, h);
  ctx.drawImage(s.image, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(light, 0, 0);
  return { ...s, image };
}

export class Props {
  private readonly cache = new Map<string, Sprite>();

  constructor(private readonly scale: number) {}

  private get(key: string, make: () => Sprite): Sprite {
    let s = this.cache.get(key);
    if (!s) this.cache.set(key, (s = make()));
    return s;
  }

  /** Sombra difusa bajo figuras y objetos. */
  shadow(size: number): Sprite {
    return this.get(`shadow${size}`, () => makeSprite(size * 3, size * 2.2, size * 1.5, size * 1.1, Math.min(this.scale, 2), (ctx) => {
      ctx.scale(1, 0.72);
      const g = ctx.createRadialGradient(0, 0, size * 0.3, 0, 0, size * 1.35);
      g.addColorStop(0, 'rgba(8,12,14,0.46)');
      g.addColorStop(0.55, 'rgba(8,12,14,0.26)');
      g.addColorStop(1, 'rgba(8,12,14,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-size * 1.5, -size * 1.5, size * 3, size * 3);
    }));
  }

  barrel(lit: boolean): Sprite {
    return this.get(`barrel${lit}`, () => makeSprite(38, 48, 19, 29, this.scale, (ctx) => {
      const r = 13;
      const rise = 20 * LIFT;
      const wall = ctx.createLinearGradient(-r, 0, r, 0);
      wall.addColorStop(0, lit ? '#ffcf9a' : '#a8700f');
      wall.addColorStop(0.42, lit ? '#fff3cf' : '#eaae1e');
      wall.addColorStop(0.74, lit ? '#ffffff' : '#ffd457');
      wall.addColorStop(1, lit ? '#ffdca0' : '#cf9216');
      const side = (): void => {
        ctx.beginPath();
        ctx.moveTo(-r, -rise);
        ctx.lineTo(-r, 0);
        ctx.ellipse(0, 0, r, r * 0.82, 0, Math.PI, 0, true);
        ctx.lineTo(r, -rise);
        ctx.closePath();
      };
      ctx.lineJoin = 'round';
      side();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -rise, r, r * 0.82, 0, 0, TAU);
      ctx.stroke();
      ctx.save();
      side();
      ctx.fillStyle = wall;
      ctx.fill();
      ctx.clip();
      // Banda de peligro que rodea el tambor.
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.4;
      ctx.beginPath();
      ctx.ellipse(0, -rise * 0.42, r, r * 0.82, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = lit ? '#ffffff' : '#ffd457';
      ctx.lineWidth = 2.4;
      for (let k = -2; k <= 2; k++) {
        const a = Math.PI / 2 - k * 0.52;
        const x = Math.cos(a) * r;
        const y = -rise * 0.42 + Math.sin(a) * r * 0.82;
        ctx.beginPath();
        ctx.moveTo(x - 2, y + 3.4);
        ctx.lineTo(x + 2, y - 3.4);
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(0, -rise, r, r * 0.82, 0, 0, TAU);
      ctx.fillStyle = lit ? '#fff7dc' : '#ffdc6e';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -rise, r - 2.6, (r - 2.6) * 0.82, 0, 0, TAU);
      ctx.fillStyle = lit ? '#ffe9b0' : '#d99a1a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(27,23,20,0.45)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // Llama pintada en la tapa.
      ctx.fillStyle = lit ? ORANGE : '#7c1d10';
      ctx.beginPath();
      ctx.moveTo(0, -rise - 6.4);
      ctx.quadraticCurveTo(5.4, -rise - 0.6, 3.4, -rise + 3);
      ctx.quadraticCurveTo(0, -rise + 6.4, -3.4, -rise + 3);
      ctx.quadraticCurveTo(-5, -rise - 0.4, -1.4, -rise - 2);
      ctx.quadraticCurveTo(-0.4, -rise - 3.6, 0, -rise - 6.4);
      ctx.fill();
    }));
  }

  /** Figura de bloques, recortada a su contorno. */
  private figure(key: string, blocks: () => readonly Block[], angle: number, options: FigureOptions): Sprite {
    return this.get(key, () => {
      const list = blocks();
      const b = figureBounds(list, angle, options);
      return makeSprite(b.right - b.left, b.bottom - b.top, -b.left, -b.top, this.scale, (ctx) => drawFigure(ctx, list, 0, 0, angle, options));
    });
  }

  /** Barricada. `damage` va de 0 (nueva) a 3 (a punto de romperse) y `tier`, de 0 a 2 según su refuerzo. */
  barricade(look: number, tier: number, damage: number, hit: boolean): Sprite {
    const turn = HEDGEHOG_TURNS[look % HEDGEHOG_TURNS.length];
    return this.figure(`hedgehog${turn}:${tier}:${damage}:${hit}`, () => hedgehog(tier, damage, turn), 0, struck(hit));
  }

  /** Sombra de la barricada en el suelo, maciza: se copia con transparencia. */
  barricadeShadow(look: number, tier: number, damage: number): Sprite {
    const turn = HEDGEHOG_TURNS[look % HEDGEHOG_TURNS.length];
    return this.get(`hedgehogShadow${turn}:${tier}:${damage}`, () => makeSprite(80, 64, 46, 28, Math.min(this.scale, 2), (ctx) => {
      ctx.fillStyle = '#080c0e';
      drawShadow(ctx, hedgehog(tier, damage, turn), 0);
    }));
  }

  /** Auto de la ciudad. `dir` es hacia dónde mira, en octavos de vuelta. Con `real`, su modelo de Villa Guayacán. */
  car(kind: CarKind, look: number, wear: Wear, dir: number, blink: number, hit: boolean, real = false): Sprite {
    if (real) {
      const s = this.realCar(0, kind, look, wear, dir);
      return hit ? this.get(`${carKey(kind, look, wear, dir)}hit`, () => flashed(s)) : s;
    }
    return this.figure(`car${kind}${look}:${wear}${dir}:${blink}${hit}`, () => car(kind, look, wear, dir, blink), (dir / 8) * TAU, { ...struck(hit), outline: 1.5 });
  }

  /** Un vehículo realista (parte 0) o su sombra (parte 1). Se dibujan juntos. */
  private realCar(part: 0 | 1, kind: CarKind, look: number, wear: Wear, dir: number): Sprite {
    if (!this.hasCar(kind, look, wear, dir)) this.keep(this.makeCar(kind, look, wear, dir));
    return this.cache.get(`${carKey(kind, look, wear, dir)}${part ? 'shadow' : ''}`)!;
  }

  hasCar(kind: CarKind, look: number, wear: Wear, dir: number): boolean {
    return this.cache.has(carKey(kind, look, wear, dir));
  }

  /** Dibuja un vehículo realista y su sombra, sin guardarlos. */
  makeCar(kind: CarKind, look: number, wear: Wear, dir: number): Drawing[] {
    const gas = kind === 'surtidor' || kind === 'tanque';
    const mesh = gas ? gasMesh(kind, wear) : carMesh(kind, look, wear);
    // El surtidor y el tanque nunca giran.
    const angle = gas ? TAU / 4 : (dir / 8) * TAU;
    const key = carKey(kind, look, wear, dir);
    return [
      { key, sprite: renderMesh(mesh, angle, this.scale) },
      { key: `${key}shadow`, sprite: carShade(this.scale, (ctx) => meshShadow(ctx, mesh, angle)) },
    ];
  }

  /** Guarda dibujos ya hechos, aquí o en el taller. */
  keep(list: readonly Drawing[]): void {
    for (const { key, sprite } of list) this.cache.set(key, sprite);
  }

  /** Sombra de un auto en el suelo, maciza: se copia con transparencia. */
  carShadow(kind: CarKind, look: number, wear: Wear, dir: number, real = false): Sprite {
    if (real) return this.realCar(1, kind, look, wear, dir);
    return this.get(`carShadow${kind}${look}:${wear}${dir}`, () => carShade(this.scale, (ctx) => drawShadow(ctx, car(kind, look, wear, dir), (dir / 8) * TAU)));
  }

  turretBase(id: TurretId, hit: boolean): Sprite {
    return this.figure(`base${id}${hit}`, () => turretBase(id), 0, struck(hit));
  }

  /** Parte giratoria de una torreta. `recoil` va de 1, recién disparada, a 0. */
  turretHead(id: TurretId, angle: number, recoil: number, hit: boolean): Sprite {
    const pose: HeadPose = { of: 'head', id, step: turnStep(angle), kick: Math.ceil(recoil * 2), hit };
    return this.get(headKey(pose), () => paintPose(pose, this.scale));
  }

  /** Todo lo que se verá girar de una torreta, para que lo dibujen otros hilos. */
  headsOf(id: TurretId, hit: boolean): Wish[] {
    return Array.from({ length: TURNS * 3 }, (_, i) => {
      const pose: HeadPose = { of: 'head', id, step: i % TURNS, kick: Math.floor(i / TURNS), hit };
      const key = headKey(pose);
      return { pose, key, lacks: () => !this.cache.has(key), keep: (sprite) => { this.cache.set(key, sprite); } };
    });
  }

  missile(angle: number): Sprite {
    const step = turnStep(angle);
    return this.figure(`missile${step}`, () => MISSILE, (step / TURNS) * TAU, { outline: 1 });
  }

  /** Proyectil del mortero, con la punta hacia donde avanza en pantalla. */
  shell(angle: number): Sprite {
    const step = turnStep(angle);
    return this.get(`shell${step}`, () => makeSprite(22, 22, 11, 11, this.scale, (ctx) => {
      ctx.rotate((step / TURNS) * TAU);
      const body = (): void => {
        ctx.beginPath();
        ctx.moveTo(7.4, 0);
        ctx.quadraticCurveTo(4, -3.9, -1, -3.4);
        ctx.lineTo(-4.4, -1.4);
        ctx.lineTo(-7, -3.8);
        ctx.lineTo(-8.2, -3.8);
        ctx.lineTo(-7.4, 0);
        ctx.lineTo(-8.2, 3.8);
        ctx.lineTo(-7, 3.8);
        ctx.lineTo(-4.4, 1.4);
        ctx.lineTo(-1, 3.4);
        ctx.quadraticCurveTo(4, 3.9, 7.4, 0);
        ctx.closePath();
      };
      ctx.lineJoin = 'round';
      body();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#425b4b';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#b8932f';
      ctx.fillRect(1.6, -5, 1.9, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-9, 0.6, 18, 5);
      ctx.restore();
    }));
  }

  /** Caja de armas: paquete rojo naranja con cinta clara. */
  crate(): Sprite {
    return this.get('crate', () => makeSprite(38, 42, 19, 28, this.scale, (ctx) => {
      const tape = '#fff1cf';
      drawFigure(ctx, [{
        x: 0, y: 0, z: 0, w: 21, d: 19, h: 17, color: ORANGE, top: '#ff6a35',
        patches: [
          { face: 'top', u: 0.4, v: 0, w: 0.2, h: 1, color: tape }, { face: 'top', u: 0, v: 0.4, w: 1, h: 0.2, color: tape },
          { face: 'front', u: 0.4, v: 0, w: 0.2, h: 1, color: tape }, { face: 'front', u: 0.06, v: 0.12, w: 0.26, h: 0.34, color: '#8f1713' },
          { face: 'front', u: 0.68, v: 0.12, w: 0.26, h: 0.34, color: '#8f1713' },
        ],
      }], 0, 0, Math.PI / 2, { outline: 1.6 });
    }));
  }

  glow(color: string, size: number): Sprite {
    return this.get(`glow${color}${size}`, () => makeSprite(size * 2, size * 2, size, size, Math.min(this.scale, 1.5), (ctx) => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-size, -size, size * 2, size * 2);
    }));
  }

  /** Llamas que envuelven a quien arde. `frame` puede ser cualquier número entero: la animación da vueltas. */
  blaze(look: number, frame: number): Sprite {
    const pose: BlazePose = { of: 'blaze', look: look % BLAZE.looks, frame: frame % BLAZE.frames };
    return this.get(blazeKey(pose), () => paintPose(pose, this.scale));
  }

  /**
   * Nombre de un agente, ya con su contorno: escribir texto en cada cuadro es caro y pueden ser muchos. `guarding`: cuida
   * un punto y lleva un escudo a la izquierda.
   */
  nameTag(text: string, color: string, guarding: boolean): Sprite {
    return this.get(`name${text}${color}${guarding}`, () => makeSprite(52, 14, 26, 10.5, this.scale, (ctx) => {
      ctx.font = textFont(8.6, 700);
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      const x = guarding ? SHIELD.w / 2 + 0.9 : 0;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.strokeText(text, x, 0);
      ctx.fillStyle = color;
      ctx.fillText(text, x, 0);
      if (guarding) paintShield(ctx, x - ctx.measureText(text).width / 2 - SHIELD.w / 2 - 1.8, -6.9);
    }));
  }

  trap(t: Trap, on: boolean): Sprite {
    return this.get(`${t.kind}${t.dir}${on}`, () => makeSprite(30, 30, 15, 18, this.scale, (ctx) => {
      const blocks: Block[] = t.kind === 'claymore' ? [
        { x: 0, y: 0, z: 0, w: 13, d: 3, h: 2, color: '#3d4a2a' },
        {
          x: 0, y: 0, z: 2, w: 14, d: 4.4, h: 8, color: '#64803f', top: '#8fae5e',
          patches: [
            { face: 'front', u: 0.12, v: 0.18, w: 0.76, h: 0.2, color: '#33401f' },
            { face: 'back', u: 0.12, v: 0.18, w: 0.76, h: 0.2, color: '#33401f' },
            { face: 'top', u: 0.42, v: 0.1, w: 0.16, h: 0.8, color: on ? '#ff4a35' : '#4a1712' },
          ],
        },
      ] : [
        {
          x: 0, y: 0, z: 0, w: 13, d: 10, h: 6, color: '#c23b2b', top: '#e8e1d2',
          patches: [{ face: 'top', u: 0.3, v: 0.26, w: 0.4, h: 0.48, color: '#24242a' }, { face: 'top', u: 0.42, v: 0.4, w: 0.16, h: 0.2, color: on ? '#7dff6a' : '#1c3a18' }],
        },
        { x: 5, y: -3, z: 6, w: 1.4, d: 1.4, h: 9, color: '#24242a', top: on ? '#7dff6a' : '#24242a' },
      ];
      drawFigure(ctx, blocks, 0, 0, (t.dir / 8) * TAU, { outline: 1.2 });
    }));
  }

  grenade(step: number): Sprite {
    return this.get(`grenade${step}`, () => makeSprite(18, 18, 9, 11, this.scale, (ctx) => {
      drawFigure(ctx, [
        { x: 0, y: 0, z: 0, w: 6, d: 6, h: 6.5, color: '#4f8a3b', top: '#6fb054' },
        { x: 0, y: 0, z: 6.5, w: 3, d: 3, h: 2.4, color: '#c9ced1' },
      ], 0, 0, (step / 8) * TAU, { outline: 1.1 });
    }));
  }

  /** El señuelo en el suelo, tocando, a los `t` segundos de caer. */
  playing(t: number): Sprite {
    return this.decoy({ of: 'playing', frame: Math.min(DECOY.life * RATE - 1, Math.floor(t * RATE)) });
  }

  /** El señuelo en el aire: da una voltereta completa hacia donde vuela. `k` es cuánto lleva, de 0 a 1. */
  tumbling(angle: number, k: number): Sprite {
    return this.decoy({ of: 'tumbling', dir: ((Math.round((angle / TAU) * 8) % 8) + 8) % 8, step: Math.round(k * TUMBLES) % TUMBLES });
  }

  private decoy(pose: DecoyPose): Sprite {
    return this.get(decoyKey(pose), () => paintPose(pose, this.scale));
  }

  /** Todo lo que se verá del señuelo, para que lo dibujen otros hilos: primero el vuelo. */
  decoyWishes(): Wish[] {
    const poses: DecoyPose[] = [
      ...Array.from({ length: 8 * TUMBLES }, (_, i): DecoyPose => ({ of: 'tumbling', dir: i % 8, step: Math.floor(i / 8) })),
      ...Array.from({ length: DECOY.life * RATE }, (_, frame): DecoyPose => ({ of: 'playing', frame })),
    ];
    return poses.map((pose) => {
      const key = decoyKey(pose);
      return { pose, key, lacks: () => !this.cache.has(key), keep: (sprite) => { this.cache.set(key, sprite); } };
    });
  }

  /**
   * Granada de humo de un equipo. En el aire, el último dato es cuánto lleva girado, en radianes; `resting` es acostada en
   * el suelo y echando humo. `angle` es hacia dónde rueda.
   */
  beacon(squad: SquadId, angle: number, spin: number | 'resting'): Sprite {
    const step = turnStep(angle);
    const roll = spin === 'resting' ? 'x' : ((Math.floor(spin / (TAU / 8)) % 8) + 8) % 8;
    return this.get(`beacon${squad}${step}:${roll}`, () => makeSprite(28, 28, 14, 14 + (roll === 'x' ? 4 : 0), this.scale, (ctx) => {
      // Acostada, su costado toca el suelo.
      const lying = roll === 'x';
      drawFigure(ctx, beacon(squad, false, lying), 0, lying ? (BEACON_HEIGHT / 2 - 4.7) * LIFT : 0, (step / TURNS) * TAU, { outline: 1.1, pitch: lying ? TAU / 4 : (Number(roll) / 8) * TAU, pivotZ: BEACON_HEIGHT / 2 });
    }));
  }

  /** Un molotov en el aire. `angle` es hacia dónde va y `roll`, en cuál de sus momentos va la vuelta. */
  bottle(angle: number, roll: number): Sprite {
    const pose: BottlePose = { of: 'bottle', turn: turnStep(angle), roll };
    return this.get(bottleKey(pose), () => paintPose(pose, this.scale));
  }

  /** La llamita de su trapo. `frame` puede ser cualquier número entero. */
  wick(frame: number): Sprite {
    const f = frame % WICK_FRAMES;
    return this.get(`wick${f}`, () => makeSprite(16, 20, 8, 16, this.scale, (ctx) => paintWick(ctx, f)));
  }

  /**
   * Una llama del charco que deja. `coming`: otro hilo las está haciendo. Mientras la suya no llega se ve la misma en un momento cercano:
   * pintarlas todas aquí, justo al romperse la botella, detendría la partida.
   */
  tongue(shape: number, frame: number, coming: boolean): Sprite {
    const { frames } = TONGUE;
    if (coming) {
      for (let k = 0; k < frames; k++) {
        const s = this.cache.get(tongueKey({ of: 'tongue', shape, frame: (frame + frames - k) % frames }));
        if (s) return s;
      }
    }
    const pose: TonguePose = { of: 'tongue', shape, frame };
    return this.get(tongueKey(pose), () => paintPose(pose, this.scale));
  }

  /** Todo lo que se verá de un molotov, para que lo dibujen otros hilos: su vuelo hacia los ocho lados, sus llamas y las de quienes ardan. */
  molotovWishes(): Wish[] {
    const wish = (key: string, pose: BottlePose | TonguePose | BlazePose): Wish => ({ pose, key, lacks: () => !this.cache.has(key), keep: (sprite) => { this.cache.set(key, sprite); } });
    const bottles = Array.from({ length: 8 * ROLLS }, (_, i): BottlePose => ({ of: 'bottle', turn: Math.floor(i / ROLLS) * (TURNS / 8), roll: i % ROLLS }));
    const tongues = Array.from({ length: TONGUE.shapes * TONGUE.frames }, (_, i): TonguePose => ({ of: 'tongue', shape: Math.floor(i / TONGUE.frames), frame: i % TONGUE.frames }));
    // Las llamas, salteadas: así desde las primeras que llegan ya hay de todos los momentos.
    const mixed = tongues.map((_, i) => tongues[(i * 5) % tongues.length]);
    const blazes = Array.from({ length: BLAZE.looks * BLAZE.frames }, (_, i): BlazePose => ({ of: 'blaze', look: Math.floor(i / BLAZE.frames), frame: i % BLAZE.frames }));
    return [...bottles.map((p) => wish(bottleKey(p), p)), ...mixed.map((p) => wish(tongueKey(p), p)), ...blazes.map((p) => wish(blazeKey(p), p))];
  }

  rocket(dir: number): Sprite {
    return this.get(`rocket${dir}`, () => makeSprite(34, 34, 17, 17, this.scale, (ctx) => {
      drawFigure(ctx, [
        { x: 0, y: 0, z: 0, w: 5, d: 15, h: 5, color: '#c9cdd2', top: '#eef0f2', patches: [{ face: 'top', u: 0, v: 0.1, w: 1, h: 0.18, color: '#d8432f' }] },
        { x: 0, y: 9.4, z: 0.8, w: 3.4, d: 4.4, h: 3.4, color: '#d8432f' },
        { x: 0, y: -6, z: 1.6, w: 11, d: 3.6, h: 1.6, color: '#d8432f' },
      ], 0, 0, (dir / 8) * TAU, { outline: 1.1 });
    }));
  }
}

/** Escudo de quien cuida un punto, en unidades de mundo. */
const SHIELD = { w: 6.6, h: 7.6 };

/** Escudo con el borde de arriba recto y la punta abajo, mitad clara y mitad oscura. `x` es su centro e `y`, su borde de arriba. */
function paintShield(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const { w, h } = SHIELD;
  const outline = (): void => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w / 2, y + h * 0.14);
    ctx.lineTo(x + w / 2, y + h * 0.5);
    ctx.quadraticCurveTo(x + w * 0.42, y + h * 0.82, x, y + h);
    ctx.quadraticCurveTo(x - w * 0.42, y + h * 0.82, x - w / 2, y + h * 0.5);
    ctx.lineTo(x - w / 2, y + h * 0.14);
    ctx.closePath();
  };
  outline();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.save();
  outline();
  ctx.clip();
  ctx.fillStyle = '#e8f4fb';
  ctx.fillRect(x - w, y, w, h);
  ctx.fillStyle = '#7fb4d6';
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Paso de giro, de 0 a TURNS - 1, más cercano a un ángulo cualquiera. */
const turnStep = (angle: number): number => ((Math.round((angle / TAU) * TURNS) % TURNS) + TURNS) % TURNS;
