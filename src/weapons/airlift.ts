/** Apoyo en helicóptero: desde que la granada suelta humo hasta que quienes vienen tocan el suelo. */
import { SQUADS } from '../config/agents';
import { AGENT, BODIES, SUPPORT } from '../config/balance';
import type { SquadId } from '../config/types';
import { clamp, TAU } from '../core/math';
import { addAgent, stayIfLate } from '../entities/agents';
import type { Airlift, Shot } from '../entities/entities';
import type { World } from '../modes/world';
import { underRoof } from '../systems/refuges';
import { hasSight, isFree } from '../world/terrain';

// ───────────────────────────── Horario del vuelo ─────────────────────────────

/** Segundos de vuelo en los que pasa cada cosa, contados desde que entra en escena. */
export interface Schedule {
  /** Caen las cuerdas, empieza a bajar el primero, se sueltan las cuerdas y se va. */
  ropes: number;
  slide: number;
  drop: number;
  leave: number;
  gone: number;
}
const schedule = (squad: SquadId): Schedule => {
  const crew = SUPPORT.crews[squad];
  const ropes = SUPPORT.arrive + 0.1;
  const slide = ropes + crew.ropes + 0.06;
  const drop = slide + crew.stagger * (crew.people - 1) + crew.slide + SUPPORT.linger;
  const leave = drop + 0.12;
  return { ropes, slide, drop, leave, gone: leave + SUPPORT.leave };
};
export const TIMES: Readonly<Record<SquadId, Schedule>> = { fbi: schedule('fbi'), army: schedule('army'), heavy: schedule('heavy') };
/** La granada gastada se queda un momento más en el suelo. */
const LITTER = 1.6;

/** Avance de cada uno por su cuerda: menos de 0 si aún no baja y 1 cuando toca el suelo. */
export const slideOf = (lift: Airlift, i: number): number => {
  const { slide, stagger } = SUPPORT.crews[lift.squad];
  return (lift.flight - TIMES[lift.squad].slide - i * stagger) / slide;
};

/** Altura a la que empieza a bajar el Juggernaut, medida en sus pies. */
export const HANG = 151;
/** Parte del cable que ya salió: arranca y frena suave, y en medio baja parejo. */
export const loweredBy = (k: number): number => {
  const c = clamp(k, 0, 1);
  return 0.45 * c + 0.55 * c * c * (3 - 2 * c);
};

// ───────────────────────────── Lugar ─────────────────────────────

/** Vuela casi de lado y un poco hacia la cámara: así se ven la cabina y el costado. */
const TOWARD_CAMERA = 0.045 * TAU;
export const headingOf = ({ side }: Pick<Airlift, 'side'>): number => (side > 0 ? TOWARD_CAMERA : TAU / 2 - TOWARD_CAMERA);

/** De dónde cuelga cada cuerda, en medidas de su helicóptero: a la derecha y hacia delante. Las positivas van del lado de la cámara. */
export const ROPES: Readonly<Record<SquadId, readonly (readonly [right: number, ahead: number])[]>> = {
  fbi: [[-25, 10], [25, -12], [25, 12]],
  army: [[-29, -7], [29, -9], [29, 22]],
  heavy: [[44, 6]],
};

/** Punto del suelo que queda bajo un lugar del helicóptero. Si vuela a la izquierda, sus costados se intercambian. */
export function under(lift: Airlift, right: number, ahead: number): { x: number; y: number } {
  const a = headingOf(lift);
  const r = right * lift.side;
  return { x: lift.x - Math.sin(a) * r + Math.cos(a) * ahead, y: lift.y + Math.cos(a) * r + Math.sin(a) * ahead };
}

/** Las cuerdas se abren un poco al caer. El cable del Juggernaut baja a plomo. */
const SPREAD: Readonly<Record<SquadId, number>> = { fbi: 1.12, army: 1.12, heavy: 1 };
/** Paso, en unidades, con el que se busca dónde pisar. */
const SEARCH = 9;

/** El lugar libre más cercano a un punto, del mismo lado de los muros que la granada y sin encimarse con los demás. */
function footing(w: World, lift: Airlift, x: number, y: number): { x: number; y: number } {
  const { radius } = BODIES[lift.squad];
  for (const sameSide of [true, false]) {
    for (let ring = 0; ring <= 16; ring++) {
      const around = Math.max(1, ring * 6);
      for (let k = 0; k < around; k++) {
        const px = x + Math.cos((k / around) * TAU) * ring * SEARCH;
        const py = y + Math.sin((k / around) * TAU) * ring * SEARCH;
        if (!isFree(w.terrain, px, py, radius, true, true) || underRoof(w, px, py)) continue;
        if (lift.spots.some((s) => Math.hypot(s.x - px, s.y - py) < radius * 2 + 2)) continue;
        if (sameSide && !hasSight(w.terrain, lift.x, lift.y, px, py)) continue;
        return { x: px, y: py };
      }
    }
  }
  const { x: ox, y: oy } = w.players[lift.owner];
  return { x: ox, y: oy };
}

// ───────────────────────────── Pedido ─────────────────────────────

/** La granada empieza a soltar humo: el helicóptero ya viene. */
export function callAirlift(w: World, squad: SquadId, s: Shot): void {
  w.airlifts.push({
    squad, owner: s.owner, x: s.x, y: s.y, heading: Math.atan2(s.vy, s.vx),
    // Llega por detrás del jugador y le pasa por encima.
    side: s.x >= w.players[s.owner].x ? 1 : -1,
    age: 0, flight: -SUPPORT.call, people: nextPeople(w, squad), spots: [], landed: 0, hanging: null,
  });
  w.emit({ type: 'signal', squad, x: s.x, y: s.y });
}

/** Quiénes vienen: primero el trío de siempre y, si alguno sigue en pie o en camino, la siguiente persona libre de su equipo. */
function nextPeople(w: World, squad: SquadId): number[] {
  const busy = SQUADS[squad].map(() => 0);
  for (const a of w.agents) if (a.alive && a.squad === squad) busy[a.person]++;
  for (const l of w.airlifts) if (l.squad === squad) l.people.forEach((person, i) => { if (i >= l.landed) busy[person]++; });
  return busy.map((_, i) => i).sort((a, b) => busy[a] - busy[b] || a - b).slice(0, SUPPORT.crews[squad].people);
}

export function updateAirlifts(w: World, dt: number): void {
  if (w.airlifts.length === 0) return;
  for (const lift of w.airlifts) {
    lift.age += dt;
    const before = lift.flight;
    lift.flight += dt;
    if (before < 0 && lift.flight >= 0 && !hasTurn(w, lift)) {
      lift.flight = before;
      continue;
    }
    const { ropes } = TIMES[lift.squad];
    if (before < ropes && lift.flight >= ropes) dropRopes(w, lift);
    if (lift.squad === 'heavy') lower(w, lift);
    else while (lift.landed < lift.people.length && slideOf(lift, lift.landed) >= 1) land(w, lift);
  }
  const over = (l: Airlift): boolean => l.flight >= TIMES[l.squad].gone + LITTER;
  if (w.airlifts.some(over)) w.airlifts = w.airlifts.filter((l) => !over(l));
}

/** Un helicóptero no entra donde otro está bajando gente, ni se le adelanta a uno que ya esperaba ahí. */
function hasTurn(w: World, lift: Airlift): boolean {
  const mine = w.airlifts.indexOf(lift);
  return !w.airlifts.some((o, i) => {
    if (o === lift || Math.hypot(o.x - lift.x, o.y - lift.y) >= SUPPORT.spacing) return false;
    return o.flight < 0 ? i < mine : o.flight < TIMES[o.squad].leave + 0.4;
  });
}

function dropRopes(w: World, lift: Airlift): void {
  for (const [right, ahead] of ROPES[lift.squad]) {
    const { x, y } = under(lift, right * SPREAD[lift.squad], ahead * SPREAD[lift.squad]);
    lift.spots.push(footing(w, lift, x, y));
  }
  w.emit({ type: 'ropes', squad: lift.squad, x: lift.x, y: lift.y });
}

function land(w: World, lift: Airlift): void {
  const { x, y } = lift.spots[lift.landed];
  stayIfLate(w, addAgent(w, lift.people[lift.landed], lift.owner, x, y, Math.atan2(y - lift.y, x - lift.x), lift.squad), lift.age);
  lift.landed++;
  w.emit({ type: 'agentLanded', squad: lift.squad, x, y });
}

/** Hacia dónde mira el Juggernaut mientras no ve a nadie: al frente del vuelo y hacia la cámara. */
export const facingOf = (lift: Airlift): number => (lift.side > 0 ? TAU / 8 : (TAU * 3) / 8);

/**
 * Al Juggernaut lo bajan despacio, de un cable. Desde que sale ya está en la partida y dispara a lo que tenga cerca, pero
 * hasta que pisa nadie puede tocarlo.
 */
function lower(w: World, lift: Airlift): void {
  const k = slideOf(lift, 0);
  if (k < 0 || lift.landed > 0) return;
  const { x, y } = lift.spots[0];
  const a = (lift.hanging ??= addAgent(w, lift.people[0], lift.owner, x, y, facingOf(lift), lift.squad));
  a.z = HANG * (1 - loweredBy(k));
  if (k < 1) return;
  a.z = 0;
  a.invulnerable = AGENT.landingGuard;
  stayIfLate(w, a, lift.age);
  lift.hanging = null;
  lift.landed++;
  w.regroup = true;
  w.emit({ type: 'agentLanded', squad: lift.squad, x, y });
}
