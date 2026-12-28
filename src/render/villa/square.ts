/** Plaza principal: la iglesia que sirvió de refugio, la alcaldía, la policía atrincherada y la fuente seca. */
import { TAU } from '../../core/math';
import { mix } from '../color';
import { blockText } from '../font';
import { pill } from '../shapes';
import { NORMAL_RISE, type Work } from './work';
import { bag, razor } from './army';
import { scrawl, searched } from './murals';
import {
  area, blood, box, bullets, cistern, cover, fade, fracture, gate, glow, grime, line, type Matter, nip, outline, pane, shutter, sign, slab, soft, soot,
  stone, tint, under,
} from './masonry';
import { fillOf } from './textures';

type Ctx = CanvasRenderingContext2D;
type P = readonly [x: number, y: number];

const STONE: Matter = { tex: 'revoque', color: '#b5a88f' };
const BRICK: Matter = { tex: 'ladrillo', color: '#d8c0b0' };

/** Vano en arco. `y` es su base y `h` su alto total. */
export function arch(x: number, y: number, w: number, h: number): Path2D {
  const p = new Path2D();
  const r = w / 2;
  p.moveTo(x, y);
  p.lineTo(x, y - h + r);
  p.arc(x + r, y - h + r, r, Math.PI, 0);
  p.lineTo(x + w, y);
  p.closePath();
  return p;
}

/** Arco con su marco de piedra y fondo oscuro. */
function opening(ctx: Ctx, x: number, y: number, w: number, h: number, frame = 2.6, back = '#14100f'): Path2D {
  const outer = arch(x - frame, y, w + frame * 2, h + frame);
  cover(ctx, outer, STONE, [x, y]);
  tint(ctx, outer, 'rgba(20,16,26,0.1)');
  outline(ctx, outer, 0.6);
  const p = arch(x, y, w, h);
  tint(ctx, p, back);
  ctx.save();
  ctx.clip(p);
  fade(ctx, x, y - h, w * 0.5, h, 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0)', 'right');
  ctx.restore();
  outline(ctx, p, 0.8);
  return p;
}

/** Cornisa de piedra que sobresale. */
export function ledge(ctx: Ctx, x: number, y: number, w: number, h = 4): void {
  const p = slab(x, y, w, h, Math.min(1.5, h * 0.36));
  cover(ctx, p, STONE, [x, y]);
  tint(ctx, slab(x + 0.8, y, w - 1.6, 1.2, 0.6), 'rgba(255,246,222,0.42)');
  outline(ctx, p, 0.6);
  fade(ctx, x, y + h, w, 5, 'rgba(14,11,18,0.5)', 'rgba(14,11,18,0)');
}

export function iglesia({ ctx, w, h, rng }: Work): void {
  const front = h - 2;
  const [tw, tall, deep] = [w * 0.245, 206, 92];
  const [n0, n1] = [tw - 8, w - tw + 8];
  const cx = w / 2;
  // Nave: muros bajos a los lados y un techo de teja a dos aguas, con el ábside al fondo.
  const [eave, ridge] = [66, 40];
  const [back, apse] = [88, 128];
  const wallL = area([[n0, back - eave + 20], [n0 + 40, back - eave - 12], [n1 - 40, back - eave - 12], [n1, back - eave + 20], [n1, front - 120], [n0, front - 120]]);
  tint(ctx, wallL, '#2a201c');
  const top: P = [cx, apse - eave - ridge];
  const low: P = [cx, front - eave - ridge - 34];
  const west = area([[n0 - 3, back - eave + 22], [n0 + 38, back - eave - 12], top, low, [n0 - 3, front - eave - 34]]);
  const east = area([[n1 + 3, back - eave + 22], [n1 - 38, back - eave - 12], top, low, [n1 + 3, front - eave - 34]]);
  const hip = area([[n0 + 38, back - eave - 12], [n1 - 38, back - eave - 12], top]);
  for (const [p, shade, off] of [[west, 'rgba(16,12,24,0.36)', 0], [east, 'rgba(255,238,206,0.12)', 50], [hip, 'rgba(255,238,206,0.02)', 20]] as const) {
    cover(ctx, p, { tex: 'teja', size: 1.15 }, [off, off]);
    tint(ctx, p, shade);
    ctx.save();
    ctx.clip(p);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = fillOf(ctx, 'manchas', [off + 13, 70], 1.6);
    ctx.fillRect(0, -80, w, h);
    ctx.restore();
    outline(ctx, p);
  }
  // Caballete y dos huecos por donde entró el fuego.
  line(ctx, [top, low], '#5c3527', 4.6);
  line(ctx, [[top[0] + 1, top[1]], [low[0] + 1, low[1]]], 'rgba(255,226,190,0.4)', 1.2);
  for (const [u, v, r] of [[0.68, 0.42, 21], [0.31, 0.66, 13]] as const) {
    const [hx, hy] = [w * u, back + (front - 260) * v];
    glow(ctx, hx, hy, r * 2.6, r * 2.2, 'rgba(12,9,9,0.8)', 'rgba(12,9,9,0)');
    const p: P[] = [];
    for (let k = 0; k < 13; k++) {
      const a = (k / 13) * TAU;
      const d = r * rng.range(0.7, 1.2);
      p.push([hx + Math.cos(a) * d, hy + Math.sin(a) * d * 0.8]);
    }
    const hole = area(p);
    tint(ctx, hole, '#120e0d');
    ctx.save();
    ctx.clip(hole);
    for (let k = -2; k <= 2; k++) line(ctx, [[hx + k * r * 0.5 - 5, hy - r], [hx + k * r * 0.5 + 5, hy + r]], '#3a2a20', 2.4);
    ctx.restore();
    outline(ctx, hole, 1.1);
  }

  // Cuerpo central: hastial con rosetón y tres puertas.
  const [body, gable] = [118, 46];
  const face = area([[tw - 4, front], [tw - 4, front - body], [cx, front - body - gable], [w - tw + 4, front - body], [w - tw + 4, front]]);
  cover(ctx, face, BRICK, [7, 9]);
  tint(ctx, face, 'rgba(20,16,30,0.1)');
  ctx.save();
  ctx.clip(face);
  grime(ctx, tw, front - body - gable, w - tw * 2, body + gable, rng, 1.1);
  // Arquillos ciegos bajo la pendiente.
  for (let k = 1; k < 12; k++) {
    const u = k / 12;
    const px = tw + (w - tw * 2) * u;
    const py = front - body - gable * (1 - Math.abs(u - 0.5) * 2) + 9;
    ctx.fillStyle = 'rgba(28,18,14,0.6)';
    ctx.fill(arch(px - 3.2, py + 9, 6.4, 9));
  }
  ctx.restore();
  for (const s of [-1, 1]) {
    const [x0, y0, x1, y1] = [cx, front - body - gable, cx + s * (w / 2 - tw + 6), front - body + 1];
    const p = area([[x0, y0 - 6], [x1, y1 - 6], [x1, y1], [x0, y0]]);
    cover(ctx, p, STONE);
    outline(ctx, p, 0.7);
  }
  line(ctx, [[cx, front - body - gable - 6], [cx, front - body - gable - 25]], '#cbbd9e', 3);
  line(ctx, [[cx - 7, front - body - gable - 19], [cx + 7, front - body - gable - 19]], '#cbbd9e', 3);
  // Rosetón.
  const [ry, rr] = [front - body + 2, 23];
  ctx.fillStyle = '#8f8268';
  ctx.beginPath();
  ctx.arc(cx, ry, rr + 5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(22,16,13,0.88)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = '#120f10';
  ctx.beginPath();
  ctx.arc(cx, ry, rr, 0, TAU);
  ctx.fill();
  for (let k = 0; k < 12; k++) {
    const [a, b] = [(k / 12) * TAU, ((k + 1) / 12) * TAU];
    if (rng.chance(0.62)) {
      ctx.fillStyle = mix(rng.pick(['#7a3a34', '#3a5a72', '#8a7034', '#3f5f48']), '#171314', 0.25);
      ctx.fill(area([[cx + Math.cos(a) * 7, ry + Math.sin(a) * 7], [cx + Math.cos(a) * rr, ry + Math.sin(a) * rr], [cx + Math.cos(b) * rr, ry + Math.sin(b) * rr], [cx + Math.cos(b) * 7, ry + Math.sin(b) * 7]]));
    }
    line(ctx, [[cx, ry], [cx + Math.cos(a) * rr, ry + Math.sin(a) * rr]], '#a89a7c', 1.7);
  }
  ctx.strokeStyle = '#a89a7c';
  ctx.lineWidth = 1.7;
  for (const k of [7, 15]) {
    ctx.beginPath();
    ctx.arc(cx, ry, k, 0, TAU);
    ctx.stroke();
  }
  ledge(ctx, tw - 4, front - 68, w - tw * 2 + 8, 4.4);
  // Puertas: la del centro la trancaron con bancas y tablas, y no alcanzó.
  for (const [dx, dw, dh] of [[cx - 66, 24, 36], [cx + 42, 24, 36]] as const) {
    const p = opening(ctx, dx, front, dw, dh, 3.4);
    ctx.save();
    ctx.clip(p);
    cover(ctx, box(dx, front - dh, dw, dh), { tex: 'madera', turn: true, color: '#a08a70' }, [dx, 0]);
    tint(ctx, p, 'rgba(18,14,22,0.36)');
    line(ctx, [[dx + dw / 2, front - dh], [dx + dw / 2, front]], '#17120f', 1.4);
    ctx.restore();
    outline(ctx, p, 0.8);
    searched(ctx, dx + dw / 2, front - 13, 6, rng);
  }
  for (const k of [12, 8, 4]) {
    const p = arch(cx - 20 - k, front, 40 + k * 2, 50 + k);
    cover(ctx, p, k === 8 ? BRICK : STONE, [k, k]);
    tint(ctx, p, `rgba(20,16,26,${0.05 + (12 - k) * 0.03})`);
    outline(ctx, p, 0.6);
  }
  const door = opening(ctx, cx - 20, front, 40, 50, 0, '#0d0a0a');
  ctx.save();
  ctx.clip(door);
  glow(ctx, cx, front - 16, 30, 26, 'rgba(120,20,16,0.35)', 'rgba(120,20,16,0)');
  for (const [x, a] of [[cx - 13, 0.18], [cx + 15, -0.1]] as const) {
    ctx.save();
    ctx.translate(x, front);
    ctx.rotate(a);
    cover(ctx, box(-8, -46, 15, 46), { tex: 'madera', turn: true, color: '#94806a' }, [x, 0]);
    outline(ctx, box(-8, -46, 15, 46), 0.8);
    ctx.restore();
  }
  ctx.restore();
  for (const [y, a, l] of [[front - 30, -0.1, 52], [front - 19, 0.14, 50]] as const) {
    ctx.save();
    ctx.translate(cx, y);
    ctx.rotate(a);
    const p = slab(-l / 2, -2.6, l, 5.2, 1.3);
    cover(ctx, p, { tex: 'madera' }, [y, 4]);
    outline(ctx, p, 0.7);
    ctx.restore();
  }
  // Atrio: tres gradas de piedra.
  for (const [k, y] of [[0, front - 5], [1, front - 1.6]] as const) {
    const p = slab(cx - 44 - k * 8, y, 88 + k * 16, 3.6, 1.3);
    cover(ctx, p, STONE, [k, k]);
    outline(ctx, p, 0.5);
  }
  blood(ctx, cx + 4, front - 3, 9, rng);
  // La sábana que colgaron cuando era refugio, tachada después.
  const cloth = soft([[cx - 58, front - 98], [cx - 27, front - 96], [cx - 26, front - 78], [cx - 42, front - 76], [cx - 57, front - 79]], 2);
  cover(ctx, cloth, { tex: 'revoque', color: '#cfc7b4' });
  blockText(ctx, 'REFUGIO', cx - 42, front - 84, 8, { align: 'center', color: '#35302c', maxWidth: 28 });
  for (const s of [-1, 1]) line(ctx, [[cx - 42 - 13, front - 87 - s * 6], [cx - 42 + 13, front - 87 + s * 6]], '#a8322a', 2);
  outline(ctx, cloth, 0.6);
  bullets(ctx, cx + 40, front - 88, 46, 10, rng);
  bullets(ctx, cx - 10, front - 62, 60, 11, rng);

  // Las dos torres.
  for (const [i, x] of [1, w - tw - 1].entries()) {
    const roofY = front - tall - deep;
    // Techo de la torre: aguja de cobre viejo de cuatro caras.
    const seat = box(x, roofY, tw, deep);
    cover(ctx, seat, STONE, [x, 0]);
    tint(ctx, seat, 'rgba(20,16,26,0.3)');
    outline(ctx, seat);
    const [ax, ay] = [x + tw / 2, roofY + deep / 2 - 58];
    const m = 5;
    const sides: [P[], string][] = [
      [[[x + m, roofY + m], [x + tw - m, roofY + m], [ax, ay]], 'rgba(255,240,206,0.04)'], [[[x + m, roofY + m], [x + m, roofY + deep - m], [ax, ay]], 'rgba(12,10,20,0.52)'],
      [[[x + tw - m, roofY + m], [x + tw - m, roofY + deep - m], [ax, ay]], 'rgba(255,240,206,0.2)'], [[[x + m, roofY + deep - m], [x + tw - m, roofY + deep - m], [ax, ay]], 'rgba(12,10,20,0.24)'],
    ];
    for (const [pts, shade] of sides) {
      const p = area(pts);
      cover(ctx, p, { tex: 'zinc', color: '#9fb3a0', size: 0.7 }, [x, 3]);
      ctx.save();
      ctx.clip(p);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = fillOf(ctx, 'oxido', [x + 20, 30], 0.7);
      ctx.fillRect(x, ay, tw, 170);
      ctx.restore();
      tint(ctx, p, shade);
      outline(ctx, p, 0.8);
    }
    line(ctx, [[ax, ay], [ax, ay - 13]], '#3b362f', 2);
    line(ctx, [[ax - 4.6, ay - 9], [ax + 4.6, ay - 9]], '#3b362f', 1.8);

    const wall = box(x, front - tall, tw, tall);
    cover(ctx, wall, BRICK, [x * 0.7, 21]);
    tint(ctx, wall, 'rgba(20,16,30,0.12)');
    grime(ctx, x, front - tall, tw, tall, rng, 1.1);
    for (const k of [x, x + tw - 9]) {
      const q = box(k, front - tall, 9, tall);
      cover(ctx, q, STONE, [k, 9]);
      tint(ctx, q, 'rgba(20,16,26,0.1)');
      for (let y = front - tall + 7; y < front; y += 8) line(ctx, [[k, y], [k + 9, y]], 'rgba(26,18,14,0.45)', 0.6);
      outline(ctx, q, 0.6);
    }
    // Campanario.
    for (const s of [0.3, 0.7]) {
      const p = opening(ctx, x + tw * s - 10, front - tall + 60, 20, 42, 2.6);
      ctx.save();
      ctx.clip(p);
      ctx.fillStyle = '#7d6a3c';
      const [bx, by] = [x + tw * s, front - tall + 46];
      ctx.beginPath();
      ctx.moveTo(bx - 4, by - 13);
      ctx.quadraticCurveTo(bx - 5, by - 3, bx - 9, by);
      ctx.lineTo(bx + 9, by);
      ctx.quadraticCurveTo(bx + 5, by - 3, bx + 4, by - 13);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,236,180,0.4)';
      ctx.fillRect(bx + 2, by - 12, 1.6, 10);
      ctx.restore();
    }
    ledge(ctx, x - 1.4, front - tall - 1, tw + 2.8, 5);
    ledge(ctx, x - 1, front - tall + 68, tw + 2, 4.4);
    if (i === 0) {
      // El reloj se paró a las 4:17.
      const [kx, ky] = [x + tw / 2, front - tall + 92];
      ctx.fillStyle = '#8f8268';
      ctx.beginPath();
      ctx.arc(kx, ky, 15.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#d3c9b1';
      ctx.beginPath();
      ctx.arc(kx, ky, 12.6, 0, TAU);
      ctx.fill();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        line(ctx, [[kx + Math.cos(a) * 9.6, ky + Math.sin(a) * 9.6], [kx + Math.cos(a) * 11.6, ky + Math.sin(a) * 11.6]], '#2a2320', 1.2);
      }
      line(ctx, [[kx, ky], [kx + 5.8, ky + 3.6]], '#1d1816', 1.9);
      line(ctx, [[kx, ky], [kx + 9, ky + 1.6]], '#1d1816', 1.2);
      ctx.strokeStyle = 'rgba(22,16,13,0.88)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(kx, ky, 15.4, 0, TAU);
      ctx.stroke();
      fracture(ctx, kx - 5, ky - 11, 20, rng);
    } else {
      soot(ctx, x + tw / 2, front - tall + 26, tw * 0.5, 56, 0.86);
      const p = opening(ctx, x + tw / 2 - 7, front - tall + 108, 14, 28, 2.4);
      outline(ctx, p, 0.6);
    }
    ledge(ctx, x - 1, front - 68, tw + 2, 4.4);
    opening(ctx, x + tw / 2 - 7, front - 22, 14, 32, 2.6);
    for (const k of [0, 1, 2]) line(ctx, [[x + tw / 2 - 4 + k * 4, front - 52], [x + tw / 2 - 4 + k * 4, front - 22]], '#35302c', 1);
    bullets(ctx, x + tw / 2, front - 90 + i * 34, tw * 0.6, 9, rng);
    if (i === 1) scrawl(ctx, x + tw / 2, front - 7, 9, rng, 'NO ENTREN', '#ded6c4');
    line(ctx, [[x + tw - 0.8, front - tall], [x + tw - 0.8, front]], 'rgba(255,242,214,0.34)', 1.1);
    outline(ctx, wall);
    // Solo por fuera: por dentro, la torre tapa la nave.
    nip(ctx, x, roofY, tw, deep + tall, 4, i === 0 ? [1, 0, 0, 1] : [0, 1, 1, 0]);
  }
}

/** Alcaldía republicana: columnas, balcón y la bandera hecha jirones. */
export function alcaldia({ ctx, w, h, rng }: Work): void {
  const front = h - 2;
  const tall = 118;
  const cream: Matter = { tex: 'revoque', color: '#b9ab86' };
  const back = tall - NORMAL_RISE;
  const depth = front - back;
  const top = front - tall;
  // Techo de teja con patio interior.
  const roof = box(1, top - depth, w - 2, depth);
  cover(ctx, roof, { tex: 'teja' });
  ctx.save();
  ctx.clip(roof);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [40, 12], 1.4);
  ctx.fillRect(0, top - depth, w, depth);
  ctx.restore();
  const mid = top - depth / 2;
  tint(ctx, area([[1, top - depth], [w * 0.16, mid], [w * 0.16, mid], [1, top]]), 'rgba(12,10,20,0.4)');
  tint(ctx, area([[w - 1, top - depth], [w * 0.84, mid], [w - 1, top]]), 'rgba(255,238,204,0.2)');
  tint(ctx, area([[1, top], [w * 0.16, mid], [w * 0.84, mid], [w - 1, top]]), 'rgba(12,10,20,0.14)');
  line(ctx, [[1, top - depth], [w * 0.16, mid], [w * 0.84, mid], [w - 1, top - depth]], '#5c3527', 3.4);
  line(ctx, [[1, top], [w * 0.16, mid]], '#5c3527', 3.4);
  line(ctx, [[w - 1, top], [w * 0.84, mid]], '#5c3527', 3.4);
  outline(ctx, roof);
  const face = box(1, top, w - 2, tall);
  cover(ctx, face, cream, [11, 5]);
  ctx.save();
  ctx.clip(face);
  ctx.fillStyle = fillOf(ctx, 'escamas', [60, 91], 1.1);
  ctx.fillRect(0, top, w, tall);
  ctx.restore();
  tint(ctx, face, 'rgba(20,16,30,0.1)');
  grime(ctx, 1, top, w - 2, tall, rng, 1.1);
  // Zócalo de piedra.
  cover(ctx, box(1, front - 12, w - 2, 12), STONE, [5, 5]);
  line(ctx, [[1, front - 12], [w - 1, front - 12]], 'rgba(255,244,216,0.4)', 0.9);
  const bays = 7;
  const step = (w - 14) / bays;
  for (let b = 0; b < bays; b++) {
    const cx = 7 + (b + 0.5) * step;
    const center = b === 3;
    // Piso alto.
    if (center) {
      const p = opening(ctx, cx - 9, top + 58, 18, 36, 3);
      outline(ctx, p, 0.6);
    } else {
      pane(ctx, cx - 7, top + 26, 14, 28, rng, { state: rng.chance(0.55) ? 'rota' : rng.chance(0.3) ? 'tablas' : 'sana', frame: '#cbbf9f' });
      const hood = area([[cx - 11, top + 23], [cx, top + 15], [cx + 11, top + 23]]);
      cover(ctx, hood, STONE);
      outline(ctx, hood, 0.6);
    }
    // Piso bajo: arcos con reja; la entrada, al centro.
    const p = opening(ctx, cx - (center ? 12 : 9), front - (center ? 0 : 12), center ? 24 : 18, center ? 44 : 32, 3);
    if (center) {
      gate(ctx, cx - 11, front - 31, 22, 31, '#5a4636', rng, true);
    } else {
      ctx.save();
      ctx.clip(p);
      for (let k = cx - 8; k < cx + 9; k += 3) line(ctx, [[k, front - 46], [k, front - 12]], '#3d3935', 0.9);
      ctx.restore();
    }
    if (b < bays - 1) {
      const col = box(7 + (b + 1) * step - 3.4, top + 8, 6.8, tall - 20);
      cover(ctx, col, STONE, [b * 9, 2]);
      fade(ctx, 7 + (b + 1) * step - 3.4, top + 8, 4.6, tall - 20, 'rgba(14,11,18,0.42)', 'rgba(14,11,18,0)', 'right');
      outline(ctx, col, 0.6);
    }
  }
  ledge(ctx, 0, front - 61, w, 5);
  // Balcón corrido con balaustres.
  for (let x = 6 + step * 2; x < 7 + step * 5; x += 5) {
    const p = slab(x, front - 72, 2.6, 11, 1);
    cover(ctx, p, STONE, [x, 0]);
    outline(ctx, p, 0.4);
  }
  ledge(ctx, 4 + step * 2, front - 75, step * 3 + 6, 3.4);
  ledge(ctx, -1, top - 1, w + 2, 6);
  // Remate con el reloj roto y el nombre.
  const cx = w / 2;
  const crest = soft([[cx - 42, top - 1], [cx - 38, top - 15], [cx - 20, top - 16], [cx, top - 27], [cx + 20, top - 16], [cx + 38, top - 15], [cx + 42, top - 1]], [0, 3.4, 4, 4, 4, 3.4, 0]);
  cover(ctx, crest, cream);
  tint(ctx, crest, 'rgba(20,16,30,0.06)');
  outline(ctx, crest);
  blockText(ctx, 'ALCALDÍA', cx, top - 5, 9.4, { align: 'center', color: '#4a3d2c', maxWidth: 70 });
  line(ctx, [[cx + 60, top + 2], [cx + 60, top - 36]], '#5b564d', 2);
  const flag = area([[cx + 61, top - 36], [cx + 86, top - 33], [cx + 79, top - 28], [cx + 90, top - 24], [cx + 76, top - 21], [cx + 82, top - 16], [cx + 61, top - 18]]);
  tint(ctx, flag, '#8f7c3c');
  ctx.save();
  ctx.clip(flag);
  tint(ctx, box(cx + 60, top - 27, 34, 4.6), '#37506e');
  tint(ctx, box(cx + 60, top - 22.4, 34, 7), '#7e342c');
  fade(ctx, cx + 61, top - 36, 9, 22, 'rgba(14,11,18,0.4)', 'rgba(14,11,18,0)', 'right');
  ctx.restore();
  outline(ctx, flag, 0.7);
  soot(ctx, 7 + step * 5.5, top + 28, 20, 52, 0.9);
  tint(ctx, box(7 + step * 5.5 - 6, top + 27, 12, 26), '#100d0c');
  bullets(ctx, w * 0.3, front - 78, 70, 13, rng);
  bullets(ctx, w * 0.68, front - 30, 50, 10, rng);
  fracture(ctx, w * 0.2, top + 8, 60, rng);
  searched(ctx, w / 2 - 22, front - 20, 6, rng);
  for (let l = 0; l < 2; l++) for (let x = cx - 34 + l * 7; x < cx + 28 - l * 6; x += 15) bag(ctx, x, front - 7 - l * 5.6, 15, 7.6, rng, 0.05);
  outline(ctx, face);
  nip(ctx, 1, top - depth, w - 2, depth + tall);
}

/** Estación de policía: concreto, rejas, sacos en la entrada y alambre en la azotea. */
export function policia({ ctx, w, h, rng }: Work): void {
  const front = h - 2;
  const tall = 92;
  const depth = front - (tall - NORMAL_RISE);
  const top = front - tall;
  const wall: Matter = { tex: 'revoque', color: '#a9aca4' };
  const roof = box(1, top - depth, w - 2, depth);
  cover(ctx, roof, { tex: 'concreto' }, [20, 6]);
  tint(ctx, roof, 'rgba(255,240,212,0.1)');
  ctx.save();
  ctx.clip(roof);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [70, 32], 1.2);
  ctx.fillRect(0, top - depth, w, depth);
  ctx.restore();
  for (const k of [1, w - 7]) cover(ctx, box(k, top - depth, 6, depth), { tex: 'concreto' }, [k, 0]);
  fade(ctx, w - 24, top - depth + 6, 17, depth - 6, 'rgba(12,9,14,0.44)', 'rgba(12,9,14,0)', 'left');
  cover(ctx, box(1, top - depth, w - 2, 7), { tex: 'concreto' }, [2, 2]);
  fade(ctx, 1, top - depth + 7, w - 2, 7, 'rgba(12,9,14,0.5)', 'rgba(12,9,14,0)');
  outline(ctx, roof);
  // Azotea: helipuerto improvisado, antena, reflector y el nido de sacos.
  const [hx, hy] = [w * 0.36, top - depth * 0.46];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(hx, hy, 50, 41, 0, 0, TAU);
  ctx.fillStyle = 'rgba(58,66,62,0.78)';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = fillOf(ctx, 'escamas', [5, 70], 0.9);
  ctx.globalAlpha = 0.45;
  ctx.fillRect(hx - 50, hy - 41, 100, 82);
  ctx.restore();
  ctx.strokeStyle = 'rgba(222,212,186,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 45, 37, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.86;
  blockText(ctx, 'H', hx, hy + 15, 42, { align: 'center', color: '#ded4ba' });
  ctx.globalAlpha = 1;
  glow(ctx, hx + 20, hy + 6, 44, 30, 'rgba(12,10,10,0.55)', 'rgba(12,10,10,0)');
  const [ax, ay] = [w * 0.82, top - depth * 0.62];
  line(ctx, [[ax - 26, ay + 18], [ax, ay]], 'rgba(12,10,18,0.4)', 3);
  for (const d of [-4, 4]) line(ctx, [[ax + d, ay + 2], [ax, ay - 66]], '#3d3a37', 1.6);
  for (let k = 0; k < 9; k++) line(ctx, [[ax - 4 + k * 0.45, ay - k * 7.2], [ax + 4 - k * 0.45, ay - k * 7.2 - 4]], '#59544d', 0.9);
  line(ctx, [[ax, ay - 66], [ax, ay - 78]], '#8f2a22', 1.6);
  for (let i = 0; i < 2; i++) cistern(ctx, w * 0.72 + i * 15, top - depth + 40, 6.4, 9, '#26282a');
  for (let l = 0; l < 3; l++) for (let x = w * 0.62 + (l % 2) * 6; x < w * 0.94 - 10; x += 15) bag(ctx, x, top - 12 - l * 5.6, 14.6, 7.6, rng, 0.04 * (2 - l));
  razor(ctx, 4, top - 3, w * 0.6, top - 3, 6);

  const face = box(1, top, w - 2, tall);
  cover(ctx, face, wall, [3, 7]);
  ctx.save();
  ctx.clip(face);
  ctx.fillStyle = fillOf(ctx, 'escamas', [10, 41], 1.3);
  ctx.fillRect(0, top, w, tall);
  ctx.restore();
  ctx.fillStyle = 'rgba(52,92,66,0.9)';
  ctx.fillRect(1, top + 33, w - 2, 9);
  ctx.fillStyle = 'rgba(214,206,186,0.8)';
  ctx.fillRect(1, top + 43, w - 2, 2);
  tint(ctx, face, 'rgba(20,16,30,0.14)');
  grime(ctx, 1, top, w - 2, tall, rng, 1.1);
  const n = Math.round(w / 37);
  const step = (w - 12) / n;
  for (let i = 0; i < n; i++) {
    const cx = 6 + (i + 0.5) * step;
    pane(ctx, cx - 9, top + 10, 18, 14, rng, { state: i === n - 2 ? 'quemada' : rng.chance(0.5) ? 'rota' : 'sana', bars: '#3a3735', frame: '#77766f' });
    if (i === 0 || i === 1) shutter(ctx, cx - step / 2 + 4, front - 32, step - 8, 32, '#5f6d66', rng, i === 1 ? 0.55 : 0);
    else if (i !== Math.floor(n / 2)) pane(ctx, cx - 9, front - 34, 18, 13, rng, { state: rng.chance(0.5) ? 'tablas' : 'rota', bars: '#3a3735', frame: '#77766f' });
  }
  // Entrada: marquesina, puerta blindada y trinchera.
  const cx = 6 + (Math.floor(n / 2) + 0.5) * step;
  gate(ctx, cx - 12, front - 30, 24, 30, '#39463f', rng, true);
  const hood = slab(cx - 24, front - 41, 48, 8, 2.2);
  cover(ctx, hood, { tex: 'concreto' });
  tint(ctx, slab(cx - 24, front - 41, 48, 3, [2.2, 2.2, 0, 0]), 'rgba(255,244,218,0.3)');
  outline(ctx, hood, 0.8);
  under(ctx, cx - 24, front - 33, 48, 8, 0.6);
  sign(ctx, cx - 44, top + 44, 88, 13, 'POLICÍA', '#2f4a3a', '#e4e0d0', rng);
  for (let l = 0; l < 3; l++) {
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) bag(ctx, cx + s * (18 + k * 15 - l * 2) - (s < 0 ? 15 : 0), front - 7 - l * 5.6, 15, 7.6, rng, 0.08 * (2 - l));
  }
  scrawl(ctx, w * 0.835, front - 7, 9.5, rng, 'SIN MUNICIÓN', '#a8322a');
  bullets(ctx, w * 0.62, top + 24, 80, 15, rng);
  bullets(ctx, w * 0.28, front - 40, 60, 12, rng);
  bullets(ctx, w * 0.86, front - 26, 34, 8, rng);
  blood(ctx, cx + 8, front - 3, 6, rng);
  line(ctx, [[w - 1.8, top], [w - 1.8, front]], 'rgba(255,242,214,0.3)', 1);
  outline(ctx, face);
  nip(ctx, 1, top - depth, w - 2, depth + tall);
}

/** Fuente de piedra sin agua: hojas, cascotes y sacos donde se parapetaron. */
export function fuente({ ctx, w, h, rng }: Work): void {
  const [cx, cy, rx] = [w / 2, h * 0.6, w * 0.47];
  const ry = rx * 0.6;
  const wall = 13;
  const ring = (k: number, dy: number): Path2D => {
    const p = new Path2D();
    p.ellipse(cx, cy - dy, rx * k, ry * k, 0, 0, TAU);
    return p;
  };
  const skirt = new Path2D();
  skirt.moveTo(cx - rx, cy - wall);
  skirt.lineTo(cx - rx, cy);
  skirt.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
  skirt.lineTo(cx + rx, cy - wall);
  skirt.closePath();
  cover(ctx, skirt, STONE, [4, 4]);
  const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  g.addColorStop(0, 'rgba(14,11,20,0.62)');
  g.addColorStop(0.7, 'rgba(14,11,20,0.2)');
  g.addColorStop(1, 'rgba(14,11,20,0.34)');
  ctx.fillStyle = g;
  ctx.fill(skirt);
  outline(ctx, skirt);
  cover(ctx, ring(1, wall), STONE, [9, 1]);
  tint(ctx, ring(1, wall), 'rgba(255,244,214,0.2)');
  outline(ctx, ring(1, wall));
  cover(ctx, ring(0.86, wall), { tex: 'concreto' }, [2, 2]);
  ctx.save();
  ctx.clip(ring(0.86, wall));
  tint(ctx, ring(0.86, wall), 'rgba(40,46,34,0.42)');
  glow(ctx, cx + rx * 0.5, cy - wall - ry * 0.4, rx, ry, 'rgba(10,9,14,0.72)', 'rgba(10,9,14,0)');
  for (let i = 0; i < 26; i++) {
    const [px, py] = [cx + rng.range(-0.8, 0.8) * rx, cy - wall + rng.range(-0.7, 0.8) * ry];
    if (rng.chance(0.5)) stone(ctx, px, py, rng.range(1.2, 3.4), rng);
    else {
      ctx.fillStyle = rng.pick(['#6b5a34', '#7d6a3a', '#54492c']);
      ctx.beginPath();
      ctx.ellipse(px, py, 1.9, 1, rng.range(0, 3), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  outline(ctx, ring(0.86, wall), 0.7);
  // Taza alta, partida, sobre su pedestal.
  const stem = area([[cx - 7, cy - 10], [cx - 4, cy - 34], [cx + 4, cy - 34], [cx + 7, cy - 10]]);
  cover(ctx, stem, STONE);
  fade(ctx, cx - 7, cy - 34, 8, 26, 'rgba(14,11,20,0.6)', 'rgba(14,11,20,0)', 'right');
  outline(ctx, stem, 0.8);
  const bowl = new Path2D();
  bowl.moveTo(cx - 24, cy - 42);
  bowl.quadraticCurveTo(cx - 12, cy - 30, cx, cy - 30);
  bowl.quadraticCurveTo(cx + 12, cy - 30, cx + 24, cy - 42);
  bowl.lineTo(cx + 12, cy - 47);
  bowl.lineTo(cx + 5, cy - 42);
  bowl.lineTo(cx - 6, cy - 48);
  bowl.closePath();
  cover(ctx, bowl, STONE, [3, 3]);
  ctx.save();
  ctx.clip(bowl);
  fade(ctx, cx - 24, cy - 48, 28, 20, 'rgba(14,11,20,0.5)', 'rgba(14,11,20,0)', 'right');
  ctx.restore();
  outline(ctx, bowl, 0.9);
  for (let l = 0; l < 2; l++) for (let k = 0; k < 4 - l; k++) bag(ctx, cx - rx * 0.92 + k * 14 + l * 6, cy + ry * 0.52 + k * 3.4 - l * 5.6 - 6, 15, 7.6, rng, 0.06);
  bullets(ctx, cx + rx * 0.4, cy + ry * 0.5, 30, 7, rng);
}

/** Biblioteca de la loma: tres volúmenes de pizarra oscura, con las ventanas chicas y sueltas. */
export function biblioteca({ ctx, w, h, rng }: Work): void {
  const volume = (x: number, front: number, bw: number, depth: number, tall: number, lean: number): void => {
    const top = soft([[x + lean, front - depth - tall], [x + bw + lean, front - depth - tall + 5], [x + bw, front - tall + 5], [x, front - tall]], [4, 4, 0, 0]);
    cover(ctx, top, { tex: 'concreto', color: '#7c7c7e' }, [x, 3]);
    tint(ctx, top, 'rgba(255,240,212,0.14)');
    outline(ctx, top);
    const face = soft([[x, front - tall], [x + bw, front - tall + 5], [x + bw - 4, front], [x + 5, front]], [0, 0, 4, 4]);
    cover(ctx, face, { tex: 'zinc', color: '#5d5f64', turn: true, size: 1.4 }, [x, 9]);
    ctx.save();
    ctx.clip(face);
    ctx.fillStyle = 'rgba(16,14,20,0.36)';
    ctx.fillRect(x - 5, front - tall - 5, bw + 10, tall + 10);
    for (let y = front - tall + 7; y < front; y += 7) line(ctx, [[x, y], [x + bw, y + 1]], 'rgba(0,0,0,0.34)', 0.7);
    grime(ctx, x, front - tall, bw, tall, rng, 0.8);
    ctx.restore();
    for (let i = 0; i < 20; i++) {
      const [px, py] = [x + rng.range(9, bw - 14), front - rng.range(15, tall - 9)];
      const broken = rng.chance(0.45);
      ctx.fillStyle = broken ? '#0e0c0d' : '#54707c';
      pill(ctx, px, py, rng.range(3, 6), rng.range(4, 8), 0.9);
      if (!broken) {
        ctx.fillStyle = 'rgba(214,230,234,0.4)';
        ctx.fillRect(px + 1, py, 1, 4);
      }
    }
    bullets(ctx, x + bw * 0.5, front - tall * 0.5, bw * 0.5, 8, rng);
    line(ctx, [[x + bw - 1, front - tall + 5], [x + bw - 5, front]], 'rgba(255,242,214,0.36)', 1);
    outline(ctx, face);
  };
  volume(6, h - 74, w * 0.32, 62, 96, 5);
  volume(w * 0.64, h - 70, w * 0.33, 58, 84, -4);
  volume(w * 0.31, h - 2, w * 0.38, 74, 112, 3);
  const cx = w * 0.5;
  gate(ctx, cx - 13, h - 26, 24, 24, '#3a3f42', rng, true);
  sign(ctx, cx - 38, h - 40, 74, 9, 'BIBLIOTECA', '#2b2e31', '#d9d3c2', rng);
  soot(ctx, w * 0.8, h - 128, 22, 40, 0.8);
  searched(ctx, cx + 20, h - 14, 5, rng);
}

/** Muro bajo de un patio de piedra. */
export function trinchera({ ctx, w, h, rng }: Work): void {
  for (let l = 0; l < 3; l++) for (let x = 2 + (l % 2) * 7 + l * 1.4; x < w - 12; x += 16) bag(ctx, x, h - 14 - l * 5.8, Math.min(15.6, w - 3 - x), 8, rng, 0.1 * (2 - l));
}

