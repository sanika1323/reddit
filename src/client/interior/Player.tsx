import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { input } from './input';
import { EYE, SPAWN, standAt, zoneAt, type Zone } from './layout';
import { clearDistance } from './cameraRig';
import { player } from './playerState';
import { listener } from '../audio/voice';

const WALK = 2.35;
const RUN = 1.75; // running speed multiplier (Shift)
/** Third-person camera: behind and above her, far enough to see her whole body and the floor ahead. */
const CAM_DIST = 3.6;
const CAM_PIVOT = 1.35; // the point it orbits: her upper back
const CAM_TILT = -0.38; // looks down a little by default, so the floor (and her toys) stay in view
const CAM_MIN = 0.15;
/** how much the player may tilt the view up or down around the default angle */
const TILT_RANGE: [number, number] = [-0.7, -0.08];
const TURN_RATE = 1.9;

/** Optional debug spawn: #cam=x,y,z,yaw,pitch (y = floor height). */
const debugSpawn = () => {
  const m = /cam=([-\d.,]+)/.exec(window.location.hash);
  if (!m?.[1]) return null;
  const v = m[1].split(',').map(Number);
  if (v.length < 5 || v.some((n) => Number.isNaN(n))) return null;
  return { x: v[0] ?? 0, y: v[1] ?? 0, z: v[2] ?? 0, yaw: v[3] ?? 0, pitch: v[4] ?? 0 };
};

export const Player = (props: {
  onStep?: (onStairs: boolean) => void;
  onZone?: (z: Zone) => void;
}) => {
  const { camera, scene } = useThree();
  const pivotV = useRef(new THREE.Vector3());
  const backV = useRef(new THREE.Vector3());
  const bob = useRef({ phase: 0, lastHalf: 0 });
  const footY = useRef(0);
  const camDist = useRef(CAM_DIST);

  useEffect(() => {
    const d = debugSpawn();
    player.x = d?.x ?? SPAWN.x;
    player.z = d?.z ?? SPAWN.z;
    player.y = d?.y ?? 0;
    player.yaw = d?.yaw ?? SPAWN.yaw;
    player.pitch = d?.pitch ?? SPAWN.pitch;
    footY.current = player.y;
    player.zone = zoneAt(player.z, player.y, player.x);
    props.onZone?.(player.zone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const k = 0.0021 * (0.45 + input.sensitivity * 1.6);

    // look (cutscenes steer the camera instead)
    if (player.look) {
      const [lx, ly, lz] = player.look;
      const dx = lx - player.x;
      const dz = lz - player.z;
      const wantYaw = Math.atan2(-dx, -dz);
      const wantPitch = Math.atan2(ly - (footY.current + EYE), Math.hypot(dx, dz));
      let dy = wantYaw - player.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const k2 = Math.min(1, dt * 3.2);
      player.yaw += dy * k2;
      player.pitch += (wantPitch - player.pitch) * k2;
    } else if (input.enabled && !player.locked) {
      // mouse / right thumb turns her and the camera together; A/D and the arrow keys turn her too
      const turn = input.turn + (player.pinned ? 0 : input.strafe);
      player.yaw -= input.lookDX * k + turn * TURN_RATE * dt;
      player.pitch -= input.lookDY * k;
      // only as far as the camera can actually tilt, so a drag back always responds at once
      player.pitch = THREE.MathUtils.clamp(player.pitch, TILT_RANGE[0] - CAM_TILT, TILT_RANGE[1] - CAM_TILT);
    }
    input.lookDX = 0;
    input.lookDY = 0;

    // move (relative to where you're facing; yaw 0 looks down -z)
    const free = input.enabled && !player.locked && !player.pinned;
    let f = free ? input.forward : 0;
    // no sideways walking: turning is how she changes direction, so the camera is always behind her
    let s = 0;
    const len = Math.hypot(f, s);
    if (len > 1) {
      f /= len;
      s /= len;
    }
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    const speed = WALK * (input.run ? RUN : 1);
    const vx = (-sin * f + cos * s) * speed * dt;
    const vz = (-cos * f - sin * s) * speed * dt;
    let moved = 0;
    if (vx !== 0 || vz !== 0) {
      const tries: Array<[number, number]> = [
        [player.x + vx, player.z + vz],
        [player.x + vx, player.z],
        [player.x, player.z + vz],
      ];
      for (const [nx, nz] of tries) {
        const h = standAt(nx, nz, player.y);
        if (h !== null) {
          moved = Math.hypot(nx - player.x, nz - player.z);
          player.x = nx;
          player.z = nz;
          player.y = h;
          break;
        }
      }
    }
    player.moving = moved > 0.0005;
    input.walked += moved;

    // feet follow the floor smoothly (stairs), head bob drives footsteps
    if (player.snap) {
      footY.current = player.y;
      bob.current.phase = 0;
      player.snap = false;
    }
    footY.current += (player.y - footY.current) * Math.min(1, dt * 14);
    const onStairs = player.y > 0.05 && player.y < 4.55;
    if (player.moving) bob.current.phase += (moved / (WALK * dt || 1)) * dt * 9.5;
    const bobY = Math.sin(bob.current.phase) * 0.034 * (player.moving ? 1 : 0.0);
    const half = Math.floor(bob.current.phase / Math.PI);
    if (half !== bob.current.lastHalf) {
      bob.current.lastHalf = half;
      if (player.moving) props.onStep?.(onStairs);
    }
    // breathing sway when standing still
    const t = performance.now() / 1000;
    const breathe = Math.sin(t * 1.4) * 0.006;

    // shake (scares) decays on its own
    const sh = player.shake * player.shake;
    player.shake = Math.max(0, player.shake - dt * 1.6);
    const jx = sh ? (Math.random() - 0.5) * 0.09 * sh : 0;
    const jy = sh ? (Math.random() - 0.5) * 0.09 * sh : 0;

    // third person: a fixed-distance follow camera behind her, pulled in only when
    // the house is actually in the way (a sphere swept against the real geometry)
    const pitch = THREE.MathUtils.clamp(player.pitch + CAM_TILT, TILT_RANGE[0], TILT_RANGE[1]);
    const cp = Math.cos(pitch);
    const dirX = -sin * cp;
    const dirY = Math.sin(pitch);
    const dirZ = -cos * cp;
    const pivotY = footY.current + CAM_PIVOT - player.eyeDrop * 0.6;
    const pivot = pivotV.current.set(player.x, pivotY, player.z);
    const back = backV.current.set(-dirX, -dirY, -dirZ);
    const room = Math.max(CAM_MIN, clearDistance(scene, pivot, back, CAM_DIST, dt));
    // collision first: come in at once; then ease back out to the preferred distance (frame-rate independent)
    if (room < camDist.current) camDist.current = room;
    else if (room - camDist.current > 0.02) camDist.current += (room - camDist.current) * (1 - Math.exp(-3.2 * dt));
    const dist = camDist.current;
    player.camDist = dist;
    camera.position.set(
      player.x - dirX * dist + jx * 0.4,
      pivotY - dirY * dist + bobY * 0.3 + breathe + jy * 0.4,
      player.z - dirZ * dist
    );
    listener.x = player.x;
    listener.y = footY.current + EYE;
    listener.z = player.z;
    listener.yaw = player.yaw;
    camera.rotation.set(pitch + jy, player.yaw + jx, jx * 0.5, 'YXZ');

    const zone = zoneAt(player.z, player.y, player.x);
    if (zone !== player.zone) {
      player.zone = zone;
      props.onZone?.(zone);
    }
  });

  return null;
};
