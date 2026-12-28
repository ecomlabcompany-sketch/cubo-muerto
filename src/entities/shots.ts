/** Granadas, molotov, señuelos, cohetes, proyectiles de mortero y bolas de fuego en vuelo. */
import { BARREL, BODIES, DECOY, GRENADE, PLAYER, ROCKET, SHELL, SUPPORT } from '../config/balance';
import type { SmokeId } from '../config/types';
import { SQUAD_OF } from '../config/weapons';
import type { World } from '../modes/world';
import { underRoof } from '../systems/refuges';
import { callAirlift } from '../weapons/airlift';
import { addBlast, ignite } from '../weapons/blasts';
import { damageObstacle } from '../weapons/fire';
import { flyMolotov } from '../weapons/molotov';
import { CELL, DEVIL } from '../config/balance';
import { hasSight, isFree, resolveTerrain } from '../world/terrain';
import { hurtAgent } from './agents';
import type { Shot } from './entities';
import { hurtPlayer } from './players';

export function updateShots(w: World, dt: number): void {
  for (let i = w.shots.count - 1; i >= 0; i--) {
    const s = w.shots.items[i];
    s.px = s.x;
    s.py = s.y;
    s.pz = s.z;
    s.age += dt;
    if (fly(w, s, dt)) w.shots.releaseAt(i);
  }
  w.decoys.length = 0;
  for (let i = 0; i < w.shots.count; i++) if (w.shots.items[i].ringing >= 0) w.decoys.push(w.shots.items[i]);
}

/** Avanza un proyectil. Devuelve true cuando termina su vuelo. */
function fly(w: World, s: Shot, dt: number): boolean {
  switch (s.kind) {
    case 'grenade':
    case 'smoke':
    case 'armySmoke':
    case 'juggernaut': return flyGrenade(w, s, dt);
    case 'molotov': return flyMolotov(w, s, dt);
    case 'decoy': return flyDecoy(w, s, dt);
    case 'rocket':
    case 'missile': return flyRocket(w, s, dt);
    case 'shell': return flyShell(w, s, dt);
    case 'fireball': return flyFireball(w, s, dt);
  }
}

/** Lo que acelera hacia el suelo todo lo que se lanza con la mano, en unidades por segundo cada segundo. */
const FALL = 420;

/** Avanza a ras del mapa frenando y rebotando donde `free` diga que no cabe. Devuelve true si chocó. */
function glide(s: Shot, dt: number, drag: number, free: (x: number, y: number) => boolean): boolean {
  const slow = Math.exp(-drag * dt);
  s.vx *= slow;
  s.vy *= slow;
  let bounced = false;
  // Cada eje por separado: así rebota bien en muros y en esquinas.
  if (free(s.x + s.vx * dt, s.y)) s.x += s.vx * dt;
  else {
    s.vx *= -GRENADE.bounce;
    bounced = true;
  }
  if (free(s.x, s.y + s.vy * dt)) s.y += s.vy * dt;
  else {
    s.vy *= -GRENADE.bounce;
    bounced = true;
  }
  return bounced;
}

/** Todas las granadas ruedan y rebotan igual. Al terminar la mecha, unas sueltan humo y la otra estalla. */
function flyGrenade(w: World, s: Shot, dt: number): boolean {
  if (s.kind !== 'grenade') {
    if (s.age >= SUPPORT.fuse) {
      callAirlift(w, SQUAD_OF[s.kind as SmokeId], s);
      return true;
    }
  } else if (s.age >= GRENADE.fuse) {
    addBlast(w, s.x, s.y, s.blastRadius, s.damage, s.owner, 'grenade', s.cluster);
    return true;
  }
  // Las de humo rebotan en la puerta de un refugio aunque esté abierta: adentro no serviría de señal.
  const free = (x: number, y: number): boolean => isFree(w.terrain, x, y, GRENADE.radius, false, false) && (s.kind === 'grenade' || !underRoof(w, x, y));
  let bounced = glide(s, dt, GRENADE.drag, free);
  s.vz -= FALL * dt;
  s.z += s.vz * dt;
  if (s.z <= 0) {
    s.z = 0;
    if (s.vz < -60) {
      s.vz *= -0.45;
      bounced = true;
    } else s.vz = 0;
  }
  s.spin += Math.hypot(s.vx, s.vy) * dt * 0.09;
  if (bounced && Math.hypot(s.vx, s.vy) > 40) w.emit({ type: 'bounce', x: s.x, y: s.y });
  return false;
}

/** El señuelo vuela como una granada, pero cae parado: ahí empieza a sonar y a contar su tiempo. Estalla igual que ella. */
function flyDecoy(w: World, s: Shot, dt: number): boolean {
  const down = s.ringing >= 0;
  if (down && (s.ringing += dt) >= DECOY.life) {
    addBlast(w, s.x, s.y, s.blastRadius, s.damage, s.owner, 'grenade', s.cluster);
    s.ringing = -1; // su lugar lo ocupará cualquier otro proyectil
    return true;
  }
  // En el aire pasa por encima de autos y defensas, como todas; en el suelo ya no.
  const bounced = glide(s, dt, down ? DECOY.drag : GRENADE.drag, (x, y) => isFree(w.terrain, x, y, GRENADE.radius, down, down));
  s.vz -= FALL * dt;
  s.z = Math.max(0, s.z + s.vz * dt);
  if (s.z === 0 && down) s.vz = 0;
  else if (s.z === 0) land(w, s);
  if (bounced && Math.hypot(s.vx, s.vy) > 40) w.emit({ type: 'bounce', x: s.x, y: s.y });
  return false;
}

/** Toca el suelo: da un saltito, resbala un poco y empieza a sonar. */
function land(w: World, s: Shot): void {
  s.ringing = 0;
  s.vz = DECOY.hop;
  s.vx *= DECOY.skid;
  s.vy *= DECOY.skid;
  // Encima de un auto o de una defensa no lo alcanzaría nadie: queda a su lado.
  const { x, y } = s;
  resolveTerrain(w.terrain, s, GRENADE.radius, true, true);
  if (!isFree(w.terrain, s.x, s.y, GRENADE.radius - 0.5, true, true)) Object.assign(s, spotNear(w, x, y) ?? { x, y });
  w.emit({ type: 'decoy', x: s.x, y: s.y });
}

/** El centro de casilla libre más cercano a un punto, sin muros de por medio. */
function spotNear(w: World, x: number, y: number): { x: number; y: number } | null {
  const [cx, cy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
  let best: { x: number; y: number } | null = null;
  let nearest = Infinity;
  for (let k = 0; k < 49; k++) {
    const spot = { x: (cx + (k % 7) - 2.5) * CELL, y: (cy + Math.floor(k / 7) - 2.5) * CELL };
    const d = Math.hypot(spot.x - x, spot.y - y);
    if (d >= nearest || !isFree(w.terrain, spot.x, spot.y, GRENADE.radius, true, true) || !hasSight(w.terrain, x, y, spot.x, spot.y)) continue;
    best = spot;
    nearest = d;
  }
  return best;
}

/** El proyectil del mortero pasa por encima de todo y estalla donde cae. */
function flyShell(w: World, s: Shot, dt: number): boolean {
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.vz -= SHELL.gravity * dt;
  s.z += s.vz * dt;
  if (s.z > 0) return false;
  addBlast(w, s.x, s.y, s.blastRadius, s.damage, s.owner, 'mortar', s.cluster);
  return true;
}

/** ¿Choca un cohete aquí? Los de torreta vuelan alto: solo los detienen los muros del mapa. */
function rocketBlocked(w: World, s: Shot, x: number, y: number): boolean {
  if (!isFree(w.terrain, x, y, ROCKET.radius * 0.6, false, false)) return true;
  if (s.kind === 'missile') return s.age > ROCKET.maxFlight;
  const o = w.terrain.obstacleAt(Math.floor(x / CELL), Math.floor(y / CELL));
  return o !== null && !o.turret;
}

function flyRocket(w: World, s: Shot, dt: number): boolean {
  const speed = Math.hypot(s.vx, s.vy);
  const faster = Math.min(ROCKET.topSpeed, speed + ROCKET.accel * dt);
  s.vx *= faster / speed;
  s.vy *= faster / speed;
  const nx = s.x + s.vx * dt;
  const ny = s.y + s.vy * dt;
  let hit = rocketBlocked(w, s, nx, ny);
  if (!hit) {
    s.x = nx;
    s.y = ny;
    for (let i = 0; i < w.enemies.count && !hit; i++) {
      const e = w.enemies.items[i];
      hit = !e.dead && Math.hypot(e.x - nx, e.y - ny) < e.radius + ROCKET.radius;
    }
    for (const p of w.players) {
      const target = w.mode === 'duel' && p.index !== s.owner && p.alive;
      if (target && Math.hypot(p.x - nx, p.y - ny) < PLAYER.radius + ROCKET.radius) hit = true;
    }
  }
  if (!hit) return false;
  addBlast(w, s.x, s.y, s.blastRadius, s.damage, s.owner, s.kind === 'missile' ? 'launcher' : 'rocket', s.cluster);
  return true;
}

function flyFireball(w: World, s: Shot, dt: number): boolean {
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.spin += dt * 9;
  const r = DEVIL.fireball.radius;
  const cx = Math.floor(s.x / CELL);
  const cy = Math.floor(s.y / CELL);
  let hit = w.terrain.isWall(cx, cy);

  for (let y = cy - 1; y <= cy + 1 && !hit; y++) {
    for (let x = cx - 1; x <= cx + 1 && !hit; x++) {
      const o = w.terrain.obstacleAt(x, y);
      if (!o) continue;
      if (o.kind === 'barrel') {
        if (Math.hypot(o.x - s.x, o.y - s.y) < BARREL.radius + r) {
          ignite(w, o, -1);
          hit = true;
        }
      } else if (Math.max(Math.abs((x + 0.5) * CELL - s.x), Math.abs((y + 0.5) * CELL - s.y)) < CELL / 2 + r * 0.5) {
        damageObstacle(w, o, s.damage * 3, -1, s.vx / DEVIL.fireball.speed, s.vy / DEVIL.fireball.speed);
        hit = true;
      }
    }
  }
  for (const p of w.players) {
    if (hit || !p.alive || Math.hypot(p.x - s.x, p.y - s.y) >= PLAYER.hitRadius + r) continue;
    hurtPlayer(w, p, s.damage, { owner: -1, kind: 'enemy' });
    hit = true;
  }
  for (const a of w.agents) {
    if (hit || !a.alive || a.z > 0 || Math.hypot(a.x - s.x, a.y - s.y) >= BODIES[a.squad].hitRadius + r) continue;
    hurtAgent(w, a, s.damage);
    hit = true;
  }
  if (hit || s.age > 6) {
    w.emit({ type: 'fireballEnd', x: s.x, y: s.y });
    return true;
  }
  return false;
}
