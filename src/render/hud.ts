/** Marcador: puntaje, combo, monedas, avisos y rótulo de oleada. */
import { DUEL } from '../config/balance';
import { milestoneMessage } from '../config/milestones';
import { BONE, GREEN, INK, PLAYER_COLORS } from '../config/palette';
import { SODA_INFO, WEAPON_INFO } from '../config/weapons';
import type { SodaId } from '../config/types';
import { clamp } from '../core/math';
import type { Player } from '../entities/entities';
import type { GameEvent } from '../entities/events';
import type { World } from '../modes/world';
import { reloadProgress } from '../weapons/reload';
import { drawCoin, grouped } from './coin';
import { mix } from './color';
import { blockText, blockTextWidth, textFont } from './font';
import { drawGear } from './gear';

interface Notice { text: string; kind: 'weapon' | 'upgrade' | 'bonus'; age: number }

const NOTICE_LIFE = 2.6;
const BANNER_LIFE = 2.4;
/** Las balas, en la esquina de abajo. Con esta parte del cargador o menos, el número se pone rojo. */
const MAGAZINE = { w: 146, h: 40, margin: 9, low: 0.25 };

const SODA_LIST = Object.keys(SODA_INFO) as SodaId[];

export class Hud {
  private notices: Notice[] = [];
  private banner = { text: '', age: BANNER_LIFE };
  /** Puntaje que se muestra: persigue al real para que los dígitos corran. */
  private shown = 0;
  private bump = 0;
  private drop = 0;
  /** Las monedas de cada jugador como se muestran, que también corren, y cuánto les queda del brinco al ganar. */
  private readonly purses = [{ shown: -1, last: 0, hop: 0 }, { shown: -1, last: 0, hop: 0 }];

  /** `shop`: en este mapa se compra. */
  consume(events: readonly GameEvent[], shop = false): void {
    for (const e of events) {
      if (e.type === 'milestone') this.notify(milestoneMessage(e.milestone, shop), e.milestone.upgrade ? 'upgrade' : 'weapon');
      else if (e.type === 'bonus') this.notify(`${e.streak} bajas seguidas: +${grouped(e.amount)}`, 'bonus');
      else if (e.type === 'wave') this.banner = { text: `Oleada ${e.number}`, age: 0 };
      else if (e.type === 'enemyDied') this.bump = 1;
      else if (e.type === 'comboDown') this.drop = 1;
    }
  }

  private notify(text: string, kind: Notice['kind']): void {
    this.notices.push({ text, kind, age: 0 });
    if (this.notices.length > 4) this.notices.shift();
  }

  update(dt: number, w: World): void {
    for (const n of this.notices) n.age += dt;
    this.notices = this.notices.filter((n) => n.age < NOTICE_LIFE);
    this.banner.age += dt;
    this.bump = Math.max(0, this.bump - dt * 6);
    this.drop = Math.max(0, this.drop - dt * 4);
    this.shown += Math.ceil((w.score - this.shown) * Math.min(1, dt * 14));
    if (w.score - this.shown < 1) this.shown = w.score;
    if (!w.economy) return;
    for (const { index, money } of w.players) {
      const purse = this.purses[index];
      if (purse.shown < 0) purse.shown = purse.last = money;
      purse.hop = money > purse.last ? 1 : Math.max(0, purse.hop - dt * 6);
      purse.last = money;
      const step = (money - purse.shown) * Math.min(1, dt * 14);
      purse.shown = Math.abs(money - purse.shown) < 1 ? money : purse.shown + (step > 0 ? Math.ceil(step) : Math.floor(step));
    }
  }

  /** `width` y `height` son el tamaño de toda la pantalla. */
  draw(ctx: CanvasRenderingContext2D, w: World, width: number, height: number): void {
    const center = width / 2;
    if (w.duel) this.drawDuel(ctx, w, width, height);
    else {
      this.drawScore(ctx, center - 114);
      this.drawCombo(ctx, w, center + 92);
      if (w.economy) {
        this.drawMoney(ctx, w);
        this.drawSodas(ctx, w);
      }
      if (w.reloads) for (const p of w.players) this.drawMagazine(ctx, p, w, width, height);
      for (const p of w.players) if (p.respawnIn > 0) this.drawReturn(ctx, p, w, width, height);
      this.drawBanner(ctx, center);
      this.drawNotices(ctx, center, height);
    }
  }

  private drawScore(ctx: CanvasRenderingContext2D, x: number): void {
    const digits = String(Math.floor(this.shown)).padStart(12, '0');
    const zeros = digits.length - String(Math.floor(this.shown)).length;
    const y = 31;
    const h = 17;
    // Los ceros a la izquierda van apagados: se lee de un vistazo cuánto llevas.
    const step = blockText(ctx, digits.slice(0, zeros), x, y, h, { color: '#8a8378', stroke: INK, strokeWidth: 3 });
    blockText(ctx, digits.slice(zeros), x + step + (zeros ? 2 : 0), y, h, { color: BONE, stroke: INK, strokeWidth: 3 });
  }

  /** Las monedas, arriba a la izquierda. En Cooperativo, las de cada uno con su color. */
  private drawMoney(ctx: CanvasRenderingContext2D, w: World): void {
    const both = w.players.length > 1;
    const h = both ? 13 : 17;
    for (const { index, money } of w.players) {
      const { shown, hop } = this.purses[index];
      const y = both ? 25 + index * 21 : 31;
      const x = both ? 28 : 21;
      if (both) {
        ctx.fillStyle = INK;
        ctx.fillRect(8.4, y - h - 1.1, 7.2, h + 2.2);
        ctx.fillStyle = PLAYER_COLORS[index];
        ctx.fillRect(9.8, y - h + 0.3, 4.4, h - 0.6);
      }
      const r = h * 0.62;
      drawCoin(ctx, x, y - h / 2, r + hop * 1.4);
      // En el primer cuadro todavía no ha empezado a correr.
      blockText(ctx, grouped(shown < 0 ? money : shown), x + r + 5, y, h, { color: BONE, stroke: INK, strokeWidth: 3 });
    }
  }

  /** Las botellas que ya bebió, pequeñas, debajo de las monedas; con dos o más de revivir, cuántas vidas le quedan. En Cooperativo, un renglón por jugador, con su color. */
  private drawSodas(ctx: CanvasRenderingContext2D, w: World): void {
    const both = w.players.length > 1;
    let y = both ? 68 : 54;
    for (const { index, sodas } of w.players) {
      if (sodas.size === 0) continue;
      if (both) {
        ctx.fillStyle = INK;
        ctx.fillRect(8.4, y - 9.1, 7.2, 18.2);
        ctx.fillStyle = PLAYER_COLORS[index];
        ctx.fillRect(9.8, y - 7.7, 4.4, 15.4);
      }
      // Siempre en el mismo orden, sin importar cuál se bebió primero.
      SODA_LIST.filter((id) => sodas.has(id)).forEach((id, i) => {
        const x = (both ? 27 : 20) + i * 17;
        drawGear(ctx, id, x, y, 16, 25, 1.4);
        const count = sodas.get(id)!;
        // La única que suma es la última de la fila: a su derecha siempre hay lugar.
        if (count > 1) blockText(ctx, `×${count}`, x + 11, y + 5.5, 11, { color: BONE, stroke: INK, strokeWidth: 3 });
      });
      y += 28;
    }
  }

  /**
   * Arma en la mano, balas que quedan en su cargador y una barra que se vacía al disparar y se llena, en ámbar, al recargar. Abajo a la
   * izquierda; en Cooperativo cada quien tiene su lado, como en las cajas: el Jugador 2 a la izquierda y el 1 a la derecha.
   */
  private drawMagazine(ctx: CanvasRenderingContext2D, p: Player, w: World, width: number, height: number): void {
    const { arsenal } = p;
    const id = arsenal.current;
    const size = w.unlocks.stats[id].magazine;
    const pack = arsenal.counts(id);
    if (!p.alive || !arsenal.rounds || (size === 0 && !pack)) return;
    const both = w.players.length > 1;
    const { w: W, h: H, margin, low } = MAGAZINE;
    const x = both && p.index === 0 ? width - margin - W : margin;
    const y = height - margin - H;
    ctx.fillStyle = 'rgba(27,23,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, W, H, 3);
    ctx.fill();
    if (both) {
      ctx.fillStyle = PLAYER_COLORS[p.index];
      ctx.fillRect(x, y, 4, H);
    }
    const left = x + (both ? 12 : 9);
    const right = x + W - 9;
    if (pack) {
      // Lo que va por unidades no tiene cargador: solo cuántas quedan.
      const units = String(arsenal.ammo[id]);
      blockText(ctx, units, right, y + 26, 13, { align: 'right', color: arsenal.ammo[id] > 0 ? BONE : '#ff6a4a' });
      blockText(ctx, WEAPON_INFO[id].short, left, y + 25, 8.5, { color: BONE, maxWidth: right - left - blockTextWidth(units, 13) - 7 });
      return;
    }
    const loading = reloadProgress(p);
    const count = arsenal.rounds[id];
    const total = `/${size}`;
    const tail = blockTextWidth(total, 8.5);
    blockText(ctx, total, right, y + 22, 8.5, { align: 'right', color: '#a99d89' });
    const color = loading !== null ? '#ffcf4a' : count <= size * low && size > 1 ? '#ff6a4a' : BONE;
    blockText(ctx, String(count), right - tail - 3, y + 22, 13, { align: 'right', color });
    const number = blockTextWidth(String(count), 13) + tail + 3;
    blockText(ctx, WEAPON_INFO[id].short, left, y + 21, 8.5, { color: BONE, maxWidth: right - left - number - 7 });
    ctx.fillStyle = '#4a3f35';
    ctx.fillRect(left, y + 28, right - left, 5);
    ctx.fillStyle = loading !== null ? '#ffcf4a' : color;
    ctx.fillRect(left, y + 28, (right - left) * clamp(loading ?? count / size, 0, 1), 5);
  }

  /** Cuenta de quien vuelve con la botella de revivir: en el centro o, en Cooperativo, donde iban sus balas, para no tapar al compañero. */
  private drawReturn(ctx: CanvasRenderingContext2D, p: Player, w: World, width: number, height: number): void {
    const text = `Vuelves en ${Math.ceil(p.respawnIn)}`;
    if (w.players.length === 1) {
      blockText(ctx, text, width / 2, height / 2 - 60, 14, { align: 'center', color: BONE, stroke: INK, strokeWidth: 5 });
      return;
    }
    const { w: W, h: H, margin } = MAGAZINE;
    const x = p.index === 0 ? width - margin - W : margin;
    const y = height - margin - H;
    ctx.fillStyle = 'rgba(27,23,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, W, H, 3);
    ctx.fill();
    ctx.fillStyle = PLAYER_COLORS[p.index];
    ctx.fillRect(x, y, 4, H);
    blockText(ctx, text, x + 12, y + 25, 8.5, { color: BONE, maxWidth: W - 21 });
  }

  /**
   * El combo va en el centro de un cubo visto en perspectiva: una mecha recorre su contorno,
   * abierto por abajo, y la chispa pasa de blanco a rojo cuando se acaba el tiempo.
   */
  private drawCombo(ctx: CanvasRenderingContext2D, w: World, cx: number): void {
    const { combo } = w;
    const cy = 25;
    const r = 20 + this.bump * 2;
    const left = combo.multiplier > 1 || combo.remaining > 0 ? combo.fraction : 0;
    const corners: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 2 + 0.38 + (i / 5) * (Math.PI * 2 - 0.76);
      corners.push([cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r]);
    }
    const along = (t: number): [number, number] => {
      const f = clamp(t, 0, 1) * 5;
      const i = Math.min(4, Math.floor(f));
      const k = f - i;
      return [corners[i][0] + (corners[i + 1][0] - corners[i][0]) * k, corners[i][1] + (corners[i + 1][1] - corners[i][1]) * k];
    };
    const path = (to: number): void => {
      ctx.beginPath();
      ctx.moveTo(...corners[0]);
      for (let i = 1; i <= 5 && i / 5 <= to; i++) ctx.lineTo(...corners[i]);
      ctx.lineTo(...along(to));
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    path(1);
    ctx.fillStyle = 'rgba(27,23,20,0.62)';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(241,232,212,0.28)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    const color = mix('#ff2f1c', '#ffffff', clamp((left - 0.12) / 0.55, 0, 1));
    if (left > 0) {
      path(left);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      const [sx, sy] = along(left);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, 7);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, 7);
      ctx.fill();
    }
    ctx.lineCap = 'butt';
    const text = `x${combo.multiplier}`.replace('x', '×');
    const size = (text.length > 3 ? 9.5 : text.length > 2 ? 12.5 : 14) + this.bump * 1.5;
    blockText(ctx, text, cx, cy + size / 2, size, {
      align: 'center', color: this.drop > 0 ? mix(BONE, '#ff4a35', this.drop) : BONE, stroke: INK, strokeWidth: 3,
    });
  }

  private drawBanner(ctx: CanvasRenderingContext2D, center: number): void {
    const { text, age } = this.banner;
    if (age >= BANNER_LIFE) return;
    const enter = clamp(age / 0.18, 0, 1);
    ctx.save();
    ctx.globalAlpha = clamp((BANNER_LIFE - age) * 2.5, 0, 1) * enter;
    blockText(ctx, text, center, 112 - (1 - enter) * 16, 34, { align: 'center', color: BONE, stroke: INK, strokeWidth: 8 });
    ctx.fillStyle = '#d4261c';
    const half = 64 * enter;
    ctx.fillRect(center - half, 122, half * 2, 4);
    ctx.restore();
  }

  private drawNotices(ctx: CanvasRenderingContext2D, center: number, height: number): void {
    ctx.save();
    ctx.textAlign = 'center';
    let y = height - 24;
    for (let i = this.notices.length - 1; i >= 0; i--) {
      const { text, kind, age } = this.notices[i];
      const weapon = kind === 'weapon';
      const pop = clamp(age / 0.14, 0, 1);
      ctx.globalAlpha = clamp((NOTICE_LIFE - age) * 3, 0, 1) * pop;
      ctx.font = textFont(weapon ? 17 : 14, 700);
      const width = ctx.measureText(text).width + 26;
      const h = weapon ? 26 : 21;
      ctx.fillStyle = 'rgba(27,23,20,0.82)';
      ctx.beginPath();
      ctx.roundRect(center - width / 2, y - h + 6 + (1 - pop) * 10, width, h, 3);
      ctx.fill();
      ctx.fillStyle = weapon ? GREEN : '#ffcf4a';
      ctx.fillRect(center - width / 2, y - h + 6 + (1 - pop) * 10, 4, h);
      ctx.fillStyle = weapon ? '#c9f7bd' : BONE;
      ctx.fillText(text, center + 2, y - (weapon ? 1.5 : 0) + (1 - pop) * 10);
      if (kind === 'bonus') drawCoin(ctx, center - width / 2 + 1, y - h / 2 + 6 + (1 - pop) * 10, 9);
      y -= h + 4;
    }
    ctx.restore();
  }

  /** Duelo: nombre y bajas arriba de cada mitad; la meta, abajo. Van sobre el juego, así que todo lleva borde. */
  private drawDuel(ctx: CanvasRenderingContext2D, w: World, width: number, height: number): void {
    const swapped = this.duelSwapped;
    for (const half of [0, 1]) {
      // Jugador 2 a la izquierda y Jugador 1 a la derecha, salvo que se intercambien.
      const index = (half === 0) !== swapped ? 1 : 0;
      const p = w.players[index];
      // La mitad derecha deja sitio al botón ⇄ del centro.
      const x0 = half * (width / 2 + 14);
      const edge = { stroke: INK, strokeWidth: 4 };
      ctx.fillStyle = INK;
      ctx.fillRect(x0 + 14.4, 9.4, 8.2, 19.2);
      ctx.fillStyle = PLAYER_COLORS[index];
      ctx.fillRect(x0 + 16, 11, 5, 16);
      blockText(ctx, `Jugador ${index + 1}`, x0 + 28, 26, 14, { color: BONE, ...edge });
      blockText(ctx, String(p.kills).padStart(2, '0'), half === 0 ? width / 2 - 34 : width - 18, 28, 19, { align: 'right', color: '#ffffff', ...edge });
    }
    const goal = `Gana quien llegue primero a ${w.duel!.goal} bajas`;
    ctx.font = textFont(12, 700);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = INK;
    ctx.strokeText(goal, width / 2, height - 14);
    ctx.fillStyle = BONE;
    ctx.fillText(goal, width / 2, height - 14);
    for (const half of [0, 1]) {
      const index = (half === 0) !== swapped ? 1 : 0;
      const p = w.players[index];
      if (p.alive || w.duel!.winner >= 0) continue;
      const cx = half * (width / 2) + width / 4;
      blockText(ctx, `Vuelves en ${Math.max(1, Math.ceil(p.respawnIn / DUEL.respawn * 2))}`, cx, height / 2 - 60, 14, {
        align: 'center', color: BONE, stroke: INK, strokeWidth: 5,
      });
    }
    ctx.textAlign = 'left';
  }

  duelSwapped = false;
}
