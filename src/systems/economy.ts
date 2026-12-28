/** Dinero de la partida: lo que paga cada baja y el premio por matar sin pausas. Solo en los mapas con refugios, donde las armas se compran. */
import { MONEY } from '../config/balance';
import type { EnemyKind } from '../config/types';
import { clamp } from '../core/math';
import type { World } from '../modes/world';

export class Economy {
  /** Bajas seguidas, sin que se apague la mecha del combo. */
  streak = 0;

  constructor(private readonly w: World) {
    const { money = MONEY.start } = w.setup;
    for (const p of w.players) p.money = clamp(Math.floor(money), 0, MONEY.max);
  }

  /**
   * Paga una baja a quien la hizo, sea con su arma, con sus torretas, con su equipo de apoyo o con lo que haya hecho estallar. `by` es
   * -1 si no fue nadie, como un barril del mapa que revienta un enemigo: entonces se reparte.
   */
  kill(kind: EnemyKind, by: number): void {
    const { players } = this.w;
    const pay = MONEY.kill[kind];
    if (by >= 0) players[by].money += pay;
    else for (const p of players) p.money += pay / players.length;
    this.streak++;
    if (this.streak % MONEY.streak !== 0) return;
    // La racha es de todos, así que el premio completo también.
    for (const p of players) p.money += MONEY.bonus;
    this.w.emit({ type: 'bonus', streak: this.streak, amount: MONEY.bonus });
  }

  /** Se apagó la mecha: las bajas seguidas se cuentan otra vez desde cero. */
  cool(): void {
    this.streak = 0;
  }
}
