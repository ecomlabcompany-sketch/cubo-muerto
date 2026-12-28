/**
 * La caja de un refugio abierta, sobre la partida, que sigue corriendo: lo que vende, lo que el jugador lleva en cada tecla y con qué se
 * maneja. Se ve como la tapa de su baúl. En Cooperativo cada quien tiene la suya.
 */
import { BONE, INK, KRAFT, ORANGE, PLAYER_COLORS } from '../config/palette';
import type { ItemId, RefugeKind, WeaponId } from '../config/types';
import { BUNDLES, type GoodId, infoOf, isKeyed, isPack, isSoda, KEY_CODES, KEYED_IDS, priceOf, stacks, WEAPON_INFO } from '../config/weapons';
import type { Screen } from '../core/screen';
import type { Counter, Player } from '../entities/entities';
import type { GameEvent } from '../entities/events';
import type { World } from '../modes/world';
import { drawCoin, grouped } from '../render/coin';
import { mix } from '../render/color';
import { blockText, blockTextWidth, textFont } from '../render/font';
import { drawGear } from '../render/gear';
import { iconRects, NAMES, PAINT } from '../render/refuge/goods';
import type { Viewport } from '../render/scene';
import { COLUMNS, forSale, GOODS, pointedAt } from '../systems/shop';
import { refugeAt } from '../world/refuges';
import type { App } from './app';
import { keycap, label, paragraph } from './widgets';

const W = 288;
/** Medidas de cada franja del panel, de arriba abajo. */
const HEAD = 31;
const PAD = 12;
const CARD = { w: (W - PAD * 2 - 5) / COLUMNS, h: 41, least: 31, gap: 5 };
const DETAIL = 34;
const TITLE = 13;
const CELL = { w: 24.6, h: 28, gap: 2 };
/** De la fila de las teclas a la de lo guardado. */
const NEXT_ROW = CELL.h + 16;
const FOOT = 27;
/** Tamaño del dibujo de un arma en su renglón y en una tecla. */
const BIG = { w: 74, h: 27, most: 1.3 };
const SMALL = { w: 21, h: 16, most: 0.9 };
/** El de lo que va por unidades en su renglón. */
const STACK = { w: 40, h: 29, most: 1.15 };
const METAL = { side: '#c0a04c', top: '#e6cb78', dark: '#6f5a20' };
/** Espacio que el minimapa ocupa arriba a la derecha. */
const MAP = { w: 132, h: 100 };

/** Fuera de la pantalla, donde se ensaya. */
const AWAY = -3000;
const DEMO: Counter = { chest: 'armas', zone: 'goods', at: 0, held: null, dx: 0, dy: 0, wait: 0 };

/** Lo que reacciona en un panel: segundos que lleva abierto y los que le quedan de avisar que no alcanza el dinero o que se compró algo. */
interface Mood { age: number; short: number; bought: number }

export class CounterView {
  private readonly moods: Mood[] = [{ age: 0, short: 0, bought: 0 }, { age: 0, short: 0, bought: 0 }];
  /**
   * Lo que falta por ensayar: el dibujo de cada arma y las letras del panel, que cuestan la primera vez. Al entrar a un refugio se hace una
   * cosa por cuadro, y así abrir la caja no detiene la partida.
   */
  private readonly rehearsal: ((ctx: CanvasRenderingContext2D, p: Player) => void)[] = [
    ...KEYED_IDS.flatMap((id) => [BIG, SMALL].map(({ w, h, most }) => (ctx: CanvasRenderingContext2D): void => drawGear(ctx, id, AWAY, AWAY, w, h, most))),
    (ctx, p) => this.header(ctx, p, 'armas', AWAY, AWAY, false),
    ...Object.values(GOODS).flat().filter((id) => isSoda(id) || !KEYED_IDS.includes(id)).map((id) => (ctx: CanvasRenderingContext2D): void => drawGear(ctx, id, AWAY, AWAY, STACK.w, STACK.h, STACK.most)),
    ...Object.values(GOODS).flat().map((id) => (ctx: CanvasRenderingContext2D, p: Player): void => this.card(ctx, id, AWAY, AWAY, p, false, null)),
    (ctx, p) => this.detail(ctx, p, DEMO, AWAY, AWAY, this.moods[0]),
    (ctx) => paintCell(ctx, { x: AWAY, y: AWAY, w: CELL.w, h: CELL.h }, '1', null, { on: false, faded: false }),
    (ctx) => label(ctx, 'LO QUE LLEVAS', AWAY, AWAY, 9.5, BONE, 'left', 800),
    (ctx, p) => this.footer(ctx, p, DEMO, AWAY, AWAY),
  ];

  /** En Un jugador cada lugar es una tecla; en Cooperativo los números no eligen arma y solo es el orden en que se recorren. */
  private readonly alone: boolean;

  constructor(private readonly app: App, private readonly world: World) {
    this.alone = world.players.length === 1;
  }

  consume(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'denied') this.moods[e.player].short = 0.7;
      else if (e.type === 'counter' && e.what === 'open') this.moods[e.player] = { age: 0, short: 0, bought: 0 };
      else if (e.type === 'counter') Object.assign(this.moods[e.player], { short: 0, bought: e.what === 'buy' ? 0.45 : 0 });
    }
  }

  draw(screen: Screen, view: Viewport, dt: number): void {
    const { ctx } = screen;
    const { players, map } = this.world;
    ctx.save();
    if (this.rehearsal.length > 0 && players.some((p) => refugeAt(map, p.x, p.y) >= 0)) this.rehearsal.shift()!(ctx, players[0]);
    for (const p of players) {
      if (!p.counter) continue;
      const mood = this.moods[p.index];
      mood.age += dt;
      mood.short = Math.max(0, mood.short - dt);
      mood.bought = Math.max(0, mood.bought - dt);
      const { chest } = this.world.refuges.find((r) => r.plan.kind === p.counter!.chest)!.plan;
      const zoom = screen.w / view.w;
      const lanes = lanesFor((chest.x - view.x) * zoom, screen.w, this.alone);
      const x = lanes[lanes.length - 1 - p.index];
      const top = x + W > screen.w - MAP.w ? MAP.h : 58;
      const tall = cardHeight(p, p.counter, screen.h - top - 2);
      const h = heightOf(p, p.counter, tall);
      const y = Math.max(top, Math.min((chest.y - view.y) * zoom - h * 0.4, screen.h - h - 10));
      const enter = Math.min(1, mood.age / 0.11);
      ctx.globalAlpha = enter;
      this.panel(ctx, p, p.counter, x, y + (1 - enter) * 9, h, tall);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /** `h` es el alto del panel y `tall`, el de cada ficha de lo que vende. */
  private panel(ctx: CanvasRenderingContext2D, p: Player, s: Counter, x: number, y: number, h: number, tall: number): void {
    const mood = this.moods[p.index];
    const goods = GOODS[s.chest];
    paintLid(ctx, s.chest, x, y, W, h);
    this.header(ctx, p, s.chest, x, y, mood.short > 0 && s.zone === 'goods');
    let at = y + HEAD + 7;
    goods.forEach((id, i) => {
      const on = s.zone === 'goods' && s.at === i;
      const left = x + PAD + (i % COLUMNS) * (CARD.w + CARD.gap);
      this.card(ctx, id, left, at + Math.floor(i / COLUMNS) * (tall + CARD.gap), p, on, on ? mood : null, tall);
    });
    at += Math.ceil(goods.length / COLUMNS) * (tall + CARD.gap);
    this.detail(ctx, p, s, x + PAD, at, mood);
    at += DETAIL;

    const cells = p.arsenal.cells();
    label(ctx, 'LO QUE LLEVAS', x + PAD, at + 7, 9.5, '#c9bb9c', 'left', 800);
    cells.forEach((id, i) => {
      const row = Math.floor(i / KEY_CODES.length);
      const box = { x: x + PAD + (i % KEY_CODES.length) * (CELL.w + CELL.gap), y: at + TITLE + row * NEXT_ROW, w: CELL.w, h: CELL.h };
      const on = s.zone === 'keys' && s.at === i;
      if (i === KEY_CODES.length) label(ctx, this.alone ? 'SIN TECLA' : 'GUARDADO', x + PAD, box.y - 5, 9.5, '#c9bb9c', 'left', 800);
      paintCell(ctx, box, i < KEY_CODES.length ? this.app.keys.get(KEY_CODES[i]) : '', id, { on, faded: s.held !== null && id === s.held, units: unitsOf(p, id) });
      if (on && s.held) drawGear(ctx, s.held, box.x + box.w / 2 + 1, box.y - 3, SMALL.w * 1.3, SMALL.h * 1.3, 1.2);
    });
    this.footer(ctx, p, s, x + PAD, y + h - 24);
  }

  /** Nombre de la caja y el dinero. `poor`: acaba de intentar comprar algo que no le alcanza. */
  private header(ctx: CanvasRenderingContext2D, p: Player, kind: RefugeKind, x: number, y: number, poor: boolean): void {
    ctx.fillStyle = PAINT[kind].ink;
    ctx.beginPath();
    for (const [rx, ry, rw, rh] of iconRects(kind, x + 31, y + 16.5, 25)) ctx.rect(rx - 0.05, ry - 0.05, rw + 0.1, rh + 0.1);
    ctx.fill();
    blockText(ctx, NAMES[kind], x + 50, y + 22, 11.5, { color: PAINT[kind].ink });
    const money = grouped(p.money);
    const width = blockTextWidth(money, 11.5);
    const right = x + W - 22;
    ctx.fillStyle = 'rgba(20,14,10,0.62)';
    ctx.beginPath();
    ctx.roundRect(right - width - 25, y + 6.5, width + 32, 20, 3);
    ctx.fill();
    if (!this.alone) {
      ctx.fillStyle = PLAYER_COLORS[p.index];
      ctx.fillRect(right - width - 30, y + 6.5, 5, 20);
    }
    drawCoin(ctx, right - width - 13, y + 16.5, 7);
    blockText(ctx, money, right, y + 22.2, 11.5, { align: 'right', color: poor ? '#ff8a6b' : BONE });
  }

  /** Algo a la venta: su nombre y su precio. De un arma o una botella, si ya es suya; de lo que va por unidades, cuántas trae y cuántas tiene. */
  private card(ctx: CanvasRenderingContext2D, id: GoodId, x: number, y: number, p: Player, on: boolean, mood: Mood | null, h: number = CARD.h): void {
    const { w } = CARD;
    // En una ficha más baja de lo normal, el dibujo se encoge con ella.
    const k = h / CARD.h;
    const pack = isPack(id);
    const owned = !forSale(p, id);
    const able = owned || p.money >= priceOf(id);
    paintTile(ctx, x, y, w, h, mood && mood.bought > 0 ? '#fff3d2' : on ? KRAFT.tape : able ? KRAFT.light : '#a08662', on);
    ctx.globalAlpha *= able ? 1 : 0.55;
    if (pack || isSoda(id)) drawGear(ctx, id, x + w - 42, y + 24.6 * k, STACK.w, STACK.h * k, STACK.most);
    else drawGear(ctx, id, x + w - 42, y + 25.4 * k, BIG.w, BIG.h * k, BIG.most);
    if (pack) blockText(ctx, `×${BUNDLES[id].units}`, x + w - 6, y + h - 6, 7.4, { align: 'right', color: INK });
    blockText(ctx, infoOf(id).name, x + 6, y + 12.6 - (1 - k) * 8, 7.4, { color: INK, maxWidth: w - (pack ? 32 : 12) });
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha / (able ? 1 : 0.55));
    const units = unitsOf(p, id);
    if (units !== null && units > 0) paintUnits(ctx, units, x + w - 4, y + 4, 11);
    if (owned) {
      label(ctx, isSoda(id) ? 'Activa' : 'Tuya', x + 6, y + h - 7, 11.5, '#2c661f', 'left', 800);
      return;
    }
    const shake = mood && mood.short > 0 ? Math.sin(mood.short * 60) * mood.short * 4 : 0;
    drawCoin(ctx, x + 11.5 + shake, y + h - 11.2, 5.4);
    label(ctx, grouped(priceOf(id)), x + 19.5 + shake, y + h - 7, 11.5, able ? INK : '#7d1a12', 'left', 800);
  }

  /** Qué es lo que señala y qué puede hacer con eso. */
  private detail(ctx: CanvasRenderingContext2D, p: Player, s: Counter, x: number, y: number, mood: Mood): void {
    const id = pointedAt(p, s);
    const width = W - PAD * 2;
    let text: string;
    let color: string = BONE;
    if (s.held) text = `Escoge dónde va: ${WEAPON_INFO[s.held].name}.`;
    else if (s.zone === 'goods' && id && forSale(p, id)) {
      const missing = priceOf(id) - p.money;
      text = mood.short > 0 && missing > 0 ? `Te faltan ${grouped(missing)} monedas.` : isSoda(id) ? (stacks(id) ? `Tienes ${p.sodas.get(id) ?? 0}. ${infoOf(id).help}` : `${infoOf(id).help} Se bebe al comprarla.`) : isPack(id) ? `Tienes ${p.arsenal.ammo[id]}${this.alone && !isKeyed(id) ? ` (tecla ${this.app.keys.ofWeapon(id)})` : ''}. ${WEAPON_INFO[id].help}` : WEAPON_INFO[id].help;
      if (mood.short > 0 && missing > 0) color = '#ffa088';
    } else if (id && isSoda(id)) text = `${infoOf(id).help} Ya la bebiste: dura hasta que mueras.`;
    else if (s.zone === 'goods') text = `Ya es tuya. Puedes cambiarla de ${this.alone ? 'tecla' : 'lugar'}.`;
    else if (id) text = `${WEAPON_INFO[id].name}. ${WEAPON_INFO[id].help}`;
    else text = this.alone ? 'Tecla libre.' : 'Lugar libre.';
    paragraph(ctx, text, x, y + 13, width, 11, color, 1.22, 600);
  }

  /** Con qué se compra o se mueve y con qué se cierra. En Un jugador valen los dos esquemas de teclas. */
  private footer(ctx: CanvasRenderingContext2D, p: Player, s: Counter, x: number, y: number): void {
    const { keys, store } = this.app;
    const { alone } = this;
    const schemes = alone ? store.bindings : [store.bindings[p.index]];
    const id = pointedAt(p, s);
    const act = s.held ? 'Poner aquí' : !id ? '' : s.zone === 'goods' && forSale(p, id) ? 'Comprar' : isSoda(id) ? '' : 'Mover';
    let at = x;
    const hint = (codes: readonly string[], text: string): void => {
      for (const code of codes) {
        const name = keys.get(code);
        ctx.font = textFont(9.3, 700);
        const w = Math.max(15, ctx.measureText(name).width + 9);
        keycap(ctx, name, at, y, w, 15);
        at += w + 3;
      }
      label(ctx, text, at + 2, y + 11.4, 11, BONE, 'left', 700);
      at += ctx.measureText(text).width + 13;
    };
    if (act) hint(schemes.map((b) => b.fire), act);
    hint(schemes.map((b) => b.next), 'Cerrar');
    if (alone && (s.held || (id && !isSoda(id) && id !== 'pistol' && isKeyed(id) && p.arsenal.usable(id)))) label(ctx, 'o pulsa su número', at, y + 11.4, 11, '#c9bb9c', 'left', 600, x + W - PAD * 2 - at);
  }
}

/**
 * En qué x va cada panel para no tapar la caja, que está en `cx`, ni a quien la usa. En Cooperativo cada quien tiene su lado, abra o no el
 * otro la suya: el Jugador 2 a la izquierda y el 1 a la derecha, como en el teclado.
 */
export function lanesFor(cx: number, width: number, alone: boolean): number[] {
  const [near, gap, first, last] = [24, 58, 8, width - 8 - W];
  // Con holgura si se puede y, si no, lo más junto a la caja que haga falta.
  const before = cx - near - W >= first ? Math.max(first, cx - gap - W) : null;
  const after = cx + near <= last ? Math.min(last, cx + gap) : null;
  if (alone) return [before ?? after ?? (cx > width / 2 ? first : last)];
  if (before !== null && after !== null) return [before, after];
  // Con la caja junto a una orilla, los dos van del otro lado o, si no caben, uno en cada orilla de la pantalla.
  if (after !== null && after + W + 8 <= last) return [after, after + W + 8];
  if (before !== null && before - W - 8 >= first) return [before - W - 8, before];
  return [first, last];
}

/** Alto de cada ficha de lo que vende: el normal o, si con ese el panel se saldría de la pantalla, el que quepa. `room` es el espacio que hay. */
function cardHeight(p: Player, s: Counter, room: number): number {
  const rows = Math.ceil(GOODS[s.chest].length / COLUMNS);
  return Math.max(CARD.least, Math.min(CARD.h, (room - heightOf(p, s, 0)) / rows));
}

function heightOf(p: Player, s: Counter, tall: number): number {
  const rows = Math.ceil(GOODS[s.chest].length / COLUMNS);
  const spare = p.arsenal.loose().length > 0 ? NEXT_ROW : 0;
  return HEAD + 7 + rows * (tall + CARD.gap) + DETAIL + TITLE + CELL.h + spare + FOOT + 8;
}

/** Tapa del baúl por dentro: cartón pintado con su canto, el fondo oscuro y esquineros de metal. */
function paintLid(ctx: CanvasRenderingContext2D, kind: RefugeKind, x: number, y: number, w: number, h: number): void {
  const { side, top, dark } = PAINT[kind];
  const box = (color: string, grow: number, r: number): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x - grow, y - grow, w + grow * 2, h + grow * 2, r);
    ctx.fill();
  };
  ctx.fillStyle = 'rgba(10,6,4,0.36)';
  ctx.beginPath();
  ctx.roundRect(x - 5, y + 5, w + 4, h + 4, 8);
  ctx.fill();
  box(INK, 2, 7.5);
  box(KRAFT.light, 0, 5.6);
  box(side, -1.8, 4.2);
  ctx.fillStyle = top;
  ctx.fillRect(x + 6, y + 2.6, w - 12, 1.5);
  ctx.fillStyle = mix(dark, '#17110e', 0.42);
  ctx.beginPath();
  ctx.roundRect(x + 6.5, y + HEAD, w - 13, h - HEAD - 6.5, 3);
  ctx.fill();
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    ctx.beginPath();
    for (const [i, [a, b]] of ([[-0.6, 2], [2, -0.6], [15, -0.6], [15, 5], [7.4, 7.4], [5, 15], [-0.6, 15]] as const).entries()) {
      if (i === 0) ctx.moveTo(cx + a * dx, cy + b * dy);
      else ctx.lineTo(cx + a * dx, cy + b * dy);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = dy > 0 ? METAL.top : METAL.side;
    ctx.fill();
    ctx.fillStyle = METAL.dark;
    ctx.beginPath();
    ctx.arc(cx + 4 * dx, cy + 4 * dy, 1.4, 0, 7);
    ctx.fill();
  }
}

/** Ficha de cartón. Encendida, se levanta un poco y lleva un marco naranja. */
function paintTile(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, on: boolean): void {
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.roundRect(x - 0.6, y + 2, w, h, 3);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.lineWidth = on ? 2.4 : 1;
  ctx.strokeStyle = on ? ORANGE : 'rgba(60,40,23,0.6)';
  ctx.stroke();
}

/** Cuántas le quedan de lo que va por unidades; null si no se cuenta. */
export const unitsOf = (p: Player, id: ItemId | null): number | null => {
  if (!id) return null;
  if (isSoda(id)) return stacks(id) ? (p.sodas.get(id) ?? 0) : null;
  return p.arsenal.counts(id) ? p.arsenal.ammo[id] : null;
};

/** Placa oscura con las unidades que le quedan. `right` y `y` son su esquina de arriba a la derecha. */
function paintUnits(ctx: CanvasRenderingContext2D, units: number, right: number, y: number, h: number): void {
  ctx.font = textFont(h * 0.86, 800);
  const w = Math.max(h, ctx.measureText(String(units)).width + h * 0.5);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(right - w, y, w, h, h * 0.24);
  ctx.fill();
  label(ctx, String(units), right - w / 2, y + h * 0.82, h * 0.86, units > 0 ? BONE : '#ff8a6b', 'center', 800);
}

interface Box { x: number; y: number; w: number; h: number }

/** Una tecla con lo que tiene. `faded`: levantaron de ahí su arma. `units`: cuántas quedan, si se cuentan. */
export function paintCell(ctx: CanvasRenderingContext2D, { x, y, w, h }: Box, key: string, id: WeaponId | null, { on, faded, units = null }: { on: boolean; faded: boolean; units?: number | null }): void {
  const k = w / CELL.w;
  if (id) paintTile(ctx, x, y, w, h, on ? KRAFT.tape : KRAFT.light, on);
  else {
    ctx.fillStyle = on ? 'rgba(255,240,205,0.26)' : 'rgba(255,240,205,0.09)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.fill();
    ctx.lineWidth = on ? 2.4 : 1;
    ctx.strokeStyle = on ? ORANGE : 'rgba(255,240,205,0.24)';
    ctx.stroke();
  }
  if (id) {
    const { globalAlpha } = ctx;
    if (faded) ctx.globalAlpha *= 0.28;
    drawGear(ctx, id, x + w / 2 + 1, y + h * 0.63, SMALL.w * k, SMALL.h * k, SMALL.most * k);
    ctx.globalAlpha = globalAlpha;
  }
  if (units !== null) paintUnits(ctx, units, x + w - 1.5 * k, y + 1.6 * k, 8.4 * k);
  label(ctx, key, x + 3 * k, y + 8.6 * k, 8.6 * k, id ? INK : '#c9bb9c', 'left', 800);
}
