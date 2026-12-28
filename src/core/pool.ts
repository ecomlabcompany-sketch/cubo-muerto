/**
 * Reserva de objetos reutilizables. Los activos ocupan siempre el principio de `items`,
 * así se recorren sin huecos y sin crear basura durante la partida.
 */
export class Pool<T> {
  readonly items: T[] = [];
  count = 0;

  constructor(private readonly create: () => T) {}

  /** Entrega un objeto ya usado o uno nuevo. Quien lo pide debe reiniciar sus campos. */
  obtain(): T {
    if (this.count === this.items.length) this.items.push(this.create());
    return this.items[this.count++];
  }

  /** Libera el objeto en la posición i. El último activo ocupa su lugar. */
  releaseAt(i: number): void {
    const last = --this.count;
    const freed = this.items[i];
    this.items[i] = this.items[last];
    this.items[last] = freed;
  }

  clear(): void {
    this.count = 0;
  }
}
