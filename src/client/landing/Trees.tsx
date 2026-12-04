import { useMemo } from 'react';
import * as THREE from 'three';
import { GeoBuilder } from './builder';
import { barkTexture } from './textures';

// Dead, leafless trees grown with a seeded recursive branching rule.

type TreeSpec = {
  pos: [number, number, number];
  height: number;
  radius: number;
  lean: [number, number]; // x/z lean of the trunk
  reach: [number, number]; // bias branches towards this x/z direction
  depth: number;
  seed: number;
};

const TREES: TreeSpec[] = [
  // foreground framing trees (overhang the top corners like the reference)
  { pos: [-13.5, 0, 0.5], height: 7.5, radius: 0.75, lean: [0.18, 0.05], reach: [1, 0.25], depth: 6, seed: 3 },
  { pos: [15.5, 0, -1], height: 7, radius: 0.7, lean: [-0.2, 0.05], reach: [-1, 0.2], depth: 6, seed: 9 },
  // mid / background
  { pos: [-21, 0, -22], height: 6, radius: 0.5, lean: [0.05, 0], reach: [0.3, 0], depth: 5, seed: 17 },
  { pos: [23, 0, -24], height: 6.5, radius: 0.5, lean: [-0.06, 0], reach: [-0.3, 0], depth: 5, seed: 21 },
  { pos: [-30, 0, -40], height: 7, radius: 0.55, lean: [0, 0], reach: [0, 0], depth: 5, seed: 33 },
  { pos: [31, 0, -42], height: 7, radius: 0.55, lean: [0, 0], reach: [0, 0], depth: 5, seed: 37 },
  { pos: [-9, 0, -60], height: 6, radius: 0.45, lean: [0, 0], reach: [0, 0], depth: 4, seed: 41 },
  { pos: [12, 0, -62], height: 6, radius: 0.45, lean: [0, 0], reach: [0, 0], depth: 4, seed: 45 },
  { pos: [-40, 0, -18], height: 8, radius: 0.6, lean: [0.05, 0], reach: [0.5, 0], depth: 5, seed: 51 },
  { pos: [40, 0, -16], height: 8, radius: 0.6, lean: [-0.05, 0], reach: [-0.5, 0], depth: 5, seed: 55 },
];

const rng = (seed: number) => {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

const up = new THREE.Vector3(0, 1, 0);

const grow = (b: GeoBuilder<'bark'>, spec: TreeSpec) => {
  const r = rng(spec.seed);
  const reach = new THREE.Vector3(spec.reach[0], 0.0, spec.reach[1]);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  const branch = (start: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    // a branch is 3 slightly kinked segments for a gnarled look
    let p = start.clone();
    let d = dir.clone();
    const segs = 3;
    for (let s = 0; s < segs; s++) {
      const segLen = len / segs;
      const r0 = rad * (1 - (s / segs) * 0.45);
      const r1 = rad * (1 - ((s + 1) / segs) * 0.45);
      const end = p.clone().addScaledVector(d, segLen);
      q.setFromUnitVectors(up, d);
      e.setFromQuaternion(q);
      const mid = p.clone().add(end).multiplyScalar(0.5);
      b.add('bark', new THREE.CylinderGeometry(r1, r0, segLen * 1.04, depth > 3 ? 7 : 4, 1), [mid.x, mid.y, mid.z], [e.x, e.y, e.z]);
      p = end;
      d = d
        .clone()
        .add(new THREE.Vector3((r() - 0.5) * 0.5, (r() - 0.45) * 0.3, (r() - 0.5) * 0.5))
        .normalize();
    }
    if (depth <= 0 || rad < 0.015) return;
    const kids = depth > 4 ? 3 : 2 + (r() > 0.5 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const spread = 0.6 + r() * 0.7;
      const nd = d
        .clone()
        .add(new THREE.Vector3((r() - 0.5) * 2 * spread, (r() - 0.25) * spread, (r() - 0.5) * 2 * spread))
        .addScaledVector(reach, 0.35)
        .normalize();
      // branches droop a little as they thin out (creepy, clawing)
      if (depth < 3) nd.y -= 0.15;
      nd.normalize();
      branch(p, nd, len * (0.62 + r() * 0.2), rad * 0.6, depth - 1);
    }
  };

  const trunkDir = new THREE.Vector3(spec.lean[0], 1, spec.lean[1]).normalize();
  const base = new THREE.Vector3(...spec.pos);
  // flared roots
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r();
    const rd = new THREE.Vector3(Math.cos(a), -0.25, Math.sin(a)).normalize();
    branch(base.clone().add(new THREE.Vector3(0, 0.35, 0)), rd, spec.radius * 2.4, spec.radius * 0.5, 0);
  }
  branch(base, trunkDir, spec.height, spec.radius, spec.depth);
};

export const Trees = () => {
  const geo = useMemo(() => {
    const b = new GeoBuilder<'bark'>();
    TREES.forEach((t) => grow(b, t));
    return b.build().get('bark');
  }, []);
  const mat = useMemo(() => {
    const map = barkTexture();
    return new THREE.MeshStandardMaterial({ map, color: '#6e6258', roughness: 1 });
  }, []);
  if (!geo) return null;
  return <mesh geometry={geo} material={mat} />;
};
