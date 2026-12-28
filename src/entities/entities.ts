/** Datos de todo lo que se mueve o se coloca en la partida. */
import { PLAYER } from '../config/balance';
import type { CharacterId, EnemyKind, RefugeKind, SmokeId, SodaId, SquadId, TurretId, WeaponId } from '../config/types';
import type { Obstacle } from '../world/terrain';
import type { Arsenal } from '../weapons/arsenal';

/** Lo que un jugador pide en un tick. */
export interface Command {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
  /** Acaba de tocar dos veces seguidas una misma dirección. */
  dash: boolean;
  fire: boolean;
  /** El disparo se pulsó en este tick (no viene mantenido). */
  firePressed: boolean;
  cycle: -1 | 0 | 1;
  /** Pulsó la tecla de recargar. */
  reload: boolean;
  select: WeaponId | null;
  /** Tecla del 1 al 0 que pulsó, contada desde 0. Manda sobre `select` donde el jugador escoge qué va en cada una. */
  key: number | null;
  /** Equipo de apoyo al que le ordena quedarse en su lugar o, si ya está quieto, volver a seguirlo. */
  order: SquadId | null;
}

export const IDLE: Readonly<Command> = { x: 0, y: 0, dash: false, fire: false, firePressed: false, cycle: 0, reload: false, select: null, key: null, order: null };

/** Lo que un jugador tiene abierto frente a una caja de refugio. */
export interface Counter {
  chest: RefugeKind;
  /** Lo que señala: algo de lo que se vende o una de sus armas, primero las de las teclas y después las guardadas. */
  zone: 'goods' | 'keys';
  at: number;
  /** Arma que levantó para ponerla en otra tecla. */
  held: WeaponId | null;
  /** Dirección que mantiene apretada y segundos para dar otro paso. */
  dx: number;
  dy: number;
  wait: number;
}

export interface Player {
  index: number;
  character: CharacterId;
  arsenal: Arsenal;
  x: number;
  y: number;
  /** Posición en el tick anterior, para interpolar al dibujar. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Mirada, 0-7. */
  dir: number;
  /** Tiempo que lleva pidiendo otra mirada (margen al soltar diagonales). */
  turnDelay: number;
  health: number;
  alive: boolean;
  invulnerable: number;
  /** Segundos que faltan para que vuelva: en Duelo, siempre; en los demás modos, solo si había bebido la botella de revivir. En 0, no espera nada. */
  respawnIn: number;
  /** Momento de la partida en que volvió con esa botella por última vez, o -1. */
  returnedAt: number;
  /** Tiempo desde que murió. */
  deadFor: number;
  walk: number;
  moving: boolean;
  recoil: number;
  /** Cuánto han girado los cañones de su minigun, en radianes, y a qué velocidad. */
  spin: number;
  whirl: number;
  flash: number;
  kills: number;
  /** En Duelo: segundos que sigue ardiendo, daño por segundo antes de reducirlo y quién le prendió fuego. */
  burn: number;
  burnRate: number;
  burnOwner: number;
  /** Torreta o barricada que está desmontando y tiempo que lleva en ello. */
  dismantling: Obstacle | null;
  dismantled: number;
  /** Monedas. Solo cuentan en los mapas con refugios. */
  money: number;
  /** La caja que tiene abierta, o null. */
  counter: Counter | null;
  /** Botellas que ya bebió y cuántas: su efecto dura hasta que muera. La de revivir es la única que suma, y cada muerte gasta una. */
  sodas: Map<SodaId, number>;
  /** La que está bebiendo y los segundos que le faltan. */
  drinking: { id: SodaId; left: number } | null;
  /** Va corriendo, y segundos que lleva sin apretar ninguna dirección. */
  running: boolean;
  coasting: number;
}

export function createPlayer(index: number, character: CharacterId, arsenal: Arsenal): Player {
  return {
    index, character, arsenal,
    x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0,
    dir: 2, turnDelay: 0,
    health: PLAYER.maxHealth, alive: true, invulnerable: 0, respawnIn: 0, returnedAt: -1, deadFor: 0,
    walk: 0, moving: false, recoil: 0, spin: 0, whirl: 0, flash: 0, kills: 0,
    burn: 0, burnRate: 0, burnOwner: -1,
    dismantling: null, dismantled: 0, money: 0, counter: null, sodas: new Map(), drinking: null, running: false, coasting: 0,
  };
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  variant: number;
  x: number;
  y: number;
  px: number;
  py: number;
  /** Velocidad por empujones, aparte de la caminata. */
  kx: number;
  ky: number;
  /** Dirección a la que quiere caminar. */
  sx: number;
  sy: number;
  dir: number;
  dirDelay: number;
  /** Hacia dónde mira el preso gigante, en radianes: gira poco a poco, no a saltos de un octavo. */
  turn: number;
  health: number;
  radius: number;
  speed: number;
  /** Tendencia propia a rodear por un lado (-1 a 1). */
  flank: number;
  /** Ticks para volver a pensar el rumbo. */
  think: number;
  /** Jugador al que persigue, o -1 si va por un agente. */
  target: number;
  /** Torreta que tiene cerca y que va a romper antes que seguir a su presa. */
  prey: Obstacle | null;
  /** Agente, soldado o Juggernaut al que persigue; null si va por un jugador. */
  foe: Agent | null;
  /** Señuelo que oye: mientras suene va por él y no persigue a nadie. */
  lure: Shot | null;
  /** Obstáculo que le cierra el paso y que va a golpear. */
  blockedBy: Obstacle | null;
  /** Aún está cruzando la entrada desde fuera. */
  entering: boolean;
  inX: number;
  inY: number;
  /** Tiempo para el siguiente golpe; el golpe se da al llegar a 0. */
  attack: number;
  attacking: boolean;
  /** Preso gigante: segundos que faltan para que pueda dar otro golpe. */
  rest: number;
  stun: number;
  flash: number;
  /** Segundos que sigue ardiendo, daño que recibe en cada uno y quién le prendió fuego. */
  burn: number;
  burnRate: number;
  burnOwner: number;
  /** Bola de fuego: espera y preparación. */
  fireIn: number;
  casting: number;
  /** Espera hasta el siguiente pisotón del diablo. */
  stompIn: number;
  walk: number;
  dead: boolean;
  /** Deambula cerca de un refugio cerrado: sus presas están adentro. */
  roaming: boolean;
  /** Hacia dónde camina mientras tanto, segundos que le quedan para llegar y segundos que sigue quieto. */
  spotX: number;
  spotY: number;
  spotFor: number;
  restFor: number;
}

export const createEnemy = (): Enemy => ({
  id: 0, kind: 'zombie', variant: 0,
  x: 0, y: 0, px: 0, py: 0, kx: 0, ky: 0, sx: 0, sy: 0,
  dir: 2, dirDelay: 0, turn: 0, health: 0, radius: 0, speed: 0, flank: 0,
  think: 0, target: -1, prey: null, foe: null, lure: null, blockedBy: null,
  entering: false, inX: 0, inY: 0,
  attack: 0, attacking: false, rest: 0, stun: 0, flash: 0, burn: 0, burnRate: 0, burnOwner: -1, fireIn: 0, casting: 0, stompIn: 0, walk: 0, dead: false,
  roaming: false, spotX: 0, spotY: 0, spotFor: 0, restFor: 0,
});

/** Mecanismo de una torreta. Su lugar, su vida y su dueño están en el obstáculo que ocupa. */
export interface Turret {
  id: TurretId;
  /** Hacia dónde apunta, en radianes. */
  angle: number;
  /** Enemigo al que apunta. Los enemigos se reutilizan: vale solo si conserva este número. */
  target: Enemy | null;
  targetId: number;
  /** Ticks para volver a buscar objetivo. */
  scan: number;
  cooldown: number;
  /** Retroceso del último disparo, de 1 a 0. */
  recoil: number;
  /** Disparos hechos: el lanzacohetes alterna sus dos cajones. */
  shots: number;
}

export const createTurret = (id: TurretId, angle: number): Turret => ({
  id, angle, target: null, targetId: 0, scan: 0, cooldown: 0, recoil: 0, shots: 0,
});

/** Agente o soldado que bajó del helicóptero: sigue a su jefe y pelea solo, siempre con el arma de su equipo. */
export interface Agent {
  id: number;
  squad: SquadId;
  /** Quién es dentro de su equipo: su nombre está en config/agents.ts. */
  person: number;
  /** Jugador que lo pidió y jugador al que sigue: son distintos si el primero está caído. */
  owner: number;
  leader: number;
  x: number;
  y: number;
  /** Posición en el tick anterior, para interpolar al dibujar. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Altura sobre el suelo, mientras lo bajan del helicóptero, y la del tick anterior. */
  z: number;
  pz: number;
  /** Hacia dónde apunta, en radianes. */
  aim: number;
  health: number;
  alive: boolean;
  invulnerable: number;
  walk: number;
  moving: boolean;
  recoil: number;
  flash: number;
  /** Giro de los cañones de la minigun, en radianes, y a qué velocidad van. */
  spin: number;
  whirl: number;
  /** Su puesto alrededor del jefe: hacia qué lado y a qué distancia. */
  postAngle: number;
  postDistance: number;
  /** Lugar que le ordenaron cuidar, o null si sigue a su jefe. */
  guard: { x: number; y: number } | null;
  /** Ese lugar es donde murió su jefe: nadie se lo ordenó. */
  vigil: boolean;
  /** Enemigo al que apunta. Los enemigos se reutilizan: vale solo si conserva este número. */
  target: Enemy | null;
  targetId: number;
  /** Ticks para volver a buscar objetivo. */
  scan: number;
  /** Segundos para poder empezar otra ráfaga, balas que le quedan a la actual y segundos para la siguiente de ellas. */
  cooldown: number;
  burst: number;
  gap: number;
  /** Balas en su cargador, segundos que le faltan a su recarga y segundos que lleva sin nadie a la vista. */
  rounds: number;
  reloading: number;
  calm: number;
  /** Segundos que lleva con alguien encima y segundos que seguirá retrocediendo. */
  pressed: number;
  wary: number;
  /** Por qué lado está rodeando un fuego: 1 o -1; 0 si no rodea ninguno. */
  veer: number;
}

/** Un pedido de apoyo: la granada que echa humo y el helicóptero que trae. */
export interface Airlift {
  squad: SquadId;
  owner: number;
  /** Donde quedó la granada. El helicóptero flota sobre ese punto. */
  x: number;
  y: number;
  /** Hacia dónde rodó la granada, en radianes. */
  heading: number;
  /** Hacia dónde vuela: 1 a la derecha y -1 a la izquierda. */
  side: 1 | -1;
  /** Segundos desde que empezó a soltar humo. */
  age: number;
  /** Segundos desde que el helicóptero entró en escena; negativo mientras no llega o espera su turno. */
  flight: number;
  /** Quiénes vienen, uno por cuerda. */
  people: readonly number[];
  /** Dónde toca el suelo cada cuerda. Se decide al soltarlas; antes está vacío. */
  spots: { x: number; y: number }[];
  /** Cuántos ya bajaron. */
  landed: number;
  /** El Juggernaut mientras baja: ya está en la partida, disparando desde el cable. */
  hanging: Agent | null;
}

/** `shell` es el proyectil del mortero y `missile`, el cohete de una torreta. */
export type ShotKind = 'grenade' | 'molotov' | 'decoy' | SmokeId | 'rocket' | 'fireball' | 'shell' | 'missile';

export interface Shot {
  kind: ShotKind;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Altura sobre el suelo. Solo cuenta en el mortero, que estalla al caer; en lo demás es visual. */
  z: number;
  pz: number;
  vz: number;
  age: number;
  owner: number;
  damage: number;
  blastRadius: number;
  cluster: boolean;
  spin: number;
  /** Señuelo: segundos que lleva sonando desde que cayó, o -1 si sigue en el aire. En los demás, siempre -1. */
  ringing: number;
}

export const createShot = (): Shot => ({
  kind: 'grenade', x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, z: 0, pz: 0, vz: 0,
  age: 0, owner: -1, damage: 0, blastRadius: 0, cluster: false, spin: 0, ringing: -1,
});

/** El fuego que dejó un molotov en el piso. */
export interface Fire {
  x: number;
  y: number;
  radius: number;
  age: number;
  /** Jugador que lo lanzó: cobra las bajas. */
  owner: number;
  /** Vida por segundo que pierde un zombie que arde. */
  damage: number;
  /** Hasta dónde llega en cada dirección, repartidas por la vuelta completa: lo detienen los muros y los autos. */
  reach: readonly number[];
  /** Los autos y surtidores que toca. */
  cars: readonly Obstacle[];
  /** Con qué versión del terreno se midió. */
  version: number;
}

/** Mina claymore o carga remota. */
export interface Trap {
  kind: 'claymore' | 'charge';
  x: number;
  y: number;
  dir: number;
  owner: number;
  age: number;
  damage: number;
  blastRadius: number;
  cluster: boolean;
}

export const createTrap = (): Trap => ({
  kind: 'claymore', x: 0, y: 0, dir: 0, owner: 0, age: 0, damage: 0, blastRadius: 0, cluster: false,
});

export interface Crate {
  x: number;
  y: number;
  active: boolean;
  /** Segundos para reaparecer. */
  timer: number;
  /** Las cajas del mapa reaparecen; las que deja un diablo, no. */
  permanent: boolean;
  born: number;
}

export type BlastSource = 'barrel' | 'car' | 'tank' | 'grenade' | 'claymore' | 'rocket' | 'charge' | 'mortar' | 'launcher' | 'cluster';

export interface Blast {
  x: number;
  y: number;
  radius: number;
  damage: number;
  /** Jugador dueño de la explosión, o -1 si no es de nadie. */
  owner: number;
  source: BlastSource;
  /** La disparó una torreta, no la mano de un jugador. */
  automatic: boolean;
  delay: number;
}

export const createBlast = (): Blast => ({
  x: 0, y: 0, radius: 0, damage: 0, owner: -1, source: 'barrel', automatic: false, delay: 0,
});
