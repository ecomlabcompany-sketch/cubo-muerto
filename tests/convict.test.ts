/** El preso gigante: sus números, cómo pelea, cómo se mueve y cómo muere. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BODIES, CELL, CONVICT, DEVIL, SCORE, WAVES, WEAPONS, ZOMBIE } from '../src/config/balance';
import type { DifficultyId } from '../src/config/types';
import { addAgent } from '../src/entities/agents';
import { hurtEnemy, scorchEnemy, spawnEnemy, woundsOf } from '../src/entities/enemies';
import { createEnemy, type Enemy } from '../src/entities/entities';
import { convictCount, waveSize, zombieSpeed } from '../src/modes/survival';
import type { World } from '../src/modes/world';
import { BOZAL } from '../src/render/bozal';
import { Convicts } from '../src/render/convict';
import { type Side, skeleton, type Stance } from '../src/render/rig';
import type { Vec } from '../src/render/blocks';
import { addBlast } from '../src/weapons/blasts';
import { cmd, makeWorld, run } from './helpers';

const quiet = (w: World): World => {
  w.survival!.breakIn = 1e9;
  w.players[0].invulnerable = 0;
  return w;
};
/** Uno a cierta distancia a la derecha del jugador. */
const facing = (distance: number): { w: World; e: Enemy } => {
  const w = quiet(makeWorld());
  const p = w.players[0];
  p.x = p.px = 4 * CELL;
  return { w, e: spawnEnemy(w, 'convict', p.x + distance, p.y, CONVICT.speed) };
};
const events = (w: World, type: string): number => w.events.filter((e) => e.type === type).length;

describe('preso gigante: números', () => {
  it('tiene seis veces la vida del diablo y pega el triple que un zombie', () => {
    expect(CONVICT.health).toBe(DEVIL.health * 6);
    expect(CONVICT.damage).toBe(ZOMBIE.damage * 3);
    expect(facing(200).e.health).toBe(3600);
  });

  it('camina más lento que el zombie más lento de todos', () => {
    expect(CONVICT.speed).toBeLessThan(zombieSpeed(1) * (1 - ZOMBIE.speedVariation));
    expect(CONVICT.speed).toBeLessThan(DEVIL.speed * DEVIL.stunnedSpeedFactor + 5);
  });

  it('sale desde el nivel 7, uno más cada 4 niveles y nunca más de 5', () => {
    expect([1, 6, 7, 10, 11, 15, 19, 23, 60].map(convictCount)).toEqual([0, 0, 1, 1, 2, 3, 4, 5, 5]);
    // No le quita lugar a nadie: los zombies y los diablos siguen siendo los mismos.
    expect(waveSize(7, true)).toEqual({ zombies: WAVES.zombiesBase + 7 * WAVES.zombiesPerLevel, devils: 2 });
  });

  it.each([['beginner', 7], ['intermediate', 4], ['expert', 1], ['nightmare', 1]] as [DifficultyId, number][])('en %s llega por primera vez en la oleada %i', (difficulty, first) => {
    const w = makeWorld({ rules: { difficulty } });
    for (let wave = 1; wave <= first; wave++) {
      w.survival!.breakIn = 0;
      w.step([]);
      expect(w.survival!.wave).toBe(wave);
      const { pending } = w.survival!;
      const inside = w.enemies.items.slice(0, w.enemies.count).filter((e) => e.kind === 'convict').length;
      expect(pending.convict + inside > 0).toBe(wave === first);
    }
  });

  it('entra con la horda, avisa al llegar y la oleada no termina mientras falte alguno', () => {
    // Sin diablos también sale: esa opción solo quita a los diablos.
    const w = makeWorld({ rules: { difficulty: 'nightmare', devils: false }, seed: 4 });
    w.invulnerable = true;
    const total = convictCount(w.survival!.level);
    expect(total).toBeGreaterThan(1);
    const seen = new Set<number>();
    for (let t = 0; t < 60 * 90 && w.survival!.wave < 2; t++) {
      w.step([]);
      for (let i = 0; i < w.enemies.count; i++) {
        const e = w.enemies.items[i];
        if (e.kind === 'convict') seen.add(e.id);
        else if (!e.entering) e.dead = true;
      }
      if (w.survival!.wave === 1 && w.survival!.pending.convict > 0) expect(w.survival!.breakIn).toBeLessThan(0);
    }
    expect(seen.size).toBe(total);
    expect(events(w, 'convictArrives')).toBe(total);
  });
});

describe('preso gigante: pelea', () => {
  it('quita 18 por golpe, uno por segundo, y el primero se ve venir', () => {
    const { w } = facing(30);
    const p = w.players[0];
    run(w, 0.45);
    expect(p.health).toBe(100);
    run(w, 0.15);
    expect(p.health).toBe(82);
    run(w, 3);
    expect(p.health).toBe(100 - 18 * 4);
  });

  it('si el jugador se aparta a tiempo, no le da', () => {
    const { w } = facing(30);
    const p = w.players[0];
    run(w, 0.32);
    // Ya está por bajar los puños: el jugador sale corriendo.
    run(w, 1, [cmd({ x: -1 })]);
    expect(p.health).toBe(100);
    expect(events(w, 'enemySwing')).toBeLessThanOrEqual(1);
  });

  it('salir y volver no lo hace pegar más seguido', () => {
    const { w, e } = facing(30);
    const p = w.players[0];
    const hits: number[] = [];
    for (let t = 0; t < 60 * 8; t++) {
      // Entra y sale de su alcance todo el tiempo.
      p.x = p.px = e.x - (Math.floor(t / 18) % 2 ? 60 : 30);
      const before = events(w, 'enemySwing');
      w.step([]);
      p.health = 100;
      if (events(w, 'enemySwing') > before) hits.push(t);
    }
    for (let i = 1; i < hits.length; i++) expect(hits[i] - hits[i - 1]).toBeGreaterThanOrEqual(59);
  });

  it('nada lo frena: ni las balas, ni el riel, ni una explosión', () => {
    const calm = facing(220);
    const shot = facing(220);
    for (const { w } of [calm, shot]) w.invulnerable = true;
    for (let t = 0; t < 120; t++) {
      if (t % 6 === 0) hurtEnemy(shot.w, shot.e, 1, 1, 0, WEAPONS.rail.knockback, false);
      if (t % 30 === 0) addBlast(shot.w, shot.e.x - 20, shot.e.y, 80, 1, 0, 'rocket');
      calm.w.step([]);
      shot.w.step([]);
    }
    expect(shot.e.x).toBeCloseTo(calm.e.x, 6);
    // Y mientras le disparan, sigue pegando.
    const { w, e } = facing(30);
    for (let t = 0; t < 60 * 3; t++) {
      hurtEnemy(w, e, 1, 1, 0, 200, false);
      w.step([]);
    }
    expect(w.players[0].health).toBe(100 - 18 * 3);
  });

  it('rompe una barricada normal en 17 golpes, sin aplastarla', () => {
    const w = quiet(makeWorld());
    w.invulnerable = true;
    for (let cy = 1; cy < 10; cy++) w.terrain.add('barricade', 7, cy, WEAPONS.barricade.health, 0, 0);
    spawnEnemy(w, 'convict', 9 * CELL, w.players[0].y, CONVICT.speed);
    let swings = 0;
    for (let t = 0; t < 60 * 40 && events(w, 'obstacleBroken') === 0; t++) {
      w.step([]);
      swings = events(w, 'enemySwing');
    }
    expect(events(w, 'obstacleBroken')).toBe(1);
    expect(swings).toBe(Math.ceil(WEAPONS.barricade.health / CONVICT.damage));
  });
});

describe('preso gigante: a quién golpea', () => {
  it.each(['fbi', 'army', 'heavy'] as const)('también al equipo (%s), con los mismos 18 y uno por segundo', (squad) => {
    const { w, e } = facing(400);
    const a = addAgent(w, 0, 0, e.x - 34, e.y, 0, squad);
    a.invulnerable = 0;
    a.guard = { x: a.x, y: a.y };
    a.cooldown = 1e9;
    // Quieto en su sitio, para contar los golpes.
    for (let t = 0; t < 60 * 2.6; t++) {
      a.x = e.x - 34;
      a.y = e.y;
      w.step([]);
    }
    expect(a.health).toBe(BODIES[squad].maxHealth - 18 * 3);
    expect(w.players[0].health).toBe(100);
  });
});

describe('preso gigante: movimientos', () => {
  const { build, stride, walk, strike, fall } = BOZAL;
  const lowest = (part: 'feet' | 'hands', side: 0 | 1): number => Math.min(...Array.from({ length: 200 }, (_, i) => walk(i / 200)[part][side][2]));

  it.each(['feet', 'hands'] as const)('lo que tiene apoyado no resbala al caminar (%s)', (part) => {
    const n = 500;
    let resting = 0;
    for (const side of [0, 1] as const) {
      const floor = lowest(part, side) + 1e-6;
      for (let i = 0; i < n; i++) {
        const [a, b] = [walk(i / n)[part][side], walk((i + 1) / n)[part][side]];
        if (a[2] > floor || b[2] > floor) continue;
        resting++;
        expect(a[1] - b[1]).toBeCloseTo(stride / n, 5);
      }
    }
    // Más de la mitad del tiempo está apoyado: por eso se ve pesado.
    expect(resting / (2 * n)).toBeGreaterThan(0.55);
  });

  it('ningún brazo ni pierna se estira de más, en ningún momento', () => {
    const poses: Stance[] = [
      ...Array.from({ length: 120 }, (_, i) => walk(i / 120)), ...Array.from({ length: 120 }, (_, i) => strike(i / 120)), ...Array.from({ length: 120 }, (_, i) => fall((i / 120) * 1.45)),
    ];
    for (const pose of poses) {
      const { arms, legs } = skeleton(build, pose);
      for (const { upper, fore } of arms) expect((upper.length + fore.length) / (build.upper + build.fore)).toBeLessThan(1.05);
      for (const { thigh, shin } of legs) expect((thigh.length + shin.length) / (build.thigh + build.shin)).toBeLessThan(1.05);
    }
  });

  it('los pasos y los golpes se repiten sin saltos', () => {
    const jump = (a: Side<Vec>, b: Side<Vec>): number => Math.max(...[0, 1].map((s) => Math.hypot(...a[s as 0 | 1].map((v, k) => v - b[s as 0 | 1][k]))));
    expect(jump(walk(0).hands, walk(0.9999).hands)).toBeLessThan(0.05);
    expect(jump(walk(0).feet, walk(0.9999).feet)).toBeLessThan(0.05);
    expect(jump(strike(0).hands, strike(0.9999).hands)).toBeLessThan(0.1);
  });
});

describe('preso gigante: sus dibujos, sin otro hilo que los pinte', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  /** Varios caminando a 30 cuadros por segundo. Cada mirada al reloj cuesta `cost` milisegundos: así de lento es el equipo. */
  function stroll(count: number, seconds: number, cost: number): { firstSeen: number; poses: number[] } {
    // Un lienzo de mentira: solo importa cuándo queda listo cada dibujo.
    vi.stubGlobal('OffscreenCanvas', class {
      constructor(readonly width: number, readonly height: number) {}
      getContext(): object { return { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: () => {} }; }
    });
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (clock += cost));
    const convicts = new Convicts(1);
    const crowd = Array.from({ length: count }, (_, i): Enemy => Object.assign(createEnemy(), { id: i + 1, kind: 'convict', turn: i }));
    const seen = crowd.map(() => new Set<unknown>());
    let firstSeen = -1;
    for (let f = 0; f < seconds * 30; f++) {
      for (const e of crowd) e.walk += CONVICT.speed / 30;
      convicts.update(1 / 30, crowd, count, () => 0);
      convicts.work(false);
      const sprites = crowd.map((e) => convicts.sprite(e));
      sprites.forEach((s, i) => { if (s) seen[i].add(s); });
      if (firstSeen < 0 && sprites.every(Boolean)) firstSeen = f / 30;
    }
    return { firstSeen, poses: seen.map((s) => s.size) };
  }

  it('se ven enseguida y ninguno se queda quieto, aunque el equipo sea lento', () => {
    stroll(1, 8, 0.2); // los movimientos ya preparados
    const { firstSeen, poses } = stroll(3, 4, 0.5);
    expect(firstSeen).toBeGreaterThanOrEqual(0);
    expect(firstSeen).toBeLessThan(1.5);
    for (const n of poses) expect(n).toBeGreaterThan(10);
  });

  it('con tiempo de sobra se ven las 28 posturas del caminado', () => {
    expect(stroll(1, 6, 0.02).poses).toEqual([28]);
  });
});

describe('preso gigante: heridas y muerte', () => {
  it('avisa una sola vez al bajar de dos tercios y de un tercio, con balas o con fuego', () => {
    const { w, e } = facing(200);
    const stages = (): number[] => w.events.flatMap((x) => (x.type === 'convictTorn' ? [x.stage] : []));
    hurtEnemy(w, e, 1190, 1, 0, 0, false);
    expect(woundsOf(e)).toBe(0);
    hurtEnemy(w, e, 20, 1, 0, 0, false);
    hurtEnemy(w, e, 20, 1, 0, 0, false);
    expect(stages()).toEqual([1]);
    scorchEnemy(w, e, 1200);
    expect(stages()).toEqual([1, 2]);
    expect(woundsOf(e)).toBe(2);
  });

  it('al morir da 3.000 puntos y deja una caja cuando termina de deshacerse', () => {
    const { w, e } = facing(260);
    const before = w.crates.length;
    w.combo.set(1);
    hurtEnemy(w, e, 5000, 1, 0, 0, true);
    expect(w.score).toBe(SCORE.convict);
    expect(SCORE.convict).toBe(3000);
    const crate = w.crates[before];
    expect(crate.active).toBe(false);
    run(w, CONVICT.crateDelay - 0.1);
    expect(crate.active).toBe(false);
    run(w, 0.2);
    expect(crate.active).toBe(true);
    w.players[0].x = crate.x;
    w.players[0].y = crate.y;
    w.step([]);
    expect(w.crates).toHaveLength(before);
  });
});
