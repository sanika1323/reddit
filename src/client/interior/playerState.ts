import { SPAWN, type Zone } from './layout';

/** Live player state, readable by haunting logic and props. */
export const player = {
  x: SPAWN.x as number,
  y: 0,
  z: SPAWN.z as number,
  yaw: SPAWN.yaw as number,
  pitch: SPAWN.pitch as number,
  zone: 'hall' as Zone,
  moving: false,
  /** movement + look are frozen (cutscenes) */
  locked: false,
  /** can look around but not walk (held in place, e.g. at the start of the passage) */
  pinned: false,
  /** lowers the eyes (sitting down), metres */
  eyeDrop: 0,
  /** while set, the camera turns to look at this point */
  look: null as null | [number, number, number],
  /** camera shake amount 0..1 (decays) */
  shake: 0,
  /** set to snap the eye height straight to the floor (teleports) */
  snap: false,
  /** how far the third-person camera currently sits behind her (metres) */
  camDist: 3.6,
};

