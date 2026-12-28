/** Colores del juego: una maqueta de cartón sobre un tapete de corte, de noche y con una lámpara. */
import type { ThemeId } from '../world/map';

export const INK = '#1b1714';
export const BONE = '#f1e8d4';
export const RED = '#d4261c';
export const DARK_RED = '#8f1713';
export const ORANGE = '#f4491c';
export const GREEN = '#5fce4a';
export const GREY = '#857d72';

export const KRAFT = { light: '#dcb385', top: '#c99c6b', front: '#93683f', dark: '#5d3f25', line: '#3c2817', tape: '#ead2a0' };

export interface Theme {
  mat: string;
  matShade: string;
  /** Cartón de las cajas que forman los muros. */
  box: { light: string; top: string; front: string; dark: string; line: string; tape: string };
}

const kraft = KRAFT;
const pale = { light: '#e4c9a0', top: '#d3b184', front: '#9a7650', dark: '#63462c', line: '#402b1a', tape: '#b98a55' };
const rust = { light: '#d3a274', top: '#bd8a5b', front: '#865838', dark: '#553420', line: '#352013', tape: '#e2c48f' };

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  verde: { mat: '#33756a', matShade: '#2a6359', box: kraft },
  azul: { mat: '#3a6791', matShade: '#30577c', box: pale },
  carbon: { mat: '#545963', matShade: '#474b54', box: rust },
  ciruela: { mat: '#6a5680', matShade: '#5a486e', box: pale },
  // El suelo de la ciudad se pinta por zonas: ver render/city/streets.ts.
  ciudad: { mat: '#4e525a', matShade: '#42464e', box: kraft },
};

/** Marca de color de cada jugador, bajo sus pies y en los menús. */
export const PLAYER_COLORS = ['#4fd0ea', '#ffcf3f'] as const;
