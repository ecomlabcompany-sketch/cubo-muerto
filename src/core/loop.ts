/** Bucle principal: la simulación avanza a paso fijo de 60 Hz y el dibujo va aparte, interpolado. */
import { DT } from '../config/balance';

/** Más pasos que estos por cuadro significan que el equipo no alcanza: se descarta el atraso. */
const MAX_STEPS = 12;

export class Loop {
  /** Pasos de simulación por segundo real, en proporción a 60 (velocidad del juego). */
  speed = 1;
  private pending = 0;
  private last = 0;
  private running = false;

  constructor(
    private readonly step: () => void,
    private readonly render: (alpha: number, dt: number) => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const frame = (now: number): void => {
      if (!this.running) return;
      requestAnimationFrame(frame);
      const dt = Math.min(0.25, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.advance(dt);
    };
    requestAnimationFrame(frame);
  }

  /** Avanza el tiempo real indicado y dibuja una vez. */
  advance(dt: number): void {
    this.pending += dt * this.speed;
    let steps = 0;
    while (this.pending >= DT && steps < MAX_STEPS) {
      this.step();
      this.pending -= DT;
      steps++;
    }
    if (steps === MAX_STEPS) this.pending = 0;
    this.render(Math.min(1, this.pending / DT), dt);
  }
}
