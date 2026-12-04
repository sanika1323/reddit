import * as THREE from 'three';
import { GeoBuilder } from '../../landing/builder';
import { worldUVBox } from '../../landing/textures';
import { M } from '../materials';

export type Slot = keyof typeof M;
export type B = GeoBuilder<Slot>;
type V3 = [number, number, number];

/** Box with world-scaled UVs (unit = metres per texture repeat). */
export const bx = (
  b: B,
  slot: Slot,
  size: V3,
  pos: V3,
  rot: V3 = [0, 0, 0],
  unit = 1
) => b.add(slot, worldUVBox(new THREE.BoxGeometry(size[0], size[1], size[2]), size[0], size[1], size[2], unit), pos, rot);

export const cyl = (b: B, slot: Slot, rTop: number, rBot: number, h: number, pos: V3, rot: V3 = [0, 0, 0], seg = 10) =>
  b.add(slot, new THREE.CylinderGeometry(rTop, rBot, h, seg), pos, rot);

export const sph = (b: B, slot: Slot, r: number, pos: V3, scale: V3 = [1, 1, 1], seg = 10) =>
  b.add(slot, new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.75))), pos, [0, 0, 0], scale);

/** Turned spindle (baluster / leg) profile via lathe. */
export const turned = (h: number, r: number) => {
  const pts: THREE.Vector2[] = [];
  const prof: Array<[number, number]> = [
    [0.0, 0.9],
    [0.06, 0.95],
    [0.1, 0.55],
    [0.18, 0.5],
    [0.3, 0.85],
    [0.42, 0.55],
    [0.55, 0.4],
    [0.72, 0.45],
    [0.82, 0.7],
    [0.9, 0.5],
    [0.95, 0.9],
    [1.0, 0.85],
  ];
  for (const [y, rr] of prof) pts.push(new THREE.Vector2(rr * r, y * h));
  const g = new THREE.LatheGeometry(pts, 8);
  return g;
};

