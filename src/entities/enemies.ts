/** Comportamiento de zombies, diablos y presos gigantes. */
import { BODIES, CELL, CONVICT, DECOY, DEVIL, FLAME, HUNT, PLAYER, REFUGE, SCORE, TURRET, ZOMBIE } from '../config/balance';
import type { EnemyKind } from '../config/types';
import { clamp, TAU, toDir8, turnTo } from '../core/math';
import type { Quarry, World } from '../modes/world';
import { dropCrate } from '../systems/crates';
import { grantMilestones } from '../systems/rewards';
import { ignite } from '../weapons/blasts';
import { damageObstacle } from '../weapons/fire';
import type { FlowField } from '../world/flow';
import { Tile } from '../world/map';
import { firstObstacle, hasClearWalk, hasSight, type Obstacle, pushFromCircle, resolveTerrain } from '../world/terrain';
import { hurtAgent } from './agents';
import type { Agent, Enemy, Shot } from './entities';
import { hurtPlayer } from './players';
import { roam } from './roam';

const center = (c: number): number => (c + 0.5) * CELL;

const NUMBERS = { zombie: ZOMBIE, devil: DEVIL, convict: CONVICT } as const;

export function spawnEnemy(w: World, kind: EnemyKind, x: number, y: number, speed: number): Enemy {
  const e = w.enemies.obtain();
  const data = NUMBERS[kind];
  e.id = w.newEnemyId();
  e.kind = kind;
  e.variant = w.rng.int(4);
  e.x = e.px = x;
  e.y = e.py = y;
  e.kx = e.ky = e.sx = e.sy = 0;
  e.dir = 2;
  e.dirDelay = 0;
  e.turn = TAU / 4;
  e.health = data.health;
  e.radius = data.radius;
  e.speed = speed;
  e.flank = w.rng.range(-1, 1);
  e.think = w.rng.int(6);
  e.target = -1;
  e.prey = null;
  e.foe = null;
  e.lure = null;
  e.blockedBy = null;
  e.entering = false;
  e.inX = e.inY = 0;
  e.attack = 0;
  e.attacking = false;
  e.rest = 0;
  e.stun = 0;
  e.flash = 0;
  e.burn = 0;
  e.fireIn = w.rng.range(0.6, 1.4);
  e.casting = 0;
  e.stompIn = 0;
  e.walk = w.rng.range(0, 40);
  e.dead = false;
  e.roaming = false;
  e.spotFor = e.restFor = 0;
  return e;
}

export function updateEnemies(w: World, dt: number): void {
  const list = w.enemies;
  for (let i = list.count - 1; i >= 0; i--) if (list.items[i].dead) list.releaseAt(i);
  if (list.count === 0) return;

  w.updateHunt();
  if (w.decoys.length > 0) {
    // Se recalculan solo si cae o estalla alguno, o si cambia el terreno.
    w.bait.zombie.aim(w.decoys);
    w.bait.devil.aim(w.decoys);
  }
  w.spatial.build(list);
  for (let i = 0; i < list.count; i++) {
    const e = list.items[i];
    e.px = e.x;
    e.py = e.y;
    e.flash = Math.max(0, e.flash - dt);
    if (e.burn > 0) {
      e.burn -= dt;
      scorchEnemy(w, e, e.burnRate * dt, e.burnOwner);
      if (e.dead) continue;
    }
    if (e.lure && !w.decoys.includes(e.lure)) {
      // Ya estalló: vuelve a perseguir de una vez.
      e.lure = null;
      e.think = 0;
    }
    if (--e.think <= 0) {
      e.think = 5 + (e.id % 3);
      if (!e.entering) chooseCourse(w, e);
    }
    let holding = act(w, e, dt);
    if (e.roaming) {
      e.spotFor -= dt;
      e.restFor -= dt;
      holding ||= e.restFor > 0;
    }
    walk(w, e, holding, dt);
  }
  separate(w);
  for (let i = 0; i < list.count; i++) settle(w, list.items[i]);
}

// ───────────────────────────── Rumbo ─────────────────────────────

const isAgent = (q: Quarry): q is Agent => 'squad' in q;
const radiusOf = (q: Quarry): number => (isAgent(q) ? BODIES[q.squad].radius : PLAYER.radius);
/** A quién persigue ahora. */
const quarryOf = (w: World, e: Enemy): Quarry | null => e.foe ?? (e.target >= 0 ? w.players[e.target] : null);
/** Su camino hasta la presa. El preso gigante sigue el de los zombies: rodea y rompe lo mismo que ellos. */
const pathOf = (w: World, e: Enemy): FlowField => w.hunt[e.kind === 'devil' ? 'devil' : 'zombie'];

function chooseCourse(w: World, e: Enemy): void {
  e.lure = heardDecoy(w, e);
  if (e.lure) {
    goToDecoy(w, e, e.lure);
    return;
  }
  const quarry = nearestQuarry(w, e);
  e.blockedBy = null;
  if (!quarry) {
    // Están todos detrás de una puerta cerrada: deambula, salvo que una torreta lo atraiga.
    e.foe = null;
    e.target = -1;
    if (breakTurret(w, e, Infinity)) e.roaming = false;
    else roam(w, e);
    return;
  }
  e.roaming = false;
  e.foe = isAgent(quarry) ? quarry : null;
  e.target = isAgent(quarry) ? -1 : quarry.index;

  const dx = quarry.x - e.x;
  const dy = quarry.y - e.y;
  const d = Math.hypot(dx, dy);
  if (breakTurret(w, e, quarry.alive ? d : Infinity)) return;
  if (d < HUNT.sight && hasClearWalk(w.terrain, e.x, e.y, quarry.x, quarry.y, e.radius * 0.9)) {
    // De lejos se abre hacia un lado; de cerca va directo. Así la horda rodea.
    const spread = e.flank * 0.55 * clamp((d - 2.2 * CELL) / (4 * CELL), 0, 1);
    steer(e, dx * Math.cos(spread) - dy * Math.sin(spread), dx * Math.sin(spread) + dy * Math.cos(spread));
    return;
  }
  followFlow(w, e, pathOf(w, e), dx, dy);
}

/** El señuelo que oye: el que le quede más cerca caminando, si suena a su alcance. El preso gigante no les hace caso. */
function heardDecoy(w: World, e: Enemy): Shot | null {
  if (w.decoys.length === 0 || e.kind === 'convict') return null;
  const path = w.bait[e.kind];
  return path.distanceAt(e.x, e.y) <= DECOY.lure ? w.decoys[path.goalAt(e.x, e.y)] ?? null : null;
}

/** Suelta a quien persiguiera, sea un jugador, un agente o una torreta, y camina hacia el ruido. */
function goToDecoy(w: World, e: Enemy, toy: Shot): void {
  e.target = -1;
  e.foe = e.prey = e.blockedBy = null;
  e.casting = 0;
  e.roaming = false;
  const dx = toy.x - e.x;
  const dy = toy.y - e.y;
  const d = Math.hypot(dx, dy);
  if (d >= HUNT.sight || !hasClearWalk(w.terrain, e.x, e.y, toy.x, toy.y, e.radius * 0.9)) {
    followFlow(w, e, w.bait[e.kind === 'devil' ? 'devil' : 'zombie'], dx, dy);
    return;
  }
  // Cada uno llega por su lado: así lo rodean.
  const spread = e.flank * 0.55 * clamp((d - 1.5 * CELL) / (4 * CELL), 0, 1);
  steer(e, dx * Math.cos(spread) - dy * Math.sin(spread), dx * Math.sin(spread) + dy * Math.cos(spread));
}

/** Si una torreta lo atrae, va a romperla. */
function breakTurret(w: World, e: Enemy, quarryDistance: number): boolean {
  e.prey = nearbyTurret(w, e, quarryDistance);
  if (!e.prey) return false;
  const first = firstObstacle(w.terrain, e.x, e.y, e.prey.x, e.prey.y);
  if (first?.car) {
    e.prey = null; // un auto en medio no se puede romper a golpes: mejor sigue su camino
    return false;
  }
  // Va derecho a ella. Si una barricada la protege, es lo primero que golpea.
  steer(e, e.prey.x - e.x, e.prey.y - e.y);
  e.blockedBy = first;
  return true;
}

/**
 * La presa que le queda más cerca caminando, en todo el mapa. A los que tiene al lado y sin nada en medio los mide en línea
 * recta, que es más exacto que contar casillas. null si la puerta cerrada de un refugio lo separa de todas.
 */
function nearestQuarry(w: World, e: Enemy): Quarry | null {
  const { quarry } = w.hunt;
  const field = pathOf(w, e);
  if (w.refuges.length > 0 && field.goalAt(e.x, e.y) < 0) return null;
  const current = quarryOf(w, e);
  // Un poco de terquedad evita que cambie de objetivo a cada paso.
  const loyalty = (q: Quarry): number => (q === current ? HUNT.stubbornness : 0);
  let best: Quarry | null = quarry[field.goalAt(e.x, e.y)] ?? null;
  let bestDistance = best ? field.distanceAt(e.x, e.y) - loyalty(best) : Infinity;
  for (const q of quarry) {
    const straight = Math.hypot(q.x - e.x, q.y - e.y);
    const d = straight - loyalty(q);
    // Sin camino a nadie, va hacia el más cercano aunque sea en línea recta.
    if (d >= bestDistance || (best && (straight > HUNT.sight || !hasClearWalk(w.terrain, e.x, e.y, q.x, q.y, e.radius * 0.9)))) continue;
    best = q;
    bestDistance = d;
  }
  return best;
}

/** La torreta que atrae a un enemigo: la más cercana, si le queda más cerca que su presa y sin muros del mapa en medio. */
function nearbyTurret(w: World, e: Enemy, quarryDistance: number): Obstacle | null {
  let best: Obstacle | null = null;
  let bestDistance = Math.min(TURRET.lure[e.kind], quarryDistance);
  for (const o of w.terrain.turrets) {
    const d = Math.hypot(o.x - e.x, o.y - e.y) / (o === e.prey ? TURRET.stubbornness : 1);
    if (d >= bestDistance || !hasSight(w.terrain, e.x, e.y, o.x, o.y)) continue;
    best = o;
    bestDistance = d;
  }
  return best;
}

/** Sigue el campo de flujo apuntando a la casilla más lejana a la que puede llegar en línea recta. */
export function followFlow(w: World, e: Enemy, flow: FlowField, dx: number, dy: number): void {
  const t = w.terrain;
  const start = t.cellIndex(e.x, e.y);
  let step = start < 0 ? -1 : flow.next[start];
  if (step < 0) {
    steer(e, dx, dy);
    return;
  }
  const blocker = t.grid[step];
  if (blocker && !(e.kind === 'devil' && blocker.kind !== 'barrel')) {
    e.blockedBy = blocker;
  } else {
    for (let i = 0; i < 6; i++) {
      const ahead = flow.next[step];
      if (ahead < 0 || t.grid[ahead]) break;
      const ax = center(ahead % t.cols);
      const ay = center(Math.floor(ahead / t.cols));
      if (!hasClearWalk(t, e.x, e.y, ax, ay, e.radius * 0.95)) break;
      step = ahead;
    }
  }
  steer(e, center(step % t.cols) - e.x, center(Math.floor(step / t.cols)) - e.y);
}

export function steer(e: Enemy, x: number, y: number): void {
  const d = Math.hypot(x, y);
  if (d < 1e-3) return;
  e.sx = x / d;
  e.sy = y / d;
}

// ───────────────────────────── Ataques ─────────────────────────────

/** Decide y ejecuta ataques. Devuelve true si se queda quieto en este tick. */
function act(w: World, e: Enemy, dt: number): boolean {
  if (e.prey && w.terrain.grid[e.prey.cell] !== e.prey) e.prey = null;
  if (e.foe && !e.foe.alive) {
    e.foe = null;
    e.think = 0;
  }
  const quarry = quarryOf(w, e);
  if (e.kind === 'devil') {
    stomp(w, e, dt);
    if (e.stun > 0) {
      e.stun -= dt;
      e.attacking = false;
      e.casting = 0;
      e.fireIn = Math.max(e.fireIn, 0.15);
      return false;
    }
    if (quarry && castFireball(w, e, quarry, dt)) return true;
  }
  if (e.entering) return false;

  e.rest = Math.max(0, e.rest - dt);
  const data = NUMBERS[e.kind];
  const inReach = (q: Quarry): boolean => q.alive && Math.hypot(q.x - e.x, q.y - e.y) < e.radius + radiusOf(q) + data.reach && (!e.lure || inTheWay(e, q));
  // Golpea a quien perseguía o, si aún no llega a él, a quien se le haya puesto en medio.
  const victim = quarry && inReach(quarry) ? quarry : w.hunt.quarry.find(inReach);
  const wall = !victim && e.blockedBy && isTouching(e, e.blockedBy) ? e.blockedBy : null;
  // Al señuelo también le pegan, aunque no le hacen nada.
  const toy = !victim && !wall && e.lure && Math.hypot(e.lure.x - e.x, e.lure.y - e.y) < e.radius + DECOY.room + data.reach ? e.lure : null;
  const idle = !victim && !wall && !toy;
  if (idle && !isCommitted(e)) {
    e.attacking = false;
    // Recién dado un golpe, el preso gigante se endereza antes de volver a caminar.
    return e.rest > CONVICT.attackEvery - CONVICT.recover;
  }
  if (!e.attacking) {
    e.attacking = true;
    e.attack = Math.max(data.attackWindup, e.rest);
  }
  const at = victim ?? wall ?? toy;
  if (at && !isCommitted(e)) {
    e.dir = toDir8(at.x - e.x, at.y - e.y);
    turnBody(e, at.x - e.x, at.y - e.y, dt);
  }
  e.attack -= dt;
  if (e.attack <= 0) {
    e.attack += data.attackEvery;
    if (e.kind === 'convict') e.rest = data.attackEvery;
    w.emit({ type: 'enemySwing', kind: e.kind, x: e.x, y: e.y, turn: headingOf(e), hit: !idle });
    if (idle) e.attacking = false; // se apartaron a tiempo: los puños dan en el suelo
    else if (wall) hitObstacle(w, wall, data.damage, e);
    else if (!victim) return true;
    else if (isAgent(victim)) hurtAgent(w, victim, data.damage);
    else hurtPlayer(w, victim, data.damage, { owner: -1, kind: 'enemy' });
  }
  return true;
}

/** Quien va hacia un señuelo suelta a los demás: solo golpea a quien se le atraviese en el camino. */
const inTheWay = (e: Enemy, q: Quarry): boolean => (q.x - e.x) * e.sx + (q.y - e.y) * e.sy > 0.6 * Math.hypot(q.x - e.x, q.y - e.y);

/** El preso gigante ya está bajando los puños: termina el golpe aunque no quede nadie debajo. */
const isCommitted = (e: Enemy): boolean => e.kind === 'convict' && e.attacking && e.attack < CONVICT.commit;

/** Hacia dónde mira un enemigo, en radianes. */
const headingOf = (e: Enemy): number => (e.kind === 'convict' ? e.turn : (e.dir / 8) * TAU);

/** Gira el cuerpo del preso gigante hacia un rumbo, sin pasarse de su velocidad de giro. Los demás cambian de lado de una vez. */
function turnBody(e: Enemy, dx: number, dy: number, dt: number): void {
  if (e.kind !== 'convict' || (dx === 0 && dy === 0)) return;
  const step = CONVICT.turn * dt;
  e.turn += clamp(turnTo(e.turn, Math.atan2(dy, dx)), -step, step);
}

const isTouching = (e: Enemy, o: Obstacle): boolean =>
  Math.max(Math.abs(o.x - e.x), Math.abs(o.y - e.y)) < CELL / 2 + e.radius + 5;

function hitObstacle(w: World, o: Obstacle, damage: number, e: Enemy): void {
  if (w.terrain.grid[o.cell] !== o) {
    e.blockedBy = null;
    return;
  }
  const d = Math.hypot(o.x - e.x, o.y - e.y) || 1;
  w.emit({ type: 'obstacleHit', kind: o.kind, x: o.x, y: o.y, dx: (o.x - e.x) / d, dy: (o.y - e.y) / d });
  o.health -= damage;
  o.flash = 0.1;
  if (o.health > 0) return;
  if (o.kind === 'barrel') ignite(w, o, -1);
  else destroyObstacle(w, o);
  e.blockedBy = null;
}

/** Rompe una barricada o una torreta. */
export function destroyObstacle(w: World, o: Obstacle): void {
  w.terrain.remove(o);
  w.emit({ type: 'obstacleBroken', kind: o.turret ? 'turret' : 'barricade', x: o.x, y: o.y });
}

/** El diablo aplasta las barricadas y torretas que alcanza a pisar. */
function stomp(w: World, e: Enemy, dt: number): void {
  e.stompIn -= dt;
  if (e.stompIn > 0) return;
  const cx = Math.floor(e.x / CELL);
  const cy = Math.floor(e.y / CELL);
  const reach = e.radius + DEVIL.stomp.reach;
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      const o = w.terrain.obstacleAt(x, y);
      if (!o || o.kind === 'barrel' || o.car) continue;
      const nx = clamp(e.x, x * CELL, (x + 1) * CELL);
      const ny = clamp(e.y, y * CELL, (y + 1) * CELL);
      if ((e.x - nx) ** 2 + (e.y - ny) ** 2 >= reach * reach) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y) || 1;
      damageObstacle(w, o, DEVIL.stomp.damage, -1, (o.x - e.x) / d, (o.y - e.y) / d);
      e.stompIn = DEVIL.stomp.every;
    }
  }
}

/** Prepara y lanza bolas de fuego a su presa, o a la torreta que lo atrae. Devuelve true mientras está lanzando. */
function castFireball(w: World, e: Enemy, quarry: Quarry, dt: number): boolean {
  const f = DEVIL.fireball;
  const target = e.prey ?? quarry;
  if (e.casting > 0) {
    e.dir = toDir8(target.x - e.x, target.y - e.y);
    e.casting -= dt;
    if (e.casting <= 0) {
      e.casting = 0;
      e.fireIn = f.every;
      const d = Math.hypot(target.x - e.x, target.y - e.y) || 1;
      const s = w.shots.obtain();
      s.kind = 'fireball';
      s.vx = ((target.x - e.x) / d) * f.speed;
      s.vy = ((target.y - e.y) / d) * f.speed;
      s.x = s.px = e.x + (s.vx / f.speed) * e.radius;
      s.y = s.py = e.y + (s.vy / f.speed) * e.radius;
      s.z = s.pz = 18;
      s.vz = 0;
      s.age = 0;
      s.owner = -1;
      s.damage = f.damage;
      s.blastRadius = 0;
      s.cluster = false;
      s.spin = 0;
      w.emit({ type: 'fireball', x: s.x, y: s.y });
    }
    return true;
  }
  e.fireIn -= dt;
  if (e.fireIn > 0 || e.entering || !(e.prey || quarry.alive)) return false;
  const d = Math.hypot(target.x - e.x, target.y - e.y);
  if (d > f.range || d < e.radius + PLAYER.radius + DEVIL.reach) return false;
  if (!hasSight(w.terrain, e.x, e.y, target.x, target.y)) {
    e.fireIn = 0.15;
    return false;
  }
  e.casting = f.windup;
  return true;
}

// ───────────────────────────── Movimiento ─────────────────────────────

function walk(w: World, e: Enemy, holding: boolean, dt: number): void {
  e.x += e.kx * dt;
  e.y += e.ky * dt;
  e.kx *= 0.84;
  e.ky *= 0.84;
  if (holding) return;

  if (e.entering) {
    e.sx = e.inX;
    e.sy = e.inY;
    if (isQueued(w, e)) return;
  }
  const slow = e.kind === 'devil' && e.stun > 0 ? DEVIL.stunnedSpeedFactor : 1;
  const step = e.speed * slow * (e.roaming ? REFUGE.roam.pace : 1) * dt;
  e.x += e.sx * step;
  e.y += e.sy * step;
  e.walk += step;
  face(e, dt);
  turnBody(e, e.sx, e.sy, dt);

  if (e.entering) {
    const cx = Math.floor(e.x / CELL);
    const cy = Math.floor(e.y / CELL);
    const inside = w.terrain.tile(cx, cy) === Tile.Gate
      && (e.x - center(cx)) * e.inX + (e.y - center(cy)) * e.inY >= 0;
    if (inside || w.terrain.tile(cx, cy) === Tile.Floor) {
      e.entering = false;
      e.think = 0;
    }
  }
}

/** Mientras cruza la entrada, espera a que avance quien va delante. */
function isQueued(w: World, e: Enemy): boolean {
  const n = w.spatial.query(e.x + e.inX * e.radius, e.y + e.inY * e.radius, e.radius + 8);
  for (let i = 0; i < n; i++) {
    const o = w.spatial.found[i];
    if (o !== e && (o.x - e.x) * e.inX + (o.y - e.y) * e.inY > 2) return true;
  }
  return false;
}

/** Gira el cuerpo hacia el rumbo, con un margen para no temblar entre dos direcciones. */
function face(e: Enemy, dt: number): void {
  const want = toDir8(e.sx, e.sy);
  if (want === e.dir) {
    e.dirDelay = 0;
    return;
  }
  e.dirDelay += dt;
  if (e.dirDelay > 0.09) {
    e.dir = want;
    e.dirDelay = 0;
  }
}

/** Separa a los enemigos que se pisan y hace que rodeen a quien les tapa el camino. */
function separate(w: World): void {
  const list = w.enemies;
  for (let i = 0; i < list.count; i++) {
    const e = list.items[i];
    if (e.entering || e.dead) continue;
    const n = w.spatial.query(e.x, e.y, e.radius + 17);
    for (let k = 0; k < n; k++) {
      const o = w.spatial.found[k];
      if (o.id <= e.id || o.entering) continue;
      let dx = o.x - e.x;
      let dy = o.y - e.y;
      const min = e.radius + o.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      let d = Math.sqrt(d2);
      if (d < 0.01) {
        // Exactamente encima: se separan en una dirección propia de la pareja.
        const angle = (e.id * 7 + o.id * 13) % 6.28;
        dx = Math.cos(angle);
        dy = Math.sin(angle);
        d = 1;
      }
      const overlap = (min - Math.sqrt(d2)) * 0.45;
      const nx = dx / d;
      const ny = dy / d;
      const share = yieldOf(e.kind, o.kind);
      e.x -= nx * overlap * 2 * share;
      e.y -= ny * overlap * 2 * share;
      o.x += nx * overlap * 2 * (1 - share);
      o.y += ny * overlap * 2 * (1 - share);
      slide(e, nx, ny);
      slide(o, -nx, -ny);
    }
  }
}

/**
 * Cuánto le toca apartarse al primero de dos que se pisan. El diablo pesa más que un zombie, y el preso gigante, más que nadie.
 * Entre dos presos cede el que llegó después: si se empujaran por igual, se atascarían en la entrada de un pasillo.
 */
function yieldOf(a: EnemyKind, b: EnemyKind): number {
  if (a === b) return a === 'convict' ? 0.08 : 0.5;
  if (a === 'convict') return b === 'devil' ? 0.25 : 0.04;
  if (b === 'convict') return a === 'devil' ? 0.75 : 0.96;
  return a === 'devil' ? 0.12 : 0.88;
}

/** Con alguien justo delante, se desvía de lado en vez de empujar. */
function slide(e: Enemy, nx: number, ny: number): void {
  if (e.attacking || e.sx * nx + e.sy * ny < 0.6) return;
  const side = e.flank >= 0 ? 1 : -1;
  e.x += -ny * side * 0.35;
  e.y += nx * side * 0.35;
}

/** Última palabra del tick: nadie queda dentro de un muro, de un jugador ni de un agente. */
function settle(w: World, e: Enemy): void {
  if (e.entering || e.dead) return;
  if (w.rules.collision) {
    for (const p of w.players) if (p.alive) pushFromCircle(e, e.radius, p.x, p.y, PLAYER.radius);
    for (const a of w.agents) if (a.alive && a.z <= 0) pushFromCircle(e, e.radius, a.x, a.y, BODIES[a.squad].radius);
  }
  if (e.lure) {
    pushFromCircle(e, e.radius, e.lure.x, e.lure.y, DECOY.room);
    pushFromCircle(e, e.radius, e.lure.x, e.lure.y + DECOY.gap.ahead, DECOY.gap.radius);
  }
  resolveTerrain(w.terrain, e, e.radius, false, true);
}

// ───────────────────────────── Daño ─────────────────────────────

/** Empujón que recibe cada uno, en proporción al de un zombie. Al preso gigante no lo mueve nada. */
const PUSHED = { zombie: 1, devil: 0.22, convict: 0 } as const;

/** Cuántas veces se le ha roto el uniforme a un preso gigante: 0, 1 o 2, según la vida que le queda. */
export const woundsOf = (e: Enemy): number => CONVICT.wounds.filter((k) => e.health <= CONVICT.health * k).length;

/** Quita vida. Si con eso el preso gigante cruza un tercio, avisa para que se vea. */
function drain(w: World, e: Enemy, damage: number): void {
  const before = e.kind === 'convict' ? woundsOf(e) : 0;
  e.health -= damage;
  if (e.kind !== 'convict' || e.health <= 0) return;
  const stage = woundsOf(e);
  if (stage > before) w.emit({ type: 'convictTorn', stage, x: e.x, y: e.y, turn: e.turn });
}

/**
 * `stuns`: el impacto aturde al diablo. Lo hacen los jugadores, pero no sus torretas ni sus agentes. `by`: jugador al que se le paga la
 * baja, o -1 si no es de nadie.
 */
export function hurtEnemy(
  w: World, e: Enemy, damage: number, dx: number, dy: number, knockback: number, blown: boolean, stuns = true, by = -1,
): void {
  if (e.dead) return;
  drain(w, e, damage);
  e.flash = 0.09;
  const weight = PUSHED[e.kind];
  e.kx += dx * knockback * weight;
  e.ky += dy * knockback * weight;
  if (e.kind === 'devil' && stuns) e.stun = DEVIL.stun;
  if (e.health > 0) {
    w.emit({ type: 'enemyHit', kind: e.kind, x: e.x, y: e.y, dx, dy, damage });
    return;
  }
  die(w, e, dx, dy, blown, false, by);
}

/** Le prende fuego a un enemigo por esos segundos, a tanta vida por segundo. Si ya ardía, se queda con lo peor de los dos fuegos. */
export function setAblaze(e: Enemy, seconds: number, rate: number, by: number): void {
  e.burnRate = e.burn > 0 ? Math.max(e.burnRate, rate) : rate;
  e.burn = Math.max(e.burn, seconds);
  e.burnOwner = by;
}

/**
 * Daño del fuego: no salpica, no empuja y no aturde. Quien muere así cae carbonizado. El diablo resiste la mitad y, en los mapas con
 * refugios, es inmune.
 */
export function scorchEnemy(w: World, e: Enemy, damage: number, by = -1): void {
  if (e.dead || (e.kind === 'devil' && w.refuges.length > 0)) return;
  drain(w, e, e.kind === 'devil' ? damage * FLAME.devilFactor : damage);
  if (e.health <= 0) die(w, e, 0, 0, false, true, by);
}

function die(w: World, e: Enemy, dx: number, dy: number, blown: boolean, burnt: boolean, by: number): void {
  e.dead = true;
  w.kills++;
  w.emit({ type: 'enemyDied', id: e.id, kind: e.kind, variant: e.variant, x: e.x, y: e.y, dx, dy, dir: e.dir, turn: headingOf(e), blown, burnt });
  if (w.survival) {
    w.addScore(w.combo.kill(SCORE[e.kind]));
    grantMilestones(w);
    w.economy?.kill(e.kind, by);
  }
  if (e.kind === 'devil') dropCrate(w, e.x, e.y);
  // Su caja sale cuando termina de caer: antes quedaría tapada por el cuerpo.
  if (e.kind === 'convict') dropCrate(w, e.x, e.y, CONVICT.crateDelay);
}
