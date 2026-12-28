/**
 * TODOS los números de equilibrio de CUBO MUERTO.
 *
 * Unidades: distancias en unidades de mundo (1 casilla = 35), tiempos en segundos,
 * velocidades en unidades por segundo y ángulos en grados.
 */
import type { DifficultyId, EnemyKind, SodaId, SpeedId, SquadId, TurretId, WeaponId } from './types';

export const CELL = 35;
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

// ───────────────────────────── Jugador ─────────────────────────────

export const PLAYER = {
  radius: 11,
  speed: 150,
  /** Parte de la diferencia de velocidad que se corrige en cada tick (1 = instantáneo). */
  response: 0.5,
  maxHealth: 100,
  /** Vida recuperada por segundo sin hacer nada. En 0 no hay regeneración. */
  regenPerSecond: 0,
  /** Parpadeo e invulnerabilidad al aparecer. */
  spawnInvulnerability: 2,
  /** Margen para soltar dos teclas a la vez sin perder la mirada en diagonal. */
  turnGrace: 0.07,
  /** Ayuda para entrar en pasillos: cuánto se corrige el rumbo al rozar una esquina. */
  cornerAssist: 10,
  /** Radio con el que las balas y bolas de fuego alcanzan al jugador. */
  hitRadius: 13,
  /** Espera entre la muerte y la pantalla final. */
  deathPause: 2.6,
  /** Al recibir un arma de fuego mejor que la que lleva, cambia a ella. Cuáles, en systems/rewards.ts. */
  autoEquip: true,
  /** Mientras dispara la minigun camina a esta parte de su velocidad. */
  minigunSpeed: 0.65,
};

// ───────────────────────────── Armas ─────────────────────────────

export interface WeaponNumbers {
  ammo: number;
  damage: number;
  /** Usos por segundo. En una torreta, disparos por segundo. */
  rate: number;
  range: number;
  /** Apertura total del abanico o dispersión, en grados. */
  spread: number;
  pellets: number;
  blastRadius: number;
  /** Empujón que recibe el enemigo, en unidades por segundo. */
  knockback: number;
  /** Vida de lo que se coloca. Se fija al colocarlo. */
  health: number;
  /** Segundos que sigue ardiendo un zombie desde la última vez que lo tocó el fuego. */
  burn: number;
}

/**
 * Munición infinita: un arma conseguida ya no se agota. En false vuelve la munición limitada,
 * con las cantidades de la tabla WEAPONS y sus mejoras.
 */
export const AMMO = { infinite: true };

const base: WeaponNumbers = {
  ammo: 0, damage: 0, rate: 1, range: 0, spread: 0, pellets: 1, blastRadius: 0, knockback: 0, health: 0, burn: 0,
};

const grenade: WeaponNumbers = { ...base, ammo: 10, damage: 130, rate: 1.2, range: 4.5 * CELL, blastRadius: 2 * CELL };
const ak47: WeaponNumbers = { ...base, ammo: 90, damage: 24, rate: 7, range: 8.5 * CELL, spread: 5, knockback: 75 };

export const WEAPONS: Record<WeaponId, WeaponNumbers> = {
  pistol: { ...base, ammo: Infinity, damage: 20, rate: 3, range: 9 * CELL, knockback: 70 },
  uzi: { ...base, ammo: 100, damage: 14, rate: 9, range: 7 * CELL, spread: 7, knockback: 45 },
  ak47,
  // La del jugador: cada bala pega y llega lo mismo que la de la AK-47, pero sale una ráfaga por toque (ver BURST) y, a lo más que da, son
  // menos balas por segundo. Solo se consigue comprándola.
  m16: { ...ak47, rate: 5.5 },
  shotgun: { ...base, ammo: 20, damage: 18, rate: 1.4, range: 4.5 * CELL, spread: 24, pellets: 6, knockback: 80 },
  barrel: { ...base, ammo: 4, damage: 140, rate: 2, range: CELL, blastRadius: 2.3 * CELL },
  grenade,
  // El molotov no estalla: deja un charco de fuego de ese radio. `damage` es la vida por segundo que pierde un zombie que arde, la misma que
  // con el lanzallamas. Ver MOLOTOV.
  molotov: { ...base, ammo: 3, damage: 18, rate: 1.2, range: 4.5 * CELL, blastRadius: 2 * CELL },
  // El mono se lanza y estalla igual que la granada, y recibe sus mejoras. Lo suyo está en DECOY. Solo se consigue comprándolo.
  decoy: grenade,
  // Las granadas de humo no hieren: llaman al helicóptero. Ver SUPPORT, AGENT y SQUAD_GUNS.
  smoke: { ...base, ammo: 2, rate: 1.2, range: 4.5 * CELL },
  armySmoke: { ...base, ammo: 2, rate: 1.2, range: 4.5 * CELL },
  juggernaut: { ...base, ammo: 2, rate: 1.2, range: 4.5 * CELL },
  barricade: { ...base, ammo: 10, rate: 3, range: CELL, health: 300 },
  claymore: { ...base, ammo: 5, damage: 160, rate: 1.5, range: 0.75 * CELL, blastRadius: 2 * CELL },
  rocket: { ...base, ammo: 20, damage: 200, rate: 1.2, range: Infinity, blastRadius: 2.4 * CELL },
  charge: { ...base, ammo: 5, damage: 240, rate: 5, range: 0.6 * CELL, blastRadius: 2.8 * CELL },
  // En el lanzallamas cada uso es un pulso de calor: `rate` pulsos por segundo mientras se mantiene el botón.
  flamethrower: { ...base, ammo: 120, damage: 10, rate: 12, range: 4 * CELL, spread: 26, knockback: 10, burn: 2.5 },
  // Calibre .50. La misma que lleva el Juggernaut, pero solo la del jugador recibe mejoras.
  minigun: { ...base, ammo: 200, damage: 40, rate: 10, range: 12 * CELL, spread: 4, knockback: 105 },
  rail: { ...base, ammo: 10, damage: 400, rate: 0.8, range: 10 * CELL, knockback: 160 },
  sentry: { ...base, ammo: 2, damage: 7, rate: 5, range: 6.5 * CELL, spread: 5, knockback: 18, health: 180 },
  mortar: { ...base, ammo: 2, damage: 90, rate: 0.55, range: 9 * CELL, blastRadius: 1.7 * CELL, health: 200 },
  launcher: { ...base, ammo: 2, damage: 120, rate: 0.7, range: 10 * CELL, blastRadius: 1.6 * CELL, health: 240 },
};

export interface Magazine {
  /** Balas que caben. En el lanzallamas, pulsos. Las mejoras de munición lo agrandan. */
  size: number;
  /** Segundos que tarda en recargar. */
  reload: number;
}

/**
 * Cargador de cada arma de fuego, del jugador y de los equipos de apoyo. Solo cuenta en los mapas con refugios, contra zombies: en
 * los demás nadie recarga. La munición sigue siendo infinita.
 */
export const MAGAZINES = {
  pistol: { size: 12, reload: 1 },
  uzi: { size: 32, reload: 1.5 },
  shotgun: { size: 8, reload: 2.5 },
  ak47: { size: 30, reload: 2 },
  m16: { size: 30, reload: 2 },
  flamethrower: { size: 100, reload: 3 },
  rocket: { size: 1, reload: 2 },
  minigun: { size: 200, reload: 4 },
  rail: { size: 3, reload: 2.5 },
} as const satisfies Partial<Record<WeaponId, Magazine>>;

/**
 * Ráfaga de la M16, la del jugador y la de los soldados: cuántas balas y segundos entre una y otra. La pausa que sigue mantiene su ritmo total.
 * `early`: el jugador suelta una por toque, y el que da hasta estos segundos antes de tiempo no se pierde: sale en cuanto pueda.
 */
export const BURST = { shots: 3, gap: 0.066, early: 0.25 };

/** Giro de los cañones de la minigun al disparar, en radianes por segundo, y cuánto pierden cada segundo al soltar el gatillo. */
export const WHIRL = { firing: 26, slows: 30 };

/** Valores de cada mejora. Una mejora REEMPLAZA a la anterior de su familia. */
export const UPGRADES = {
  rateFast: 1.5,
  rateRapid: 2.25,
  damageDouble: 2,
  damageQuad: 4,
  ammoDouble: 2,
  ammoQuad: 4,
  rangeLong: 1.5,
  rangeInfinite: Infinity,
  spreadWide: 40,
  spreadWider: 60,
  blastBig: 1.35,
  blastBigger: 1.75,
  armorDouble: 2,
  armorQuad: 4,
  /** Cohetes que salen en cada disparo del lanzacohetes. */
  salvoDouble: 2,
  /** Apertura del chorro del lanzallamas, en grados. */
  flameWide: 44,
  burnLong: 2,
};

/** Reglas del fuego del lanzallamas. Lo detienen los muros y, en Duelo, las barricadas del rival, y nunca hiere a quien lo usa ni a su compañero. */
export const FLAME = {
  /** Daño por segundo de quien sigue ardiendo, en proporción al daño de un pulso. */
  burnRate: 1.8,
  /** Parte del daño que recibe un diablo. Además, no queda ardiendo ni aturdido. */
  devilFactor: 0.5,
  /** En Duelo: parte del daño que recibe el rival y segundos que tarda en apagarse, sin contar mejoras. */
  rivalFactor: 0.2,
  rivalBurn: 1,
};

export const BARREL = {
  radius: 14,
  /** Golpes de zombie que aguanta (en daño) antes de estallar. Una bala lo detona al instante. */
  meleeHealth: 60,
  /** Mecha entre recibir daño y estallar: hace visible la reacción en cadena. */
  fuseMin: 0.05,
  fuseMax: 0.13,
};

/**
 * Autos del mapa de ciudad. A tiros echan humo, se incendian y estallan como un barril más grande.
 * El chasis quemado se queda en su sitio: sigue sirviendo de cobertura y no abre ni cierra ningún paso.
 */
export const CAR = {
  /** Daño que aguanta: cinco balas de pistola o de AK-47, o cualquier explosión cercana. */
  health: 100,
  /** Con menos de esta parte de su vida echa humo; con menos de la segunda, fuego. */
  smokesBelow: 0.7,
  burnsBelow: 0.35,
  /** Tiempo entre quedarse sin vida y estallar: alcanza para apartarse o para ver venir la cadena. */
  fuse: 0.4,
  blastRadius: 3.1 * CELL,
  damage: 230,
  /** Daño que recibe un jugador si lo revienta un enemigo. Si lo revienta él o su compañero, ninguno. */
  strayFactor: 0.3,
};

/**
 * Gasolinera de Villa Guayacán. El surtidor y el tanque se portan como los autos: humean, arden, estallan una vez y
 * lo quemado se queda como cobertura. La del tanque es la explosión más grande del juego.
 */
export const GAS = {
  surtidor: { health: 80, blastRadius: 3.3 * CELL, damage: 240, strayFactor: 0.3 },
  tanque: { health: 150, blastRadius: 5.5 * CELL, damage: 420, strayFactor: 0.2 },
};

/** Lo que aguanta y cuánto revienta cada cosa que explota como un auto. */
export const boomOf = (kind: string): { health: number; blastRadius: number; damage: number; strayFactor: number } =>
  (kind === 'surtidor' || kind === 'tanque' ? GAS[kind] : CAR);

/** Reglas comunes a las tres torretas. No hay límite de cuántas se colocan ni se quedan sin balas. */
export const TURRET = {
  radius: 15,
  /** Espera entre colocar una y la siguiente. */
  placeEvery: 0.5,
  /** Manteniendo el botón frente a una torreta o una barricada, tiempo que tarda en desmontarse. */
  dismantleTime: 0.6,
  /**
   * Un enemigo se desvía a romper la torreta que tenga a menos de esta distancia, si le queda más cerca que su
   * presa. Los diablos las buscan desde más lejos: son su mayor peligro.
   */
  lure: { zombie: 4 * CELL, devil: 9 * CELL, convict: 4 * CELL },
  /** Una vez que va por ella, cuánto más lejos puede quedarle sin que cambie de idea. */
  stubbornness: 1.3,
  /** Ticks entre una búsqueda de objetivo y la siguiente. */
  scanTicks: 10,
  /** Error de puntería, en radianes, con el que ya dispara. */
  aimTolerance: 0.12,
};

export interface TurretNumbers {
  /** Segundos desde que se coloca hasta que puede disparar. */
  deploy: number;
  /** Giro máximo, en radianes por segundo. */
  turn: number;
  /** Distancia del centro a la boca del arma. */
  muzzle: number;
}

export const TURRETS: Record<TurretId, TurretNumbers> = {
  sentry: { deploy: 0.7, turn: 9, muzzle: 21 },
  mortar: { deploy: 1.1, turn: 4, muzzle: 11 },
  launcher: { deploy: 1.4, turn: 5, muzzle: 15 },
};

/** Proyectil del mortero: sube, cae por la gravedad y estalla donde estará el objetivo. */
export const SHELL = {
  gravity: 900,
  /** Tiempo de vuelo: base más lo que tarda en recorrer la distancia a esta velocidad. */
  flightBase: 0.65,
  speed: 620,
  /** Más cerca que esto no puede apuntar. */
  minRange: 2 * CELL,
};

export const GRENADE = {
  fuse: 1.2,
  /** Frenado del lanzamiento: más alto, sale más rápido y se detiene antes. */
  drag: 2.4,
  bounce: 0.6,
  radius: 4,
};

/** Señuelo: un mono de juguete que cae, toca los platillos y estalla. Mientras suena, zombies y diablos lo persiguen a él. */
export const DECOY = {
  /** Segundos desde que toca el suelo hasta que estalla. Nada lo adelanta. */
  life: 5,
  /** Hasta dónde lo oyen, contado caminando. El preso gigante no le hace caso. */
  lure: 12 * CELL,
  /** Golpes de platillo por segundo, recién caído y al final. */
  tempo: [3.4, 5.4],
  /** Al caer: parte del impulso que conserva, su frenado desde ahí y el saltito que da, en unidades por segundo. */
  skid: 0.4,
  drag: 7,
  hop: 42,
  /** Espacio que le dejan al rodearlo, y un hueco del lado de la cámara para que se le siga viendo: su radio y a qué distancia queda. */
  room: 8,
  gap: { radius: 11, ahead: 15 },
};

/**
 * El molotov. Vuela por encima de todos y se rompe donde cae o contra el primer muro. El fuego que deja quema a quien lo pise, sea quien
 * sea, menos al diablo, que en los mapas con refugios es inmune a todo fuego.
 */
export const MOLOTOV = {
  /** Segundos que tarda en caer si no choca con nada. */
  flight: 0.62,
  gravity: 420,
  /** Segundos que arde el piso, y lo que tarda el fuego en llegar hasta la orilla. */
  lasts: 5,
  spread: 0.26,
  /** Segundos que sigue ardiendo quien lo pisó: un zombie, hasta morir. */
  burn: { zombie: Infinity, convict: 5 },
  /** Parte de lo que pierde un zombie que pierde el preso gigante. */
  convictFactor: 0.5,
  /** Vida por segundo que pierden los jugadores y los refuerzos mientras lo pisan, y los autos y surtidores que alcanza. */
  people: 20,
  cars: 30,
  /** Cada cuántos segundos les duele. */
  every: 0.25,
  /** Los refuerzos no lo pisan: lo rodean o esperan. Cuánto se le acercan y con cuánta distancia lo ven venir. */
  berth: 6,
  lookout: 17,
};

/**
 * Apoyo en helicóptero. Cada granada de humo trae su propio helicóptero, y no hay límite de cuántos se juntan. Los
 * tiempos van en segundos y en el orden en que pasan.
 */
export const SUPPORT = {
  /** Desde que se lanza la granada hasta que suelta humo. */
  fuse: 1.15,
  /** Desde el humo hasta que el helicóptero entra en escena. */
  call: 0.8,
  arrive: 2.3,
  /**
   * Cuántos bajan de cada helicóptero, uno por cuerda; lo que tardan en caer las cuerdas, lo que tarda en bajar cada uno y
   * la espera hasta el siguiente. Al Juggernaut lo bajan despacio, de un cable, y dispara desde el aire.
   */
  crews: {
    fbi: { people: 3, ropes: 0.42, slide: 1.05, stagger: 0.26 },
    army: { people: 3, ropes: 0.42, slide: 1.05, stagger: 0.26 },
    heavy: { people: 1, ropes: 0.2, slide: 3.4, stagger: 0 },
  } satisfies Record<SquadId, { people: number; ropes: number; slide: number; stagger: number }>,
  /** Lo que se queda después de que toca el suelo el último, y lo que tarda en irse. */
  linger: 0.35,
  leave: 2.3,
  /** Dos helicópteros no bajan gente a la vez a menos de esta distancia: el segundo espera su turno. */
  spacing: 6 * CELL,
};

/**
 * Reglas comunes a quienes bajan del helicóptero. Su cuerpo está en BODIES y su arma, en SQUAD_GUNS. Solo los hieren los
 * enemigos: ni las balas de los jugadores ni ninguna explosión, venga de donde venga.
 */
export const AGENT = {
  /** Protección al tocar el suelo. */
  landingGuard: 1,
  /** Rondas en las que se reparten alrededor de su jefe: a qué distancia y cuántos caben. Después de la última, siguen creciendo igual. */
  rings: [{ distance: 2.15 * CELL, room: 5 }, { distance: 3 * CELL, room: 8 }],
  /** Giro máximo al apuntar, en radianes por segundo, y error con el que ya dispara. */
  turn: 12,
  aimTolerance: 0.13,
  /** Ticks entre una búsqueda de objetivo y la siguiente. */
  scanTicks: 8,
  /** Segundos sin nadie a la vista para recargar aunque le queden balas. Vacío, recarga de una vez. */
  calmReload: 1.2,
  /** Cuánto pesa proteger a su jefe al elegir objetivo, contra protegerse a sí mismo. */
  guardLeader: 0.55,
  /** Lo que tarda en reaccionar a quien se le acerca demasiado. */
  reaction: 0.28,
  /**
   * Al retroceder, desde qué distancia de su jefe tira hacia él, en cuántas unidades más llega al máximo y cuál es ese
   * máximo. Con la orden de quedarse la correa va atada a su puesto y es más corta: cede unos pasos y vuelve.
   */
  leash: { from: 60, over: 90, max: 0.8 },
  postLeash: { from: 16, over: 56, max: 0.94 },
  /** En Cooperativo no hay teclas para llamarlos: a quienes cuidan el sitio donde murió, su jefe los recoge al pasar a menos de esta distancia. */
  recall: 4 * CELL,
};

/** Cuerpo de cada equipo. Los agentes y los soldados miden y corren lo mismo; el Juggernaut es otra cosa. */
export interface BodyNumbers {
  radius: number;
  hitRadius: number;
  maxHealth: number;
  walk: number;
  /** Lo que corre si se queda atrás: siempre algo más que el jugador. */
  run: number;
  /** Distancia a su puesto desde la que aprieta el paso y en cuántas unidades más llega a su velocidad mayor. */
  hurry: { from: number; over: number };
  /** Unidades que avanza en un ciclo completo de pasos. */
  stride: number;
  /** Se aparta de quien tenga a menos de esta distancia. */
  tooClose: number;
  /** Retrocede caminando hacia atrás, sin dejar de disparar: gana algo de distancia, pero una horda lo alcanza. */
  backpedal: number;
  /** Con menos vida que esto se cuida más: se aparta antes y más rápido. */
  wounded: number;
  woundedClose: number;
  flee: number;
  /** Más lejos que esto de su jefe deja de retroceder y va hacia él. */
  regroup: number;
  /** Cuánto más cerca le parece un diablo al elegir a quién disparar. */
  devilFirst: number;
}

const person: BodyNumbers = {
  radius: 11, hitRadius: 13, maxHealth: PLAYER.maxHealth, walk: 150, run: 178, hurry: { from: 2.6 * CELL, over: 0 }, stride: 40,
  tooClose: 40, backpedal: 70, wounded: 45, woundedClose: 66, flee: 104, regroup: Infinity, devilFirst: 0,
};
export const BODIES: Record<SquadId, BodyNumbers> = {
  fbi: person,
  army: person,
  // Tres veces la vida de los demás. Camina pesado y más lento que el jugador, pero si se aleja aprieta el paso y lo
  // alcanza. Busca primero al diablo, porque sus balas no lo dejan atacar.
  heavy: {
    radius: 14, hitRadius: 16, maxHealth: 3 * PLAYER.maxHealth, walk: 104, run: 172, hurry: { from: 2.4 * CELL, over: 3 * CELL }, stride: 60,
    tooClose: 44, backpedal: 50, wounded: 135, woundedClose: 70, flee: 76, regroup: 6 * CELL, devilFirst: 5 * CELL,
  },
};

export interface SquadGun {
  /** Su daño, su alcance y su ritmo. Nunca recibe mejoras. */
  stats: WeaponNumbers;
  /** Cómo se dibuja su trazo. */
  trace: WeaponId;
  /** Dispersión total, en grados. */
  spread: number;
  /** Balas de cada ráfaga y segundos entre una y otra. La pausa entre ráfagas se alarga para no pasarse del ritmo total. */
  burst: number;
  gap: number;
  /** Dónde queda la boca del arma: distancia al centro del cuerpo y cuánto a su derecha. */
  length: number;
  side: number;
  /** Frena al diablo y revienta autos y barriles, como las balas del jugador. */
  heavy?: boolean;
  /** Su cargador, sin mejoras. null: nunca recarga. */
  magazine: Magazine | null;
}

export const SQUAD_GUNS: Record<SquadId, SquadGun> = {
  // La pistola del inicio, bala por bala.
  fbi: { stats: WEAPONS.pistol, trace: 'pistol', spread: 3, burst: 1, gap: 0, length: 20, side: 2.6, magazine: MAGAZINES.pistol },
  // La M16: la potencia de la AK-47 sin mejoras, repartida en ráfagas de tres.
  army: { stats: WEAPONS.ak47, trace: 'ak47', spread: WEAPONS.ak47.spread, burst: BURST.shots, gap: BURST.gap, length: 31, side: 3, magazine: MAGAZINES.m16 },
  // La minigun sin mejoras: fuego continuo, sin ráfagas ni espera. La del jugador recarga; la suya no para.
  heavy: { stats: WEAPONS.minigun, trace: 'minigun', spread: WEAPONS.minigun.spread, burst: 1, gap: 0, length: 41, side: 5, heavy: true, magazine: null },
};

export const CLAYMORE = { armTime: 0.6, triggerRadius: 1.2 * CELL, checkEvery: 0.05 };

export const ROCKET = {
  startSpeed: 240,
  topSpeed: 520,
  accel: 900,
  radius: 6,
  /** Los de torreta estallan en el aire si en este tiempo no chocan con nada. */
  maxFlight: 3,
};

export const EXPLOSION = {
  /** Fracción del radio en la que el daño es completo. */
  fullDamageZone: 0.35,
  /** Parte del daño que llega al borde del radio. */
  edgeDamage: 0.3,
  knockback: 330,
  /**
   * Daño que recibe un jugador cuando un enemigo detona un barril del mapa.
   * Las explosiones propias y las del compañero nunca lo hieren.
   */
  mapBarrelFactor: 0.4,
  /** Daño que recibe el rival en Duelo. */
  rivalFactor: 0.75,
  cluster: {
    count: 5,
    /** Distancia al centro, en proporción al radio principal. */
    distance: 0.85,
    radius: 0.55,
    damage: 0.4,
    delayMin: 0.08,
    delayMax: 0.3,
  },
};

// ───────────────────────────── Combo ─────────────────────────────

export const COMBO = {
  gainPerKill: 1,
  /** Segundos que dura el nivel m: max(min, base / (1 + slope × (m − 1))). */
  baseDuration: 3.2,
  slope: 0.045,
  minDuration: 0.6,
  /** Al empezar la partida el medidor espera este tiempo antes de correr. */
  startGrace: 4,
};

export const SCORE = { zombie: 100, devil: 1000, convict: 3000, max: 999_999_999_999 };

// ───────────────────────────── Monedas y compras ─────────────────────────────

/** Solo en los mapas con refugios. Cada jugador tiene su dinero. */
export const MONEY = {
  /** Con cuántas empieza cada jugador, si no escoge otra cantidad antes de jugar, y lo más que puede escoger. */
  start: 500,
  max: 999_999,
  /** Lo que paga cada baja a quien la hizo, también con sus torretas, sus refuerzos, un barril o el fuego. */
  kill: { zombie: 50, devil: 120, convict: 250 } satisfies Record<EnemyKind, number>,
  /** Bajas seguidas, sin que se apague la mecha, que dan un premio, y cuánto es. En Cooperativo la racha es de los dos: lo cobran ambos. */
  streak: 10,
  bonus: 200,
};

/** Lo que vende la caja de armas, en el orden en que se muestra. Donde se compra, la racha ya no lo regala. */
export const PRICES = {
  uzi: 750, shotgun: 1000, m16: 2000, ak47: 2500, flamethrower: 4000, rocket: 5000, minigun: 7500, rail: 9000,
} as const satisfies Partial<Record<WeaponId, number>>;

/** Lo que vende la caja de explosivos, en el orden en que se muestra: cuántas unidades trae cada compra y cuánto cuesta. No hay tope de unidades. */
export const PACKS = {
  grenade: { units: 3, price: 600 },
  molotov: { units: 3, price: 750 },
  decoy: { units: 3, price: 1000 },
  claymore: { units: 3, price: 900 },
  charge: { units: 3, price: 1200 },
  barrel: { units: 3, price: 600 },
  barricade: { units: 3, price: 400 },
  sentry: { units: 1, price: 1500 },
  mortar: { units: 1, price: 2500 },
  launcher: { units: 1, price: 3000 },
} as const satisfies Partial<Record<WeaponId, { units: number; price: number }>>;

/** Lo que vende la caja de apoyo aéreo, en el orden en que se muestra. Cada unidad es una sola llamada de helicóptero. */
export const CALLS = {
  smoke: { units: 1, price: 2000 },
  armySmoke: { units: 1, price: 3500 },
  juggernaut: { units: 1, price: 8000 },
} as const satisfies Partial<Record<WeaponId, { units: number; price: number }>>;

/** Las botellas que vende esa misma caja: una de cada una a la vez, menos la de revivir, que no tiene tope. */
export const SODA_PRICES = { runSoda: 2000, lifeSoda: 2500, reviveSoda: 3000 } as const satisfies Partial<Record<SodaId, number>>;

export const SODA = {
  /** Segundos que tarda en beberse una. Mientras tanto el jugador no se mueve ni dispara. */
  drink: 1,
  /** Con la de correr: veces su velocidad normal, sin cansarse. */
  speed: 1.5,
  /** Tiempo real, en segundos, entre los dos toques de una misma dirección. */
  taps: 0.3,
  /** Al cambiar de una dirección a otra puede soltarlas todas este instante sin dejar de correr. */
  grace: 0.1,
  /** Con la de vida: veces su vida normal. */
  health: 3,
  /** Con la de revivir, que da una vida por botella: segundos desde que muere hasta que vuelve. */
  revive: 3,
};

export const SHOP = {
  /** Una caja abierta se cierra sola si algo aleja al jugador más que esto. Es más que lo más lejos desde donde se puede abrir. */
  leash: 2.5 * CELL,
  /** Al mantener una tecla de dirección: segundos para el segundo paso y para cada uno de los siguientes. */
  repeat: { first: 0.34, next: 0.13 },
};

// ───────────────────────────── Cajas ─────────────────────────────

export const CRATE = {
  radius: 12,
  heal: 35,
  respawn: 8,
  /** Peso en el sorteo: arma vacía = full + need; arma llena = full. */
  weightFull: 0.15,
  weightNeed: 3,
};

// ───────────────────────────── Enemigos ─────────────────────────────

export const MAX_ENEMIES = 200;

export const ZOMBIE = {
  health: 60,
  radius: 11,
  hitRadius: 15,
  speedBase: 40,
  /** Velocidad que gana por cada nivel de oleada, hasta speedMax. */
  speedPerLevel: 1.6,
  speedMax: 70,
  speedVariation: 0.15,
  damage: 6,
  attackEvery: 0.5,
  /** Primer golpe al llegar: da tiempo a escapar de un roce. */
  attackWindup: 0.22,
  /** Distancia extra, además de los radios, a la que alcanza el golpe. */
  reach: 7,
};

export const DEVIL = {
  health: 600,
  radius: 15,
  hitRadius: 19,
  speed: 55,
  stunnedSpeedFactor: 0.45,
  damage: 20,
  attackEvery: 0.9,
  attackWindup: 0.3,
  reach: 9,
  /** Cada impacto le impide atacar durante este tiempo. */
  stun: 0.35,
  fireball: { damage: 20, every: 2, windup: 0.4, speed: 200, radius: 7, range: 11 * CELL },
  /**
   * Aplasta barricadas y torretas al pasar. `reach` es la distancia desde su cuerpo.
   * Una barricada sin mejoras cae de un pisotón; las reforzadas aguantan más.
   */
  stomp: { reach: 7, damage: 300, every: 0.4 },
};

/**
 * Preso gigante. Sus números salen de los otros dos: seis veces la vida del diablo y el triple de daño que un zombie.
 * Nada lo frena: las balas no lo aturden y las explosiones no lo empujan. A cambio, camina más lento que el zombie más lento.
 */
export const CONVICT = {
  health: 6 * DEVIL.health,
  /** Cabe justo en un pasillo de una casilla. Con más, ya no entraría en todos los mapas. */
  radius: 17,
  /** Las balas lo alcanzan en todo el cuerpo que se ve, que es más ancho. */
  hitRadius: 22,
  speed: 26,
  damage: 3 * ZOMBIE.damage,
  attackEvery: 1,
  /** Lo que tarda en levantar los puños y descargarlos la primera vez: da tiempo de apartarse. */
  attackWindup: 0.5,
  reach: 9,
  /** Cuando falta menos que esto para el golpe ya no se arrepiente: los puños bajan aunque el jugador se haya apartado. */
  commit: 0.2,
  /** Después de cada golpe se endereza sin moverse durante este tiempo. */
  recover: 0.34,
  /** Giro máximo del cuerpo, en radianes por segundo. */
  turn: 3.4,
  /** Al bajar de cada una de estas partes de su vida se le rompe el uniforme y se le abren heridas. */
  wounds: [2 / 3, 1 / 3],
  /** Segundos desde que muere hasta que aparece su caja: se desploma, se deshace y ahí queda. */
  crateDelay: 2.5,
};

/** Cómo eligen presa: la más cercana caminando, en todo el mapa, sea un jugador, un agente, un soldado o el Juggernaut. */
export const HUNT = {
  /** Solo cambian de presa si otra les queda más cerca por esta distancia. */
  stubbornness: 1.5 * CELL,
  /** A menos de esta distancia, y sin nada en medio, van derecho. */
  sight: 9 * CELL,
};

// ───────────────────────────── Refugios ─────────────────────────────

/** Refugios de Cuarentena y Villa Guayacán. Solo existen contra zombies: dónde están se escribe en el archivo de cada mapa. */
export const REFUGE = {
  /** Segundos que tarda la puerta en abrirse o en cerrarse. Al abrirla se puede pasar de una vez; al cerrarla, sella cuando termina. */
  doorTime: 0.32,
  /** Qué tan rápido saca del marco a quien estorbe al cerrarse, en unidades por segundo. */
  doorPush: 270,
  /** Con todas sus presas detrás de una puerta cerrada, los enemigos deambulan por la zona. Las distancias se cuentan caminando, desde la puerta. */
  roam: {
    /** Ninguno escoge un lugar más cerca que esto. */
    near: 3 * CELL,
    /** Hasta dónde se reparten si son pocos, cuánto más lejos llegan por cada uno y el tope. */
    far: 7 * CELL, perEnemy: 0.09 * CELL, farMax: 16 * CELL,
    /** Cuánto camina cada uno de un lugar al siguiente y segundos que se queda ahí. */
    step: [1.6 * CELL, 5 * CELL], rest: [0.3, 2.2],
    /** Parte de su velocidad con la que deambulan. */
    pace: 0.6,
    /** Espacio en el que cuenta a los demás: prefiere los lugares con menos gente. */
    elbow: 1.8 * CELL,
  },
};

// ───────────────────────────── Oleadas ─────────────────────────────

export const WAVES = {
  zombiesBase: 16,
  zombiesPerLevel: 8,
  devilsFromLevel: 4,
  /** Un diablo más cada tantos niveles. */
  levelsPerDevil: 2,
  devilsMax: 14,
  convictsFromLevel: 7,
  /** Un preso gigante más cada tantos niveles. */
  levelsPerConvict: 4,
  convictsMax: 5,
  /** La oleada termina cuando queda esta parte (o menos) de sus enemigos. */
  clearedFraction: 0.12,
  breakTime: 3,
  /** Tope de enemigos que entran por segundo. */
  spawnRateMax: 18,
  /** Entran por todos los accesos a la vez, menos los que estén a menos de esta distancia de un jugador. */
  minGateDistance: 5 * CELL,
};

export interface DifficultyNumbers {
  multiplier: number;
  /** Nivel de la primera oleada. */
  startLevel: number;
  /** Enemigos por segundo en la primera oleada y cuánto crece en cada una. */
  spawnRate: number;
  spawnRateGrowth: number;
  /** Espera antes de la primera oleada. */
  firstWaveDelay: number;
}

export const DIFFICULTY: Record<DifficultyId, DifficultyNumbers> = {
  beginner: { multiplier: 1, startLevel: 1, spawnRate: 1.52, spawnRateGrowth: 0.48, firstWaveDelay: 0.8 },
  intermediate: { multiplier: 10, startLevel: 4, spawnRate: 2.1, spawnRateGrowth: 0.56, firstWaveDelay: 0.8 },
  expert: { multiplier: 30, startLevel: 8, spawnRate: 3.1, spawnRateGrowth: 0.68, firstWaveDelay: 0.8 },
  nightmare: { multiplier: 50, startLevel: 15, spawnRate: 9.2, spawnRateGrowth: 1, firstWaveDelay: 0.5 },
};

// ───────────────────────────── Modos ─────────────────────────────

export const COOP = {
  /** Vida con la que vuelve el caído al empezar la siguiente oleada. */
  reviveHealth: 0.5,
  /** Margen que la cámara deja entre los jugadores y el borde de la pantalla. */
  screenMargin: 34,
};

export const DUEL = { respawn: 2 };

export const GAME_SPEED: Record<SpeedId, number> = { slow: 0.5, normal: 1, fast: 2 };
