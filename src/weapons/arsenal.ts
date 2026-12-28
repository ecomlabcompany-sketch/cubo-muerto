/** Munición y arma en mano de un jugador. */
import type { WeaponId } from '../config/types';
import { BUNDLES, FIXED_IDS, isKeyed, isPack, isSmoke, KEY_CODES, KEYED_IDS, type PackId, WEAPON_IDS, WEAPON_INFO } from '../config/weapons';
import type { Unlocks } from '../systems/unlocks';

/** Con menos tiempo que este en la mano, un arma solo iba de paso: no es la que el jugador llevaba. */
const HELD = 0.6;

export class Arsenal {
  current: WeaponId = 'pistol';
  /** La que llevaba de verdad: a ella vuelve solo después de lanzar una granada de humo. */
  main: WeaponId = 'pistol';
  /** La última arma de fuego que llevaba: a ella vuelve al gastar la última unidad de un explosivo o una defensa. */
  private gun: WeaponId = 'pistol';
  private heldFor = 0;
  /** Espera a que suelte el botón: si no, el mismo toque que lanzó el humo dispararía el arma a la que vuelve. */
  private waiting = false;
  readonly ammo: Record<WeaponId, number>;
  /** Tiempo que falta para volver a usar cada arma. */
  readonly cooldown: Record<WeaponId, number>;
  /** Hay una carga remota colocada esperando la detonación. */
  chargePlaced = false;
  /** Balas que le faltan a la ráfaga de la M16 y segundos para la siguiente. */
  burst = 0;
  burstIn = 0;
  /** Segundos que le quedan de espera al último toque con la M16, para que no se pierda si llegó un poco antes de tiempo. */
  pulled = 0;
  /** Balas en el cargador de cada arma, donde se recarga. null en los demás mapas y en Duelo: ahí se dispara sin parar. */
  readonly rounds: Record<WeaponId, number> | null;
  /** Segundos que le faltan a la recarga de cada arma. Solo avanza con ella en la mano: guardada, queda en pausa. */
  readonly reloading: Record<WeaponId, number>;
  /** Qué hay en cada tecla del 1 al 0, donde el jugador lo escoge. null en los demás mapas: cada arma tiene la suya. */
  readonly keys: (WeaponId | null)[] | null;

  /**
   * `refuges`: el mapa tiene refugios. Ahí se escogen las teclas, las armas se recargan y los explosivos, las defensas y los refuerzos van por unidades.
   * `standing` dice si el jugador tiene puesta en el mapa alguna defensa de esa clase.
   */
  constructor(private readonly unlocks: Unlocks, refuges = false, private readonly standing: (id: WeaponId) => boolean = () => false) {
    const zero = (): Record<WeaponId, number> =>
      Object.fromEntries(WEAPON_IDS.map((id) => [id, 0])) as Record<WeaponId, number>;
    this.ammo = zero();
    this.cooldown = zero();
    this.reloading = zero();
    this.rounds = refuges ? zero() : null;
    this.keys = refuges ? KEY_CODES.map(() => null) : null;
    this.reset();
  }

  /** Vuelve a empezar solo con la pistola. */
  reset(): void {
    for (const id of WEAPON_IDS) {
      this.ammo[id] = 0;
      this.cooldown[id] = 0;
      this.reloading[id] = 0;
      if (this.rounds) this.rounds[id] = 0;
    }
    this.ammo.pistol = Infinity;
    this.load('pistol');
    this.current = this.main = this.gun = 'pistol';
    this.heldFor = 0;
    this.waiting = false;
    this.chargePlaced = false;
    this.burst = 0;
    this.pulled = 0;
    if (this.keys) {
      this.keys.fill(null);
      this.keys[0] = 'pistol';
    }
  }

  /** Murió y volverá: se queda solo con la pistola. La carga remota que ya había colocado sigue en el mapa, así que conserva con qué detonarla. */
  strip(): void {
    const { chargePlaced } = this;
    this.reset();
    if (!chargePlaced || !this.keys) return;
    this.chargePlaced = true;
    this.keys[1] = 'charge';
  }

  /** ¿Se cuenta por unidades? Los explosivos, las defensas y los refuerzos, donde se compran. */
  counts(id: WeaponId): id is PackId {
    return this.keys !== null && isPack(id);
  }

  /** ¿Puede sacarla? Una defensa ya puesta deja sacar las de su clase aunque no quede ninguna: con ella en la mano se desmonta. */
  usable(id: WeaponId): boolean {
    return this.ammo[id] > 0 || (id === 'charge' && this.chargePlaced) || (this.counts(id) && this.standing(id));
  }

  /** Llena su cargador. */
  load(id: WeaponId): void {
    this.reloading[id] = 0;
    if (this.rounds) this.rounds[id] = this.unlocks.stats[id].magazine;
  }

  /**
   * Llena la munición según las mejoras actuales o, de lo que va por unidades, suma un paquete. Lo recién conseguido cae solo en la
   * primera tecla libre.
   */
  fill(id: WeaponId): void {
    if (this.counts(id)) this.ammo[id] += BUNDLES[id].units;
    else this.ammo[id] = this.unlocks.stats[id].ammo;
    this.load(id);
    const { keys } = this;
    if (!keys || !isKeyed(id) || keys.includes(id)) return;
    const free = keys.indexOf(null);
    if (free >= 0) keys[free] = id;
  }

  /** ¿Se llega a ella con alguna tecla? Con todas ocupadas, lo que se consigue queda guardado hasta que se le haga lugar. */
  hasKey(id: WeaponId): boolean {
    return !this.keys || !isKeyed(id) || this.keys.includes(id);
  }

  /** Lo que lleva guardado sin tecla. */
  loose(): WeaponId[] {
    return this.keys ? KEYED_IDS.filter((id) => this.usable(id) && !this.hasKey(id)) : [];
  }

  /** Todos sus lugares, en orden: lo que hay en cada tecla y, después, lo guardado. */
  cells(): (WeaponId | null)[] {
    return [...(this.keys ?? []), ...this.loose()];
  }

  /** Intercambia lo que hay en dos lugares, contados como en `cells`. Devuelve false si no cambió nada. */
  swap(from: number, to: number): boolean {
    const cells = this.cells();
    const [id, key] = to < KEY_CODES.length ? [cells[from], to] : [cells[to], from];
    return id !== null && id !== undefined && this.assign(id, key);
  }

  /**
   * Pone un arma en una tecla, contada desde 0. Lo que había ahí pasa a la tecla que ella deja o, si no tenía, queda guardado. La
   * pistola no se mueve de la 1. Devuelve false si no cambió nada.
   */
  assign(id: WeaponId, key: number): boolean {
    const { keys } = this;
    if (!keys || id === 'pistol' || !isKeyed(id) || !this.usable(id) || key < 1 || key >= keys.length || keys[key] === id) return false;
    const from = keys.indexOf(id);
    const other = keys[key];
    keys[key] = id;
    if (from >= 0) keys[from] = other;
    else if (other) {
      // La que llevaba en la mano se quedó sin tecla: pasa a la que ocupó su lugar.
      if (this.main === other) this.main = id;
      if (this.current === other) this.select(id);
    }
    return true;
  }

  select(id: WeaponId): boolean {
    if (id === this.current || !this.usable(id)) return false;
    this.current = id;
    this.heldFor = 0;
    return true;
  }

  /** Vuelve a lo que llevaba antes de sacar la granada de humo. */
  returnToMain(): void {
    if (!this.usable(this.main)) {
      this.returnToGun();
      return;
    }
    this.current = this.main;
    this.heldFor = 0;
    this.waiting = true;
  }

  /** No vuelve a usar nada hasta que suelte el botón. */
  holdFire(): void {
    this.waiting = true;
    this.burst = 0;
    this.pulled = 0;
  }

  /** ¿Sigue apretado el botón con el que lanzó el humo o quitó una defensa? */
  awaitRelease(pressing: boolean): boolean {
    this.waiting &&= pressing;
    return this.waiting;
  }

  /** El orden en que se recorren: el del teclado. Donde el jugador escoge las teclas, el suyo, sin lo que tenga guardado. */
  private order(): readonly WeaponId[] {
    return this.keys ? [...this.keys.filter((id) => id !== null), ...FIXED_IDS] : WEAPON_IDS;
  }

  /** Pasa a la siguiente arma (1) o a la anterior (-1) que tenga munición. */
  cycle(step: 1 | -1): boolean {
    const order = this.order();
    const n = order.length;
    let i = order.indexOf(this.current);
    if (i < 0 && step < 0) i = 0; // lleva algo sin tecla: hacia atrás empieza por la última
    for (let k = 0; k < n; k++) {
      i = (i + step + n) % n;
      if (this.usable(order[i])) return this.select(order[i]);
    }
    return false;
  }

  spend(id: WeaponId): void {
    this.ammo[id]--;
    if (this.rounds && this.rounds[id] > 0) this.rounds[id]--;
    // Con la última carga puesta, la siguiente pulsación la detona: esa se queda en la mano.
    // Quien lanzó su última granada de humo vuelve a lo que llevaba, no a un arma de fuego.
    if (this.counts(id) && !isSmoke(id) && this.ammo[id] <= 0 && !(id === 'charge' && this.chargePlaced)) this.returnToGun();
    else this.dropIfEmpty();
  }

  /** Al agotarse el arma en mano, vuelve a la pistola. */
  dropIfEmpty(): void {
    if (this.usable(this.current)) return;
    if (isSmoke(this.current)) this.returnToMain();
    else if (this.counts(this.current)) this.returnToGun();
    else this.current = 'pistol';
  }

  /** Se le acabó lo que llevaba: vuelve a su última arma de fuego, que no dispara hasta que suelte el botón. */
  private returnToGun(): void {
    this.current = this.main = this.usable(this.gun) && this.hasKey(this.gun) ? this.gun : 'pistol';
    this.heldFor = 0;
    this.waiting = true;
  }

  tick(dt: number): void {
    this.heldFor += dt;
    // Cayó la última defensa que le quedaba por desmontar.
    if (this.keys) this.dropIfEmpty();
    if (this.heldFor >= HELD && !isSmoke(this.current)) this.main = this.current;
    if (this.heldFor >= HELD && WEAPON_INFO[this.current].gun) this.gun = this.current;
    // Se permite quedar un poco por debajo de cero para no perder fracciones de cadencia.
    for (const id of WEAPON_IDS) {
      if (this.cooldown[id] > -dt) this.cooldown[id] = Math.max(-dt, this.cooldown[id] - dt);
    }
  }
}
