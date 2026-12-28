/** Modo depuración: solo existe si la dirección lleva ?debug=1. */
import { CONVICT, MAX_ENEMIES } from '../config/balance';
import { type Milestone, MILESTONES } from '../config/milestones';
import type { EnemyKind, SodaId, WeaponId } from '../config/types';
import { SODA_INFO, SODAS, WEAPON_LIST } from '../config/weapons';
import { spawnEnemy } from '../entities/enemies';
import { zombieSpeed } from '../modes/survival';
import type { World } from '../modes/world';
import { gain, healthOf } from '../systems/sodas';
import { MAPS } from '../world/maps';
import { validateMap } from '../world/validate';
import type { App } from '../ui/app';
import type { Match } from '../ui/match';

export function attachDebug(app: App): void {
  const seed = Number(new URLSearchParams(location.search).get('seed'));
  if (seed > 0) app.fixedSeed = seed;
  const root = document.createElement('div');
  root.className = 'debug';
  document.body.appendChild(root);
  const style = document.createElement('style');
  style.textContent = `.debug{position:fixed;left:8px;top:8px;width:196px;max-height:calc(100vh - 16px);overflow:auto;box-sizing:border-box;padding:8px;
    background:#111c;color:#eee;font:12px/1.35 Consolas,monospace;border:1px solid #555;border-radius:4px;z-index:9}
    .debug h3{margin:8px 0 3px;font-size:11px;color:#ffcf4a;font-weight:700}.debug button{margin:1px;font:inherit;padding:2px 5px;background:#333;color:#eee;border:1px solid #666;border-radius:3px;cursor:pointer}
    .debug button:hover{background:#555}.debug label{display:block}.debug input[type=number]{width:54px;font:inherit}.debug pre{margin:0;white-space:pre-wrap}`;
  document.head.appendChild(style);

  const settings = { god: false, collisions: false, flow: false };
  const world = (): World | null => app.match?.world ?? null;
  const touch = (): void => { if (app.match) app.match.tampered = true; };

  const section = (title: string): HTMLElement => {
    const h = document.createElement('h3');
    h.textContent = title;
    root.appendChild(h);
    const box = document.createElement('div');
    root.appendChild(box);
    return box;
  };
  const button = (box: HTMLElement, text: string, action: () => void): void => {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', () => { action(); b.blur(); });
    box.appendChild(b);
  };
  const check = (box: HTMLElement, text: string, key: keyof typeof settings): void => {
    const l = document.createElement('label');
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.addEventListener('change', () => { settings[key] = c.checked; apply(); c.blur(); });
    l.append(c, ` ${text}`);
    box.appendChild(l);
  };

  const info = document.createElement('pre');
  section('ESTADO').appendChild(info);

  const setMultiplier = (value: number): Milestone[] => {
    const w = world();
    if (!w?.survival) return [];
    touch();
    w.combo.set(value);
    return w.unlocks.advance(value);
  };
  const give = (id: WeaponId): void => {
    const w = world();
    if (!w) return;
    touch();
    for (const p of w.players) {
      p.arsenal.fill(id);
      p.arsenal.select(id);
    }
  };
  /** Coloca enemigos en el suelo libre alrededor del primer jugador. */
  const spawn = (kind: EnemyKind, amount: number): number => {
    const w = world();
    if (!w) return 0;
    touch();
    const p = w.players[0];
    const spots = w.map.tiles.reduce<{ x: number; y: number; d: number }[]>((list, tile, i) => {
      const x = ((i % w.map.cols) + 0.5) * 35;
      const y = (Math.floor(i / w.map.cols) + 0.5) * 35;
      const d = Math.hypot(x - p.x, y - p.y);
      if (tile === 1 && !w.terrain.grid[i] && d > 120) list.push({ x, y, d });
      return list;
    }, []).sort((a, b) => a.d - b.d);
    let made = 0;
    while (made < amount && spots.length > 0 && w.enemies.count < MAX_ENEMIES) {
      const s = spots[made % spots.length];
      const shift = Math.floor(made / spots.length) * 9;
      spawnEnemy(w, kind, s.x + shift, s.y, kind === 'zombie' ? zombieSpeed(w.survival?.level ?? 1) : kind === 'devil' ? 55 : CONVICT.speed);
      made++;
    }
    return made;
  };
  const apply = (): void => {
    const m = app.match;
    if (!m) return;
    if (settings.god) touch();
    m.world.invulnerable = settings.god;
    m.view.debug.collisions = settings.collisions;
    m.view.debug.flow = settings.flow;
  };

  const combo = section('MULTIPLICADOR');
  const field = document.createElement('input');
  field.type = 'number';
  field.min = '1';
  field.value = '50';
  combo.appendChild(field);
  button(combo, 'Fijar', () => setMultiplier(Math.max(1, Number(field.value) || 1)));
  button(combo, 'Todo (×125)', () => setMultiplier(125));

  /** Suma monedas a cada jugador. Solo en los mapas con refugios. */
  const pay = (amount: number): void => {
    const w = world();
    if (!w?.economy) return;
    touch();
    for (const p of w.players) p.money += amount;
  };
  const money = section('DINERO (CON REFUGIOS)');
  button(money, '+1.000', () => pay(1000));
  button(money, '+10.000', () => pay(10_000));

  /** Da a cada jugador el efecto de una botella, sin beberla. */
  const bottle = (id: SodaId): void => {
    const w = world();
    if (!w?.economy) return;
    touch();
    for (const p of w.players) {
      gain(p, id);
      p.health = healthOf(p);
    }
  };
  for (const id of SODAS) button(money, SODA_INFO[id].name, () => bottle(id));

  const guns = section('DAR ARMA');
  for (const w of WEAPON_LIST) if (w.id !== 'pistol') button(guns, w.label, () => give(w.id));

  const foes = section('INVOCAR');
  button(foes, '10 zombies', () => spawn('zombie', 10));
  button(foes, '200 zombies', () => spawn('zombie', 200));
  button(foes, 'Diablo', () => spawn('devil', 1));
  button(foes, 'Preso', () => spawn('convict', 1));
  button(foes, 'Limpiar', () => {
    const w = world();
    if (w) for (let i = 0; i < w.enemies.count; i++) w.enemies.items[i].dead = true;
  });

  const view = section('VER');
  check(view, 'Invulnerable', 'god');
  check(view, 'Colisiones', 'collisions');
  check(view, 'Campo de flujo', 'flow');

  app.onMatch = () => apply();

  // Tiempo real entre cuadros y costo de cada parte.
  const stats = { fps: 0, frame: 0, worst: 0 };
  let last = performance.now();
  let spent = 0;
  let frames = 0;
  let since = last;
  let worst = 0;
  const advance = app.loop.advance.bind(app.loop);
  app.loop.advance = (dt) => {
    const start = performance.now();
    advance(dt);
    const now = performance.now();
    spent += now - start;
    worst = Math.max(worst, now - last);
    last = now;
    frames++;
    if (now - since < 500) return;
    stats.fps = (frames * 1000) / (now - since);
    stats.frame = spent / frames;
    stats.worst = worst;
    frames = spent = worst = 0;
    since = now;
    const w = world();
    info.textContent = `${stats.fps.toFixed(0)} fps · ${stats.frame.toFixed(1)} ms/cuadro\npeor cuadro ${stats.worst.toFixed(0)} ms`
      + (w ? `\nenemigos ${w.enemies.count}  hitos ${w.unlocks.reached.length}/${MILESTONES.length}\noleada ${w.survival?.wave ?? '-'}  tiempo ${w.time.toFixed(0)} s\nsemilla ${w.setup.seed}` : '\nsin partida');
  };

  const problems = MAPS.flatMap((m) => validateMap(m).map((p) => `${m.name}: ${p}`));
  if (problems.length > 0) console.warn(problems.join('\n'));

  // Acceso para pruebas automáticas desde la consola.
  Object.assign(window, {
    cubo: {
      app, MAPS, stats, setMultiplier, give, pay, bottle, spawn, settings, apply,
      start: (mode: Match['setup']['mode'], map: number, seed?: number) => app.startMatch(mode, MAPS[map], seed),
    },
  });
}
