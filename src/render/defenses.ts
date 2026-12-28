/** Barricada y torretas, armadas con bloques. Acero gris, metal negro y verde oscuro. Medidas en unidades de mundo. */
import type { TurretId } from '../config/types';
import { TAU } from '../core/math';
import type { Block, Patch } from './blocks';
import { mix } from './color';

const STEEL = { side: '#7f868e', top: '#a9b0b7', groove: '#4b5057', cut: '#c9ced3', rust: '#7b4f36', joint: '#5f666e' };
const METAL = { black: '#1b1d21', dark: '#26292e', mid: '#363a41', edge: '#4d535b' };
const GREEN = { dark: '#243229', side: '#32463a', top: '#425b4b' };
const PAINT = '#b8932f';
const BRASS = '#c79a43';
const RED = '#ff4a35';

const patch = (face: Patch['face'], u: number, v: number, w: number, h: number, color: string): Patch =>
  ({ face, u, v, w, h, color });
/** Franja que rodea los cuatro lados de un bloque vertical. */
const band = (v: number, h: number, color: string): Patch[] =>
  (['front', 'back', 'left', 'right'] as const).map((face) => patch(face, 0, v, 1, h, color));

// ───────────────────────────── Barricada ─────────────────────────────

/** Cuánto suben las vigas y largo de cada mitad, del cruce a la punta. */
const RISE = 0.66;
const ARM = 22.5;

/**
 * Erizo antitanque: una viga de atrás hacia delante y otras dos en aspa. En fila, las puntas de cada uno
 * tocan las del siguiente. `tier` es su refuerzo (0 a 2), `damage` va de 0 (nuevo) a 3 (a punto de romperse)
 * y `turn` lo gira un poco para que no se vean todos iguales.
 */
export function hedgehog(tier: number, damage: number, turn: number): Block[] {
  const thick = tier === 2 ? 4.8 : 4;
  const center = ARM * Math.sin(RISE) + 1;
  /** Con cada nivel de daño, el metal se ve más quemado. */
  const burnt = (color: string): string => mix(color, '#33241c', damage * 0.15);
  /** Media viga. `up`: la mitad que sube; la otra es la que apoya en el suelo. */
  const beam = (yaw: number, up: boolean, length: number): Block => {
    const d = ARM * length;
    const snapped = length < 1;
    return {
      x: 0, y: d / 2, z: center - thick / 2, w: thick, d, h: thick,
      color: burnt(STEEL.side), top: burnt(STEEL.top), pitch: up ? -RISE : RISE, pivotY: 0, pivotZ: center, yaw,
      patches: [
        // El alma hundida de la viga, a cada lado.
        patch('left', 0, 0.28, 1, 0.44, STEEL.groove), patch('right', 0, 0.28, 1, 0.44, STEEL.groove),
        patch('front', 0, 0, 1, 1, snapped ? STEEL.rust : burnt(STEEL.cut)),
        patch('front', 0, 0.28, 0.32, 0.44, METAL.dark), patch('front', 0.68, 0.28, 0.32, 0.44, METAL.dark),
        // Franja de pintura gastada cerca de la punta y óxido junto al suelo.
        ...(up && !snapped ? [patch('top', 0, 0.76, 1, 0.13, burnt(PAINT))] : []),
        ...(up ? [] : [patch('top', 0, 0.86, 1, 0.14, STEEL.rust), patch('left', 0, 0, 0.12, 1, STEEL.rust), patch('right', 0.88, 0, 0.12, 1, STEEL.rust)]),
      ],
    };
  };

  // Hacia dónde sube cada viga: al fondo, a la derecha y a la izquierda.
  const headings = [TAU / 4, 0, TAU / 2].map((a) => a + turn);
  const blocks = headings.flatMap((yaw, k) => {
    const length = damage >= 2 && k === 1 ? 0.55 : damage >= 3 && k === 0 ? 0.6 : 1;
    return [beam(yaw, true, length), beam(yaw + TAU / 2, false, 1)];
  });

  const foot = ARM * Math.cos(RISE);
  // Los dos lados que dan al frente, entre el pie delantero y cada pie lateral.
  for (const side of [-1, 1]) {
    const yaw = turn + (side * TAU) / 8;
    // Reforzada: riostras de acero con púas.
    if (tier >= 1) {
      const out = foot * Math.SQRT1_2;
      blocks.push({ x: out, y: 0, z: 1, w: 2.6, d: foot * 1.36, h: 3, color: METAL.mid, top: METAL.edge, pivotY: 0, yaw });
      for (const y of [-7.5, 0, 7.5]) {
        blocks.push({ x: out + 1.4, y, z: 1.6, w: 4.6, d: 1.5, h: 1.6, color: STEEL.cut, pivotY: 0, yaw, bias: 0.5 });
        blocks.push({ x: out, y, z: 3, w: 1.5, d: 1.5, h: 4, color: STEEL.cut, pivotY: 0, yaw, bias: 0.5 });
      }
    }
    // Blindada: además, una plancha verde por lado, que se va quedando corta con los golpes.
    if (tier >= 2) {
      blocks.push({
        x: foot * 0.56, y: 0, z: 3, w: 2, d: 17.5, h: 11.5 - damage * 1.8, color: GREEN.side, top: GREEN.top, pivotY: 0, yaw, bias: 1,
        patches: [
          patch('right', 0, 0.38, 1, 0.18, PAINT),
          patch('right', 0.05, 0.74, 0.08, 0.13, STEEL.top), patch('right', 0.87, 0.74, 0.08, 0.13, STEEL.top),
        ],
      });
    }
  }
  const joint = tier === 2 ? 9 : 7.6;
  blocks.push({
    x: 0, y: 0, z: center - joint / 2, w: joint, d: joint, h: joint, color: burnt(STEEL.joint), top: burnt(STEEL.side), yaw: turn + TAU / 8, bias: 2,
    patches: [[0.12, 0.12], [0.64, 0.12], [0.12, 0.64], [0.64, 0.64]].map(([u, v]) => patch('top', u, v, 0.24, 0.24, METAL.dark)),
  });
  return blocks;
}

// ───────────────────────────── Torretas ─────────────────────────────

/** La parte que queda fija en el suelo. */
export function turretBase(id: TurretId): Block[] {
  switch (id) {
    case 'sentry': return [
      ...[0, 1, 2].flatMap((k): Block[] => {
        const yaw = (k * TAU) / 3 + TAU / 12;
        return [
          { x: 0, y: 8, z: 7.6, w: 3.6, d: 16, h: 3.4, color: METAL.mid, top: METAL.edge, pitch: 0.42, pivotY: 0, pivotZ: 9.6, yaw },
          { x: 0, y: 14.6, z: 0, w: 6, d: 5, h: 2.4, color: METAL.dark, top: METAL.mid, pivotY: 0, yaw },
        ];
      }),
      { x: 0, y: 0, z: 5, w: 8, d: 8, h: 8, color: METAL.dark, top: METAL.mid, bias: 2 },
    ];
    case 'mortar': return [
      {
        x: 0, y: 0, z: 0, w: 28, d: 25, h: 2.4, color: METAL.dark, top: METAL.mid,
        patches: [[0.05, 0.06], [0.85, 0.06], [0.05, 0.84], [0.85, 0.84]].map(([u, v]) => patch('top', u, v, 0.1, 0.1, STEEL.side)),
      },
      { x: 0, y: 0, z: 2.4, w: 20, d: 20, h: 2.8, color: GREEN.dark, top: GREEN.side, bias: 4 },
      { x: 0, y: 0, z: 2.4, w: 20, d: 20, h: 3, color: GREEN.dark, top: GREEN.top, yaw: TAU / 8, bias: 5 },
    ];
    case 'launcher': return [
      ...[1, 3, 5, 7].flatMap((k): Block[] => {
        const yaw = (k * TAU) / 8;
        return [
          { x: 0, y: 9, z: 1, w: 5, d: 14, h: 4, color: METAL.mid, top: METAL.edge, pivotY: 0, yaw },
          { x: 0, y: 16.4, z: 0, w: 7, d: 6, h: 2.6, color: METAL.dark, top: METAL.mid, pivotY: 0, yaw },
        ];
      }),
      { x: 0, y: 0, z: 1, w: 16, d: 16, h: 9, color: GREEN.dark, top: GREEN.side, bias: 3, patches: band(0.62, 0.16, PAINT) },
    ];
  }
}

/** La parte que gira. `recoil` va de 1, recién disparada, a 0. */
export function turretHead(id: TurretId, recoil: number): Block[] {
  switch (id) {
    case 'sentry': {
      const back = -recoil * 3;
      const barrel = (x: number): Block[] => [
        { x, y: 13 + back, z: 17.4, w: 2.4, d: 14, h: 2.4, color: METAL.black, top: METAL.mid, bias: 1 },
        { x, y: 20 + back, z: 16.9, w: 3.3, d: 3, h: 3.4, color: METAL.dark, top: METAL.edge, bias: 1.2 },
      ];
      const shield = (side: number): Block => ({
        x: side * 7, y: 6.6, z: 12.6, w: 6.6, d: 2, h: 13, color: GREEN.side, top: GREEN.top,
        patches: [patch('front', 0.1, 0.12, 0.8, 0.1, GREEN.dark), patch('front', 0.1, 0.78, 0.8, 0.1, GREEN.dark), patch('front', 0.38, 0.4, 0.24, 0.2, PAINT)],
      });
      return [
        { x: 0, y: 0, z: 12.6, w: 11, d: 11, h: 2.4, color: METAL.black, top: METAL.dark, bias: -2 },
        {
          x: 0, y: -1.5, z: 14.6, w: 10, d: 14, h: 8.4, color: GREEN.side, top: GREEN.top,
          patches: [
            patch('back', 0.16, 0.24, 0.68, 0.12, METAL.black), patch('back', 0.16, 0.5, 0.68, 0.12, METAL.black),
            patch('top', 0.12, 0.08, 0.76, 0.3, GREEN.side), patch('left', 0.1, 0.42, 0.5, 0.18, GREEN.dark), patch('right', 0.4, 0.42, 0.5, 0.18, GREEN.dark),
          ],
        },
        ...barrel(-2.2), ...barrel(2.2), shield(-1), shield(1),
        {
          x: 8.4, y: -3, z: 13.4, w: 5.4, d: 9, h: 7.4, color: METAL.dark, top: METAL.mid,
          patches: [0.08, 0.31, 0.54, 0.77].map((v) => patch('top', 0.14, v, 0.72, 0.15, BRASS)),
        },
        { x: 0, y: 0.6, z: 23, w: 5.4, d: 5, h: 3.4, color: METAL.dark, top: METAL.mid, bias: 1, patches: [patch('front', 0.18, 0.24, 0.64, 0.5, RED), patch('top', 0.36, 0.62, 0.28, 0.28, RED)] },
      ];
    }
    case 'mortar': {
      const sink = recoil * 4;
      return [
        { x: 0, y: -2, z: 5, w: 14, d: 11, h: 5, color: METAL.dark, top: METAL.mid },
        ...[-1, 1].map((side): Block => ({
          x: side * 6.6, y: 9, z: 4.4, w: 2.4, d: 2.4, h: 17, color: METAL.mid, top: METAL.edge, pitch: -0.42, pivotY: 9, pivotZ: 4.4, bias: -1,
        })),
        {
          x: 0, y: -5, z: 6 - sink, w: 10.5, d: 10.5, h: 27, color: METAL.dark, top: METAL.edge, pitch: 0.46, pivotY: -5, pivotZ: 6, bias: 2,
          patches: [...band(0.9, 0.1, METAL.edge), ...band(0.66, 0.1, PAINT), ...band(0.14, 0.2, GREEN.side), patch('top', 0.17, 0.17, 0.66, 0.66, '#060708')],
        },
        ...[-6.4, 0, 6.4].map((x): Block => ({ x, y: -13, z: 4.6, w: 4.2, d: 4.2, h: 7, color: GREEN.side, top: PAINT, patches: band(0.68, 0.14, PAINT) })),
      ];
    }
    case 'launcher': {
      const tubes = [0.08, 0.38, 0.68].flatMap((v) => [0.1, 0.54].flatMap((u) => [
        patch('front', u, v, 0.36, 0.25, '#08090a'), patch('front', u + 0.1, v + 0.06, 0.16, 0.13, '#cf4a30'), patch('back', u + 0.04, v + 0.04, 0.28, 0.17, METAL.black),
      ]));
      const pod = (side: number): Block => ({
        x: side * 7.6, y: 0.5 - recoil * 2.4, z: 13.6, w: 10.4, d: 21, h: 14, color: METAL.dark, top: METAL.mid,
        pitch: -0.13, pivotY: 0, pivotZ: 18,
        patches: [
          ...tubes, patch('top', 0, 0.84, 1, 0.07, PAINT), patch('top', 0.16, 0.12, 0.68, 0.08, METAL.edge), patch('top', 0.16, 0.28, 0.68, 0.08, METAL.edge),
          patch(side < 0 ? 'left' : 'right', 0.2, 0.3, 0.6, 0.4, GREEN.side), patch(side < 0 ? 'left' : 'right', 0.3, 0.44, 0.4, 0.12, PAINT),
        ],
      });
      return [
        { x: 0, y: 0, z: 10, w: 14, d: 14, h: 3, color: METAL.black, top: METAL.dark, bias: -3 },
        { x: 0, y: -1, z: 12.6, w: 5, d: 10, h: 10, color: GREEN.dark, top: GREEN.side, bias: -1 },
        pod(-1), pod(1),
        { x: 0, y: -2, z: 22.6, w: 5, d: 5, h: 5.6, color: GREEN.side, top: GREEN.top, bias: 2, patches: [patch('front', 0.2, 0.3, 0.6, 0.44, '#ffb52e')] },
      ];
    }
  }
}

/** Cohete de torreta en vuelo. */
export const MISSILE: readonly Block[] = [
  { x: 0, y: 0, z: 0, w: 3.6, d: 11, h: 3.6, color: METAL.mid, top: METAL.edge, patches: [patch('top', 0, 0.1, 1, 0.14, PAINT)] },
  { x: 0, y: 6.8, z: 0.6, w: 2.4, d: 3.4, h: 2.4, color: '#cf4a30' },
  { x: 0, y: -4.4, z: 1.2, w: 8, d: 2.8, h: 1.2, color: METAL.dark },
];
