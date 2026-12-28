/**
 * Frente a la caja de un refugio. No detiene la partida: mientras está abierta el jugador se queda quieto, las teclas de moverse escogen,
 * la de disparo compra o levanta un arma para ponerla en otra tecla, y cualquiera de las de cambiar de arma la cierra.
 */
import { CELL, SHOP } from '../config/balance';
import type { ItemId, RefugeKind } from '../config/types';
import { AIR_SUPPORT, ARMORY, EXPLOSIVES, type GoodId, isPack, isSoda, isSold, KEY_CODES, priceOf, SODAS, stacks } from '../config/weapons';
import type { Command, Counter, Player } from '../entities/entities';
import type { World } from '../modes/world';
import { cellInFront } from '../weapons/fire';
import type { Refuge } from '../world/refuges';
import { uncap } from './sodas';

/** Lo que vende cada caja. */
export const GOODS: Readonly<Record<RefugeKind, readonly GoodId[]>> = { armas: ARMORY, explosivos: EXPLOSIVES, apoyo: [...AIR_SUPPORT, ...SODAS] };
/** Columnas en que se muestra lo que vende. */
export const COLUMNS = 2;

/** La caja que un jugador tiene al lado y a la que está mirando, como con las puertas. */
export function chestBeside(w: World, p: Player): Refuge | null {
  if (w.refuges.length === 0 || !p.alive) return null;
  const [cx, cy] = cellInFront(p);
  // Desde adentro: del otro lado de esa pared, no.
  return w.refuges.find(({ plan }) => cy === plan.cy && p.y > plan.chest.y && Math.abs((cx + 0.5) * CELL - plan.chest.x) < CELL)?.plan ?? null;
}

/** El botón de disparo, junto a una caja, la abre. Devuelve true si gastó esa pulsación: el arma no dispara. */
export function openChest(w: World, p: Player, c: Command): boolean {
  const plan = c.firePressed ? chestBeside(w, p) : null;
  if (!plan) return false;
  // Hasta que suelte el botón, el arma tampoco dispara: vale también para cuando la cierre.
  p.arsenal.holdFire();
  p.dismantling = null;
  // Llega caminando hacia ella: esa tecla no cuenta hasta que la suelte.
  p.counter = { chest: plan.kind, zone: 'goods', at: 0, held: null, dx: c.x, dy: c.y, wait: Infinity };
  tell(w, p, 'open');
  return true;
}

const tell = (w: World, p: Player, what: 'open' | 'close' | 'point' | 'lift' | 'assign' | 'buy'): void => w.emit({ type: 'counter', player: p.index, what });

function close(w: World, p: Player): void {
  p.counter = null;
  tell(w, p, 'close');
}

/** Un tick frente a la caja abierta. */
export function browse(w: World, p: Player, c: Command, dt: number): void {
  const s = p.counter!;
  const { chest } = w.refuges.find((r) => r.plan.kind === s.chest)!.plan;
  if (c.cycle !== 0 || Math.hypot(p.x - chest.x, p.y - chest.y) > SHOP.leash) {
    close(w, p);
    return;
  }
  // Con un número se pone ahí, de una vez, el arma señalada o la que tenga levantada.
  const id = s.held ?? pointedAt(p, s);
  if (c.key !== null) settle(w, p, s, id !== null && !isSoda(id) && p.arsenal.assign(id, c.key));
  const [dx, dy] = stride(s, c, dt);
  if (move(p, s, dx, dy)) tell(w, p, 'point');
  if (c.firePressed) use(w, p, s);
}

/** Lo que señala, o null si es una tecla vacía. */
export const pointedAt = (p: Player, s: Counter): ItemId | null => (s.zone === 'goods' ? GOODS[s.chest][s.at] : p.arsenal.cells()[s.at]) ?? null;

/** ¿La puede comprar, si le alcanza? Un arma o una botella, solo si no la tiene; lo que va por unidades y la de revivir, siempre. */
export const forSale = (p: Player, id: ItemId): id is GoodId => (isSoda(id) ? stacks(id) || !p.sodas.has(id) : isSold(id) && (isPack(id) || !p.arsenal.usable(id)));

/** Cuánto avanza en este tick: un paso al apretar una dirección y, si la mantiene, otro cada cierto tiempo. */
function stride(s: Counter, c: Command, dt: number): [dx: number, dy: number] {
  const [turnedX, turnedY] = [c.x !== s.dx, c.y !== s.dy];
  s.dx = c.x;
  s.dy = c.y;
  if (turnedX || turnedY) {
    s.wait = SHOP.repeat.first;
    return [turnedX ? c.x : 0, turnedY ? c.y : 0];
  }
  s.wait -= dt;
  if (s.wait > 0) return [0, 0];
  s.wait += SHOP.repeat.next;
  return [c.x, c.y];
}

/** Lleva el señalador de un lugar a otro. Devuelve true si se movió. */
function move(p: Player, s: Counter, dx: number, dy: number): boolean {
  if (dx === 0 && dy === 0) return false;
  const goods = GOODS[s.chest].length;
  const keys = KEY_CODES.length;
  const cells = p.arsenal.cells().length;
  const { zone, at } = s;
  if (zone === 'goods') {
    const column = at % COLUMNS;
    if (dx !== 0 && column + dx >= 0 && column + dx < COLUMNS && at + dx < goods) s.at += dx;
    if (dy < 0 && s.at >= COLUMNS) s.at -= COLUMNS;
    // Si la última fila quedó a medias, desde la otra columna cae en su única ficha.
    else if (dy > 0 && at - column + COLUMNS < goods) s.at = Math.min(at + COLUMNS, goods - 1);
    else if (dy > 0) {
      // Debajo de la última fila están las teclas: cae en la que le queda más o menos debajo.
      s.zone = 'keys';
      s.at = column === 0 ? 2 : 7;
    }
  } else {
    // La pistola no se mueve de la 1, así que esa tecla se salta.
    const [first, last] = at < keys ? [1, keys - 1] : [keys, cells - 1];
    s.at = Math.min(last, Math.max(first, at + dx));
    if (dy > 0 && at < keys && cells > keys) s.at = keys;
    else if (dy < 0 && at >= keys) s.at = 1;
    else if (dy < 0 && !s.held) {
      s.zone = 'goods';
      s.at = goods - 1 - (at < keys / 2 ? (goods - 1) % COLUMNS : 0);
    }
  }
  return s.zone !== zone || s.at !== at;
}

/** El botón de disparo sobre lo que señala. */
function use(w: World, p: Player, s: Counter): void {
  const id = pointedAt(p, s);
  if (s.held) {
    // La deja aquí. En su mismo lugar, solo la suelta.
    const from = p.arsenal.cells().indexOf(s.held);
    s.held = null;
    if (from === s.at) tell(w, p, 'point');
    else settle(w, p, s, p.arsenal.swap(from, s.at));
  } else if (!id) deny(w, p);
  else if (s.zone === 'goods' && forSale(p, id)) buy(w, p, id);
  else if (isSoda(id)) deny(w, p); // ya se la bebió
  else {
    // Ya es suya: la levanta para escoger dónde va, empezando por donde está.
    s.held = id;
    s.zone = 'keys';
    s.at = p.arsenal.cells().indexOf(id);
    tell(w, p, 'lift');
  }
}

const deny = (w: World, p: Player): void => w.emit({ type: 'denied', player: p.index });

/** Después de cambiar un arma de lugar, si se pudo. */
function settle(w: World, p: Player, s: Counter, changed: boolean): void {
  if (!changed) {
    deny(w, p);
    return;
  }
  s.held = null;
  // Si una guardada pasó a una tecla vacía, la lista se acorta.
  if (s.zone === 'keys') s.at = Math.min(s.at, p.arsenal.cells().length - 1);
  tell(w, p, 'assign');
}

/** Compra un arma y se la deja en la mano, si le quedaba una tecla libre. Lo que va por unidades solo se guarda, y una botella se bebe ahí mismo. */
function buy(w: World, p: Player, id: GoodId): void {
  if (p.money < priceOf(id)) {
    deny(w, p);
    return;
  }
  p.money -= priceOf(id);
  if (isSoda(id)) {
    p.counter = null;
    tell(w, p, 'buy');
    uncap(w, p, id);
    return;
  }
  p.arsenal.fill(id);
  if (!isPack(id) && p.arsenal.hasKey(id)) p.arsenal.select(id);
  tell(w, p, 'buy');
}
