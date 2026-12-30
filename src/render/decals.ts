/** Manchas del suelo: sangre, quemaduras y restos. Cada una dura un minuto y se desvanece al final. */
import { clamp } from '../core/math';
import { makeCanvas } from '../core/screen';
import { CHUNK, eachChunk, type View } from './ground';

/** Segundos que dura una mancha desde que cae, y los últimos de ellos en los que se va borrando. */
export const LASTS = 60;
export const FADES = 5;
/** Las que caen dentro de estos segundos (una tanda) se borran juntas, con el reloj de la primera. */
const SPAN = 2;
/** Segundos que abarca cada pliego: varias tandas juntas, para no repintarlas de a una. */
const SHEET = 10;
/** Un pliego con menos manchas que estas no gasta un lienzo: se repintan y ya. */
const FEW = 20;
/** Con cuánta anticipación se empieza a apartar una tanda antes de que se borre. */
const LEAD = 2;
/** Manchas que se repintan por paso mientras se aparta una tanda; si va atrasada, más. Todas de una vez daban un tirón de 0,1 s. */
const PER_STEP = 40;
const IN_A_HURRY = 160;
/** Trozos manchados que se guardan a la vez. Son los que caben en Cuarentena, así que solo se nota en mapas mayores. */
const MAX_STAINED = 96;

type Paint = (ctx: CanvasRenderingContext2D) => void;
type Layer = [canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D];
interface Mark { x: number; y: number; paint: Paint }
/** Lo que cayó en un trozo durante el mismo lapso. El borde va en píxeles del trozo. */
interface Batch { born: number; marks: Mark[]; x0: number; y0: number; x1: number; y1: number }
/** Tandas seguidas de un trozo y, si tienen bastantes manchas, el lienzo donde están juntas. */
interface Sheet { born: number; batches: Batch[]; layer: Layer | null }
/** `whole`: todo lo que se ve completo, en un solo lienzo. `fading`: lo que se está borrando, una capa por tanda. */
interface Chunk { cx: number; cy: number; whole: Layer; sheets: Sheet[]; fading: { batch: Batch; layer: Layer }[] }

/** Un lienzo sin usar ocupa memoria hasta que el navegador decide recogerlo: así la suelta ya. */
const release = (layer: Layer | null): void => {
  if (layer) layer[0].width = layer[0].height = 0;
};

const floorTo = (time: number, span: number): number => Math.floor(time / span) * span;

/**
 * Cada mancha se estampa una sola vez: dibujar cuesta lo mismo con diez bajas que con mil. Cuando a una tanda le toca
 * irse, pasa a su propia capa, que se dibuja cada vez más transparente debajo de las más nuevas.
 */
export class Decals {
  /** El último visto queda al final: cuando no caben más, se limpia el que lleva más tiempo sin verse. */
  private readonly chunks = new Map<string, Chunk>();
  private readonly scale: number;
  private readonly side: number;
  /** Segundos de partida: en pausa no corre. */
  private time = 0;
  /** La tanda que se está apartando. */
  private job: Generator<void, void> | null = null;

  constructor(scale: number) {
    this.scale = Math.min(scale, 1.5);
    this.side = Math.ceil(CHUNK * this.scale);
  }

  /** Cuántos trozos tienen algo. */
  get stained(): number {
    return this.chunks.size;
  }

  update(dt: number): void {
    this.time += dt;
    const due = this.time - LASTS + FADES + LEAD;
    let late = false;
    let next: Chunk | null = null;
    for (const chunk of this.chunks.values()) {
      const { sheets, fading } = chunk;
      while (fading.length > 0 && this.time >= fading[0].batch.born + LASTS) release(fading.shift()!.layer);
      if (sheets.length === 0) {
        if (fading.length === 0) this.drop(chunk);
        continue;
      }
      const { born } = sheets[0].batches[0];
      if (born <= due) next ??= chunk;
      if (born <= due - LEAD / 2) late = true;
    }
    if (!this.job && next) this.job = this.setAside(next);
    for (let i = late ? IN_A_HURRY : PER_STEP; this.job && i > 0; i--) if (this.job.next().done) this.job = null;
  }

  draw(ctx: CanvasRenderingContext2D, view: View): void {
    const s = this.scale;
    eachChunk(view, (cx, cy) => {
      const key = `${cx},${cy}`;
      const chunk = this.chunks.get(key);
      if (!chunk) return;
      for (const { batch, layer: [canvas] } of chunk.fading) {
        ctx.globalAlpha = clamp((batch.born + LASTS - this.time) / FADES, 0, 1);
        ctx.drawImage(canvas, cx * CHUNK + batch.x0 / s, cy * CHUNK + batch.y0 / s, canvas.width / s, canvas.height / s);
      }
      ctx.globalAlpha = 1;
      if (chunk.sheets.length > 0) ctx.drawImage(chunk.whole[0], cx * CHUNK, cy * CHUNK, CHUNK, CHUNK);
      this.chunks.delete(key);
      this.chunks.set(key, chunk);
    });
  }

  /** Estampa algo centrado en (x, y) que cabe en un radio r. `paint` se repite más adelante: siempre debe pintar lo mismo. */
  stamp(x: number, y: number, r: number, paint: Paint): void {
    const { scale: s, side } = this;
    const mark: Mark = { x, y, paint };
    // El lapso es el mismo en todos los trozos: una marca que cae entre dos se borra pareja.
    const born = floorTo(this.time, SPAN);
    const opened = floorTo(this.time, SHEET);
    eachChunk({ x: x - r, y: y - r, w: r * 2, h: r * 2 }, (cx, cy) => {
      const key = `${cx},${cy}`;
      let chunk = this.chunks.get(key);
      if (!chunk) {
        chunk = { cx, cy, whole: makeCanvas(side, side), sheets: [], fading: [] };
        this.chunks.set(key, chunk);
        if (this.chunks.size > MAX_STAINED) this.drop(this.chunks.values().next().value!);
      }
      let sheet = chunk.sheets.at(-1);
      if (sheet?.born !== opened) chunk.sheets.push((sheet = { born: opened, batches: [], layer: null }));
      let batch = sheet.batches.at(-1);
      if (batch?.born !== born) sheet.batches.push((batch = { born, marks: [], x0: side, y0: side, x1: 0, y1: 0 }));
      batch.marks.push(mark);
      const [left, top] = [(x - cx * CHUNK) * s, (y - cy * CHUNK) * s];
      const reach = r * s + 2;
      batch.x0 = Math.min(batch.x0, Math.max(0, Math.floor(left - reach)));
      batch.y0 = Math.min(batch.y0, Math.max(0, Math.floor(top - reach)));
      batch.x1 = Math.max(batch.x1, Math.min(side, Math.ceil(left + reach)));
      batch.y1 = Math.max(batch.y1, Math.min(side, Math.ceil(top + reach)));
      this.print(chunk, chunk.whole[1], mark);
      if (sheet.layer) this.print(chunk, sheet.layer[1], mark);
      else if (sheet.batches.reduce((n, b) => n + b.marks.length, 0) > FEW) {
        sheet.layer = makeCanvas(side, side);
        for (const { marks } of sheet.batches) for (const m of marks) this.print(chunk, sheet.layer[1], m);
      }
    });
  }

  private print({ cx, cy }: Chunk, ctx: CanvasRenderingContext2D, { x, y, paint }: Mark, left = 0, top = 0): void {
    const s = this.scale;
    ctx.setTransform(s, 0, 0, s, (x - cx * CHUNK) * s - left, (y - cy * CHUNK) * s - top);
    ctx.globalAlpha = 1;
    paint(ctx);
  }

  /** Pasa la tanda más vieja a su propia capa y la quita de lo demás. Se detiene después de cada mancha y cambia todo junto al final. */
  private *setAside(chunk: Chunk): Generator<void, void> {
    const { side } = this;
    const [sheet] = chunk.sheets;
    const [batch, ...rest] = sheet.batches;
    const layer = makeCanvas(batch.x1 - batch.x0, batch.y1 - batch.y0);
    for (const mark of batch.marks) {
      this.print(chunk, layer[1], mark, batch.x0, batch.y0);
      yield;
    }
    // Su pliego, sin ella.
    const left = rest.flatMap((b) => b.marks);
    const redone = left.length > FEW ? makeCanvas(side, side) : null;
    if (redone) {
      for (const mark of left) {
        this.print(chunk, redone[1], mark);
        yield;
      }
    }
    if (this.chunks.get(`${chunk.cx},${chunk.cy}`) !== chunk) {
      // Lo limpiaron mientras tanto.
      release(layer);
      release(redone);
      return;
    }
    release(sheet.layer);
    sheet.layer = redone;
    sheet.batches = rest;
    if (rest.length === 0) chunk.sheets.shift();
    batch.marks = [];
    chunk.fading.push({ batch, layer });
    const [, ctx] = chunk.whole;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, side, side);
    for (const { layer: joined, batches } of chunk.sheets) {
      if (!joined) for (const { marks } of batches) for (const mark of marks) this.print(chunk, ctx, mark);
      else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(joined[0], 0, 0);
      }
    }
  }

  private drop({ cx, cy, whole, sheets, fading }: Chunk): void {
    release(whole);
    for (const { layer } of [...sheets, ...fading]) release(layer);
    this.chunks.delete(`${cx},${cy}`);
  }
}
