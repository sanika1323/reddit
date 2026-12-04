import { bx, type B, type Slot } from '../props/builders';

// Helpers for building room shells (walls, panelling, mouldings) from boxes.

const T = 0.3; // wall thickness

/** Wall running along z at x (inner face at x), spanning z0..z1, y0..y1. `side` = which way the room is (+1 → room at +x). */
export const wallX = (b: B, slot: Slot, x: number, z0: number, z1: number, y0: number, y1: number, side: 1 | -1) =>
  bx(b, slot, [T, y1 - y0, z1 - z0], [x - (side * T) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, 0], 3.5);

/** Wall running along x at z (inner face at z). `side` = +1 → room at +z. */
export const wallZ = (b: B, slot: Slot, z: number, x0: number, x1: number, y0: number, y1: number, side: 1 | -1) =>
  bx(b, slot, [x1 - x0, y1 - y0, T], [(x0 + x1) / 2, (y0 + y1) / 2, z - (side * T) / 2], [0, 0, 0], 3.5);

type Run = { axis: 'x' | 'z'; at: number; from: number; to: number; side: 1 | -1 };

/**
 * Wainscot panelling along a wall run: baseboard, raised panels, chair rail.
 * `run.at` is the inner wall face; panels sit just in front of it.
 */
export const wainscot = (b: B, slot: Slot, run: Run, y0: number, height: number, panel = 1.1) => {
  const len = run.to - run.from;
  const mid = (run.from + run.to) / 2;
  const place = (along: number, out: number, y: number, size: [number, number, number]) => {
    if (run.axis === 'x') {
      // wall along z at x = run.at
      bx(b, slot, [size[2], size[1], size[0]], [run.at + run.side * out, y, along], [0, 0, 0], 1);
    } else {
      bx(b, slot, [size[0], size[1], size[2]], [along, y, run.at + run.side * out], [0, 0, 0], 1);
    }
  };
  // backing board
  place(mid, 0.02, y0 + height / 2, [len, height, 0.04]);
  // baseboard + chair rail
  place(mid, 0.05, y0 + 0.11, [len, 0.22, 0.06]);
  place(mid, 0.06, y0 + height - 0.04, [len, 0.08, 0.1]);
  place(mid, 0.045, y0 + height - 0.12, [len, 0.05, 0.05]);
  // raised panels
  const n = Math.max(1, Math.floor(len / panel));
  const pw = len / n;
  for (let i = 0; i < n; i++) {
    const c = run.from + pw * (i + 0.5);
    place(c, 0.05, y0 + 0.24 + (height - 0.44) / 2, [pw - 0.2, height - 0.5, 0.03]);
    place(c, 0.07, y0 + 0.24 + (height - 0.44) / 2, [pw - 0.36, height - 0.68, 0.02]);
  }
};

/** Crown / string moulding along a run. */
export const moulding = (b: B, slot: Slot, run: Run, y: number, depth = 0.16, h = 0.22) => {
  const len = run.to - run.from;
  const mid = (run.from + run.to) / 2;
  if (run.axis === 'x') {
    bx(b, slot, [depth, h, len], [run.at + (run.side * depth) / 2, y, mid], [0, 0, 0], 1);
    bx(b, slot, [depth * 1.5, h * 0.35, len], [run.at + (run.side * depth * 1.5) / 2, y + h * 0.4, mid], [0, 0, 0], 1);
  } else {
    bx(b, slot, [len, h, depth], [mid, y, run.at + (run.side * depth) / 2], [0, 0, 0], 1);
    bx(b, slot, [len, h * 0.35, depth * 1.5], [mid, y + h * 0.4, run.at + (run.side * depth * 1.5) / 2], [0, 0, 0], 1);
  }
};

export type { Run };
