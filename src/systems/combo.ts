/** Multiplicador: sube con cada baja y se escapa si dejas de matar. */
import { COMBO } from '../config/balance';

/** Segundos que dura un nivel del multiplicador. Cuanto más alto, menos dura. */
export function levelDuration(multiplier: number): number {
  return Math.max(COMBO.minDuration, COMBO.baseDuration / (1 + COMBO.slope * (multiplier - 1)));
}

export class Combo {
  multiplier: number;
  /** Mayor multiplicador de la partida. */
  best: number;
  /** Segundos que le quedan al nivel actual. */
  remaining: number;
  private grace = COMBO.startGrace;

  constructor(start = 1) {
    this.multiplier = start;
    this.best = start;
    this.remaining = levelDuration(start);
  }

  /** Parte del medidor que queda, de 0 a 1. */
  get fraction(): number {
    return this.multiplier <= 1 && this.remaining <= 0 ? 0 : Math.min(1, this.remaining / levelDuration(this.multiplier));
  }

  /** Registra una baja y devuelve sus puntos: cuenta el multiplicador vigente ANTES de subir. */
  kill(basePoints: number): number {
    const points = basePoints * this.multiplier;
    this.set(this.multiplier + COMBO.gainPerKill);
    this.grace = 0;
    return points;
  }

  /** Avanza el tiempo. Devuelve cuántos niveles se perdieron. */
  update(dt: number): number {
    if (this.grace > 0) {
      this.grace -= dt;
      return 0;
    }
    this.remaining -= dt;
    let lost = 0;
    while (this.remaining <= 0 && this.multiplier > 1) {
      this.multiplier--;
      this.remaining += levelDuration(this.multiplier);
      lost++;
    }
    if (this.multiplier === 1 && this.remaining < 0) this.remaining = 0;
    return lost;
  }

  /** Fija el multiplicador con el medidor lleno. */
  set(multiplier: number): void {
    this.multiplier = Math.max(1, multiplier);
    this.best = Math.max(this.best, this.multiplier);
    this.remaining = levelDuration(this.multiplier);
  }
}
