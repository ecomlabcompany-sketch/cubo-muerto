/**
 * Talleres: dibujan en otros hilos lo que las ciudades van a necesitar y las posturas de enemigos y equipos, para que la partida nunca
 * se detenga a pintar. Cada hilo corre este mismo programa (ver main.ts), así que sus dibujos son idénticos a los que se harían
 * aquí, menos en una cosa: fuera de la página, el navegador no suaviza el borde de los recortes (`clip`). Por eso las piezas de una
 * ciudad de cartón que los usan se devuelven sin pintar, y las hace la página. Si el navegador no permite otros hilos, `open` es falso
 * y cada quien dibuja lo suyo, como en los demás mapas.
 */
import { THEMES } from '../config/palette';
import { clamp } from '../core/math';
import { makeCanvas, type Sprite } from '../core/screen';
import type { CarKind, GameMap } from '../world/map';
import { mapNamed, nameOf } from '../world/maps';
import { portrait, type Pose } from './bozal';
import type { Wear } from './city/vehicles';
import { CHUNK, Ground } from './ground';
import { MiniMap } from './minimap';
import { MapPreview } from './preview';
import { type AnyPose, paintPose } from './poses';
import { Props } from './props';
import { shareTexture, takeTexture, TEXTURES, type TextureId } from './villa/textures';
import { type Drawing, splitWalls, WallArt, type WallPiece } from './walls';

export type Job =
  /** Trozo de suelo. `pack`: también comprimido, para guardarlo; `bare`: solo así, porque aún no se va a ver. */
  | { what: 'chunk'; cx: number; cy: number; pack?: boolean; bare?: boolean }
  /** Construcción: su lugar en la lista de `splitWalls`, que sale igual en todos los hilos. */
  | { what: 'wall'; index: number }
  | { what: 'car'; kind: CarKind; look: number; wear: Wear; dir: number }
  | { what: 'preview'; w: number; h: number }
  | { what: 'convict'; pose: Pose }
  /** Varias posturas de una vez. Se entregan en el mismo orden. */
  | { what: 'poses'; list: readonly AnyPose[] };

/** `map` va vacío en lo que es igual en todos los mapas. */
interface Order { id: number; map: string; scale: number; job: Job }
/** Un dibujo de viaje: el lienzo se entrega sin copiarlo. */
interface Parcel { key: string; sprite: Omit<Sprite, 'image'>; image: ImageBitmap }
interface Reply { id: number; list: Parcel[]; done: boolean; packed?: Blob }
/** Material que calculó un hilo, para los demás. */
interface Material { texture: TextureId; pixels: Uint8ClampedArray<ArrayBuffer> }
/** Encargo de un material. */
interface Share { mix: TextureId }
/** Ya nadie mira estas vistas previas: se dejan a medias. */
interface Drop { drop: readonly number[] }

/** Encargos que tiene cada hilo a la vez: el que dibuja y uno más. Con tan pocos, lo más cercano siempre va primero. */
const QUEUE = 2;
/** Cómo se comprime el suelo: cada trozo ocupa la décima parte y se abre en unos milisegundos. A esta calidad no se distingue del original. */
const PACKED = { type: 'image/jpeg', quality: 0.96 } as const;
/** Los materiales que más tardan. Se empieza por ellos, para que todos los hilos terminen casi a la vez. */
const SLOW: readonly TextureId[] = ['piedra', 'adoquin', 'escombro'];

// ───────────────────────────── Hilo de la partida ─────────────────────────────

interface Hand {
  worker: Worker;
  /** Encargos de la partida que tiene en curso. */
  load: number;
  /** Vistas previas que está dibujando. Con otro hilo libre, no recibe nada más. */
  previews: number;
}

class Workshop {
  /** null: nadie lo ha pedido todavía. Vacío: no se pudo abrir. */
  private hands: Hand[] | null = null;
  private readonly waiting = new Map<number, (list: Drawing[], done: boolean, packed?: Blob) => void>();
  private last = 0;
  /**
   * Materiales de la ciudad realista que faltan por calcular. Hasta tenerlos todos no se reparte ningún dibujo de ella: cada hilo los
   * calcularía por su cuenta.
   */
  private readonly missing: Set<TextureId>;
  /** Los que nadie ha empezado. null: todavía no se han pedido. */
  private unmixed: TextureId[] | null = null;
  /** Encargos que llegaron antes. */
  private held: (() => void)[] = [];
  /** Vistas previas sin terminar. */
  private readonly showing = new Set<number>();

  /** `most`: cuántos hilos abre, como mucho. `textures`: los materiales que calculan entre todos cuando hagan falta. */
  constructor(private readonly most: number, textures: readonly TextureId[]) {
    this.missing = new Set(textures);
  }

  /** ¿Se puede contar con él? La primera vez que se pregunta, abre. */
  get open(): boolean {
    this.warmUp();
    return this.hands!.length > 0;
  }

  /** Abre de una vez. */
  warmUp(): void {
    this.hands ??= this.start();
  }

  /** Calcula los materiales de la ciudad realista, para que estén listos cuando hagan falta. */
  gather(): void {
    if (this.unmixed || !this.open) return;
    this.unmixed = [...this.missing].sort((a, b) => Number(SLOW.includes(b)) - Number(SLOW.includes(a)));
    for (const hand of this.hands!) this.mix(hand);
  }

  /** Cada hilo calcula un material y, al terminar, recibe otro. */
  private mix({ worker }: Hand): void {
    const texture = this.unmixed?.shift();
    if (texture) worker.postMessage({ mix: texture } satisfies Share);
  }

  /**
   * ¿Cabe otro encargo? Lo urgente ocupa todos los hilos. Lo demás, uno: con todos a la vez, a la partida le falta procesador.
   * `real`: es de la ciudad realista, que antes necesita sus materiales.
   */
  hasRoom(urgent: boolean, real = false): boolean {
    if (real && this.missing.size > 0) {
      this.gather();
      return false;
    }
    const hands = this.hands ?? [];
    const free = hands.filter((h) => h.previews === 0).length;
    return hands.reduce((sum, h) => sum + h.load, 0) < (urgent ? Math.max(1, free) * QUEUE : 1);
  }

  /** Cuánto lleva preparado, de 0 a 1. */
  get ready(): number {
    return 1 - this.missing.size / TEXTURES.length;
  }

  /** Encarga un dibujo al hilo más libre. `take` lo recibe terminado; una vista previa llega varias veces, cada vez más completa. */
  order(map: GameMap | null, scale: number, job: Job, take: (list: Drawing[], packed?: Blob) => void): void {
    if (!this.open) return;
    if (map?.real && this.missing.size > 0) {
      this.gather();
      this.held.push(() => this.order(map, scale, job, take));
      return;
    }
    const id = ++this.last;
    const hand = this.hands!.reduce((a, b) => (b.load + b.previews * QUEUE < a.load + a.previews * QUEUE ? b : a));
    const kind = job.what === 'preview' ? 'previews' : 'load';
    hand[kind]++;
    if (kind === 'previews') this.showing.add(id);
    this.waiting.set(id, (list, done, packed) => {
      if (done) {
        this.waiting.delete(id);
        this.showing.delete(id);
        hand[kind]--;
      }
      take(list, packed);
    });
    hand.worker.postMessage({ id, map: map ? nameOf(map) : '', scale, job } satisfies Order);
  }

  /** Deja a medias las vistas previas: nadie las va a ver, y ocupan un hilo entero. */
  dropPreviews(): void {
    this.held = []; // solo una vista previa se pide sin mirar antes si están los materiales
    const drop = [...this.showing];
    this.showing.clear();
    for (const id of drop) this.waiting.delete(id);
    for (const hand of drop.length > 0 ? this.hands! : []) {
      hand.previews = 0;
      hand.worker.postMessage({ drop } satisfies Drop);
    }
  }

  private start(): Hand[] {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return [];
    // Quedan libres los núcleos que ocupan la partida y el navegador.
    const count = clamp(Math.floor((navigator.hardwareConcurrency || 4) / 2) - 1, 1, this.most);
    try {
      const page = document.querySelector<HTMLScriptElement>('script[type="module"]:not([src*="@vite"])')!;
      // En desarrollo, el programa está en archivos aparte. En el juego compilado va escrito dentro de la página, y se envuelve
      // en una función: con el archivo abierto a doble clic, el navegador no acepta módulos en otro hilo.
      const url = page.src
        ? new URL('render/bench.ts', page.src).href
        : URL.createObjectURL(new Blob(['(() => { "use strict";\n', page.textContent!, '\n})();'], { type: 'text/javascript' }));
      return Array.from({ length: count }, (): Hand => {
        const worker = new Worker(url, { type: page.src ? 'module' : 'classic' });
        const hand: Hand = { worker, load: 0, previews: 0 };
        worker.onmessage = ({ data }: MessageEvent<Reply | Material>) => {
          if ('texture' in data) this.receive(data, hand);
          else this.waiting.get(data.id)?.(data.list.map(unpack), data.done, data.packed);
        };
        // Con uno que falle, se cierran todos y la partida vuelve a dibujar por su cuenta.
        worker.onerror = () => this.close();
        return hand;
      });
    } catch {
      return [];
    }
  }

  /** Un material listo pasa a los demás hilos, y quien lo hizo sigue con otro. */
  private receive(material: Material, from: Hand): void {
    for (const hand of this.hands ?? []) if (hand !== from) hand.worker.postMessage(material);
    this.missing.delete(material.texture);
    this.mix(from);
    if (this.missing.size > 0) return;
    const { held } = this;
    this.held = [];
    for (const go of held) go();
  }

  private close(): void {
    for (const { worker } of this.hands ?? []) worker.terminate();
    this.hands = [];
    this.waiting.clear();
    this.showing.clear();
    this.held = [];
  }
}

/** Hasta este tamaño, en píxeles, un dibujo recibido se usa tal como llega: pasarlo a un lienzo cuesta más que volver a pintarlo. */
const SMALL = 200_000;

/** Un dibujo recibido. Los grandes pasan a un lienzo corriente, como los que se hacen aquí: si no, ocuparían el doble de memoria. */
function unpack({ key, sprite, image }: Parcel): Drawing {
  if (image.width * image.height <= SMALL) return { key, sprite: { ...sprite, image } };
  const [canvas, ctx] = makeCanvas(image.width, image.height);
  ctx.drawImage(image, 0, 0);
  image.close();
  return { key, sprite: { ...sprite, image: canvas } };
}

/** El de las ciudades y las figuras. */
export const workshop = new Workshop(3, TEXTURES);
/** El del preso gigante: un solo hilo le alcanza hasta para cinco a la vez. */
export const easel = new Workshop(1, []);

/** Vista previa hecha en el taller. Empieza como el plano del minimapa y se va pintando encima, sin trabar el menú. */
export class DistantPreview {
  canvas: HTMLCanvasElement;
  private backup: MapPreview | null = null;

  constructor(private readonly map: GameMap, private readonly maxW: number, private readonly maxH: number) {
    const { plan } = new MiniMap(map);
    this.canvas = plan;
    workshop.order(map, 1, { what: 'preview', w: maxW, h: maxH }, ([{ sprite: { image } }]) => {
      const [canvas, ctx] = makeCanvas(image.width, image.height);
      ctx.drawImage(plan, 0, 0, image.width, image.height);
      ctx.drawImage(image, 0, 0);
      this.canvas = canvas;
    });
  }

  /** Solo trabaja aquí si el taller se cerró a mitad de camino. */
  advance(budget: number): void {
    if (workshop.open) return;
    this.backup ??= new MapPreview(this.map, this.maxW, this.maxH);
    this.backup.advance(budget);
    this.canvas = this.backup.canvas;
  }
}

// ───────────────────────────── Los otros hilos ─────────────────────────────

/** Mesa de trabajo de un mapa a una escala: las mismas herramientas que usa la partida. */
class Bench {
  private readonly pieces: readonly WallPiece[];
  private readonly ground: Ground;
  private readonly walls: WallArt;
  private readonly props: Props;

  constructor(readonly map: GameMap, readonly scale: number) {
    this.pieces = splitWalls(map);
    this.ground = new Ground(map, this.pieces, scale);
    this.walls = new WallArt(THEMES[map.theme], Math.min(scale, 3), map.real);
    this.props = new Props(Math.min(scale, 3));
  }

  make(job: Exclude<Job, { what: 'preview' | 'convict' | 'poses' }>): Drawing[] {
    switch (job.what) {
      case 'chunk': return [{ key: '', sprite: { image: this.ground.render(job.cx, job.cy), w: CHUNK, h: CHUNK, ax: 0, ay: 0 } }];
      case 'wall': return this.walls.make(this.pieces[job.index]);
      case 'car': return this.props.makeCar(job.kind, job.look, job.wear, job.dir);
    }
  }
}

/** ¿El dibujo que se está haciendo usó algún recorte? */
let cut = false;
function watchCuts(): void {
  const { prototype } = OffscreenCanvasRenderingContext2D;
  const real = prototype.clip as (...shape: unknown[]) => void;
  prototype.clip = function clip(this: OffscreenCanvasRenderingContext2D, ...shape: unknown[]): void {
    cut = true;
    real.apply(this, shape);
  };
}

/** Atiende los encargos. Lo llama main.ts cuando corre sin página. */
export function serve(): void {
  watchCuts();
  const post = self.postMessage.bind(self) as unknown as (reply: Reply, transfer: Transferable[]) => void;
  const pause = (ms: number): Promise<void> => new Promise((done) => { setTimeout(done, ms); });
  let bench: Bench | null = null;
  /** Vistas previas sin terminar: avanza solo la última que se pidió. */
  const showing: number[] = [];

  const send = (id: number, list: Parcel[], done: boolean, packed?: Blob): void => post({ id, list, done, packed }, list.map((p) => p.image));
  const pack = ({ key, sprite: { image, ...sprite } }: Drawing): Parcel => {
    const canvas = image as unknown as OffscreenCanvas;
    const parcel = { key, sprite, image: canvas.transferToImageBitmap() };
    canvas.width = 0; // el dibujo ya va de viaje: sin esto, el lienzo vacío sigue ocupando lo mismo un buen rato
    return parcel;
  };

  const show = async (id: number, map: GameMap, w: number, h: number): Promise<void> => {
    showing.push(id);
    const preview = new MapPreview(map, w, h);
    for (let shown = 0; !preview.done;) {
      const resting = showing.at(-1) !== id;
      await pause(resting ? 100 : 0); // aquí entran los demás encargos
      if (!showing.includes(id)) return;
      if (resting) continue;
      preview.advance(24);
      if (!preview.done && performance.now() - shown < 220) continue;
      // Este lienzo se sigue dibujando: viaja una copia.
      send(id, [{ key: '', sprite: { w: 0, h: 0, ax: 0, ay: 0 }, image: await createImageBitmap(preview.canvas) }], preview.done);
      shown = performance.now();
    }
    showing.splice(showing.indexOf(id), 1);
  };

  const share = (texture: TextureId): void => {
    const pixels = shareTexture(texture);
    self.postMessage({ texture, pixels } satisfies Material, { transfer: [pixels.buffer] });
  };

  self.onmessage = ({ data }: MessageEvent<Order | Material | Share | Drop>) => {
    if ('mix' in data) {
      share(data.mix);
      return;
    }
    if ('texture' in data) {
      takeTexture(data.texture, data.pixels);
      return;
    }
    if ('drop' in data) {
      for (const id of data.drop) if (showing.includes(id)) showing.splice(showing.indexOf(id), 1);
      return;
    }
    const { id, map: name, scale, job } = data;
    if (job.what === 'convict') {
      send(id, [pack({ key: '', sprite: portrait(job.pose, scale).finish() })], true);
      return;
    }
    if (job.what === 'poses') {
      send(id, job.list.map((p) => pack({ key: '', sprite: paintPose(p, scale) })), true);
      return;
    }
    const map = mapNamed(name);
    if (job.what === 'preview') {
      void show(id, map, job.w, job.h);
      return;
    }
    if (bench?.map !== map || bench.scale !== scale) bench = new Bench(map, scale);
    cut = false;
    const list = bench.make(job);
    if (job.what === 'chunk' && job.pack) {
      const canvas = list[0].sprite.image as unknown as OffscreenCanvas;
      void canvas.convertToBlob(PACKED).then((packed) => {
        const parcels = list.map(pack);
        if (job.bare) parcels.pop()!.image.close();
        send(id, parcels, true, packed);
      });
      return;
    }
    // Las ciudades realistas siempre se pintan en los talleres: así es como se ven.
    send(id, cut && !map.real ? [] : list.map(pack), true);
  };
}
