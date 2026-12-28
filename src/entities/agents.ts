/** Agentes, soldados y Juggernaut del apoyo en helicóptero: escoltan a su jefe o cuidan un punto, disparan a lo que se acerca y retroceden si los rodean. */
import { AGENT, BARREL, BODIES, CELL, PLAYER, SQUAD_GUNS, WHIRL } from '../config/balance';
import type { SquadId } from '../config/types';
import { clamp, lerp, TAU, turnTo } from '../core/math';
import type { World } from '../modes/world';
import { inDoorway, type Lead, leadOf, sameRoom } from '../systems/refuges';
import type { WeaponStats } from '../systems/unlocks';
import { fireBullet, openTo } from '../weapons/fire';
import { detour, type FlowField } from '../world/flow';
import { castGrid, hasClearWalk, isFree, pushFromCircle, resolveTerrain } from '../world/terrain';
import type { Agent, Enemy, Player } from './entities';
import { nearFire, shunFire } from './shun';

const statsOf = (squad: SquadId): WeaponStats => ({ ...SQUAD_GUNS[squad].stats, cluster: false, magazine: SQUAD_GUNS[squad].magazine?.size ?? 0 });
/** Lo que hace el arma de cada equipo, siempre igual: las mejoras del combo no les llegan. */
const GUN_STATS: Readonly<Record<SquadId, WeaponStats>> = {
  fbi: statsOf('fbi'),
  army: statsOf('army'),
  heavy: statsOf('heavy'),
};
/** Lo más que un choque puede desplazarlos en un tick, como al jugador. */
const MAX_PUSH = 5;
/** Con menos espacio que este entre dos cuerpos, sean agentes o jugadores, se apartan. */
const ELBOW_ROOM = 12;
/** Vistas desde arriba, las distancias hacia arriba y hacia abajo se ven más cortas. */
const FLATTEN = 0.86;

interface Point { x: number; y: number }

export function addAgent(w: World, person: number, owner: number, x: number, y: number, aim: number, squad: SquadId = 'fbi'): Agent {
  const agent: Agent = {
    id: w.newAgentId(), squad, person, owner, leader: owner,
    x, y, px: x, py: y, vx: 0, vy: 0, z: 0, pz: 0, aim,
    health: BODIES[squad].maxHealth, alive: true, invulnerable: AGENT.landingGuard,
    walk: 0, moving: false, recoil: 0, flash: 0, spin: 0, whirl: 0, postAngle: 0, postDistance: 0, guard: null, vigil: false,
    target: null, targetId: 0, scan: 0,
    // Cada uno empieza a su tiempo: si no, los tres dispararían a la vez para siempre.
    cooldown: w.rng.range(0, SQUAD_GUNS[squad].burst / GUN_STATS[squad].rate), burst: 0, gap: 0,
    rounds: GUN_STATS[squad].magazine, reloading: 0, calm: 0,
    pressed: 0, wary: 0, veer: 0,
  };
  w.agents.push(agent);
  w.regroup = true;
  return agent;
}

export function updateAgents(w: World, dt: number): void {
  if (w.agents.length === 0) return;
  if (w.agents.some((a) => !a.alive)) {
    w.agents = w.agents.filter((a) => a.alive);
    w.regroup = true;
  }
  for (const a of w.agents) {
    const leader = leaderOf(w, a);
    if (leader.index === a.leader) continue;
    a.leader = leader.index;
    w.regroup = true;
  }
  if (w.economy && w.mode === 'coop') recallNear(w);
  if (w.regroup) {
    w.regroup = false;
    for (const p of w.players) formUp(w, p);
  }
  for (const a of w.agents) {
    a.px = a.x;
    a.py = a.y;
    a.pz = a.z;
    a.spin += a.whirl * dt;
    a.whirl = Math.max(0, a.whirl - WHIRL.slows * dt);
    a.recoil = Math.max(0, a.recoil - dt * 9);
    a.flash = Math.max(0, a.flash - dt);
    a.invulnerable = Math.max(0, a.invulnerable - dt);
    // Puede quedar un poco por debajo de cero para no perder fracciones de cadencia.
    a.cooldown = Math.max(-dt, a.cooldown - dt);
    a.gap = Math.max(-dt, a.gap - dt);
    const leader = w.players[a.leader];
    const lead = leadOf(w, a, leader);
    // Mientras lo bajan con el cable solo dispara.
    if (a.z <= 0) {
      if (!a.guard) w.flows[leader.index].escort.update(leader.x, leader.y);
      move(w, a, lead, dt);
    }
    fight(w, a, a.guard ?? lead, dt);
  }
}

/**
 * Orden de un jugador a uno de sus equipos. Si alguno lo sigue, se quedan donde están; quienes ya cuidaban un punto no se
 * mueven de él, y así se cubren varios. Si ya están todos quietos, vuelven a seguirlo. Quien sigue en el aire no la recibe.
 */
export function orderSquad(w: World, p: Player, squad: SquadId): void {
  const team = w.agents.filter((a) => a.alive && a.z <= 0 && a.squad === squad && a.owner === p.index);
  const stay = team.some((a) => !a.guard);
  for (const a of team) {
    a.guard = stay ? a.guard ?? { x: a.x, y: a.y } : null;
    a.vigil &&= stay;
  }
  w.regroup = true;
}

/**
 * Su jefe murió, pero va a volver: los que lo seguían se reparten alrededor de donde cayó y cuidan ese sitio hasta que los llame. Quienes ya
 * cuidaban un punto siguen en el suyo. Con una puerta cerrada de por medio, se quedan de su lado.
 */
export function holdGround(w: World, p: Player): void {
  const { vigil } = w.flows[p.index];
  if (!vigil) return;
  vigil.x = p.x;
  vigil.y = p.y;
  const taken: Point[] = [];
  for (const a of w.agents) {
    if (!a.alive || a.z > 0 || a.owner !== p.index || a.guard) continue;
    a.guard = vigilPost(w, a, leadOf(w, a, p), taken);
    a.vigil = true;
    taken.push(a.guard);
  }
  w.regroup = true;
}

/** El puesto que ya tenía junto a su jefe o, si ahí no cabe, el libre que le quede más cerca. */
function vigilPost(w: World, a: Agent, lead: Lead, taken: readonly Point[]): Point {
  const { radius } = BODIES[a.squad];
  const free = (o: Point): boolean => taken.every((t) => Math.hypot(t.x - o.x, t.y - o.y) >= radius * 2 + ELBOW_ROOM);
  const own = postOf(w, a, lead);
  if (own && free(own)) return own;
  let best: Point | null = null;
  let nearest = Infinity;
  for (let ring = 1; ring <= 4; ring++) {
    for (let k = 0; k < 12; k++) {
      const angle = (k / 12) * TAU;
      const spot = postOf(w, { ...a, postAngle: angle, postDistance: ring * CELL }, lead);
      const d = spot && free(spot) ? Math.hypot(spot.x - a.x, spot.y - a.y) : Infinity;
      if (d >= nearest) continue;
      best = spot;
      nearest = d;
    }
  }
  return best ?? { x: a.x, y: a.y };
}

/** Alguien acaba de tocar el suelo. Si su jefe lo pidió antes de morir y volver, también cuida el sitio: el lugar donde bajó. `age`: segundos desde que lo pidió. */
export function stayIfLate(w: World, a: Agent, age: number): void {
  const own = w.players[a.owner];
  if (own.alive ? w.time - age >= own.returnedAt : own.respawnIn <= 0) return;
  a.guard = { x: a.x, y: a.y };
  a.vigil = true;
}

/** En Cooperativo no hay teclas para llamar a los que cuidan el sitio donde murió su jefe: vuelven con él cuando se les acerca. */
function recallNear(w: World): void {
  for (const a of w.agents) {
    const own = w.players[a.owner];
    if (!a.vigil || !own.alive || Math.hypot(own.x - a.x, own.y - a.y) >= AGENT.recall) continue;
    a.vigil = false;
    a.guard = null;
    w.regroup = true;
  }
}

/** Quien lo pidió. En Cooperativo, mientras está caído, siguen a su compañero. */
function leaderOf(w: World, a: Agent): Player {
  const own = w.players[a.owner];
  // Si no queda nadie en pie pero alguien va a volver, no cambian de jefe mientras tanto.
  return own.alive ? own : w.players.find((p) => p.alive) ?? (w.economy ? w.players[a.leader] : own);
}

// ───────────────────────────── Formación ─────────────────────────────

export interface Post { angle: number; distance: number }

/** Puestos para `n` agentes: rondas parejas alrededor del jefe, tantas como hagan falta. */
export function postsFor(n: number): Post[] {
  const rings: { distance: number; room: number }[] = [];
  let room = 0;
  while (room < n) {
    const last = rings[rings.length - 1];
    rings.push(AGENT.rings[rings.length] ?? { distance: last.distance + 0.85 * CELL, room: last.room + 3 });
    room += rings[rings.length - 1].room;
  }
  const posts: Post[] = [];
  let left = n;
  rings.forEach((ring, k) => {
    const here = k === rings.length - 1 ? left : Math.round((left * ring.room) / room);
    // Cada ronda empieza corrida respecto a la anterior: así nadie queda justo detrás de otro.
    for (let i = 0; i < here; i++) posts.push({ angle: -TAU / 6 + k * 0.5 + (i / here) * TAU, distance: ring.distance });
    left -= here;
    room -= ring.room;
  });
  return posts;
}

/** Reparte los puestos de un jugador entre quienes lo siguen: cada uno es para el que lo tenga más cerca. */
function formUp(w: World, leader: Player): void {
  const waiting = w.agents.filter((a) => a.leader === leader.index && !a.guard && a.z <= 0);
  for (const { angle, distance } of postsFor(waiting.length)) {
    const x = leader.x + Math.cos(angle) * distance;
    const y = leader.y + Math.sin(angle) * distance * FLATTEN;
    let best = 0;
    for (let i = 1; i < waiting.length; i++) {
      if (Math.hypot(waiting[i].x - x, waiting[i].y - y) < Math.hypot(waiting[best].x - x, waiting[best].y - y)) best = i;
    }
    const [agent] = waiting.splice(best, 1);
    agent.postAngle = angle;
    agent.postDistance = distance;
  }
}

/**
 * Dónde está su puesto ahora. Junto a un muro se acerca al jefe; en un pasillo angosto no hay puesto que valga. Si el jefe está en un
 * refugio, su puesto también, y nunca en el marco de la puerta ni en el fuego.
 */
function postOf(w: World, a: Agent, leader: Lead): { x: number; y: number } | null {
  const { radius } = BODIES[a.squad];
  for (const k of [1, 0.7, 0.45]) {
    const x = leader.x + Math.cos(a.postAngle) * a.postDistance * k;
    const y = leader.y + Math.sin(a.postAngle) * a.postDistance * k * FLATTEN;
    if (isFree(w.terrain, x, y, radius, true, true) && hasClearWalk(w.terrain, leader.x, leader.y, x, y, radius * 0.9)
      && sameRoom(w, leader, x, y) && !inDoorway(w, x, y) && !nearFire(w, x, y, radius)) return { x, y };
  }
  return null;
}

// ───────────────────────────── Movimiento ─────────────────────────────

function move(w: World, a: Agent, leader: Lead, dt: number): void {
  const { radius, stride } = BODIES[a.squad];
  const back = retreat(w, a, a.guard ?? leader, dt);
  const [vx, vy] = back ?? (a.guard ? goBack(w, a, a.guard) : follow(w, a, leader));
  const [ex, ey] = elbowRoom(w, a);
  const [gx, gy] = w.fires.length > 0 ? shunFire(w, a, vx + ex, vy + ey, back ? null : a.guard ?? leader) : [vx + ex, vy + ey];
  // Acelera y frena en unos pocos ticks: así no da tirones al cambiar de idea.
  a.vx += (gx - a.vx) * 0.35;
  a.vy += (gy - a.vy) * 0.35;
  const speed = Math.hypot(a.vx, a.vy);
  a.moving = speed > 14;
  if (!a.moving) a.vx = a.vy = 0;

  const ox = a.x;
  const oy = a.y;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  if (w.rules.collision && w.enemies.count > 0) {
    const n = w.spatial.query(a.x, a.y, radius + 24);
    for (let i = 0; i < n; i++) pushFromCircle(a, radius, w.spatial.found[i].x, w.spatial.found[i].y, w.spatial.found[i].radius);
  }
  resolveTerrain(w.terrain, a, radius, true, w.rules.collision);
  const d = Math.hypot(a.x - ox, a.y - oy);
  if (d > MAX_PUSH) {
    a.x = ox + ((a.x - ox) / d) * MAX_PUSH;
    a.y = oy + ((a.y - oy) / d) * MAX_PUSH;
  }
  if (!a.moving) return;
  const steps = Math.floor((a.walk * 2) / stride);
  a.walk += speed * dt;
  // El Juggernaut pisa tan fuerte que se nota.
  if (a.squad === 'heavy' && Math.floor((a.walk * 2) / stride) !== steps) w.emit({ type: 'agentStep', x: a.x, y: a.y });
}

/** Si lo rodean, camina hacia atrás sin alejarse de su jefe o del punto que cuida. Devuelve null si no hace falta. */
function retreat(w: World, a: Agent, anchor: Point, dt: number): [number, number] | null {
  const body = BODIES[a.squad];
  a.wary = Math.max(0, a.wary - dt);
  const hurt = a.health < body.wounded;
  const reach = hurt ? 112 : 84;
  let danger = 0;
  let nearest = Infinity;
  let awayX = 0;
  let awayY = 0;
  const n = w.enemies.count > 0 ? w.spatial.query(a.x, a.y, reach) : 0;
  for (let i = 0; i < n; i++) {
    const e = w.spatial.found[i];
    const dx = a.x - e.x;
    const dy = a.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const k = 1 - d / reach;
    danger += k;
    awayX += (dx / d) * k;
    awayY += (dy / d) * k;
    nearest = Math.min(nearest, d);
  }
  const close = nearest < (hurt ? body.woundedClose : body.tooClose) || danger > (hurt ? 0.7 : 1.7);
  a.pressed = close ? a.pressed + dt : 0;
  if (a.pressed > (hurt ? AGENT.reaction / 2 : AGENT.reaction)) a.wary = 0.35;
  if (a.wary <= 0 || n === 0) return null;

  // Cuanto más lejos está, más tira hacia él.
  const home = Math.hypot(anchor.x - a.x, anchor.y - a.y) || 1;
  if (!a.guard && home > body.regroup) return null;
  const leash = a.guard ? AGENT.postLeash : AGENT.leash;
  const pull = clamp((home - leash.from) / leash.over, 0, leash.max);
  const away = Math.hypot(awayX, awayY) || 1;
  const heading = Math.atan2((awayY / away) * (1 - pull) + ((anchor.y - a.y) / home) * pull, (awayX / away) * (1 - pull) + ((anchor.x - a.x) / home) * pull);
  const pace = hurt ? body.flee : body.backpedal;
  // Contra un muro busca otra salida; si no hay, se queda y pelea.
  for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
    const dx = Math.cos(heading + turn);
    const dy = Math.sin(heading + turn);
    if (isFree(w.terrain, a.x + dx * 20, a.y + dy * 20, body.radius, true, true)) return [dx * pace, dy * pace];
  }
  return [0, 0];
}

/** Va hacia su puesto alrededor del jefe. */
function follow(w: World, a: Agent, leader: Lead): [number, number] {
  const { radius, walk, run, hurry } = BODIES[a.squad];
  const post = postOf(w, a, leader);
  const { x, y } = post ?? leader;
  const d = Math.hypot(x - a.x, y - a.y);
  // Sin puesto libre basta con quedarse cerca. Con uno, tolera unos pasos antes de volver a moverse.
  if (d < (post ? (a.moving ? 6 : 18) : radius + PLAYER.radius + ELBOW_ROOM + 6)) return [0, 0];
  const [dx, dy] = course(w, a, x, y, leader.path);
  // Cuanto más atrás se queda, más aprieta el paso.
  const behind = hurry.over > 0 ? clamp((d - hurry.from) / hurry.over, 0, 1) : d > hurry.from ? 1 : 0;
  const speed = Math.min(lerp(walk, run, behind), d * 5);
  return [dx * speed, dy * speed];
}

/** Vuelve al punto que cuida si algo lo sacó de ahí. */
function goBack(w: World, a: Agent, guard: Point): [number, number] {
  const body = BODIES[a.squad];
  // Alguien colocó algo justo encima: desde ahora cuida el lugar en el que está.
  if (!isFree(w.terrain, guard.x, guard.y, body.radius * 0.9, true, true)) {
    a.guard = { x: a.x, y: a.y };
    return [0, 0];
  }
  const d = Math.hypot(guard.x - a.x, guard.y - a.y);
  if (d < (a.moving ? 2.5 : 9)) return [0, 0];
  const fits = body.radius * 0.9;
  const to = hasClearWalk(w.terrain, a.x, a.y, guard.x, guard.y, fits) ? guard : detour(w.terrain, a, guard, fits);
  if (!to) {
    // Sin camino, espera donde está a que se abra. El sitio donde murió su jefe puede quedarle más lejos de lo que busca un desvío.
    const site = a.vigil ? w.flows[a.owner].vigil : null;
    if (!site) return [0, 0];
    site.path.update(site.x, site.y);
    if (site.path.distanceAt(a.x, a.y) === Infinity) return [0, 0];
    const [dx, dy] = course(w, a, guard.x, guard.y, site.path);
    return [dx * body.run, dy * body.run];
  }
  const far = Math.hypot(to.x - a.x, to.y - a.y) || 1;
  const speed = Math.min(body.walk, d * 5);
  return [((to.x - a.x) / far) * speed, ((to.y - a.y) / far) * speed];
}

/** Rumbo hacia un punto: derecho si puede o, si no, por el camino que lleva hasta su jefe. */
function course(w: World, a: Agent, x: number, y: number, path: FlowField): [number, number] {
  const t = w.terrain;
  const fits = BODIES[a.squad].radius * 0.95;
  if (!hasClearWalk(t, a.x, a.y, x, y, fits)) {
    const { next } = path;
    const start = t.cellIndex(a.x, a.y);
    let step = start < 0 ? -1 : next[start];
    // Lo único que queda por delante es una defensa que cierra el paso: espera a que se abra.
    if (step >= 0 && t.grid[step]) return [0, 0];
    for (let i = 0; i < 6 && step >= 0; i++) {
      const ahead = next[step];
      if (ahead < 0 || t.grid[ahead]) break;
      const c = t.centerOf(ahead);
      if (!hasClearWalk(t, a.x, a.y, c.x, c.y, fits)) break;
      step = ahead;
    }
    if (step >= 0) ({ x, y } = t.centerOf(step));
  }
  const d = Math.hypot(x - a.x, y - a.y) || 1;
  return [(x - a.x) / d, (y - a.y) / d];
}

/** No se enciman entre ellos ni estorban a los jugadores: les abren paso. */
function elbowRoom(w: World, a: Agent): [number, number] {
  let vx = 0;
  let vy = 0;
  const { radius, walk } = BODIES[a.squad];
  const part = (o: { x: number; y: number }, size: number, side: number): void => {
    const dx = a.x - o.x;
    const dy = a.y - o.y;
    const d = Math.hypot(dx, dy);
    const room = radius + size + ELBOW_ROOM;
    if (d >= room) return;
    // Exactamente encima: cada uno sale por su lado.
    const [ux, uy] = d < 0.5 ? [Math.cos(side), Math.sin(side)] : [dx / d, dy / d];
    vx += ux * (room - d) * 7;
    vy += uy * (room - d) * 7;
  };
  for (const o of w.agents) if (o !== a && o.alive && o.z <= 0) part(o, BODIES[o.squad].radius, a.id * 2.4);
  for (const p of w.players) if (p.alive) part(p, PLAYER.radius, a.id * 2.4);
  const v = Math.hypot(vx, vy);
  return v > walk ? [(vx / v) * walk, (vy / v) * walk] : [vx, vy];
}

// ───────────────────────────── Combate ─────────────────────────────

/** `ward`: a quién o qué lugar protege. */
function fight(w: World, a: Agent, ward: Point, dt: number): void {
  if (a.target && (a.target.dead || a.target.id !== a.targetId)) {
    a.target = null;
    a.scan = 0;
  }
  if (--a.scan <= 0) {
    // El desfase evita que todos busquen en el mismo tick.
    a.scan = AGENT.scanTicks + (a.id % 4);
    a.target = chooseTarget(w, a, ward);
    if (a.target) a.targetId = a.target.id;
  }
  // Sin nadie a la vista, mira hacia donde camina o cubre su lado.
  const want = a.target ? Math.atan2(a.target.y - a.y, a.target.x - a.x) : a.moving ? Math.atan2(a.vy, a.vx) : a.z > 0 ? a.aim : a.postAngle;
  const off = turnTo(a.aim, want);
  const step = (a.target ? AGENT.turn : AGENT.turn / 2) * dt;
  a.aim += clamp(off, -step, step);
  if (w.reloads && reload(a, dt)) return;
  const fresh = a.cooldown <= 0;
  const ready = fresh || (a.burst > 0 && a.gap <= 0);
  if (!a.target || Math.abs(off) > AGENT.aimTolerance || !ready || !clearShot(w, a, a.target)) return;

  const gun = SQUAD_GUNS[a.squad];
  const stats = GUN_STATS[a.squad];
  if (fresh) a.burst = gun.burst;
  a.burst--;
  if (a.rounds > 0) a.rounds--;
  a.gap = gun.gap;
  // Cada bala alarga la espera hasta la siguiente ráfaga: así el ritmo total es siempre el del arma.
  a.cooldown += 1 / stats.rate;
  a.recoil = 1;
  a.whirl = WHIRL.firing;
  const angle = a.aim + (gun.spread / 360) * TAU * (w.rng.next() - 0.5);
  w.emit({ type: 'agentFire', squad: a.squad, x: a.x, y: a.y, z: a.z, angle });
  // Desde el aire tira por encima de lo que haya colocado, como una torreta.
  fireBullet(w, { x: a.x, y: a.y, z: a.z, owner: a.owner, length: gun.length, side: gun.side, turret: a.z > 0, ally: true, heavy: gun.heavy }, gun.trace, angle, stats);
}

/**
 * Recarga al vaciarse y, si lleva un momento sin nadie a la vista, también con el cargador a medias: así llega lleno a la siguiente
 * pelea. Mientras tanto se mueve y apunta, pero no dispara. Devuelve true si está recargando.
 */
function reload(a: Agent, dt: number): boolean {
  const { magazine } = SQUAD_GUNS[a.squad];
  if (!magazine) return false;
  a.calm = a.target ? 0 : a.calm + dt;
  if (a.reloading <= 0) {
    if (a.rounds > 0 && (a.rounds === magazine.size || a.calm < AGENT.calmReload)) return false;
    a.reloading = magazine.reload;
    a.burst = 0;
  }
  a.reloading -= dt;
  if (a.reloading > 1e-9) return true;
  a.reloading = 0;
  a.rounds = magazine.size;
  return false;
}

/** Prefiere al que tiene más cerca, pero también cuida a su jefe o el punto que le ordenaron. */
function chooseTarget(w: World, a: Agent, ward: Point): Enemy | null {
  const { devilFirst } = BODIES[a.squad];
  let best: Enemy | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (e.dead || e.entering) continue;
    const mine = Math.hypot(e.x - a.x, e.y - a.y);
    if (mine > GUN_STATS[a.squad].range) continue;
    const score = mine + AGENT.guardLeader * Math.hypot(e.x - ward.x, e.y - ward.y) - (e.kind === 'devil' ? devilFirst : 0);
    if (score >= bestScore || !clearShot(w, a, e)) continue;
    best = e;
    bestScore = score;
  }
  return best;
}

/**
 * ¿Tiene el tiro limpio? No dispara con un muro, un auto o un barril en medio. A la minigun los autos y los
 * barriles no la detienen, porque los revienta, y desde el aire solo la tapan los muros.
 */
function clearShot(w: World, a: Agent, e: Enemy): boolean {
  const { heavy } = SQUAD_GUNS[a.squad];
  const dx = e.x - a.x;
  const dy = e.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return true;
  const { blocked, obstacle } = castGrid(w.terrain, a.x, a.y, dx / d, dy / d, d, a.z > 0 ? 'walls' : 'barricades', openTo(w, a.owner));
  if (blocked && !(heavy && obstacle?.car && !obstacle.car.wreck)) return false;
  if (heavy || a.z > 0) return true;
  for (const o of w.terrain.obstacles) {
    if (o.kind !== 'barrel') continue;
    const along = ((o.x - a.x) * dx + (o.y - a.y) * dy) / d;
    if (along < 0 || along > d) continue;
    if ((o.x - a.x) ** 2 + (o.y - a.y) ** 2 - along * along < (BARREL.radius + 3) ** 2) return false;
  }
  return true;
}

// ───────────────────────────── Vida ─────────────────────────────

/** Golpe de un enemigo o, con `burnt`, fuego de un molotov: lo único que los hiere. */
export function hurtAgent(w: World, a: Agent, damage: number, burnt = false): void {
  if (!a.alive || a.z > 0 || a.invulnerable > 0 || w.invulnerable || w.over) return;
  a.health -= damage;
  a.flash = 0.16;
  w.emit({ type: 'agentHurt', squad: a.squad, x: a.x, y: a.y, damage, burnt });
  if (a.health > 0) return;
  a.health = 0;
  a.alive = false;
  w.emit({ type: 'agentDied', squad: a.squad, person: a.person, owner: a.owner, x: a.x, y: a.y, aim: a.aim });
}

/** Cuando un jugador abre una caja, también se curan los suyos. */
export function healAgents(w: World, owner: number, amount: number): void {
  for (const a of w.agents) if (a.alive && a.owner === owner) a.health = Math.min(BODIES[a.squad].maxHealth, a.health + amount);
}
