/** Los charcos de fuego de la partida: el piso encendido y su luz van a ras de suelo, y cada llama, a su profundidad entre las demás figuras. */
import { MOLOTOV } from '../config/balance';
import { clamp, TAU } from '../core/math';
import { makeSprite, type Sprite } from '../core/screen';
import type { Fire } from '../entities/entities';
import type { World } from '../modes/world';
import type { View } from './ground';
import { drawRim, paintPool, type Spot, SPOTS, TONGUE } from './molotov';
import type { Props } from './props';
import { workshop } from './workshop';

/** Una llama de un charco y dónde va. */
export interface Lick { fire: Fire; spot: Spot; x: number; y: number }
/** Lo que se prepara una vez por charco. `reach`: con qué medida se hizo. */
interface Pool { reach: readonly number[]; licks: Lick[]; floor: Sprite; seed: number }

/** Segundos que tarda en apagarse todo, al final. */
const FADES = 0.55;
/** Cuadros de animación por segundo. */
const PACE = 22;

export class FireView {
  private readonly pools = new WeakMap<Fire, Pool>();

  constructor(private readonly world: World) {}

  private poolOf(fire: Fire, scale: number): Pool {
    const { radius, reach } = fire;
    let pool = this.pools.get(fire);
    // Si una puerta lo cortó, se rehace.
    if (pool?.reach === reach) return pool;
    const licks: Lick[] = [];
    for (const spot of SPOTS) {
      const limit = Math.min(...[Math.floor, Math.ceil].map((f) => reach[f((spot.angle / TAU + 1) * reach.length) % reach.length]));
      // Contra un muro, las que caerían del otro lado se arriman a este; si no queda espacio, no salen.
      const d = Math.min(spot.far * radius, limit * 0.94);
      if (d < spot.far * radius * 0.45) continue;
      licks.push({ fire, spot, x: fire.x + Math.cos(spot.angle) * d, y: fire.y + Math.sin(spot.angle) * d });
    }
    const seed = (fire.x * 0.37 + fire.y * 0.73) % TAU;
    const size = radius * 1.1 + 4;
    const floor = makeSprite(size * 2, size * 2, size, size, Math.min(scale, 2), (ctx) => paintPool(ctx, reach, this.world.map.real, seed));
    this.pools.set(fire, (pool = { reach, licks, floor, seed }));
    return pool;
  }

  private *seen(view: View): Generator<Fire> {
    for (const fire of this.world.fires) {
      const r = fire.radius + 60;
      if (fire.x > view.x - r && fire.x < view.x + view.w + r && fire.y > view.y - r && fire.y < view.y + view.h + r) yield fire;
    }
  }

  /** Las llamas que se alcanzan a ver. */
  *licks(view: View, scale: number): Generator<Lick> {
    for (const fire of this.seen(view)) yield* this.poolOf(fire, scale).licks;
  }

  /** La luz que da un charco de ese radio. */
  glow(props: Props, radius: number): Sprite {
    return props.glow('rgba(255,132,44,0.75)', Math.round(radius * 1.62));
  }

  /** El piso encendido y la luz que da alrededor. */
  drawLow(ctx: CanvasRenderingContext2D, view: View, props: Props, scale: number, time: number): void {
    for (const fire of this.seen(view)) {
      const { floor, seed } = this.poolOf(fire, scale);
      const grown = clamp(fire.age / MOLOTOV.spread, 0.05, 1);
      const left = clamp((MOLOTOV.lasts - fire.age) / FADES, 0, 1);
      const k = 0.3 + 0.7 * Math.sqrt(grown);
      ctx.globalAlpha = 0.35 + 0.65 * left;
      ctx.drawImage(floor.image, fire.x - floor.ax * k, fire.y - floor.ay * k, floor.w * k, floor.h * k);
      ctx.globalAlpha = left;
      ctx.save();
      ctx.translate(fire.x, fire.y);
      drawRim(ctx, fire.reach, k, time, seed);
      ctx.restore();
      const glow = this.glow(props, fire.radius);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = left * grown * 0.3 * (1 + 0.12 * Math.sin(time * 17 + seed) + 0.08 * Math.sin(time * 29));
      ctx.drawImage(glow.image, fire.x - glow.ax, fire.y - glow.ay, glow.w, glow.h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  /** Brota cuando el fuego llega a ella, tiembla y se encoge al final. */
  drawLick(ctx: CanvasRenderingContext2D, { fire, spot, x, y }: Lick, props: Props, time: number): void {
    const born = clamp((fire.age - spot.far * MOLOTOV.spread) / 0.18, 0, 1);
    const left = clamp((MOLOTOV.lasts - fire.age) / FADES, 0, 1);
    if (born <= 0 || left <= 0) return;
    const k = spot.size * (1 + 0.06 * Math.sin(time * 9 + spot.shift)) * (0.25 + 0.75 * born) * (1 + 0.25 * Math.sin(born * Math.PI)) * Math.sqrt(left);
    const s = props.tongue(spot.shape, (Math.floor(time * PACE) + spot.shift) % TONGUE.frames, workshop.open);
    ctx.globalAlpha = Math.min(1, left * 2);
    ctx.drawImage(s.image, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k);
    ctx.globalAlpha = 1;
  }

  /** Un lugar al azar de un charco, para el humo y las brasas que suelta. */
  anySpot({ x, y, reach }: Fire): [x: number, y: number] {
    const i = Math.floor(Math.random() * reach.length);
    const a = (i / reach.length) * TAU;
    const d = Math.sqrt(Math.random()) * 0.85 * reach[i];
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  }
}
