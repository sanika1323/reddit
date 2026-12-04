import * as THREE from 'three';
import { Static } from './Static';
import { bx, cyl, sph, turned, type B, type Slot } from './builders';

type V3 = [number, number, number];
type Placed = { position: V3; rotationY?: number; scale?: number };

// All furniture faces +z in local space with its base on y = 0.

const cabrioleLeg = (b: B, slot: Slot, x: number, z: number, h: number, outX: number, outZ: number) => {
  // two tapered segments with a knee, then a pad foot
  cyl(b, slot, 0.035, 0.028, h * 0.55, [x, h * 0.72, z], [outZ * 0.12, 0, -outX * 0.12], 6);
  cyl(b, slot, 0.028, 0.02, h * 0.5, [x + outX * 0.03, h * 0.28, z + outZ * 0.03], [-outZ * 0.18, 0, outX * 0.18], 6);
  sph(b, slot, 0.035, [x + outX * 0.06, 0.03, z + outZ * 0.06], [1, 0.6, 1], 8);
};

/** Deep-buttoned Chesterfield (ref: hall sofa). */
export const Chesterfield = (p: Placed & { fabric?: Slot }) => (
  <Static
    {...p}
    build={(b) => {
      const up: Slot = p.fabric ?? 'greenTuft';
      bx(b, up, [2.3, 0.34, 0.92], [0, 0.31, 0], [0, 0, 0], 0.6);
      bx(b, up, [2.0, 0.16, 0.74], [0, 0.55, 0.07], [0, 0, 0], 0.6);
      // seat cushion seams
      bx(b, 'blackWood', [0.015, 0.005, 0.72], [-0.33, 0.632, 0.07]);
      bx(b, 'blackWood', [0.015, 0.005, 0.72], [0.33, 0.632, 0.07]);
      bx(b, up, [2.42, 0.56, 0.26], [0, 0.66, -0.34], [0, 0, 0], 0.6);
      cyl(b, up, 0.15, 0.15, 2.42, [0, 0.95, -0.32], [0, 0, Math.PI / 2], 14);
      for (const sx of [-1, 1]) {
        bx(b, up, [0.26, 0.5, 0.92], [sx * 1.08, 0.6, 0], [0, 0, 0], 0.6);
        cyl(b, up, 0.16, 0.16, 0.94, [sx * 1.08, 0.88, 0.0], [Math.PI / 2, 0, 0], 14);
        // scroll face on the arm fronts
        cyl(b, 'greenTuft', 0.17, 0.17, 0.04, [sx * 1.08, 0.86, 0.47], [Math.PI / 2, 0, 0], 14);
      }
      // bun feet
      for (const x of [-1.05, 1.05]) for (const z of [-0.36, 0.36]) sph(b, 'blackWood', 0.07, [x, 0.07, z], [1, 0.9, 1]);
      // throw cushions, slumped
      bx(b, 'rustTuft', [0.42, 0.4, 0.12], [-0.75, 0.78, -0.13], [-0.35, 0.25, 0.12], 0.4);
      bx(b, 'redVelvet', [0.38, 0.36, 0.12], [0.8, 0.77, -0.14], [-0.3, -0.3, -0.18], 0.4);
    }}
  />
);

/** Tufted wingback armchair (ref: parlour). */
export const Wingback = (p: Placed & { fabric?: Slot }) => (
  <Static
    {...p}
    build={(b) => {
      const up: Slot = p.fabric ?? 'rustTuft';
      const wood: Slot = 'darkWood';
      bx(b, up, [0.82, 0.2, 0.74], [0, 0.48, 0.02], [0, 0, 0], 0.5);
      bx(b, wood, [0.86, 0.12, 0.05], [0, 0.34, 0.4]); // carved front rail
      sph(b, wood, 0.05, [0, 0.3, 0.42], [2.2, 0.8, 0.6]);
      bx(b, up, [0.8, 0.72, 0.16], [0, 0.92, -0.32], [-0.08, 0, 0], 0.5);
      // rounded top of the back + carved crest
      cyl(b, up, 0.4, 0.4, 0.16, [0, 1.12, -0.335], [Math.PI / 2 - 0.08, 0, 0], 20);
      bx(b, wood, [0.36, 0.045, 0.05], [0, 1.53, -0.37], [-0.08, 0, 0]);
      sph(b, wood, 0.04, [0, 1.56, -0.37], [1.6, 1, 0.6]);
      for (const sx of [-1, 1]) {
        // wings
        bx(b, up, [0.1, 0.5, 0.46], [sx * 0.42, 1.0, -0.12], [0, sx * 0.25, 0], 0.5);
        cyl(b, up, 0.05, 0.05, 0.46, [sx * 0.46, 1.26, -0.1], [Math.PI / 2, sx * 0.25, 0], 8);
        // scroll arms
        bx(b, up, [0.13, 0.26, 0.6], [sx * 0.44, 0.65, 0.05], [0, 0, 0], 0.5);
        cyl(b, up, 0.085, 0.085, 0.64, [sx * 0.45, 0.8, 0.06], [Math.PI / 2, 0, 0], 12);
        cyl(b, wood, 0.09, 0.09, 0.03, [sx * 0.45, 0.8, 0.38], [Math.PI / 2, 0, 0], 12);
        cabrioleLeg(b, wood, sx * 0.36, 0.32, 0.38, sx, 1);
        cabrioleLeg(b, wood, sx * 0.36, -0.3, 0.38, sx, -1);
      }
    }}
  />
);

/** Small red velvet armchair (ref: portrait wall). */
export const RedArmchair = (p: Placed) => (
  <Static
    {...p}
    build={(b) => {
      const up: Slot = 'redVelvet';
      const wood: Slot = 'blackWood';
      bx(b, up, [0.66, 0.14, 0.6], [0, 0.46, 0.02], [0, 0, 0], 0.45);
      bx(b, up, [0.6, 0.62, 0.1], [0, 0.85, -0.28], [-0.12, 0, 0], 0.45);
      bx(b, wood, [0.7, 0.06, 0.08], [0, 1.18, -0.33], [-0.12, 0, 0]);
      sph(b, wood, 0.05, [0, 1.22, -0.33], [1.6, 1, 0.6]);
      for (const sx of [-1, 1]) {
        bx(b, wood, [0.07, 0.05, 0.56], [sx * 0.34, 0.68, 0.0]);
        sph(b, wood, 0.04, [sx * 0.34, 0.68, 0.28]);
        cyl(b, wood, 0.02, 0.02, 0.22, [sx * 0.34, 0.56, 0.24], [0, 0, 0], 6);
        cabrioleLeg(b, wood, sx * 0.29, 0.25, 0.4, sx, 1);
        cabrioleLeg(b, wood, sx * 0.29, -0.25, 0.4, sx, -1);
        bx(b, wood, [0.05, 0.75, 0.05], [sx * 0.31, 0.82, -0.3], [-0.12, 0, 0]);
      }
    }}
  />
);

/** Round pedestal side table. */
export const SideTable = (p: Placed & { radius?: number; height?: number }) => {
  const r = p.radius ?? 0.34;
  const h = p.height ?? 0.72;
  return (
    <Static
      {...p}
      build={(b) => {
        cyl(b, 'darkWood', r, r, 0.045, [0, h, 0], [0, 0, 0], 20);
        cyl(b, 'darkWood', r * 0.95, r * 0.9, 0.04, [0, h - 0.04, 0], [0, 0, 0], 20);
        b.add('darkWood', turned(h - 0.12, 0.07), [0, 0.1, 0]);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          bx(b, 'darkWood', [0.06, 0.06, r * 0.9], [Math.cos(a) * r * 0.42, 0.07, Math.sin(a) * r * 0.42], [0.25, -a + Math.PI / 2, 0]);
        }
      }}
    />
  );
};

/** Low stool. */
export const Stool = (p: Placed) => (
  <Static
    {...p}
    build={(b) => {
      cyl(b, 'darkWood', 0.22, 0.22, 0.05, [0, 0.46, 0], [0, 0, 0], 16);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        cyl(b, 'darkWood', 0.022, 0.02, 0.48, [Math.cos(a) * 0.15, 0.22, Math.sin(a) * 0.15], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12], 6);
      }
    }}
  />
);

/** Writing table with a dead potted plant and scattered letters. */
export const WritingTable = (p: Placed) => (
  <Static
    {...p}
    build={(b) => {
      bx(b, 'darkWood', [1.5, 0.05, 0.78], [0, 0.78, 0]);
      bx(b, 'darkWood', [1.4, 0.14, 0.7], [0, 0.69, 0]);
      bx(b, 'tarnishedGold', [0.1, 0.02, 0.01], [-0.35, 0.69, 0.355]);
      bx(b, 'tarnishedGold', [0.1, 0.02, 0.01], [0.35, 0.69, 0.355]);
      for (const x of [-0.66, 0.66]) for (const z of [-0.32, 0.32]) b.add('darkWood', turned(0.62, 0.045), [x, 0, z]);
      // pot
      cyl(b, 'dirt', 0.15, 0.11, 0.24, [-0.4, 0.92, -0.08], [0, 0, 0], 14);
      cyl(b, 'deadPlant', 0.14, 0.14, 0.02, [-0.4, 1.03, -0.08], [0, 0, 0], 14);
      // withered stems
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const lean = 0.35 + (i % 3) * 0.2;
        const len = 0.35 + (i % 4) * 0.12;
        cyl(
          b,
          'deadPlant',
          0.004,
          0.008,
          len,
          [-0.4 + Math.cos(a) * len * 0.3 * lean, 1.04 + len * 0.42, -0.08 + Math.sin(a) * len * 0.3 * lean],
          [Math.sin(a) * lean, 0, -Math.cos(a) * lean],
          4
        );
      }
      // letters and a book
      bx(b, 'creamLace', [0.22, 0.004, 0.3], [0.25, 0.805, 0.05], [0, 0.4, 0]);
      bx(b, 'creamLace', [0.22, 0.004, 0.3], [0.38, 0.808, -0.1], [0, -0.2, 0]);
      bx(b, 'redVelvet', [0.26, 0.06, 0.34], [0.05, 0.835, -0.15], [0, 0.15, 0]);
    }}
  />
);

/** Tall carved pipe-organ cabinet (ref: hall, right side). */
export const Organ = (p: Placed) => (
  <Static
    {...p}
    build={(b) => {
      const w: Slot = 'blackWood';
      bx(b, w, [2.3, 0.95, 0.8], [0, 0.475, 0], [0, 0, 0], 0.8);
      // raised panels on the base
      for (const x of [-0.75, 0, 0.75]) bx(b, w, [0.55, 0.55, 0.03], [x, 0.45, 0.41], [0, 0, 0], 0.8);
      // keyboard shelf + keys
      bx(b, w, [1.7, 0.06, 0.36], [0, 0.98, 0.5]);
      bx(b, 'wax', [1.5, 0.03, 0.2], [0, 1.02, 0.56]);
      for (let i = 0; i < 26; i++) {
        if ([2, 6, 9, 13, 16, 20, 23].includes(i)) continue;
        bx(b, 'blackWood', [0.022, 0.025, 0.11], [-0.72 + i * 0.058, 1.045, 0.51]);
      }
      // hutch
      bx(b, w, [2.1, 1.5, 0.45], [0, 1.78, -0.15], [0, 0, 0], 0.8);
      for (const x of [-0.7, 0.7]) {
        bx(b, w, [0.55, 1.1, 0.03], [x, 1.78, 0.09], [0, 0, 0], 0.8);
        sph(b, 'tarnishedGold', 0.025, [x + (x > 0 ? -0.22 : 0.22), 1.78, 0.12]);
      }
      // music stand + crown
      bx(b, w, [0.9, 0.55, 0.04], [0, 1.4, 0.15], [-0.25, 0, 0]);
      bx(b, w, [2.3, 0.12, 0.55], [0, 2.58, -0.15]);
      bx(b, w, [2.2, 0.06, 0.5], [0, 2.66, -0.15]);
      // pipes, tallest in the middle
      for (let i = 0; i < 11; i++) {
        const d = Math.abs(i - 5);
        const h = 1.4 - d * 0.18;
        cyl(b, 'tarnishedGold', 0.045, 0.045, h, [-0.75 + i * 0.15, 2.69 + h / 2, -0.15], [0, 0, 0], 10);
        cyl(b, 'blackWood', 0.03, 0.045, 0.07, [-0.75 + i * 0.15, 2.72 + 0.04, -0.12], [0, 0, 0], 8);
      }
      // carved finials
      for (const x of [-1.05, 1.05]) {
        cyl(b, w, 0.06, 0.08, 0.35, [x, 2.86, -0.15], [0, 0, 0], 8);
        sph(b, w, 0.07, [x, 3.07, -0.15]);
      }
    }}
  />
);

/** Iron-banded chest (ref: parlour, right foreground). */
/**
 * Dome-topped trunk. The body is hollow and the lid hangs on a hinge group
 * (named `lidName`) along the back top edge, so it can be swung open.
 */
export const Chest = (p: Placed & { lidName?: string }) => (
  <group position={p.position} rotation={[0, p.rotationY ?? 0, 0]} scale={p.scale ?? 1}>
    <Static
      build={(b) => {
        // hollow body: floor and four walls, lined with old red velvet
        bx(b, 'warmWood', [1.35, 0.06, 0.7], [0, 0.06, 0], [0, 0, 0], 0.6);
        bx(b, 'warmWood', [1.35, 0.55, 0.05], [0, 0.3, 0.325], [0, 0, 0], 0.6);
        bx(b, 'warmWood', [1.35, 0.55, 0.05], [0, 0.3, -0.325], [0, 0, 0], 0.6);
        for (const sx of [-1, 1]) bx(b, 'warmWood', [0.05, 0.55, 0.6], [sx * 0.65, 0.3, 0], [0, 0, 0], 0.6);
        bx(b, 'redVelvet', [1.24, 0.01, 0.59], [0, 0.095, 0]);
        bx(b, 'redVelvet', [1.24, 0.44, 0.01], [0, 0.32, -0.296]);
        bx(b, 'redVelvet', [1.24, 0.44, 0.01], [0, 0.32, 0.296]);
        // iron straps (outside only, so the inside stays open)
        for (const x of [-0.5, 0, 0.5]) {
          bx(b, 'iron', [0.05, 0.58, 0.012], [x, 0.3, 0.357]);
          bx(b, 'iron', [0.05, 0.58, 0.012], [x, 0.3, -0.357]);
          bx(b, 'iron', [0.05, 0.012, 0.72], [x, 0.006, 0]);
        }
        // carved front panels and lock plate
        for (const x of [-0.25, 0.25]) bx(b, 'warmWood', [0.38, 0.32, 0.03], [x, 0.3, 0.36], [0, 0, 0], 0.6);
        bx(b, 'brass', [0.1, 0.12, 0.02], [0, 0.48, 0.36]);
        // bracket feet
        for (const x of [-0.62, 0.62]) for (const z of [-0.3, 0.3]) bx(b, 'warmWood', [0.12, 0.06, 0.12], [x, 0.03, z]);
      }}
    />
    <group name={p.lidName ?? ""} position={[0, 0.575, -0.35]}>
      <Static
        position={[0, 0, 0.35]}
        build={(b) => {
          b.add('warmWood', new THREE.CylinderGeometry(0.35, 0.35, 1.35, 16, 1, false, 0, Math.PI), [0, 0.005, 0], [0, 0, Math.PI / 2]);
          bx(b, 'warmWood', [1.37, 0.03, 0.72], [0, 0.012, 0]);
          bx(b, 'redVelvet', [1.26, 0.01, 0.62], [0, -0.006, 0]);
          for (const x of [-0.5, 0, 0.5]) {
            b.add('iron', new THREE.TorusGeometry(0.352, 0.022, 4, 16, Math.PI), [x, 0.005, 0], [0, Math.PI / 2, 0]);
          }
          bx(b, 'brass', [0.07, 0.1, 0.02], [0, -0.02, 0.365]);
        }}
      />
    </group>
  </group>
);

/** Glass-fronted display cabinet full of the family's porcelain (ref: parlour). */
export const GlassCabinet = (p: Placed & { width: number; height: number }) => {
  const w = p.width;
  const h = p.height;
  return (
    <Static
      {...p}
      build={(b) => {
        const wood: Slot = 'darkWood';
        bx(b, wood, [w, 0.75, 0.5], [0, 0.375, 0], [0, 0, 0], 0.8);
        bx(b, wood, [w * 0.42, 0.5, 0.03], [-w * 0.23, 0.4, 0.26], [0, 0, 0], 0.8);
        bx(b, wood, [w * 0.42, 0.5, 0.03], [w * 0.23, 0.4, 0.26], [0, 0, 0], 0.8);
        // glazed upper case: back, sides, top, mullions
        const uh = h - 0.8;
        bx(b, wood, [w - 0.06, uh, 0.04], [0, 0.78 + uh / 2, -0.2], [0, 0, 0], 0.8);
        for (const sx of [-1, 1]) bx(b, wood, [0.06, uh, 0.42], [sx * (w / 2 - 0.03), 0.78 + uh / 2, 0], [0, 0, 0], 0.8);
        bx(b, wood, [w + 0.1, 0.12, 0.5], [0, h - 0.02, 0]);
        // arched pediment
        b.add(wood, new THREE.CylinderGeometry(w * 0.32, w * 0.32, 0.06, 18, 1, false, Math.PI / 2, Math.PI), [0, h + 0.04, 0.12], [Math.PI / 2, 0, 0]);
        const doors = w > 1.5 ? 3 : 2;
        for (let i = 0; i <= doors; i++) {
          const x = -w / 2 + 0.03 + (i * (w - 0.06)) / doors;
          bx(b, wood, [0.05, uh, 0.04], [x, 0.78 + uh / 2, 0.2]);
        }
        for (const y of [0.78 + uh * 0.36, 0.78 + uh * 0.68]) {
          bx(b, wood, [w - 0.1, 0.03, 0.38], [0, y, 0]);
          bx(b, wood, [w - 0.06, 0.035, 0.04], [0, y, 0.2]);
        }
        bx(b, 'glass', [w - 0.1, uh - 0.05, 0.01], [0, 0.78 + uh / 2, 0.21]);
        // porcelain and brass inside, on each shelf
        const shelves = [0.8, 0.78 + uh * 0.36 + 0.02, 0.78 + uh * 0.68 + 0.02];
        shelves.forEach((y, si) => {
          for (let i = 0; i < Math.round(w * 4); i++) {
            const x = -w / 2 + 0.15 + i * 0.25 + ((si * 7 + i * 3) % 5) * 0.012;
            const kind = (i + si) % 3;
            if (kind === 0) {
              cyl(b, 'porcelain', 0.05, 0.035, 0.18, [x, y + 0.09, -0.04], [0, 0, 0], 10);
              sph(b, 'porcelain', 0.03, [x, y + 0.2, -0.04]);
            } else if (kind === 1) {
              cyl(b, 'porcelain', 0.07, 0.07, 0.01, [x, y + 0.11, -0.15], [1.35, 0, 0], 16); // plate on stand
            } else {
              cyl(b, 'brass', 0.035, 0.045, 0.1, [x, y + 0.05, -0.02], [0, 0, 0], 10);
            }
          }
        });
      }}
    />
  );
};

/** Panelled door in its frame. Opening is 1.0 × 2.3 by default. */
export const PanelDoor = (p: Placed & { width?: number; height?: number; double?: boolean }) => {
  const w = p.width ?? 1.0;
  const h = p.height ?? 2.3;
  return (
    <Static
      {...p}
      build={(b) => {
        const fr: Slot = 'blackWood';
        bx(b, fr, [0.14, h + 0.12, 0.12], [-w / 2 - 0.07, (h + 0.12) / 2, 0.04]);
        bx(b, fr, [0.14, h + 0.12, 0.12], [w / 2 + 0.07, (h + 0.12) / 2, 0.04]);
        bx(b, fr, [w + 0.42, 0.18, 0.14], [0, h + 0.15, 0.05]);
        bx(b, fr, [w + 0.52, 0.06, 0.18], [0, h + 0.26, 0.06]);
        const leaves = p.double ? 2 : 1;
        const lw = w / leaves;
        for (let l = 0; l < leaves; l++) {
          const cx = -w / 2 + lw / 2 + l * lw;
          bx(b, 'doorPanel', [lw - 0.01, h, 0.05], [cx, h / 2, 0], [0, 0, 0], 1.2);
          // 2 × 3 raised panels
          for (let r = 0; r < 3; r++) {
            const ph = r === 1 ? h * 0.36 : h * 0.22;
            const py = r === 0 ? h * 0.15 : r === 1 ? h * 0.48 : h * 0.83;
            for (const sx of [-1, 1]) {
              bx(b, 'doorPanel', [lw * 0.34, ph, 0.03], [cx + sx * lw * 0.21, py, 0.035], [0, 0, 0], 1.2);
            }
          }
          const kx = p.double ? (l === 0 ? cx + lw * 0.4 : cx - lw * 0.4) : cx + lw * 0.4;
          sph(b, 'brass', 0.035, [kx, h * 0.47, 0.07]);
          bx(b, 'brass', [0.05, 0.14, 0.01], [kx, h * 0.47, 0.03]);
        }
      }}
    />
  );
};

/** Turned wooden column supporting the gallery. */
export const Column = (p: Placed & { height: number }) => (
  <Static
    {...p}
    build={(b) => {
      bx(b, 'blackWood', [0.5, 0.3, 0.5], [0, 0.15, 0]);
      b.add('blackWood', new THREE.CylinderGeometry(0.15, 0.17, p.height - 0.75, 16), [0, 0.3 + (p.height - 0.75) / 2, 0]);
      for (const y of [0.4, p.height - 0.55]) cyl(b, 'blackWood', 0.2, 0.2, 0.08, [0, y, 0], [0, 0, 0], 16);
      bx(b, 'blackWood', [0.46, 0.35, 0.46], [0, p.height - 0.27, 0]);
    }}
  />
);

/** Ornate frame around a picture. Faces +z. */
export const Frame = (p: Placed & { width: number; height: number; map: THREE.Texture; gilt?: boolean }) => {
  const fw = 0.13;
  const slot: Slot = p.gilt ? 'tarnishedGold' : 'blackWood';
  return (
    <group position={p.position} rotation={[0, p.rotationY ?? 0, 0]}>
      <Static
        build={(b) => {
          bx(b, slot, [p.width + fw * 2, fw, 0.08], [0, p.height / 2 + fw / 2, 0.04]);
          bx(b, slot, [p.width + fw * 2, fw, 0.08], [0, -p.height / 2 - fw / 2, 0.04]);
          bx(b, slot, [fw, p.height, 0.08], [-p.width / 2 - fw / 2, 0, 0.04]);
          bx(b, slot, [fw, p.height, 0.08], [p.width / 2 + fw / 2, 0, 0.04]);
          // inner moulding + carved corner bosses
          bx(b, slot, [p.width + 0.04, 0.03, 0.1], [0, p.height / 2, 0.05]);
          bx(b, slot, [p.width + 0.04, 0.03, 0.1], [0, -p.height / 2, 0.05]);
          for (const sx of [-1, 1]) for (const sy of [-1, 1]) sph(b, slot, 0.07, [sx * (p.width / 2 + fw / 2), sy * (p.height / 2 + fw / 2), 0.09], [1, 1, 0.5]);
          sph(b, slot, 0.09, [0, p.height / 2 + fw, 0.07], [1.6, 0.9, 0.5]);
        }}
      />
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[p.width, p.height]} />
        <meshStandardMaterial map={p.map} roughness={0.45} metalness={0.05} />
      </mesh>
    </group>
  );
};

/** High-backed dining chair with a carved crest and upholstered seat. */
const diningChair = (b: B, x: number, z: number, rotY: number) => {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  // local → world for a chair facing +z rotated by rotY about its own centre
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  bx(b, 'redVelvet', [0.46, 0.08, 0.44], at(0, 0.47, 0), [0, rotY, 0], 0.4);
  bx(b, 'blackWood', [0.5, 0.06, 0.48], at(0, 0.42, 0), [0, rotY, 0]);
  for (const lx of [-0.21, 0.21]) {
    for (const lz of [-0.2, 0.2]) cyl(b, 'blackWood', 0.022, 0.018, 0.42, at(lx, 0.21, lz), [0, 0, 0], 6);
    // tall back posts
    cyl(b, 'blackWood', 0.024, 0.024, 0.78, at(lx, 0.82, -0.21), [-0.08 * Math.cos(rotY), 0, 0.08 * Math.sin(rotY)], 6);
    sph(b, 'blackWood', 0.032, at(lx, 1.23, -0.24));
  }
  bx(b, 'blackWood', [0.46, 0.12, 0.04], at(0, 1.12, -0.235), [-0.08, rotY, 0]);
  bx(b, 'redVelvet', [0.36, 0.42, 0.025], at(0, 0.8, -0.215), [-0.08, rotY, 0], 0.4);
};

/** Long dining table under a dusty, sagging cloth, chairs pulled out, places still set. Centre at origin, long axis x. */
export const DiningSet = (p: Placed) => (
  <Static
    {...p}
    build={(b) => {
      const L = 3.4;
      const Wd = 1.2;
      bx(b, 'darkWood', [L, 0.07, Wd], [0, 0.78, 0]);
      for (const x of [-L / 2 + 0.15, L / 2 - 0.15]) for (const z of [-Wd / 2 + 0.12, Wd / 2 - 0.12]) b.add('darkWood', turned(0.74, 0.07), [x, 0, z]);
      // tablecloth draped over, hanging down the sides
      bx(b, 'sheet', [L + 0.12, 0.012, Wd + 0.12], [0, 0.822, 0]);
      for (const sz of [-1, 1]) bx(b, 'sheet', [L + 0.12, 0.34, 0.012], [0, 0.66, sz * (Wd / 2 + 0.06)], [sz * 0.05, 0, 0]);
      for (const sx of [-1, 1]) bx(b, 'sheet', [0.012, 0.34, Wd + 0.12], [sx * (L / 2 + 0.06), 0.66, 0], [0, 0, -sx * 0.05]);
      // place settings: plates, goblets, a toppled one
      for (const x of [-1.1, 0, 1.1]) {
        for (const sz of [-1, 1]) {
          cyl(b, 'porcelain', 0.13, 0.11, 0.015, [x, 0.84, sz * 0.38], [0, 0, 0], 18);
          cyl(b, 'brass', 0.035, 0.02, 0.09, [x + 0.22, 0.89, sz * 0.32], [0, 0, 0], 10);
          cyl(b, 'brass', 0.006, 0.006, 0.06, [x + 0.22, 0.86, sz * 0.32], [0, 0, 0], 4);
        }
      }
      cyl(b, 'brass', 0.035, 0.02, 0.09, [0.6, 0.86, 0.05], [Math.PI / 2 - 0.1, 0.4, 0], 10);
      // chairs: three each side + one at each end
      for (const x of [-1.1, 0, 1.1]) {
        diningChair(b, x, -Wd / 2 - 0.42, 0);
        diningChair(b, x + 0.08, Wd / 2 + 0.46, Math.PI + 0.12);
      }
      diningChair(b, -L / 2 - 0.5, 0, Math.PI / 2);
      diningChair(b, L / 2 + 0.62, 0.15, -Math.PI / 2 - 0.35);
    }}
  />
);

/** Low carved coffee table. */
export const CoffeeTable = (p: Placed) => (
  <Static
    {...p}
    build={(b) => {
      bx(b, 'darkWood', [1.2, 0.06, 0.7], [0, 0.46, 0]);
      bx(b, 'darkWood', [1.1, 0.08, 0.6], [0, 0.4, 0]);
      for (const x of [-0.5, 0.5]) for (const z of [-0.26, 0.26]) b.add('darkWood', turned(0.38, 0.05), [x, 0, z]);
      // a book, a dish and a burnt-down candle
      bx(b, 'redVelvet', [0.22, 0.05, 0.3], [-0.25, 0.515, 0.05], [0, 0.3, 0]);
      cyl(b, 'porcelain', 0.12, 0.09, 0.03, [0.25, 0.505, -0.05], [0, 0, 0], 16);
    }}
  />
);
