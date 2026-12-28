/** Hospital de barrio popular: dos alas de concreto, la torre con la cruz y la entrada de urgencias desbordada. */
import { mix } from '../color';
import { blockText } from '../font';
import { NORMAL_RISE, type Work } from './work';
import { flatRoof, officeFace, SHOP, STORY, sunny } from './commerce';
import { bag } from './army';
import { scrawl } from './murals';
import {
  area, blood, box, bullets, cover, fade, fracture, gate, grime, line, type Matter, nip, outline, pane, shutter, sign, slab, soft, soot, tint, under,
} from './masonry';
import { fillOf } from './textures';

export function hospital({ ctx, w, h, o, rng }: Work): void {
  const floors = 5;
  const tall = SHOP + floors * STORY + 8;
  const back = tall - NORMAL_RISE;
  const base = h - 1;
  const top = base - tall;
  const depth = base - back;
  const wall: Matter = { tex: 'concreto', color: '#f0ece0' };
  const color = sunny('verde', 0.12);
  // Techos: dos alas y el cuerpo central, más alto.
  const [cx, cw] = [w * 0.4, w * 0.2];
  flatRoof(ctx, 1, top - depth, cx, depth, rng, { kind: 'oficina', floor: { tex: 'losa', color: '#efe9da' }, wall });
  flatRoof(ctx, cx + cw, top - depth, w - 1 - cx - cw, depth, rng, { kind: 'vidrio', floor: { tex: 'losa', color: '#efe9da' }, wall });
  const up = 20;
  const mid = box(cx, top - depth - 2, cw, depth - up + 2);
  tint(ctx, area([[cx, top - depth + 6], [cx - 26, top - depth + 28], [cx - 26, top - 2], [cx, top - 2]]), 'rgba(14,18,42,0.42)');
  cover(ctx, mid, { tex: 'losa', color: '#f4eee0' }, [40, 9]);
  ctx.save();
  ctx.clip(mid);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = fillOf(ctx, 'manchas', [30, 90], 1.3);
  ctx.fillRect(cx, top - depth, cw, depth);
  ctx.restore();
  // Cruz pintada para que la vean desde el aire, y el mensaje que le agregaron.
  const [px, py] = [cx + cw / 2, top - depth * 0.6];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(px, py, 58, 50, 0, 0, 7);
  ctx.fillStyle = mix(color, '#2f5a40', 0.4);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#f2ecdc';
  ctx.beginPath();
  ctx.roundRect(px - 12, py - 36, 24, 72, 4);
  ctx.roundRect(px - 38, py - 11, 76, 22, 4);
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = fillOf(ctx, 'escamas', [80, 20], 0.9);
  ctx.fillRect(px - 60, py - 52, 120, 104);
  ctx.restore();
  ctx.globalAlpha = 0.86;
  blockText(ctx, 'NO HAY CAMAS', px, py + 84, 17, { align: 'center', color: '#a8322a', maxWidth: cw - 24 });
  ctx.globalAlpha = 1;
  for (const [k, kw] of [[cx, 6], [cx + cw - 6, 6]] as const) { cover(ctx, box(k, top - depth - 2, kw, depth - up + 2), wall, [k, 1]); outline(ctx, box(k, top - depth - 2, kw, depth - up + 2), 0.6); }
  cover(ctx, box(cx, top - depth - 2, cw, 6), wall, [3, 3]);
  fade(ctx, cx + 6, top - depth + 4, cw - 12, 8, 'rgba(14,18,42,0.5)', 'rgba(14,18,42,0)');
  outline(ctx, mid);

  // Alas.
  const wing = (x: number, ww: number): void => {
    officeFace(ctx, { x, y: top, w: ww, tall, base, floors, color, o, rng });
    grime(ctx, x, top, ww, tall - SHOP, rng, 0.8);
    const low = box(x, base - SHOP + 2, ww, SHOP - 2);
    cover(ctx, low, wall, [x, 9]);
    tint(ctx, low, 'rgba(18,16,40,0.2)');
    outline(ctx, low, 0.6);
  };
  wing(1, cx - 1);
  wing(cx + cw, w - 1 - cx - cw);
  // Primer piso del ala izquierda: ventanas con reja y la farmacia.
  for (let x = 14; x < cx - 90; x += 34) pane(ctx, x, base - 21, 24, 13, rng, { bars: '#3a3735', frame: '#b8b6aa' });
  sign(ctx, cx - 84, base - SHOP + 1, 70, 10, 'FARMACIA', '#3f7f58', '#f4ecd6', rng, 0, 0.4);
  shutter(ctx, cx - 80, base - 17, 62, 17, '#8f9b92', rng, 0.55);

  // Cuerpo central: escaleras de vidrio, la cruz y el nombre.
  const face = box(cx, top - up, cw, tall + up);
  cover(ctx, face, { tex: 'revoque', color: '#e9e4d4' }, [12, 44]);
  tint(ctx, face, 'rgba(18,16,40,0.08)');
  const glass = box(cx + cw * 0.12, top + 32, cw * 0.76, tall - SHOP - 38);
  tint(ctx, glass, '#3a5a68');
  const [cols, rows] = [9, 6];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const [gx, gy, gw, gh] = [cx + cw * 0.12 + (i * cw * 0.76) / cols, top + 32 + (j * (tall - SHOP - 38)) / rows, (cw * 0.76) / cols, (tall - SHOP - 38) / rows];
    const roll = rng.next();
    ctx.fillStyle = roll < 0.26 ? '#12161a' : roll < 0.6 ? '#7fa9b8' : '#5b8798';
    const sheet = slab(gx + 0.8, gy + 0.8, gw - 1.6, gh - 1.6, 1.5);
    ctx.fill(sheet);
    if (roll > 0.5) fade(ctx, gx + 0.8, gy + 0.8, gw - 1.6, gh - 1.6, 'rgba(236,248,250,0.4)', 'rgba(236,248,250,0)', 'down', sheet);
  }
  soot(ctx, cx + cw * 0.72, top + 52, 44, 60, 0.85);
  outline(ctx, glass, 0.9);
  const [qx, qy] = [cx + cw / 2, top + 6];
  ctx.fillStyle = 'rgba(18,16,40,0.4)';
  const plus = (x: number, y: number): void => {
    ctx.beginPath();
    ctx.roundRect(x, y, 12, 34, 2.4);
    ctx.roundRect(x - 12, y + 12, 36, 12, 2.4);
    ctx.fill();
  };
  plus(qx - 6.6, qy - 17);
  ctx.fillStyle = '#c23a30';
  plus(qx - 5.5, qy - 19);
  sign(ctx, qx - 92, base - SHOP - 6, 184, 17, o.letrero ?? 'HOSPITAL', '#2f6a4a', '#f4ecd6', rng, 0, 0.16);
  gate(ctx, qx - 26, base - 24, 24, 24, '#7f98a0', rng, true);
  gate(ctx, qx + 2, base - 24, 24, 24, '#7f98a0', rng);
  for (let l = 0; l < 3; l++) for (const s of [-1, 1]) for (let k = 0; k < 3 - l; k++) bag(ctx, qx + s * (42 + k * 14 + l * 5) - (s < 0 ? 14 : 0), base - 8 - l * 5.6, 14.4, 7.4, rng, 0.06);
  grime(ctx, cx, top - up, cw, tall + up, rng, 0.8);
  line(ctx, [[cx + cw - 0.8, top - up], [cx + cw - 0.8, base]], 'rgba(255,242,214,0.34)', 1);
  outline(ctx, face);

  // Urgencias: marquesina roja sobre columnas, puertas reventadas y el rastro.
  const [ux, uw] = [w * 0.68, 210];
  tint(ctx, box(ux, base - 27, uw, 27), '#15110f');
  for (let k = ux + 6; k < ux + uw - 20; k += 26) pane(ctx, k, base - 25, 24, 21, rng, { state: rng.chance(0.8) ? 'rota' : 'tablas', frame: '#a8aaa2', sill: false });
  blood(ctx, ux + uw * 0.52, base - 4, 11, rng);
  for (let k = 0; k <= 3; k++) { const q = box(ux - 6 + (k * (uw + 4)) / 3, base - 30, 7, 30); cover(ctx, q, wall, [k, k]); outline(ctx, q, 0.7); }
  const hood = slab(ux - 12, base - 43, uw + 24, 15, 3);
  under(ctx, ux - 12, base - 28, uw + 24, 11, 0.7);
  cover(ctx, hood, { tex: 'revoque', color: '#c23a30' }, [8, 8]);
  tint(ctx, slab(ux - 12, base - 43, uw + 24, 3, [3, 3, 0, 0]), 'rgba(255,244,218,0.34)');
  blockText(ctx, 'URGENCIAS', ux + uw / 2, base - 31.8, 10, { align: 'center', color: '#f8efd8' });
  ctx.save();
  ctx.clip(hood);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = fillOf(ctx, 'escamas', [9, 9], 0.6);
  ctx.fillRect(ux - 12, base - 43, uw + 24, 15);
  ctx.restore();
  outline(ctx, hood, 0.9);
  pane(ctx, w * 0.62, base - 21, 26, 13, rng, { bars: '#3a3735', frame: '#b8b6aa' });
  scrawl(ctx, w * 0.952, base - 9, 9, rng, 'VÁYANSE', '#a8322a');

  // Sábanas pidiendo ayuda y las marcas del combate.
  for (const [u, text] of [[0.14, 'AYUDA'], [0.82, 'NIÑOS AQUÍ']] as const) {
    const [sx, sy] = [w * u, top + STORY * 2 + 4];
    const p = soft([[sx, sy], [sx + 62, sy + 1], [sx + 60, sy + 19], [sx + 30, sy + 17], [sx + 1, sy + 20]], 2.4);
    cover(ctx, p, { tex: 'lona', color: '#e6dfcc' }, [sx, sy]);
    blockText(ctx, text, sx + 31, sy + 13.6, 9, { align: 'center', color: '#a8322a', maxWidth: 54 });
    outline(ctx, p, 0.7);
  }
  for (let i = 0; i < 8; i++) bullets(ctx, w * rng.range(0.04, 0.96), top + tall * rng.range(0.2, 0.9), rng.range(24, 60), 9, rng);
  fracture(ctx, w * 0.3, top + 8, 70, rng);
  fracture(ctx, w * 0.75, top + 8, 60, rng);
  outline(ctx, box(1, top, w - 2, tall));
  nip(ctx, 1, top - depth, w - 2, depth + tall);
}
