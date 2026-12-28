/**
 * Lienzo a ventana completa, sin bandas negras y nítido en cualquier densidad. La caja de 640×480 cabe siempre entera y
 * centrada: ahí viven los menús. Lo que sobra a los lados (o arriba y abajo, si la ventana es alta) también se dibuja.
 */
export const VIEW_W = 640;
export const VIEW_H = 480;
/**
 * Tope de resolución interna, en píxeles por unidad. Con 3 son 1440 de alto: en pantallas 4K el navegador amplía el
 * resto, la imagen sigue nítida y la horda completa se mantiene fluida.
 */
const MAX_SCALE = 3;
/** Tope de píxeles del lienzo. Solo baja la resolución en ventanas todavía más anchas que las de un navegador maximizado. */
const MAX_PIXELS = 4_700_000;

export interface Layout {
  /** Tamaño del lienzo, en píxeles. */
  pixelW: number;
  pixelH: number;
  /** Píxeles del lienzo por unidad lógica. */
  scale: number;
  /** Lo que cabe en la ventana, en unidades lógicas: 640×480 o más. */
  w: number;
  h: number;
}

/** Reparte una ventana, en píxeles de CSS, con cierta densidad de pantalla. */
export function layoutFor(windowW: number, windowH: number, density: number): Layout {
  const css = Math.max(0.2, Math.min(windowW / VIEW_W, windowH / VIEW_H));
  const full = Math.max(160, Math.round((VIEW_W * css * density) / 4) * 4) / VIEW_W;
  const scale = Math.min(full, MAX_SCALE, Math.sqrt(MAX_PIXELS / ((windowW / css) * (windowH / css))));
  const pixelW = Math.max(1, Math.round((windowW * density * scale) / full));
  const pixelH = Math.max(1, Math.round((windowH * density * scale) / full));
  return { pixelW, pixelH, scale, w: pixelW / scale, h: pixelH / scale };
}

export class Screen {
  readonly ctx: CanvasRenderingContext2D;
  /** Píxeles físicos por unidad lógica. */
  scale = 1;
  /** Tamaño de toda la pantalla, en unidades lógicas. */
  w = VIEW_W;
  h = VIEW_H;

  /** Cambia cuando cambia la escala: los dibujos en caché deben rehacerse. */
  epoch = 0;
  private signature = '';

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Este navegador no admite Canvas 2D');
    this.ctx = ctx;
    this.fit();
  }

  /** Esquina de la caja de los menús dentro de la pantalla. */
  get left(): number { return (this.w - VIEW_W) / 2; }
  get top(): number { return (this.h - VIEW_H) / 2; }

  /** Ajusta el tamaño si cambió la ventana o la densidad de la pantalla. */
  fit(): void {
    const dpr = window.devicePixelRatio || 1;
    const signature = `${window.innerWidth}x${window.innerHeight}@${dpr}`;
    if (signature === this.signature) return;
    this.signature = signature;
    // Con pantallas a 125 %, 150 % o 300 % la ventana mide decimales que innerWidth redondea. El marco dice la medida
    // exacta, y el lienzo lo llena por CSS: nunca asoma una línea negra en la orilla.
    const frame = this.canvas.parentElement!.getBoundingClientRect();
    const { pixelW, pixelH, scale, w, h } = layoutFor(frame.width, frame.height, dpr);
    this.canvas.width = pixelW;
    this.canvas.height = pixelH;
    this.scale = scale;
    this.w = w;
    this.h = h;
    this.epoch++;
  }

  /** Prepara el lienzo para dibujar en coordenadas lógicas, desde la esquina de la pantalla. */
  reset(): void {
    const { ctx, scale } = this;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = true;
  }

  /** Lo mismo, desde la esquina de la caja de los menús. */
  resetToBox(): void {
    this.reset();
    this.ctx.translate(this.left, this.top);
  }

  /** Punto de la pantalla, en unidades lógicas. */
  toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * this.w, y: ((clientY - r.top) / r.height) * this.h };
  }
}

export interface Sprite {
  /** Un lienzo pintado aquí o el dibujo que entregó otro hilo. */
  image: HTMLCanvasElement | ImageBitmap;
  /** Tamaño en unidades lógicas. */
  w: number;
  h: number;
  /** Punto de apoyo dentro del dibujo, en unidades lógicas. */
  ax: number;
  ay: number;
}

let byProcessor = false;
/** Los lienzos que se hagan durante ese trabajo los pinta el procesador: con cientos seguidos, la tarjeta gráfica se ahoga. */
export function sparingGraphics<T>(work: () => T): T {
  byProcessor = true;
  try {
    return work();
  } finally {
    byProcessor = false;
  }
}

export function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const [w, h] = [Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height))];
  if (typeof document === 'undefined') {
    // El hilo que dibuja la ciudad no tiene página: allá son lienzos sueltos, que se usan igual. Dibuja con el procesador
    // (es lo que pide `willReadFrequently`) para no quitarle la tarjeta gráfica a la partida.
    const loose = new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement;
    return [loose, loose.getContext('2d', { willReadFrequently: true })!];
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d', byProcessor ? { willReadFrequently: true } : undefined)!];
}

/** Dibuja una vez en un lienzo aparte. El origen de coordenadas queda en el punto de apoyo. */
export function makeSprite(
  w: number, h: number, ax: number, ay: number, scale: number, draw: (ctx: CanvasRenderingContext2D) => void,
): Sprite {
  const [image, ctx] = makeCanvas(w * scale, h * scale);
  ctx.setTransform(scale, 0, 0, scale, ax * scale, ay * scale);
  draw(ctx);
  return { image, w: image.width / scale, h: image.height / scale, ax, ay };
}
