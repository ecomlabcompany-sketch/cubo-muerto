/** Lo que se guarda en este navegador: opciones, controles, récords y preferencias. */
import { MONEY, SCORE } from '../config/balance';
import { CHARACTERS } from '../config/characters';
import type { CharacterId, DifficultyId, DuelGoal, MatchRules, ModeId, SpeedId } from '../config/types';
import { ACTIONS, type Bindings, defaultBindings, RESERVED } from './input';

export interface Options extends MatchRules {
  speed: SpeedId;
}

export interface Prefs {
  characters: [CharacterId, CharacterId];
  /** Último mapa elegido, por identificador. */
  map: string;
  names: [string, string];
  volume: number;
  muted: boolean;
  duelSwapped: boolean;
  /** Etiquetas de teclas aprendidas al usarlas. */
  keyLabels: Record<string, string>;
}

export interface RecordEntry {
  name: string;
  score: number;
  wave: number;
  combo: number;
}

export type RecordMode = Exclude<ModeId, 'duel'>;

export const defaultOptions = (): Options => ({
  difficulty: 'beginner', collision: true, devils: true, duelGoal: 10, speed: 'normal',
});

const defaultPrefs = (): Prefs => ({
  characters: ['tito', 'nina'], map: '', names: ['', ''], volume: 0.7, muted: false, duelSwapped: false, keyLabels: {},
});

export const DIFFICULTIES: readonly { id: DifficultyId; label: string }[] = [
  { id: 'beginner', label: 'Principiante' }, { id: 'intermediate', label: 'Intermedio' },
  { id: 'expert', label: 'Experto' }, { id: 'nightmare', label: 'Pesadilla' },
];
export const SPEEDS: readonly { id: SpeedId; label: string }[] = [
  { id: 'slow', label: 'Lenta ×0,5' }, { id: 'normal', label: 'Normal' }, { id: 'fast', label: 'Rápida ×2' },
];
export const GOALS: readonly DuelGoal[] = [5, 10, 20, 50];
export const MAX_RECORDS = 10;

/** Opciones que cambian la dificultad real: moverlas de su valor por defecto anula el récord. */
export const RECORD_OPTIONS = ['collision', 'devils'] as const;

export function changesRecord(options: Pick<Options, (typeof RECORD_OPTIONS)[number]>): boolean {
  const base = defaultOptions();
  return RECORD_OPTIONS.some((key) => options[key] !== base[key]);
}

/** ¿Puede esta partida entrar a la tabla de récords? */
export const countsForRecord = (mode: ModeId, options: Options): boolean => mode !== 'duel' && !changesRecord(options);

const PREFIX = 'cubo-muerto/1/';

type Backend = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): Backend | null {
  try {
    const probe = `${PREFIX}prueba`;
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return null; // sin permiso: se juega igual, pero no se guarda
  }
}

export class Store {
  options: Options;
  bindings: Bindings;
  prefs: Prefs;
  /** Monedas con las que se empieza. A propósito no se guarda: al abrir el juego vuelve a la cantidad normal. */
  startMoney: number = MONEY.start;
  private records: Record<string, RecordEntry[]>;
  /** false si el navegador no deja guardar datos. */
  readonly persistent: boolean;

  constructor(private readonly backend: Backend | null = browserStorage()) {
    this.persistent = backend !== null;
    this.options = readOptions(this.read('opciones'));
    this.bindings = readBindings(this.read('controles'));
    this.prefs = readPrefs(this.read('preferencias'));
    this.records = readRecords(this.read('records'));
  }

  private read(key: string): unknown {
    try {
      return JSON.parse(this.backend?.getItem(PREFIX + key) ?? 'null');
    } catch {
      return null;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      this.backend?.setItem(PREFIX + key, JSON.stringify(value));
    } catch { /* almacenamiento lleno: se conserva en memoria */ }
  }

  saveOptions(): void { this.write('opciones', this.options); }
  saveBindings(): void { this.write('controles', this.bindings); }
  savePrefs(): void { this.write('preferencias', this.prefs); }

  static key(mode: RecordMode, map: string, difficulty: DifficultyId): string {
    return `${mode}|${map}|${difficulty}`;
  }

  top(mode: RecordMode, map: string, difficulty: DifficultyId): readonly RecordEntry[] {
    return this.records[Store.key(mode, map, difficulty)] ?? [];
  }

  /** Posición (desde 0) que ocuparía un puntaje, o -1 si no entra entre los diez mejores. */
  rank(mode: RecordMode, map: string, difficulty: DifficultyId, score: number): number {
    if (score <= 0) return -1;
    const list = this.top(mode, map, difficulty);
    const at = list.findIndex((r) => score > r.score);
    const position = at < 0 ? list.length : at;
    return position < MAX_RECORDS ? position : -1;
  }

  addRecord(mode: RecordMode, map: string, difficulty: DifficultyId, entry: RecordEntry): number {
    const position = this.rank(mode, map, difficulty, entry.score);
    if (position < 0) return -1;
    const list = [...this.top(mode, map, difficulty)];
    list.splice(position, 0, entry);
    this.records[Store.key(mode, map, difficulty)] = list.slice(0, MAX_RECORDS);
    this.write('records', this.records);
    return position;
  }
}

// ───────────── Lectura con comprobación: un dato dañado vuelve a su valor por defecto ─────────────

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T>(v: unknown, valid: readonly T[], fallback: T): T => (valid.includes(v as T) ? (v as T) : fallback);
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

export function readOptions(raw: unknown): Options {
  const base = defaultOptions();
  if (!isObject(raw)) return base;
  return {
    difficulty: oneOf(raw.difficulty, DIFFICULTIES.map((d) => d.id), base.difficulty),
    collision: bool(raw.collision, base.collision),
    devils: bool(raw.devils, base.devils),
    duelGoal: oneOf(raw.duelGoal, GOALS, base.duelGoal),
    speed: oneOf(raw.speed, SPEEDS.map((s) => s.id), base.speed),
  };
}

/** Teclas de repuesto para recargar. Son más que todas las acciones juntas: siempre queda alguna libre. */
const SPARE_KEYS = [...'TYUIOJKLN'].map((c) => `Key${c}`).concat('KeyR', 'ShiftRight', 'ShiftLeft', 'Enter', 'Backspace', 'Semicolon', 'Quote', 'BracketLeft', 'BracketRight', 'Minus');

export function readBindings(raw: unknown): Bindings {
  const base = defaultBindings();
  if (!Array.isArray(raw) || raw.length !== 2) return base;
  const used = new Set<string>();
  // Los controles guardados antes de que existiera la recarga no la traen: se conservan y se les busca una tecla libre.
  const missing: (0 | 1)[] = [];
  for (const [i, b] of raw.entries()) {
    if (!isObject(b)) return base;
    for (const { id } of ACTIONS) {
      const code = b[id];
      if (id === 'reload' && code === undefined) {
        missing.push(i as 0 | 1);
        continue;
      }
      if (typeof code !== 'string' || !code || used.has(code) || code in RESERVED) return defaultBindings();
      used.add(code);
      base[i as 0 | 1][id] = code;
    }
  }
  for (const i of missing) {
    const code = [base[i].reload, ...SPARE_KEYS].find((c) => !used.has(c))!;
    used.add(code);
    base[i].reload = code;
  }
  return base;
}

function readPrefs(raw: unknown): Prefs {
  const base = defaultPrefs();
  if (!isObject(raw)) return base;
  const ids = CHARACTERS.map((c) => c.id);
  const pair = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const name = (v: unknown): string => (typeof v === 'string' ? v.slice(0, 14) : '');
  const labels = isObject(raw.keyLabels) ? Object.entries(raw.keyLabels).filter(([, v]) => typeof v === 'string') : [];
  return {
    characters: [oneOf(pair(raw.characters)[0], ids, 'tito'), oneOf(pair(raw.characters)[1], ids, 'nina')],
    map: typeof raw.map === 'string' ? raw.map : '',
    names: [name(pair(raw.names)[0]), name(pair(raw.names)[1])],
    volume: typeof raw.volume === 'number' && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : base.volume,
    muted: bool(raw.muted, false),
    duelSwapped: bool(raw.duelSwapped, false),
    keyLabels: Object.fromEntries(labels) as Record<string, string>,
  };
}

function readRecords(raw: unknown): Record<string, RecordEntry[]> {
  if (!isObject(raw)) return {};
  const out: Record<string, RecordEntry[]> = {};
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  for (const [key, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) continue;
    out[key] = list.filter(isObject).map((r) => ({
      name: String(r.name ?? '').slice(0, 14), score: Math.min(SCORE.max, num(r.score)), wave: num(r.wave), combo: num(r.combo),
    })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, MAX_RECORDS);
  }
  return out;
}
