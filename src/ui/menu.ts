/** Menú principal. */
import { BONE, INK } from '../config/palette';
import type { ModeId } from '../config/types';
import { TAU } from '../core/math';
import { VIEW_H, VIEW_W } from '../core/screen';
import { drawPosed, nearest } from '../render/raster';
import { character, zombie } from '../render/figures';
import { textFont } from '../render/font';
import type { App } from './app';
import { drawLogo, matPatch, paintBackdrop } from './art';
import { HelpScreen } from './help';
import { UiScreen } from './screen';
import { SelectScreen } from './select';
import { Button } from './widgets';

/** Posturas por radián de los pasos de un zombie: unas quince por segundo. */
const WALK = 6;

export class MenuScreen extends UiScreen {
  constructor(app: App) {
    super(app);
    const play = (mode: ModeId) => (): void => app.push(new SelectScreen(app, mode));
    const x = 44;
    const w = 226;
    this.widgets = [
      new Button(x, 246, w, 42, 'Un jugador', play('single'), { size: 16, primary: true }),
      new Button(x, 298, w, 38, 'Cooperativo', play('coop'), { size: 14 }),
      new Button(x, 346, w, 38, 'Duelo', play('duel'), { size: 14 }),
      new Button(x, 394, w, 38, 'Instrucciones', () => app.push(new HelpScreen(app)), { size: 14 }),
      new MuteButton(app),
    ];
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    paintBackdrop(ctx, this.app.screen);
    drawLogo(ctx, VIEW_W / 2, 34, 64, this.time);
    this.diorama(ctx);
  }

  /** Todos los personajes frente a la horda. */
  private diorama(ctx: CanvasRenderingContext2D): void {
    const x = 304;
    const y = 246;
    matPatch(ctx, x, y, 296, 190, '#33756a', 27);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 4, y - 40, 288, 226);
    ctx.clip();
    const t = this.time;
    const shadow = (sx: number, sy: number, r: number): void => {
      ctx.fillStyle = 'rgba(8,12,14,0.3)';
      ctx.beginPath();
      ctx.ellipse(sx - r * 0.35, sy + r * 0.2, r, r * 0.6, 0, 0, TAU);
      ctx.fill();
    };
    const horde: [number, number, number][] = [[352, 292, 0], [400, 284, 1], [452, 290, 2], [506, 283, 3], [556, 294, 0]];
    horde.forEach(([hx, hy, v], i) => {
      const step = t * 2.6 + i * 1.7;
      shadow(hx, hy, 20);
      const phase = nearest(step % TAU, WALK);
      drawPosed(ctx, `zombie${v}:${phase}`, () => zombie(v, { step: phase, moving: true, recoil: 0, swing: 0, cast: 0 }), hx, hy + Math.sin(step) * 1.5, (2 / 8) * TAU, { scale: 1.75 });
    });
    // De atrás hacia delante, para que los de la primera fila tapen a los de la segunda.
    const heroes: [number, number, Parameters<typeof character>[0], Parameters<typeof character>[1], number][] = [
      [376, 366, 'beto', 'rail', 7], [452, 362, 'toro', 'flamethrower', 6], [528, 366, 'lupe', 'pistol', 5],
      [340, 402, 'tito', 'ak47', 7], [395, 413, 'nina', 'shotgun', 6], [452, 417, 'octavio', 'pistol', 6], [509, 413, 'leo', 'grenade', 6],
      [564, 402, 'vera', 'rocket', 5],
    ];
    for (const [hx, hy, id, weapon, dir] of heroes) {
      shadow(hx, hy, 24);
      const recoil = nearest(Math.max(0, Math.sin(t * 5 + hx)) ** 6, 5);
      // Solo el piloto del lanzallamas cambia con el tiempo.
      const time = weapon === 'flamethrower' ? (Math.floor(t * 14) % 6) / 14 : 0;
      // De frente al jugador, no de espaldas: es la foto de grupo.
      drawPosed(ctx, `${id}${weapon}:${recoil}:${time}`, () => character(id, weapon, { step: 0, moving: false, recoil, swing: 0, cast: 0, time }), hx, hy, ((dir === 6 ? 2 : dir === 7 ? 1 : 3) / 8) * TAU, { scale: 2.1 });
    }
    ctx.restore();
  }

  protected paintOver(ctx: CanvasRenderingContext2D): void {
    if (this.app.store.persistent) return;
    ctx.font = textFont(11, 600);
    ctx.fillStyle = INK;
    ctx.fillText('Este navegador no permite guardar datos: los récords se perderán al cerrar.', 44, VIEW_H - 22);
  }
}

/** Botón de sonido del menú. */
class MuteButton extends Button {
  constructor(private readonly app: App, x = VIEW_W - 52, y = 16) {
    super(x, y, 34, 30, '', () => app.toggleMute());
  }

  draw(ctx: CanvasRenderingContext2D): void {
    super.draw(ctx);
    const lift = this.active ? 2 : 0;
    ctx.save();
    ctx.translate(this.x + 14 + lift, this.y + 15 - lift);
    ctx.fillStyle = ctx.strokeStyle = this.active ? BONE : INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(-3, -3);
    ctx.lineTo(1.5, -7);
    ctx.lineTo(1.5, 7);
    ctx.lineTo(-3, 3);
    ctx.lineTo(-6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    if (this.app.store.prefs.muted) {
      ctx.moveTo(5, -4);
      ctx.lineTo(12, 4);
      ctx.moveTo(12, -4);
      ctx.lineTo(5, 4);
    } else {
      ctx.arc(1, 0, 6.5, -0.8, 0.8);
      ctx.moveTo(1 + Math.cos(0.8) * 10, -Math.sin(0.8) * 10);
      ctx.arc(1, 0, 10, -0.8, 0.8);
    }
    ctx.stroke();
    ctx.restore();
  }
}
