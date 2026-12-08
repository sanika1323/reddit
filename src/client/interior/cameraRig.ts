// Collision for the third-person camera.
//
// The camera wants to sit CAM_DIST behind her. Every frame we sweep a small
// sphere (approximated by five parallel rays: the centre line plus four rays
// offset by the sphere's radius, up/down/left/right) from her upper back
// towards that spot, against the real house geometry: walls, doors and their
// frames, furniture, stairs, the maze. The camera stops a buffer short of the
// first thing it would touch, so neither its centre nor the edges of its view
// can pass into anything.
//
// Ray tests use three-mesh-bvh (already shipped with drei): each static
// geometry gets a bounding-volume tree the first time it is tested, so the
// sweep stays cheap on phones.
import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

/** Radius of the swept sphere around the camera (covers the near plane's corners). */
export const CAM_RADIUS = 0.22;
/** Extra gap kept between the sphere and any surface. */
export const CAM_BUFFER = 0.08;

/** Branches of the scene the camera ignores (her, the ghosts, effects). */
const IGNORE_NAMES = new Set(['heroine', 'haunter', 'mazeHazards']);

const ray = new THREE.Raycaster();
ray.firstHitOnly = true;
const hits: THREE.Intersection[] = [];
const origin = new THREE.Vector3();
const dir = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const OFFSETS: Array<[number, number]> = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

let colliders: THREE.Object3D[] = [];
let refreshIn = 0;

const ignored = (o: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (IGNORE_NAMES.has(p.name) || p.userData.noCamera) return true;
  }
  return false;
};

const solidMaterial = (m: THREE.Material | THREE.Material[]) => {
  const mat = Array.isArray(m) ? m[0] : m;
  if (!mat) return false;
  if (mat.depthTest === false) return false; // overlays (the scare face)
  if (mat.transparent && mat.opacity < 0.9) return false; // fog, light shafts, glass, ghosts
  if ((mat as THREE.MeshBasicMaterial).alphaTest > 0 && mat.transparent) return false; // sprites, cut-outs
  if (mat.blending === THREE.AdditiveBlending) return false; // glows
  return true;
};

/** Rebuild the list of things the camera can hit (visible, solid, not tiny). */
const refresh = (scene: THREE.Scene) => {
  const list: THREE.Object3D[] = [];
  scene.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
    if (!m.geometry?.getAttribute('position')) return;
    if (!solidMaterial(m.material)) return;
    if (ignored(m)) return;
    const g = m.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if ((g.boundingSphere?.radius ?? 0) * Math.max(m.scale.x, m.scale.y, m.scale.z) < 0.12) return; // candles, cups, tiny bits
    if (!g.boundsTree && (g.index ? g.index.count : g.getAttribute('position').count) > 600) g.computeBoundsTree();
    list.push(m);
  });
  colliders = list;
};

/**
 * How far behind the pivot the camera may go along `back` (a unit vector from
 * the pivot to the camera), up to `want` metres, without its sphere touching anything.
 */
export const clearDistance = (scene: THREE.Scene, pivot: THREE.Vector3, back: THREE.Vector3, want: number, dt: number) => {
  refreshIn -= dt;
  if (refreshIn <= 0) {
    refresh(scene);
    refreshIn = 0.5;
  }
  dir.copy(back).normalize();
  right.crossVectors(dir, WORLD_UP);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  up.crossVectors(right, dir).normalize();
  let best = want;
  ray.far = want + CAM_RADIUS;
  for (const [a, b] of OFFSETS) {
    origin.copy(pivot).addScaledVector(right, a * CAM_RADIUS).addScaledVector(up, b * CAM_RADIUS);
    ray.set(origin, dir);
    hits.length = 0;
    ray.intersectObjects(colliders, false, hits);
    const h = hits[0];
    if (h && h.distance < best + CAM_RADIUS) best = Math.min(best, h.distance - CAM_RADIUS * (a === 0 && b === 0 ? 1 : 0.5) - CAM_BUFFER);
  }
  return Math.max(0, best);
};
