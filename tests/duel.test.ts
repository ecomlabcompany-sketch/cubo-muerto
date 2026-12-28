import { describe, expect, it } from 'vitest';
import { MILESTONES } from '../src/config/milestones';
import { WEAPON_IDS } from '../src/config/weapons';
import { hurtPlayer } from '../src/entities/players';
import { duelScore, duelWinner } from '../src/modes/duel';
import { cmd, makeWorld, run } from './helpers';

describe('duelo', () => {
  it('cada muerte suma una baja al rival y nunca resta', () => {
    expect(duelScore([0, 0], 0)).toEqual([1, 0]);
    expect(duelScore([3, 2], 1)).toEqual([3, 3]);
  });

  it('gana quien llega primero a la meta', () => {
    expect(duelWinner([4, 0], 5)).toBe(-1);
    expect(duelWinner([5, 4], 5)).toBe(0);
    expect(duelWinner([19, 20], 20)).toBe(1);
  });

  it.each([5, 10, 20, 50] as const)('una partida a %i bajas termina con el ganador correcto', (duelGoal) => {
    const w = makeWorld({ mode: 'duel', rules: { duelGoal } });
    for (let i = 0; i < duelGoal; i++) {
      expect(w.duel!.winner).toBe(-1);
      const victim = w.players[0];
      victim.invulnerable = 0;
      hurtPlayer(w, victim, 500, { owner: 1, kind: 'bullet' });
      expect(victim.alive).toBe(false);
      if (i < duelGoal - 1) run(w, 2.1);
    }
    expect(w.duel!.winner).toBe(1);
    expect(w.players[1].kills).toBe(duelGoal);
    run(w, 3);
    expect(w.over).toBe(true);
  });

  it('sin zombies ni combo; todo desbloqueado pero solo con la pistola en mano', () => {
    const w = makeWorld({ mode: 'duel' });
    run(w, 20);
    expect(w.enemies.count).toBe(0);
    expect(w.survival).toBeNull();
    expect(w.unlocks.reached).toHaveLength(MILESTONES.length);
    for (const p of w.players) expect(WEAPON_IDS.filter((id) => p.arsenal.ammo[id] > 0)).toEqual(['pistol']);
  });

  it('se reaparece a los 2 s, lejos del rival y con la pistola', () => {
    const w = makeWorld({ mode: 'duel' });
    const [a, b] = w.players;
    a.invulnerable = 0;
    a.arsenal.fill('rocket');
    hurtPlayer(w, a, 500, { owner: 1, kind: 'bullet' });
    run(w, 1.9);
    expect(a.alive).toBe(false);
    run(w, 0.2);
    expect(a.alive).toBe(true);
    expect(a.invulnerable).toBeGreaterThan(1.8);
    expect(a.arsenal.ammo.rocket).toBe(0);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(300);
  });

  it('las balas alcanzan al rival', () => {
    const w = makeWorld({ mode: 'duel' });
    run(w, 2.1);
    w.players[0].dir = 0;
    run(w, 1, [cmd({ fire: true }), cmd({})]);
    expect(w.players[1].health).toBeLessThan(100);
  });
});
