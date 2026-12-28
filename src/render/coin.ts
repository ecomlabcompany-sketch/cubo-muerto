/** La moneda de oro del marcador y de las cajas, y cómo se escriben las cantidades. */
import { INK } from '../config/palette';
import { TAU } from '../core/math';

/** Ocho lados, como las letras de bloque, con un cubo grabado. */
export function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const side = (size: number, color: string, dy = 0): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) ctx.lineTo(x + Math.cos(((i + 0.5) / 8) * TAU) * size, y + dy + Math.sin(((i + 0.5) / 8) * TAU) * size);
    ctx.closePath();
    ctx.fill();
  };
  side(r, INK);
  side(r * 0.8, '#c98812');
  side(r * 0.76, '#ffcf3f', -r * 0.06);
  side(r * 0.52, '#d9981c', -r * 0.06);
  side(r * 0.46, '#ffe07a', -r * 0.02);
  const k = r * 0.2;
  ctx.fillStyle = '#9a6410';
  ctx.fillRect(x - k, y - r * 0.02 - k, k * 2, k * 2);
}

/** 1250 se escribe 1.250. */
export const grouped = (n: number): string => String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, '.');
