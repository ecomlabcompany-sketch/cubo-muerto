/**
 * Piezas de fachada de Cuarentena, con los materiales de Villa Guayacán. Aquí todo es de un piso: nada sube más de lo que subía la maqueta
 * de cartón, así que cada fachada se cuenta en una franja de 15 a 31 unidades.
 */
import { Rng } from '../../core/rng';
import { mix } from '../color';
import { awning, painted, showcase, sunny } from '../villa/commerce';
import { bullets, box, cover, fade, fracture, gate, grime, line, type Matter, nip, outline, pane, type PaneState, shutter, sign, slab, tint, under } from '../villa/masonry';
import { scrawl, searched } from '../villa/murals';
import { arch, ledge } from '../villa/square';

export type Ctx = CanvasRenderingContext2D;

/** Una fachada: su esquina de arriba, su ancho, su alto y dónde pisa. */
export interface Front { ctx: Ctx; x: number; y: number; w: number; tall: number; base: number; rng: Rng }

export const CONCRETE: Matter = { tex: 'concreto' };
const SHUTTERS = ['#8a8d86', '#5f8290', '#9a7a58', '#6f8a70', '#a0604e'] as const;

/** Lo que vendía cada local, con el color de su letrero. Cada edificio toma su tramo de la lista: ver `tradesOf`. */
type Trades = readonly (readonly [name: string, color: string])[];
const TRADES: Trades = [
  ['DROGUERÍA', '#4f7a6a'], ['PANADERÍA', '#a8783e'], ['FERRETERÍA', '#4b4f52'], ['CALZADO', '#7a4a2e'], ['PAPELERÍA', '#5b4a6a'], ['BILLARES', '#46604c'], ['MINUTOS', '#c08a24'], ['CARNES', '#93372f'],
  ['LAVANDERÍA', '#2f6f9a'], ['PELUQUERÍA', '#a8527a'], ['REPUESTOS', '#34383e'], ['HELADOS', '#4a8a84'],
  ['CAFETERÍA', '#5a3f30'], ['MUEBLES', '#7a5a34'], ['LICORES', '#5e1f3a'], ['JUGUETES', '#2f7a8a'], ['TELAS', '#8a4a6a'], ['CERRAJERÍA', '#4b4f52'], ['ÓPTICA', '#2f5f7a'], ['LOTERÍA', '#b08a2a'],
  ['SASTRERÍA', '#46505c'], ['VÍVERES', '#4f7a3a'], ['EMPEÑO', '#7a2f2a'], ['MÚSICA', '#3f3a5a'], ['VIDRIOS', '#3f7a86'], ['BICICLETAS', '#a85f2a'], ['COLCHONES', '#5b5f86'], ['RELOJES', '#3b3f44'],
  ['EMPANADAS', '#b5683a'], ['FOTOS', '#2f5a6a'], ['VIDEOS', '#5a2f5f'], ['TINTO', '#5a3f30'],
];
/** Los locales de un edificio. Los cuatro que tienen comercio caen en tramos distintos: ningún letrero se repite. */
export const tradesOf = (look: number): Trades => TRADES.slice(...([[28, 32], [0, 12], [20, 28], [12, 20]] as const)[look % 4]);

/** Lo que escribieron en las paredes los que se quedaron y los que entraron a buscarlos. */
const WORDS = ['CUARENTENA', 'NO ABRIR', 'INFECTADOS', 'EVACUADO', 'VACÍO', 'AYUDA', 'SIN AGUA', 'NO ENTRAR', 'ZONA ROJA', 'HAY VIVOS', 'RESISTAN', 'S.O.S.'] as const;
export const graffiti = (ctx: Ctx, x: number, y: number, size: number, rng: Rng, text: string = rng.pick(WORDS), color?: string): void => scrawl(ctx, x, y, size, rng, text, color);

/** Aviso impreso del gobierno, pegado junto a una puerta. */
export function notice(ctx: Ctx, x: number, y: number, rng: Rng): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rng.range(-0.1, 0.1));
  ctx.fillStyle = 'rgba(12,10,14,0.4)';
  ctx.fillRect(-2.9, -2.8, 6, 8);
  ctx.fillStyle = '#ddd5bf';
  ctx.fillRect(-2.6, -3.4, 5.6, 7.8);
  ctx.fillStyle = '#b23a2c';
  ctx.fillRect(-2.6, -3.4, 5.6, 2);
  ctx.fillStyle = 'rgba(40,36,34,0.6)';
  for (let k = -0.5; k < 3.8; k += 1.1) ctx.fillRect(-1.9, k, rng.range(2.4, 4.2), 0.45);
  ctx.restore();
}

/** Cortina de un local y, según `odds`, lo que le escribieron a `drop` del piso. Si estaba a medio abrir se baja: nadie escribe en el aire. */
export function rolled(ctx: Ctx, x: number, base: number, w: number, h: number, color: string, rng: Rng, open: number, odds: number, size: number, drop: number): void {
  shutter(ctx, x, base - h, w, h, color, rng, open);
  if (!rng.chance(odds)) return;
  if (open > 0) shutter(ctx, x, base - h, w, h, color, new Rng(Math.round(x * 7 + w)));
  graffiti(ctx, x + w / 2, base - drop, size, rng);
}

/** Tablas clavadas de lado a lado sobre un vano. */
export function planks(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng, n = 3): void {
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate(x + w / 2, y + (h * (i + 0.5)) / n);
    ctx.rotate(rng.range(-0.19, 0.19));
    const p = slab(-w / 2 - 2.6, -1.9, w + 5.2, 3.8, 0.9);
    cover(ctx, p, { tex: 'madera' }, [rng.range(0, 90), rng.range(0, 90)]);
    line(ctx, [[-w / 2 - 2, -1.4], [w / 2 + 2, -1.4]], 'rgba(255,240,208,0.28)', 0.6);
    outline(ctx, p, 0.6);
    ctx.fillStyle = '#241b16';
    for (const k of [-w / 2 - 0.6, w / 2 + 0.6]) ctx.fillRect(k - 0.5, -0.5, 1, 1);
    ctx.restore();
  }
}

/** Puerta de la calle con su alero de concreto: tapiada, reventada o marcada por el ejército. */
export function entrance(ctx: Ctx, cx: number, base: number, rng: Rng, color: string, w = 15, h = 20): void {
  const roll = rng.next();
  gate(ctx, cx - w / 2, base - h, w, h, color, rng, roll < 0.26);
  if (roll >= 0.26 && roll < 0.72) planks(ctx, cx - w / 2, base - h + 2, w, h - 5, rng);
  else if (roll >= 0.72) searched(ctx, cx, base - h * 0.52, 4, rng);
  const hood = slab(cx - w / 2 - 5, base - h - 4, w + 10, 3.8, 1.2);
  cover(ctx, hood, CONCRETE, [cx, 4]);
  tint(ctx, slab(cx - w / 2 - 5, base - h - 4, w + 10, 1.3, 0.6), 'rgba(255,246,222,0.34)');
  outline(ctx, hood, 0.7);
  under(ctx, cx - w / 2 - 5, base - h - 0.2, w + 10, 5, 0.55);
  if (rng.chance(0.6)) notice(ctx, cx + (rng.chance(0.5) ? 1 : -1) * (w / 2 + 6), base - 11, rng);
}

/** Ventana de una casa o de un edificio, como la dejó la evacuación. */
export function window_(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng, look: { frame?: string; bars?: string | null; state?: PaneState } = {}): void {
  const roll = rng.next();
  const state = look.state ?? (roll < 0.24 ? 'tablas' : roll < 0.6 ? 'rota' : roll < 0.76 ? 'cortina' : 'sana');
  pane(ctx, x, y, w, h, rng, { ...look, state, bars: state === 'tablas' ? null : look.bars });
}

/** Local de una cortina: letrero, cortina o vitrina, y lo que le escribieron. */
export function local(ctx: Ctx, x: number, base: number, w: number, tall: number, rng: Rng, trade: readonly [string, string]): void {
  const kind = rng.next();
  if (kind < 0.62) {
    rolled(ctx, x, base, w, 17, rng.pick(SHUTTERS), rng, kind < 0.2 ? rng.range(0.25, 0.62) : 0, 0.55, 6.2, 5);
  } else showcase(ctx, x, base, w, 17, rng);
  if (rng.chance(0.4)) awning(ctx, x - 1, base - 18.4, w + 2, 8.4, mix(trade[1], '#d8c9a8', 0.2), rng);
  sign(ctx, x, base - tall + 2.6, w, 8.2, trade[0], trade[1], '#f3ead2', rng, rng.chance(0.2) ? 0.045 : 0, 0.5);
}

/** Bajante, contador de luz y chorreones: lo que tiene cualquier pared de barrio. */
function services(ctx: Ctx, x: number, y: number, base: number): void {
  line(ctx, [[x, y + 3], [x, base]], '#55504a', 1.6);
  line(ctx, [[x + 0.5, y + 3], [x + 0.5, base]], 'rgba(230,222,204,0.4)', 0.5);
  const meter = slab(x - 6.4, base - 13, 4.4, 5.6, 0.9);
  cover(ctx, meter, { tex: 'revoque', color: '#9a968a' });
  outline(ctx, meter, 0.5);
  ctx.fillStyle = '#2d3336';
  ctx.fillRect(x - 5.4, base - 11.8, 2.4, 1.9);
}

/** Remate de concreto en la orilla de arriba. */
export function coping(ctx: Ctx, x: number, y: number, w: number, h = 3.4): void {
  const p = box(x, y, w, h);
  cover(ctx, p, CONCRETE, [x, y]);
  tint(ctx, box(x, y, w, 1.2), 'rgba(255,246,224,0.34)');
  outline(ctx, p, 0.6);
  under(ctx, x, y + h, w, 4.4, 0.46);
}

/** Lo que le pasó a toda fachada: mugre, balas, grietas, el filo de luz del sol y las puntas redondeadas. `depth` es lo que mide el techo. */
export function finish({ ctx, x, y, w, tall, base, rng }: Front, depth: number, dirt = 0.7, volleys = Math.max(1, Math.round(w / 190))): void {
  grime(ctx, x, y, w, tall, rng, dirt);
  // Pocas ráfagas: en una franja tan baja, muchas taparían las vitrinas y los letreros.
  for (let i = volleys; i > 0; i--) bullets(ctx, x + w * rng.range(0.08, 0.92), y + tall * rng.range(0.4, 0.62), rng.range(18, 34), 4 + rng.int(4), rng);
  if (rng.chance(0.75)) fracture(ctx, x + w * rng.range(0.1, 0.9), y + 3, tall * 0.7, rng);
  line(ctx, [[x + w - 0.7, y + 1], [x + w - 0.7, base]], 'rgba(255,242,214,0.3)', 0.9);
  outline(ctx, box(x, y, w, tall));
  nip(ctx, x, y - depth, w, depth + tall);
}

/** Reparte una fachada en vanos parejos, con la entrada en medio, como siempre estuvo. */
function bays({ x, w }: Front, pitch: number, visit: (cx: number, step: number, entry: boolean, i: number) => void): void {
  const n = Math.max(3, Math.round(w / pitch) | 1);
  for (let i = 0; i < n; i++) visit(x + ((i + 0.5) * w) / n, w / n, i === (n - 1) / 2, i);
}

/** Ladrillo a la vista: ventanas con reja, la puerta del edificio y uno que otro local. */
export function brickFront(f: Front, shops: Trades): void {
  const { ctx, x, y, w, tall, base, rng } = f;
  const face = box(x, y, w, tall);
  cover(ctx, face, { tex: 'ladrillo' }, [rng.range(0, 60), rng.range(0, 60)]);
  tint(ctx, face, 'rgba(20,16,30,0.14)');
  const foot = box(x, base - 4.6, w, 4.6);
  cover(ctx, foot, CONCRETE, [3, 5]);
  tint(ctx, foot, 'rgba(18,16,36,0.34)');
  coping(ctx, x, y, w);
  const trades = [...shops];
  bays(f, 46, (cx, step, entry, i) => {
    if (entry) return entrance(ctx, cx, base, rng, '#4a4440');
    if (i % 3 === 1) return local(ctx, cx - step / 2 + 3, base, step - 6, tall, rng, trades.splice(rng.int(trades.length), 1)[0]);
    for (const s of [-1, 1]) window_(ctx, cx + s * step * 0.23 - 7.5, y + 7.6, 15, 11.4, rng, { frame: '#c9c3b4', bars: rng.chance(0.7) ? '#2f2c2c' : null });
    if (rng.chance(0.4)) services(ctx, cx + step * 0.46, y, base);
  });
}

/** Almacén viejo: pañete de color, puertas en arco, ventanas con postigos y cornisa. */
export function oldFront(f: Front, color: string): void {
  const { ctx, x, y, w, tall, base, rng } = f;
  painted(ctx, x, y, w, tall, color, rng);
  const trim: Matter = { tex: 'revoque', color: mix(color, '#f6ecd4', 0.62) };
  const wood = rng.pick(['#3f6a55', '#6a3f2e', '#3f5a78', '#7a5a34']);
  const foot = box(x, base - 5.4, w, 5.4);
  cover(ctx, foot, { tex: 'revoque', color: mix(color, '#4a2f28', 0.52) }, [x, 3]);
  bays(f, 34, (cx, step, entry, i) => {
    const post = box(cx - step / 2 - 2.6, y + 4, 5.2, tall - 4);
    if (i > 0) { cover(ctx, post, trim, [i * 9, 1]); fade(ctx, cx - step / 2 - 5.6, y + 4, 3, tall - 4, 'rgba(18,16,36,0)', 'rgba(18,16,36,0.26)', 'right'); outline(ctx, post, 0.5, 'rgba(40,30,24,0.6)'); }
    if (entry || i % 3 === 0) {
      const [dw, dh] = entry ? [17, 23] : [13, 20.5];
      const frame = arch(cx - dw / 2 - 2.2, base, dw + 4.4, dh + 2.2);
      cover(ctx, frame, trim, [i, 2]);
      outline(ctx, frame, 0.6);
      const hole = arch(cx - dw / 2, base, dw, dh);
      const open = entry && rng.chance(0.5);
      tint(ctx, hole, '#14100f');
      if (!open) {
        cover(ctx, hole, { tex: 'madera', color: wood, turn: true, size: 0.6 }, [cx, 0]);
        line(ctx, [[cx, base - dh + 1], [cx, base]], 'rgba(12,10,12,0.8)', 0.9);
      }
      under(ctx, cx - dw / 2, base - dh + 3, dw, 8, 0.4);
      outline(ctx, hole, 0.8);
      if (open || rng.chance(0.45)) planks(ctx, cx - dw / 2, base - dh + 5, dw, dh - 8, rng, entry ? 3 : 2);
      else if (rng.chance(0.5)) searched(ctx, cx, base - dh * 0.44, 3.8, rng);
      return;
    }
    const [ww, wh] = [12, 13];
    const top = y + 6.6;
    const frame = slab(cx - ww / 2 - 2, top - 2, ww + 4, wh + 3.4, 1.6);
    cover(ctx, frame, trim, [i, 5]);
    outline(ctx, frame, 0.5, 'rgba(40,30,24,0.6)');
    window_(ctx, cx - ww / 2, top, ww, wh, rng, { frame: '#e8dcc0' });
    for (const s of [-1, 1]) {
      if (rng.chance(0.24)) continue; // a ese lado se cayó el postigo
      const leaf = slab(s < 0 ? cx - ww / 2 - 7 : cx + ww / 2 + 2.4, top - 0.6, 4.6, wh + 0.8, 0.9);
      cover(ctx, leaf, { tex: 'revoque', color: wood }, [cx, i]);
      for (let k = 1.6; k < wh; k += 2) line(ctx, [[s < 0 ? cx - ww / 2 - 6.4 : cx + ww / 2 + 3, top + k], [s < 0 ? cx - ww / 2 - 3 : cx + ww / 2 + 6.4, top + k]], 'rgba(12,10,14,0.4)', 0.5);
      outline(ctx, leaf, 0.5);
    }
  });
  ledge(ctx, x - 0.6, y, w + 1.2, 4.6);
}

/** Banco: sillería y pilastras de piedra, ventanas altas con reja, puerta de bronce y un cajero reventado. */
export function bankFront(f: Front): void {
  const { ctx, x, y, w, tall, base, rng } = f;
  const pale: Matter = { tex: 'concreto', color: '#f4ecd6' };
  const face = box(x, y, w, tall);
  cover(ctx, face, { tex: 'concreto', color: '#dfd3b8' }, [9, 31]);
  tint(ctx, face, 'rgba(20,16,34,0.2)');
  for (let k = y + 9; k < base - 4; k += 4.4) line(ctx, [[x, k], [x + w, k]], 'rgba(52,40,34,0.34)', 0.6);
  const foot = box(x, base - 4, w, 4);
  cover(ctx, foot, CONCRETE, [3, 5]);
  tint(ctx, foot, 'rgba(18,16,36,0.36)');
  bays(f, 46, (cx, step, entry, i) => {
    if (i > 0) {
      const px = cx - step / 2;
      const post = box(px - 3.4, y + 5, 6.8, tall - 5);
      fade(ctx, px - 7.4, y + 5, 4, tall - 5, 'rgba(14,12,30,0)', 'rgba(14,12,30,0.4)', 'right');
      cover(ctx, post, pale, [i * 9, 1]);
      fade(ctx, px - 3.4, y + 5, 3.4, tall - 5, 'rgba(16,14,34,0.3)', 'rgba(16,14,34,0)', 'right');
      outline(ctx, post, 0.6);
      const plinth = slab(px - 4.6, base - 4.6, 9.2, 4.6, 0.8);
      cover(ctx, plinth, pale, [i, 6]);
      outline(ctx, plinth, 0.6);
    }
    if (entry) {
      gate(ctx, cx - 11.4, base - 17.6, 11.2, 17.6, '#8a6a34', rng, rng.chance(0.5));
      gate(ctx, cx + 0.2, base - 17.6, 11.2, 17.6, '#8a6a34', rng);
      searched(ctx, cx + 5.8, base - 9, 3.6, rng);
      return;
    }
    if (i === 1) {
      // El cajero: le arrancaron la tapa y se llevaron la caja.
      const [ax, aw] = [cx - 9, 18];
      tint(ctx, box(ax, base - 15, aw, 15), '#16110f');
      const machine = slab(ax + 3, base - 13, aw - 6, 13, 1.4);
      cover(ctx, machine, { tex: 'revoque', color: '#5f7f8c' }, [3, 3]);
      tint(ctx, slab(ax + 5, base - 11.4, aw - 10, 4, 0.8), '#10181c');
      line(ctx, [[ax + 6, base - 11], [ax + 11, base - 7.8]], 'rgba(200,226,230,0.7)', 0.6);
      tint(ctx, slab(ax + 5, base - 5.8, aw - 10, 4.6, 0.8), '#0f0c0c');
      outline(ctx, machine, 0.7);
      return sign(ctx, cx - 14, y + 5.2, 28, 5.8, 'CAJERO', '#2f6f9a', '#f3ead2', rng, 0.03, 0.4);
    }
    if (i === 5) {
      shutter(ctx, cx - 14.6, base - 15.4, 29.2, 15.4, '#8a8d86', rng);
      return graffiti(ctx, cx, base - 5, 6, rng, 'ROBADO', '#e6dfcd');
    }
    const frame = slab(cx - 9.4, y + 6, 18.8, 14.4, 1);
    cover(ctx, frame, pale, [i, 5]);
    outline(ctx, frame, 0.5, 'rgba(40,30,24,0.6)');
    window_(ctx, cx - 7.4, y + 7.6, 14.8, 11.4, rng, { frame: '#8f8b80', bars: '#2b2a2c' });
  });
  ledge(ctx, x - 0.6, y, w + 1.2, 5.4);
}

/** Oficinas de una planta: franja de color con el nombre, vitrinas entre parales de concreto y puerta de vidrio. */
export function officeFront(f: Front, color: string, name: string): void {
  const { ctx, x, y, w, tall, base, rng } = f;
  const pale: Matter = { tex: 'concreto', color: '#eee6d6' };
  cover(ctx, box(x, y, w, tall), pale, [rng.range(0, 90), 4]);
  tint(ctx, box(x, y, w, tall), 'rgba(18,16,36,0.14)');
  bays(f, 48, (cx, step, entry, i) => {
    const [vx, vw] = [cx - step / 2 + 2.6, step - 5.2];
    if (entry) {
      showcase(ctx, vx, base, vw, 18, rng);
      gate(ctx, cx - 11, base - 18, 10.6, 18, '#7f98a0', rng, true);
      gate(ctx, cx + 0.6, base - 18, 10.6, 18, '#7f98a0', rng);
    } else if (rng.chance(0.3)) {
      rolled(ctx, vx, base, vw, 18, '#8f938c', rng, rng.chance(0.4) ? 0.5 : 0, 0.6, 6.4, 6);
    } else showcase(ctx, vx, base, vw, 18, rng);
    if (i === 0) return;
    const fin = box(cx - step / 2 - 2, y + 9, 4, tall - 9);
    cover(ctx, fin, pale, [i * 5, 8]);
    fade(ctx, cx - step / 2 - 5.4, y + 9, 3.4, tall - 9, 'rgba(12,10,24,0)', 'rgba(12,10,24,0.3)', 'right');
    outline(ctx, fin, 0.5);
  });
  const band = box(x, y, w, 10);
  cover(ctx, band, { tex: 'revoque', color }, [17, 3]);
  line(ctx, [[x, y + 0.8], [x + w, y + 0.8]], 'rgba(255,248,226,0.5)', 1);
  under(ctx, x, y + 10, w, 4, 0.55);
  outline(ctx, band, 0.6);
  const lw = 18 + name.length * 7.4;
  sign(ctx, x + w * 0.5 - lw / 2, y + 0.6, lw, 9, name, mix(color, '#17202a', 0.55), '#f4ead0', rng, 0, 0.4);
}

/** Comercio popular: dos pinturas distintas y un local tras otro. */
export function popularFront(f: Front, color: string, shops: Trades): void {
  const { ctx, x, y, w, tall, base, rng } = f;
  painted(ctx, x, y, w, tall, color, rng, 1.2);
  const other = x + w * 0.56;
  painted(ctx, other, y, x + w - other, tall, sunny(rng.pick(['cielo', 'coral', 'turquesa', 'ocre', 'menta']), 0.24), rng, 1.2);
  line(ctx, [[other, y], [other, base]], 'rgba(20,16,18,0.6)', 1.1);
  const trades = [...shops];
  coping(ctx, x, y, w, 2.6);
  bays(f, 48, (cx, step, entry) => {
    if (entry) return entrance(ctx, cx, base, rng, '#59493c', 14, 19);
    local(ctx, cx - step / 2 + 2.6, base, step - 5.2, tall, rng, trades.splice(rng.int(trades.length), 1)[0]);
  });
}

/** Bodega: lámina acanalada sobre un zócalo de bloque, portones de carga y ventilas altas. */
export function depotFront(f: Front, name: string): void {
  const { ctx, x, y, w, tall, base, rng } = f;
  const face = box(x, y, w, tall);
  cover(ctx, face, { tex: 'zinc', color: '#c3ccc8' }, [rng.range(0, 90), rng.range(0, 90)]);
  tint(ctx, face, 'rgba(18,16,36,0.2)');
  const foot = box(x, base - 7, w, 7);
  cover(ctx, foot, { tex: 'bloque' }, [4, 9]);
  tint(ctx, foot, 'rgba(18,16,36,0.2)');
  outline(ctx, foot, 0.6);
  coping(ctx, x, y, w, 2.8);
  bays(f, 74, (cx, step, entry, i) => {
    if (entry) {
      window_(ctx, cx - 30, y + 8, 15, 8, rng, { frame: '#6d6a64' });
      window_(ctx, cx + 15, y + 8, 15, 8, rng, { frame: '#6d6a64' });
      return entrance(ctx, cx, base, rng, '#6b5a46', 13, 19);
    }
    const gw = Math.min(52, step - 14);
    rolled(ctx, cx - gw / 2, base, gw, 21.4, i % 2 ? '#7d8a86' : '#8d7a5e', rng, rng.chance(0.4) ? rng.range(0.3, 0.6) : 0, 0.6, 7.4, 7);
  });
  const lw = 16 + name.length * 8;
  sign(ctx, x + w * 0.5 - lw / 2, y - 11, lw, 12.4, name, '#2f4048', '#ead9a8', rng, -0.012, 0.5);
}
