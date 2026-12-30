/** Muros de contención con murales, escaleras de concreto pintadas y edificios de apartamentos. */
import type { Rng } from '../../core/rng';
import { blockText } from '../font';
import { NORMAL_RISE, type Work } from './work';
import { laundry } from './hillside';
import { mural, type MuralId, scrawl, searched } from './murals';
import {
  area, blood, box, bullets, cistern, cover, fade, fracture, gate, grime, line, type Matter, nip, outline, pane, type PaneState, rebar, shutter, sign,
  slab, soft, soot, stone, tin, tint, under,
} from './masonry';
import { fillOf } from './textures';
import { weed } from './litter';

type Ctx = CanvasRenderingContext2D;

/** Muro de contención: de lado a lado, con su mural y la tierra que sostiene arriba. */
export function contencion({ ctx, w, h, o, rng }: Work): void {
  const tall = Number(o.alto ?? 46);
  const y = h - 1 - tall;
  const top = box(1, y - 13, w - 2, 13);
  cover(ctx, top, { tex: 'tierra' });
  for (let i = 0; i < w / 7; i++) weed(ctx, rng.range(3, w - 3), y - rng.range(2, 11), rng);
  outline(ctx, top);
  const face = box(1, y, w - 2, tall);
  cover(ctx, face, { tex: 'concreto' }, [rng.range(0, 90), 3]);
  mural(ctx, (o.mural as MuralId | undefined) ?? rng.pick(['colibri', 'jaguar', 'ojo', 'letras', 'barrio']), 1, y + 3, w - 2, tall - 6, rng, { text: o.texto, wear: 0.5 });
  tint(ctx, face, 'rgba(20,16,30,0.1)');
  // Remate, drenajes que chorrean y zócalo.
  cover(ctx, box(0, y - 2.4, w, 5), { tex: 'concreto' }, [3, 8]);
  tint(ctx, box(0, y - 2.4, w, 1.6), 'rgba(255,246,224,0.3)');
  outline(ctx, box(0, y - 2.4, w, 5), 0.7);
  under(ctx, 1, y + 2.6, w - 2, 5, 0.45);
  for (let x = rng.range(16, 34); x < w - 8; x += rng.range(38, 60)) {
    ctx.fillStyle = '#15110f';
    ctx.beginPath();
    ctx.arc(x, y + tall * 0.6, 1.7, 0, 7);
    ctx.fill();
    fade(ctx, x - 1.6, y + tall * 0.6, 3.2, tall * 0.4, 'rgba(24,20,14,0.6)', 'rgba(24,20,14,0.1)');
  }
  fade(ctx, 1, h - 9, w - 2, 8, 'rgba(40,30,20,0)', 'rgba(40,30,20,0.6)');
  outline(ctx, face);
  nip(ctx, 1, y - 13, w - 2, tall + 13, 3);
}

const GALLERY: readonly MuralId[] = ['colibri', 'ojo', 'guacamaya', 'jaguar', 'barrio', 'calavera', 'puno'];

/** Escalera larga de concreto. Con `mural`, la pintura baja por todos los escalones. */
export function escalera(ctx: Ctx, w: number, h: number, o: Readonly<Record<string, string>>, rng: Rng): void {
  const all = box(0, 0, w, h);
  cover(ctx, all, { tex: 'concreto' }, [rng.range(0, 90), rng.range(0, 90)]);
  const [side, tread] = [7, 8.75];
  if (o.mural) {
    // La serpiente baja entera; los demás murales van por tramos, uno distinto en cada uno.
    const from = GALLERY.indexOf(o.mural as MuralId);
    const pieces = o.mural === 'serpiente' ? 1 : Math.max(1, Math.round(h / (w * 1.25)));
    for (let i = 0; i < pieces; i++) {
      const id = o.mural === 'serpiente' ? 'serpiente' : GALLERY[(from + i) % GALLERY.length];
      mural(ctx, id, side, (h * i) / pieces, w - side * 2, h / pieces, rng, { wear: 0.56, shots: false });
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(side, 0, w - side * 2, h);
  ctx.clip();
  for (let y = 0; y < h; y += tread) {
    // Huella al sol y contrahuella a la sombra.
    ctx.fillStyle = 'rgba(255,244,218,0.2)';
    ctx.fillRect(side, y, w - side * 2, 1.2);
    ctx.fillStyle = 'rgba(16,13,20,0.36)';
    ctx.fillRect(side, y + tread - 2.6, w - side * 2, 2.6);
    fade(ctx, side, y, w - side * 2, 3.4, 'rgba(16,13,20,0.22)', 'rgba(16,13,20,0)');
    if (rng.chance(0.3)) {
      // Escalón desportillado.
      const px = rng.range(side + 4, w - side - 8);
      ctx.fillStyle = 'rgba(120,110,96,0.9)';
      ctx.fill(area([[px, y + tread - 3], [px + rng.range(4, 9), y + tread - 3], [px + 4, y + tread - 5.4]]));
    }
  }
  ctx.restore();
  for (const [x, dir] of [[0, 'left'], [w - side, 'right']] as const) {
    const kerb = box(x, -1, side, h + 2);
    cover(ctx, kerb, { tex: 'concreto' }, [x + 9, 4]);
    fade(ctx, x, 0, side, h, 'rgba(20,16,20,0.34)', 'rgba(20,16,20,0)', dir);
    outline(ctx, kerb, 0.7);
  }
  // Pasamanos: solo tubos, y a uno le falta un tramo.
  for (const x of [side * 0.5, w - side * 0.5]) {
    const broken = rng.range(0.2, 0.7) * h;
    for (let y = 4; y < h - 2; y += 26) {
      if (Math.abs(y - broken) < 14) continue;
      line(ctx, [[x - 6, y + 5], [x, y]], 'rgba(14,12,20,0.4)', 1.4);
      line(ctx, [[x, y], [x, y - 11]], '#4c4842', 1.5);
      if (y + 26 < h && Math.abs(y + 26 - broken) >= 14) line(ctx, [[x, y - 11], [x, y + 15]], '#6d675d', 1.5);
    }
  }
  if (rng.chance(0.5)) blood(ctx, w * rng.range(0.3, 0.7), h * rng.range(0.2, 0.8), 6, rng);
}

const SIGNS = [['SUPERMERCADO', '#8f3a30', '#efe4c8'], ['FERRETERÍA', '#c9a94e', '#2a2320'], ['RESTAURANTE', '#3f5668', '#e9e0cc'], ['BILLARES', '#46604c', '#ece2c8'], ['COMPRAVENTA', '#a8783e', '#f2e6cc'],
  ['CALZADO', '#4b4f52', '#e2d3b0'], ['PAPELERÍA', '#5b4a6a', '#efe4d2'], ['ASADERO', '#93372f', '#f0d9a2'], ['VARIEDADES', '#2f5f5a', '#efe6cf']] as const;

/**
 * Edificio de apartamentos. `pisos`, `muro` (ladrillo, bloque o un color), `mural` para cubrir su culata, `balcones=1`,
 * `fuego` con el piso que ardió, `azotea` con lo que pintaron arriba.
 */
export function apartamentos({ ctx, w, h, o, rng }: Work): void {
  const floors = Number(o.pisos ?? 6);
  const FLOOR = 19;
  const low = 25;
  const H = Math.min(low + floors * FLOOR + 5, h * 0.66 + NORMAL_RISE);
  const back = Math.max(0, H - NORMAL_RISE);
  const [x, y, bw] = [1, h - 1 - H, w - 2];
  const depth = h - 1 - back;
  const matter: Matter = !o.muro || o.muro === 'ladrillo' ? { tex: 'ladrillo' } : o.muro === 'bloque' ? { tex: 'bloque' } : { tex: 'revoque', color: o.muro };
  roof(ctx, x, y - depth, bw, depth, rng, o);

  const face = box(x, y, bw, H);
  cover(ctx, face, matter, [rng.range(0, 60), rng.range(0, 60)]);
  if (matter.color) {
    ctx.save();
    ctx.clip(face);
    ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], 1.2);
    ctx.fillRect(x, y, bw, H);
    ctx.restore();
  }
  const base = h - 1;
  const painted = o.mural ? Math.min(bw * Number(o.parte ?? 0.5), bw) : 0;
  const left = o.lado !== 'derecha';
  const [mx, fx, fw] = left ? [x, x + painted, bw - painted] : [x + bw - painted, x, bw - painted];
  tint(ctx, face, 'rgba(20,16,30,0.14)');
  grime(ctx, x, y, bw, H, rng, 0.9);
  if (painted > 0) {
    mural(ctx, o.mural as MuralId, mx, y + 2, painted, H - low - 2, rng, { text: o.texto, wear: 0.46 });
    tint(ctx, box(mx, y + 2, painted, H - low - 2), 'rgba(20,16,30,0.08)');
    line(ctx, [[left ? mx + painted : mx, y], [left ? mx + painted : mx, base - low]], 'rgba(18,14,14,0.6)', 1);
  }
  // Losas entre pisos.
  for (let f = 0; f <= floors; f++) {
    const fy = base - low - f * FLOOR;
    if (fy < y + 3) break;
    cover(ctx, box(fx, fy - 1.5, fw, 2.6), { tex: 'concreto' }, [f * 13, 2]);
    ctx.fillStyle = 'rgba(12,9,12,0.4)';
    ctx.fillRect(fx, fy + 1.1, fw, 1.2);
  }
  const bays = Math.max(1, Math.round(fw / 27));
  const step = fw / bays;
  const burnt = o.fuego === undefined ? -1 : Number(o.fuego);
  const stairs = bays > 4 ? Math.floor(bays / 2) : -1;
  for (let f = 0; f < floors; f++) {
    const fy = base - low - f * FLOOR;
    if (fy - FLOOR < y - 2) break;
    for (let b = 0; b < bays; b++) {
      const cx = fx + (b + 0.5) * step;
      if (b === stairs) {
        // Caja de escaleras: calados de concreto.
        const p = slab(cx - 7, fy - 15, 14, 12, 1.4);
        tint(ctx, p, '#1a1614');
        for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) cover(ctx, box(cx - 6.6 + k * 4.8, fy - 14.6 + j * 4, 3.2, 1.7), { tex: 'concreto' }, [k, j]);
        outline(ctx, p, 0.6);
        continue;
      }
      const fire = f === burnt && b < Math.max(2, bays * 0.5) && b !== stairs;
      const deck = o.balcones && (b + f) % 2 === 0 && !fire;
      const state: PaneState | undefined = fire ? 'quemada' : rng.chance(0.09) ? 'tablas' : rng.chance(0.3) ? 'cortina' : undefined;
      const pw = Math.min(15, step * 0.56);
      if (fire) soot(ctx, cx, fy - 13, pw * 0.9, 20, 0.9);
      pane(ctx, cx - pw / 2, fy - 14.6, pw, deck ? 13 : 9, rng, { state, frame: rng.pick(['#8d8a83', '#5d5e60', '#c9c3b4']), bars: f < 1 && rng.chance(0.6) ? '#3a3634' : null, sill: !deck });
      if (deck) balcony(ctx, cx - step * 0.44, fy - 1.5, step * 0.88, rng);
      else if (rng.chance(0.16)) {
        // Aire acondicionado, con su chorreón.
        const unit = slab(cx + pw * 0.2, fy - 5.6, 7, 4.6, 1.2);
        cover(ctx, unit, { tex: 'revoque', color: '#b8b3a6' });
        outline(ctx, unit, 0.5);
        fade(ctx, cx + pw * 0.2 + 2, fy - 1, 2.4, 13, 'rgba(24,18,14,0.5)', 'rgba(24,18,14,0)');
      }
    }
  }
  street(ctx, x, base, bw, low, rng, o);
  // Lo que le hicieron: ráfagas, grietas y una sábana pidiendo ayuda.
  for (let i = Math.round(bw / 110) + 1; i > 0; i--) bullets(ctx, fx + fw * rng.range(0.1, 0.9), y + H * rng.range(0.2, 0.7), rng.range(18, 40), 6 + rng.int(8), rng);
  if (rng.chance(0.6)) fracture(ctx, fx + fw * rng.range(0.1, 0.9), y + 5, H * 0.5, rng);
  if (o.sabana) {
    const [sx, sy, sw, sh] = [fx + fw * 0.3, base - low - FLOOR * 2 - 1, Math.min(56, fw * 0.5), 15];
    const p = soft([[sx, sy], [sx + sw, sy + 1], [sx + sw - 1.4, sy + sh], [sx + sw * 0.5, sy + sh - 1.6], [sx + 1, sy + sh + 1]], 2);
    cover(ctx, p, { tex: 'revoque', color: '#cfc8b8' });
    fade(ctx, sx, sy, sw, 4, 'rgba(14,12,18,0.3)', 'rgba(14,12,18,0)');
    outline(ctx, p, 0.6);
    blockText(ctx, o.sabana, sx + sw / 2, sy + sh * 0.7, 8, { align: 'center', color: '#8f2a22', maxWidth: sw - 6 });
  }
  under(ctx, x, y, bw, 4, 0.4);
  line(ctx, [[x + bw - 0.7, y + 1], [x + bw - 0.7, base]], 'rgba(255,240,214,0.24)', 0.9);
  outline(ctx, face);
  nip(ctx, x, y - depth, bw, depth + H);
}

function balcony(ctx: Ctx, x: number, y: number, w: number, rng: Rng): void {
  fade(ctx, x, y + 3, w, 6, 'rgba(12,9,12,0.55)', 'rgba(12,9,12,0)');
  const floor = slab(x, y, w, 3, 0.9);
  cover(ctx, floor, { tex: 'concreto' }, [x, y]);
  outline(ctx, floor, 0.5);
  const solid = rng.chance(0.4);
  if (solid) {
    const p = slab(x, y - 8, w, 8.4, 1.4);
    cover(ctx, p, { tex: 'ladrillo' }, [x, y]);
    tint(ctx, p, 'rgba(20,16,30,0.1)');
    line(ctx, [[x, y - 8], [x + w, y - 8]], 'rgba(255,240,214,0.35)', 0.8);
    outline(ctx, p, 0.6);
  } else {
    ctx.strokeStyle = '#2b2827';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let k = x + 0.6; k <= x + w; k += 2.2) { ctx.moveTo(k, y - 8); ctx.lineTo(k, y); }
    ctx.stroke();
    line(ctx, [[x, y - 8], [x + w, y - 8]], '#2b2827', 1.1);
  }
  if (rng.chance(0.4)) laundry(ctx, x + 2, y - 8.4, w - 4, rng, 6);
}

/** Planta baja: locales saqueados, cortinas, avisos y la puerta del edificio. */
function street(ctx: Ctx, x: number, base: number, w: number, tall: number, rng: Rng, o: Readonly<Record<string, string>>): void {
  const p = box(x, base - tall, w, tall);
  cover(ctx, p, { tex: 'concreto' }, [rng.range(0, 90), 7]);
  tint(ctx, p, 'rgba(20,16,30,0.22)');
  const n = Math.max(1, Math.round((w - 16) / 52));
  const entry = rng.int(n);
  const step = (w - 18) / n;
  const list = [...SIGNS];
  let cx = x + 2;
  for (let i = 0; i < n; i++) {
    if (i === entry) {
      gate(ctx, cx + 2, base - 18, 11, 18, '#4a4440', rng, rng.chance(0.4));
      if (rng.chance(0.7)) searched(ctx, cx + 7.4, base - 10, 3.4, rng);
      cx += 16;
    }
    const sw = step - 5;
    const kind = rng.next();
    if (kind < 0.6) shutter(ctx, cx + 1, base - 16.6, sw, 16.6, rng.pick(['#7c7a74', '#6b777c', '#86705a', '#70806c']), rng, kind < 0.2 ? rng.range(0.25, 0.7) : 0);
    else {
      // Vitrina rota: queda el marco y el fondo oscuro.
      pane(ctx, cx + 1, base - 16, sw, 13.4, rng, { state: rng.chance(0.75) ? 'rota' : 'tablas', frame: '#6d6a64', sill: false });
      for (const k of [0.33, 0.66]) line(ctx, [[cx + 1 + sw * k, base - 16], [cx + 1 + sw * k, base - 2.6]], '#6d6a64', 1);
      ctx.fillStyle = '#6b655b';
      ctx.fillRect(cx + 1, base - 2.8, sw, 2.8);
    }
    if (kind < 0.6 && rng.chance(0.5)) scrawl(ctx, cx + sw / 2, base - 4, 5.6, rng);
    const [text, back, ink] = list.splice(rng.int(list.length), 1)[0] ?? SIGNS[0];
    if (rng.chance(0.86)) sign(ctx, cx, base - tall - 0.4, sw + 2, 7.2, (i === 0 && o.aviso) || text, back, ink, rng, rng.chance(0.24) ? 0.05 : 0);
    cx += step;
  }
  grime(ctx, x, base - tall, w, tall, rng, 0.8);
  outline(ctx, p, 0.6);
}

/**
 * Azotea: terrazas de varios vecinos separadas por muros, cada una con su piso; cuartos de lámina, tanques, ropa y el campamento
 * de los que subieron a esperar el rescate.
 */
export function roof(ctx: Ctx, x: number, y: number, w: number, d: number, rng: Rng, o: Readonly<Record<string, string>>): void {
  const p = box(x, y, w, d);
  cover(ctx, p, { tex: 'concreto' }, [rng.range(0, 90), rng.range(0, 90)]);
  const brick: Matter = { tex: 'ladrillo' };
  // Terrazas.
  const n = w > 420 ? 4 : w > 330 ? 3 : 2;
  const cuts = [0, ...Array.from({ length: n - 1 }, (_, i) => ((i + 1) / n + rng.range(-0.06, 0.06)) * w), w];
  const free: { x: number; w: number }[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [x + cuts[i], x + cuts[i + 1]];
    const floor = box(a, y, b - a, d);
    if (o.azotea && i === 0) free.push({ x: a, w: b - a });
    else {
      const kind = rng.int(4);
      if (kind === 1) cover(ctx, floor, { tex: 'revoque', color: rng.pick(['#a2614a', '#8e7a62', '#7f8a78']) }, [a, 3]);
      else if (kind === 2) cover(ctx, floor, { tex: 'losa' }, [a, 9]);
      free.push({ x: a, w: b - a });
    }
  }
  ctx.save();
  ctx.clip(p);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 1.1);
  ctx.fillRect(x, y, w, d);
  ctx.restore();
  tint(ctx, p, 'rgba(255,240,212,0.1)');
  cover(ctx, box(x, y, w, 6), brick, [x, y]);
  tint(ctx, box(x, y, w, 6), 'rgba(20,14,26,0.34)');
  fade(ctx, x, y + 6, w, 6, 'rgba(12,9,14,0.52)', 'rgba(12,9,14,0)');
  if (o.azotea) {
    ctx.globalAlpha = 0.86;
    blockText(ctx, o.azotea, free[0].x + free[0].w * 0.5, y + d * 0.66, Math.min(44, d * 0.4), { align: 'center', color: '#e2dac6', maxWidth: free[0].w - 24 });
    ctx.globalAlpha = 1;
  }
  for (const [i, lot] of free.entries()) {
    const [a, b] = [lot.x, lot.x + lot.w];
    // Sombra del muro del lado del sol.
    fade(ctx, b - 17, y + 6, 15, d - 6, 'rgba(12,9,14,0.46)', 'rgba(12,9,14,0)', 'left');
    const clear = o.azotea && i === 0;
    const spot = (u: number, v: number): [number, number] => [a + 12 + (lot.w - 24) * u, y + 14 + (d - 22) * v];
    if (!clear && d > 50) {
      const style = (i + rng.int(3)) % 3;
      if (style === 0) {
        // Media terraza bajo lámina, sobre postes.
        const [sw, sd] = [lot.w * rng.range(0.44, 0.7), d * rng.range(0.34, 0.5)];
        const sx = rng.chance(0.5) ? a + 3 : b - sw - 4;
        const sy = y + 8;
        const lift = 13;
        tint(ctx, area([[sx, sy + lift], [sx - 13, sy + lift + 10], [sx - 13, sy + sd + lift + 10], [sx + sw - 13, sy + sd + lift + 10], [sx + sw, sy + sd + lift], [sx + sw, sy + lift]]), 'rgba(12,9,18,0.5)');
        for (const k of [sx + 3, sx + sw / 2, sx + sw - 3]) line(ctx, [[k, sy + sd - 2], [k, sy + sd + lift]], '#4f3f31', 2);
        const sheet = slab(sx, sy, sw, sd, 2.2);
        tin(ctx, sheet, [sx, sy, sw, sd], rng, { color: rng.chance(0.4) ? rng.pick(['#b9c4b0', '#c9a493']) : undefined });
        outline(ctx, sheet, 0.8);
      } else if (style === 1) room(ctx, spot(rng.range(0.2, 0.5), 0.14)[0], y + 12, Math.min(52, lot.w * 0.42), 24, 21, rng);
      else {
        // Campamento: plástico azul amarrado, colchones y la hoguera apagada.
        const [cx, cy] = spot(0.42, 0.26);
        const tarp = soft([[cx - 32, cy - 6], [cx + 22, cy - 11], [cx + 33, cy + 13], [cx - 4, cy + 19], [cx - 27, cy + 15]], 5);
        ctx.save();
        ctx.translate(-9, 10);
        tint(ctx, tarp, 'rgba(12,9,18,0.46)');
        ctx.restore();
        cover(ctx, tarp, { tex: 'lona', color: rng.pick(['#4d6f8c', '#5b7460', '#8a7a52']) }, [cx, cy]);
        ctx.save();
        ctx.clip(tarp);
        for (const [x0, y0, x1, y1] of [[-32, -6, 33, 13], [22, -11, -27, 15], [-4, 19, -6, -9]]) line(ctx, [[cx + x0, cy + y0], [cx + x1, cy + y1]], 'rgba(255,250,232,0.3)', 1.6);
        fade(ctx, cx - 34, cy - 12, 34, 34, 'rgba(12,9,18,0.36)', 'rgba(12,9,18,0)', 'right');
        ctx.restore();
        outline(ctx, tarp, 0.8);
        for (let k = 0; k < 2; k++) {
          const [bx, by] = spot(rng.range(0.62, 0.86), 0.36 + k * 0.3);
          const bed = slab(bx - 8, by - 12, 16, 26, 2.8);
          ctx.save();
          ctx.translate(-2.4, 3);
          tint(ctx, bed, 'rgba(12,9,18,0.42)');
          ctx.restore();
          cover(ctx, bed, { tex: 'lona', color: rng.pick(['#b9ad94', '#93a0a4', '#a98672']) }, [bx, by]);
          outline(ctx, bed, 0.6);
          tint(ctx, slab(bx - 6, by - 10, 12, 6, 2), 'rgba(236,230,214,0.8)');
        }
      }
    }
    for (let k = 0; k < 1 + rng.int(3); k++) cistern(ctx, a + 13 + k * 14, y + 25 + rng.range(0, 6), 6.2, 9, rng.chance(0.6) ? '#26282a' : '#2f4f6e');
    if (!clear && rng.chance(0.75)) {
      const [lx, ly] = spot(rng.range(0.04, 0.3), rng.range(0.62, 0.84));
      const lw = Math.min(48, lot.w * 0.5);
      for (const k of [lx, lx + lw]) line(ctx, [[k, ly + 9], [k, ly - 2]], '#5a4634', 1.2);
      fade(ctx, lx - 8, ly + 9, lw + 2, 5, 'rgba(12,9,14,0.36)', 'rgba(12,9,14,0)');
      laundry(ctx, lx, ly - 2, lw, rng, 9);
    }
    // Respiraderos y cascotes.
    if (!clear) for (let k = 0; k < 2; k++) {
      const [vx, vy] = spot(rng.range(0.1, 0.9), rng.range(0.5, 0.95));
      if (rng.chance(0.5)) {
        line(ctx, [[vx - 5, vy + 4], [vx, vy]], 'rgba(12,9,18,0.44)', 3);
        line(ctx, [[vx, vy], [vx, vy - 9]], '#5e5950', 3);
        line(ctx, [[vx + 0.6, vy], [vx + 0.6, vy - 9]], '#a39c8d', 1);
      } else for (let j = 0; j < 6; j++) stone(ctx, vx + rng.range(-7, 7), vy + rng.range(-4, 4), rng.range(1.1, 2.6), rng, rng.chance(0.5) ? '#a4583a' : '#938a7b');
    }
    if (i > 0) {
      const wall = box(a - 2.4, y, 4.8, d);
      cover(ctx, wall, brick, [a, 0]);
      tint(ctx, wall, 'rgba(255,240,212,0.1)');
      outline(ctx, wall, 0.6);
    }
  }
  if (rng.chance(0.4)) blood(ctx, x + w * rng.range(0.2, 0.8), y + d * 0.8, 6, rng);
  for (const k of [x, x + w - 4]) cover(ctx, box(k, y, 4, d), { tex: 'concreto' }, [k, y]);
  outline(ctx, p);
  for (const u of [0.02, 0.98]) if (rng.chance(0.5)) rebar(ctx, x + w * u, y + 2, 9, rng);
}

/** Cuarto de azotea en ladrillo, con su techo de lámina y la puerta abierta. */
export function room(ctx: Ctx, x: number, y: number, w: number, d: number, tall: number, rng: Rng): void {
  const base = y + d + tall;
  tint(ctx, soft([[x, y + tall], [x - 17, y + tall + 13], [x - 17, base + 13], [x + w - 17, base + 13], [x + w, base], [x + w, y + tall]], 2.6), 'rgba(12,9,18,0.44)');
  const cap = slab(x - 1, y, w + 2, d, 2.4);
  tin(ctx, cap, [x, y, w, d], rng, { load: false });
  outline(ctx, cap, 0.8);
  const wall = box(x, y + d, w, tall);
  cover(ctx, wall, { tex: 'ladrillo' }, [x, y]);
  tint(ctx, wall, 'rgba(20,16,30,0.24)');
  under(ctx, x, y + d, w, 5, 0.6);
  gate(ctx, x + w * 0.58, base - 15, 8, 15, '#57524c', rng, true);
  pane(ctx, x + w * 0.14, base - 16, 11, 8, rng);
  grime(ctx, x, y + d, w, tall, rng);
  outline(ctx, wall);
}

/** Cancha de fútbol: el pasto lo pone el suelo; aquí van la cal gastada, los peladeros y las huellas de los camiones. */
function field(ctx: Ctx, w: number, h: number, rng: Rng): void {
  // Franjas de la podadora.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(20,30,8,0.09)' : 'rgba(255,250,200,0.075)';
    ctx.fillRect((w * i) / 12, 0, w / 12, h);
  }
  // Peladeros: la tierra asoma por matas, más cerrada en el centro.
  for (const [u, v, r] of [[0.045, 0.5, 58], [0.955, 0.5, 58], [0.5, 0.5, 38], [0.27, 0.26, 34], [0.73, 0.7, 40], [0.36, 0.8, 24], [0.66, 0.2, 26]] as const) {
    ctx.fillStyle = fillOf(ctx, 'tierra', [0, 0], 1.4);
    for (let k = 0; k < r * 3.4; k++) {
      const a = rng.range(0, Math.PI * 2);
      const d = r * rng.next() ** 0.8;
      ctx.globalAlpha = 0.2 + 0.5 * (1 - d / r);
      ctx.beginPath();
      ctx.ellipse(w * u + Math.cos(a) * d * 1.15, h * v + Math.sin(a) * d * 0.8, rng.range(2, 6.5), rng.range(1.2, 3.4), rng.range(-0.4, 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (const k of [0, 13]) {
    ctx.strokeStyle = 'rgba(74,58,38,0.5)';
    ctx.lineWidth = 6;
    ctx.setLineDash([7, 3]);
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.04 + k);
    ctx.bezierCurveTo(w * 0.34, h * 0.5 + k, w * 0.5, h * 0.2 + k, w * 0.86, h * 0.9 + k);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(226,222,206,0.62)';
  ctx.lineWidth = 2.6;
  const m = 6;
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  ctx.beginPath();
  ctx.moveTo(w / 2, m);
  ctx.lineTo(w / 2, h - m);
  ctx.moveTo(w / 2 + 55, h / 2);
  ctx.arc(w / 2, h / 2, 55, 0, 7);
  for (const [x, s] of [[m, 1], [w - m, -1]] as const) {
    ctx.rect(x, h / 2 - h * 0.31, s * w * 0.155, h * 0.62);
    ctx.rect(x, h / 2 - h * 0.15, s * w * 0.058, h * 0.3);
    ctx.moveTo(x + s * (w * 0.155), h / 2 - 40);
    ctx.arc(x + s * w * 0.11, h / 2, 66, s > 0 ? -0.65 : Math.PI + 0.65, s > 0 ? 0.65 : Math.PI - 0.65, s < 0);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(226,222,206,0.7)';
  for (const x of [w * 0.11, w / 2, w * 0.89]) {
    ctx.beginPath();
    ctx.arc(x, h / 2, 3, 0, 7);
    ctx.fill();
  }
}

/** Umbral de una puerta: franjas de peligro gastadas por las pisadas. */
export function umbral(ctx: Ctx, w: number, h: number, _o: Readonly<Record<string, string>>, rng: Rng): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(2, h * 0.24, w - 4, h * 0.52);
  ctx.clip();
  ctx.fillStyle = 'rgba(28,26,26,0.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d3a02c';
  for (let x = -h; x < w + h; x += 24) ctx.fill(area([[x, h], [x + 12, h], [x + 12 + h, 0], [x + h, 0]]));
  ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], 0.6);
  ctx.globalAlpha = 0.7;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 0.55;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [9, 40], 0.8);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Cancha de barrio: placa pintada, líneas borradas y grietas. */
export function cancha(ctx: Ctx, w: number, h: number, o: Readonly<Record<string, string>>, rng: Rng): void {
  if (!o.tipo || o.tipo === 'futbol') {
    field(ctx, w, h, rng);
    return;
  }
  const m = Number(o.margen ?? 9);
  const dusty = (color: string, x: number, y: number, cw: number, ch: number): void => cover(ctx, box(x, y, cw, ch), { tex: 'revoque', color }, [rng.range(0, 90), rng.range(0, 90)]);
  cover(ctx, box(0, 0, w, h), { tex: 'concreto' });
  dusty(o.borde ?? '#5f7a72', 2, 2, w - 4, h - 4);
  dusty(o.piso ?? '#a08152', m, m, w - m * 2, h - m * 2);
  ctx.strokeStyle = 'rgba(226,218,200,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  ctx.beginPath();
  ctx.moveTo(w / 2, m);
  ctx.lineTo(w / 2, h - m);
  ctx.moveTo(w / 2 + 21, h / 2);
  ctx.arc(w / 2, h / 2, 21, 0, 7);
  ctx.moveTo(m, h / 2 - h * 0.3);
  ctx.arc(m, h / 2, h * 0.3, -Math.PI / 2, Math.PI / 2);
  ctx.moveTo(w - m, h / 2 + h * 0.3);
  ctx.arc(w - m, h / 2, h * 0.3, Math.PI / 2, -Math.PI / 2);
  ctx.stroke();
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = fillOf(ctx, 'escamas', [rng.range(0, 128), rng.range(0, 128)], 1.5);
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [rng.range(0, 128), rng.range(0, 128)], 1.6);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  for (let i = 0; i < w / 60; i++) fracture(ctx, rng.range(10, w - 10), rng.range(4, h * 0.5), h * 0.4, rng);
  blood(ctx, w * rng.range(0.2, 0.8), h * rng.range(0.3, 0.7), 9, rng);
  outline(ctx, box(0, 0, w, h), 1.4, 'rgba(24,18,16,0.7)');
}
