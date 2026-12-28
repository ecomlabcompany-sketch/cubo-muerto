/** Traduce los avisos de la partida a sonidos, situados según dónde ocurren en pantalla. */
import { SUPPORT } from '../config/balance';
import type { SquadId, WeaponId } from '../config/types';
import type { Audio } from '../core/audio';
import { clamp } from '../core/math';
import type { SoundId } from '../core/synth';
import type { Shot } from '../entities/entities';
import type { GameEvent } from '../entities/events';
import type { World } from '../modes/world';
import { flightAt } from '../render/helicopter';
import type { Viewport } from '../render/scene';
import { claps } from '../render/titi';
import { TIMES } from '../weapons/airlift';

const SHOT_SOUND = {
  pistol: 'pistol', uzi: 'uzi', ak47: 'ak47', m16: 'carbine', shotgun: 'shotgun', minigun: 'minigun', rocket: 'rocket', rail: 'rail', grenade: 'throw', molotov: 'throw', decoy: 'throw', smoke: 'throw', armySmoke: 'throw', juggernaut: 'throw',
} as const satisfies Record<string, SoundId>;

const PLACE_SOUND = {
  barrel: 'placeBarrel', barricade: 'placeBarricade', claymore: 'placeTrap', charge: 'placeTrap',
  sentry: 'placeTurret', mortar: 'placeTurret', launcher: 'placeTurret',
} as const satisfies Record<Extract<GameEvent, { type: 'place' }>['what'], SoundId>;

/** Lo que pasa frente a una caja abierta. */
const COUNTER_SOUND = {
  open: 'switch', close: 'back', point: 'hover', lift: 'click', assign: 'placeTrap', buy: 'buy',
} as const satisfies Record<Extract<GameEvent, { type: 'counter' }>['what'], SoundId>;

/** Tono de la recarga de las armas que no suenan como un fusil: cuanto más pesada, más grave. */
const RELOAD_TONE: Partial<Record<WeaponId, number>> = { pistol: 1.18, uzi: 1.1, shotgun: 0.9, flamethrower: 0.74, rocket: 0.7, minigun: 0.64, rail: 0.84 };

/** Disparo de cada equipo y tono del rotor de su helicóptero: cuanto más grande, más grave. */
const SQUAD_SOUND: Readonly<Record<SquadId, { shot: SoundId; rotor: number }>> = {
  fbi: { shot: 'sidearm', rotor: 1 }, army: { shot: 'm16', rotor: 0.84 }, heavy: { shot: 'minigun', rotor: 0.74 },
};

export class MatchSound {
  private groanIn = 1.5;
  /** Golpes de platillo que ya sonaron de cada señuelo. */
  private readonly clapped = new WeakMap<Shot, number>();

  constructor(private readonly audio: Audio, private readonly world: World) {}

  consume(events: readonly GameEvent[], views: readonly Viewport[]): void {
    for (const e of events) {
      const at = (id: SoundId, x: number, y: number, volume = 1, rate = 1): void => {
        const place = locate(views, x, y);
        this.audio.play(id, { pan: place.pan, volume: volume * place.volume, rate });
      };
      switch (e.type) {
        case 'shoot':
          if (e.weapon in SHOT_SOUND) at(SHOT_SOUND[e.weapon as keyof typeof SHOT_SOUND], e.x, e.y);
          break;
        case 'flame':
          if (e.start) at('ignite', e.x, e.y);
          at('flame', e.x, e.y);
          break;
        case 'turretFire': at(e.turret, e.x, e.y); break;
        case 'place': at(PLACE_SOUND[e.what], e.x, e.y); break;
        case 'dismantle': at('dismantle', e.x, e.y); break;
        case 'denied': this.audio.play('empty'); break;
        case 'switch': this.audio.play('switch'); break;
        case 'reload': at(e.done ? 'reloadIn' : 'reloadOut', e.x, e.y, 1, RELOAD_TONE[e.weapon] ?? 1); break;
        case 'enemyHit': at(e.kind === 'devil' ? 'devilHurt' : 'flesh', e.x, e.y, 1, e.kind === 'convict' ? 0.8 : 1); break;
        case 'enemyDied':
          at(e.kind === 'devil' ? 'devilDie' : e.kind === 'convict' ? 'convictDie' : 'zombieDie', e.x, e.y);
          if (e.burnt) at('sizzle', e.x, e.y);
          break;
        case 'enemySwing':
          if (e.kind === 'convict') at('slam', e.x, e.y);
          else at('swing', e.x, e.y, e.kind === 'devil' ? 1.5 : 1, e.kind === 'devil' ? 0.7 : 1);
          break;
        case 'devilArrives': at('devilRoar', e.x, e.y); break;
        case 'convictArrives': at('convictRoar', e.x, e.y); break;
        case 'convictTorn': at('zombieDie', e.x, e.y, 1.2, 0.62); break;
        case 'fireball': at('fireball', e.x, e.y); break;
        case 'fireballEnd': at('fireballEnd', e.x, e.y); break;
        case 'door': at(e.state === 'shut' ? 'doorShut' : 'doorSlide', e.x, e.y, 1, e.state === 'closing' ? 0.92 : 1.05); break;
        case 'obstacleHit': at(e.kind === 'barrel' ? 'wood' : 'metalHit', e.x, e.y); break;
        case 'obstacleBroken': at(e.kind === 'turret' ? 'turretBreak' : 'barricadeBreak', e.x, e.y); break;
        case 'explosion':
          if (e.source === 'charge') this.audio.play('detonate');
          // Las de torreta son constantes: suenan más cortas para no tapar lo demás.
          at(e.source === 'cluster' || e.automatic ? 'boomSmall' : 'boom', e.x, e.y, 1, e.source === 'car' ? 0.82 : e.source === 'tank' ? 0.6 : clamp(1.25 - e.radius / 420, 0.75, 1.1));
          if (e.source === 'car') at('turretBreak', e.x, e.y, 1, 0.8);
          if (e.source === 'tank') {
            at('boom', e.x, e.y, 1, 0.86);
            at('turretBreak', e.x, e.y, 1, 0.6);
          }
          break;
        case 'bounce': at('bounce', e.x, e.y); break;
        case 'smash': at('smash', e.x, e.y); break;
        case 'decoy': at('wood', e.x, e.y, 1, 0.8); break;
        case 'armed': at('armed', e.x, e.y); break;
        case 'pickup': at('crate', e.x, e.y); break;
        case 'crateSpawn': at('crateSpawn', e.x, e.y); break;
        case 'milestone': this.audio.play(e.milestone.upgrade ? 'upgrade' : 'weapon'); break;
        case 'bonus': this.audio.play('bonus'); break;
        case 'drink': at(e.done ? 'boost' : 'soda', e.x, e.y); break;
        case 'counter': this.audio.play(COUNTER_SOUND[e.what]); break;
        // Suena un poco más agudo cuanto más alto era el combo que se escapa.
        case 'comboDown': this.audio.play('comboDown', { rate: clamp(0.85 + e.multiplier * 0.008, 0.85, 1.6) }); break;
        case 'wave': this.audio.play('wave'); break;
        case 'playerHurt': at('hurt', e.x, e.y); break;
        case 'playerDied': at('die', e.x, e.y); break;
        case 'playerSpawned': at('spawn', e.x, e.y); break;
        case 'duelKill': this.audio.play('duelKill'); break;
        case 'signal': at('signal', e.x, e.y); break;
        case 'ropes': at(e.squad === 'heavy' ? 'winch' : 'ropes', e.x, e.y); break;
        case 'agentLanded':
          if (e.squad === 'heavy') at('stomp', e.x, e.y, 1.7, 0.82);
          else at('boots', e.x, e.y);
          break;
        case 'agentStep': at('stomp', e.x, e.y, 0.8); break;
        case 'agentFire': at(SQUAD_SOUND[e.squad].shot, e.x, e.y); break;
        case 'agentHurt': at(e.burnt ? 'sizzle' : e.squad === 'heavy' ? 'clank' : 'grunt', e.x, e.y); break;
        case 'agentDied':
          at('die', e.x, e.y, 0.6, e.squad === 'heavy' ? 0.82 : 1.14);
          // La armadura cae con él.
          if (e.squad === 'heavy') at('turretBreak', e.x, e.y, 0.8, 0.9);
          break;
        default: break;
      }
    }
  }

  /** Gemidos sueltos de la horda: más seguidos cuantos más zombies hay, pero nunca a coro. */
  update(dt: number, views: readonly Viewport[]): void {
    this.rotors(views);
    this.crackle(views);
    this.cymbals(views);
    const { enemies } = this.world;
    if (enemies.count === 0) return;
    this.groanIn -= dt;
    if (this.groanIn > 0) return;
    this.groanIn = (0.5 + Math.random() * 1.6) / (0.6 + Math.min(enemies.count, 60) / 45);
    const e = enemies.items[Math.floor(Math.random() * enemies.count)];
    const place = locate(views, e.x, e.y);
    this.audio.play(e.kind === 'devil' ? 'devilRoar' : 'groan', {
      pan: place.pan, volume: place.volume * (e.kind === 'devil' ? 0.5 : 0.9), rate: (e.kind === 'convict' ? 0.62 : 0.9) + Math.random() * (e.kind === 'convict' ? 0.1 : 0.25),
    });
  }

  /** El chisporroteo del piso encendido. Uno solo para todos los charcos: el del que se oiga más cerca. */
  private crackle(views: readonly Viewport[]): void {
    let nearest = { pan: 0, volume: 0 };
    for (const f of this.world.fires) {
      const place = locate(views, f.x, f.y);
      if (place.volume > nearest.volume) nearest = place;
    }
    if (nearest.volume > 0) this.audio.sustain(this, 'crackle', nearest);
  }

  /** Cada choque de los platillos de un señuelo, justo cuando se ve. */
  private cymbals(views: readonly Viewport[]): void {
    for (const s of this.world.decoys) {
      const count = Math.floor(claps(s.ringing));
      if (this.clapped.get(s) === count) continue;
      this.clapped.set(s, count);
      const place = locate(views, s.x, s.y);
      // Uno fuerte y uno suave, como en una marcha.
      this.audio.play('cymbals', { pan: place.pan, volume: place.volume * (count % 2 === 0 ? 1 : 0.72), rate: count % 2 === 0 ? 1 : 1.06 });
    }
  }

  /** Los helicópteros se oyen un poco antes de verse, más agudos al llegar y más graves al irse. */
  private rotors(views: readonly Viewport[]): void {
    for (const lift of this.world.airlifts) {
      // El que espera su turno está lejos: no se oye hasta que se acerca.
      const waiting = lift.flight < 0 && lift.age > lift.flight + SUPPORT.call + 0.05;
      const { leave, gone } = TIMES[lift.squad];
      if (waiting || lift.flight >= gone) continue;
      const { x, y } = flightAt(lift, Math.max(0, lift.flight));
      const place = locate(views, x, y);
      const coming = lift.flight < 0 ? 0.6 * (1 + lift.flight / SUPPORT.call) : Math.min(1, 0.6 + lift.flight * 0.4);
      const rate = lift.flight < SUPPORT.arrive * 0.8 ? 1.07 : lift.flight > leave ? 0.94 : 1;
      this.audio.sustain(lift, 'rotor', { pan: place.pan, volume: place.volume * coming, rate: rate * SQUAD_SOUND[lift.squad].rotor });
    }
  }
}

/** Estéreo y volumen según la posición en la vista más cercana. */
function locate(views: readonly Viewport[], x: number, y: number): { pan: number; volume: number } {
  let best = { pan: 0, volume: views.length > 0 ? 0 : 1 };
  const width = Math.max(...views.map((v) => v.screenX + v.w));
  for (const v of views) {
    const dx = x - (v.x + v.w / 2);
    const dy = y - (v.y + v.h / 2);
    const away = Math.max(0, Math.hypot(dx, dy) - v.w * 0.55);
    const volume = 1 / (1 + (away / 170) ** 2);
    if (volume > best.volume) best = { pan: clamp((v.screenX + v.w / 2 + dx - width / 2) / (width * 0.65625), -0.8, 0.8), volume };
  }
  return best;
}
