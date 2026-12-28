/** Rejilla espacial: encuentra enemigos cercanos sin compararlos todos contra todos. */
import { CELL } from '../config/balance';
import type { Pool } from '../core/pool';
import type { Enemy } from '../entities/entities';

export class Spatial {
  /** Resultado de la última búsqueda. */
  readonly found: Enemy[] = [];
  private readonly cols: number;
  private readonly rows: number;
  private readonly heads: Int32Array;
  private readonly links: Int32Array;
  private readonly slots: (Enemy | null)[];

  constructor(cols: number, rows: number, capacity: number) {
    // Una franja extra alrededor para quienes aún están fuera del mapa.
    this.cols = cols + 4;
    this.rows = rows + 4;
    this.heads = new Int32Array(this.cols * this.rows).fill(-1);
    this.links = new Int32Array(capacity).fill(-1);
    this.slots = new Array<Enemy | null>(capacity).fill(null);
  }

  private column(x: number): number {
    return Math.max(0, Math.min(this.cols - 1, Math.floor(x / CELL) + 2));
  }

  private row(y: number): number {
    return Math.max(0, Math.min(this.rows - 1, Math.floor(y / CELL) + 2));
  }

  build(enemies: Pool<Enemy>): void {
    this.heads.fill(-1);
    for (let i = 0; i < enemies.count; i++) {
      const e = enemies.items[i];
      const cell = this.row(e.y) * this.cols + this.column(e.x);
      this.slots[i] = e;
      this.links[i] = this.heads[cell];
      this.heads[cell] = i;
    }
  }

  /** Deja en `found` los enemigos vivos cuyo centro está a menos de r y devuelve cuántos son. */
  query(x: number, y: number, r: number): number {
    let n = 0;
    const x0 = this.column(x - r);
    const x1 = this.column(x + r);
    const y0 = this.row(y - r);
    const y1 = this.row(y + r);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (let i = this.heads[cy * this.cols + cx]; i >= 0; i = this.links[i]) {
          const e = this.slots[i]!;
          if (e.dead) continue;
          const dx = e.x - x;
          const dy = e.y - y;
          if (dx * dx + dy * dy < r * r) this.found[n++] = e;
        }
      }
    }
    return n;
  }
}
