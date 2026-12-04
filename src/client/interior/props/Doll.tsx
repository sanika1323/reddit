import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { GeoBuilder } from '../../landing/builder';
import { M } from '../materials';
import { player } from '../playerState';

type V3 = [number, number, number];

/** Soft dark contact shadow on the floor/wall behind a prop. */
const contactShadow = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    tex = new THREE.CanvasTexture(c);
    return tex;
  };
})();

const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/**
 * The antique doll from the reference photograph, cut out and mounted in the
 * scene. She only turns while you are not looking at her — so whenever you look
 * back, she is facing you. `arc` limits how far she can turn from `rotationY`.
 */
export const PhotoDoll = (props: { position: V3; rotationY?: number; width: number; arc?: number; shadow?: boolean }) => {
  const tex = useTexture('/doll.webp');
  const pivot = useRef<THREE.Group>(null);
  const w = props.width;
  const h = w * (546 / 560);
  const mat = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: '#ffffff',
      emissiveIntensity: 0.3,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
  }, [tex]);
  const arc = props.arc ?? 1.2;

  useFrame(({ camera }, dt) => {
    const p = pivot.current;
    if (!p?.parent) return;
    p.getWorldPosition(_v);
    camera.getWorldDirection(_d);
    const to = _v.clone().sub(camera.position);
    const watched = to.normalize().dot(_d) > 0.55;
    // yaw (in the parent's frame) that points the doll's face at the player
    p.parent.getWorldQuaternion(_q);
    const parentYaw = _e.setFromQuaternion(_q, 'YXZ').y;
    const want = Math.atan2(player.x - _v.x, player.z - _v.z) - parentYaw - (props.rotationY ?? 0);
    const wrapped = Math.atan2(Math.sin(want), Math.cos(want));
    const target = (props.rotationY ?? 0) + THREE.MathUtils.clamp(wrapped, -arc, arc);
    if (!watched) p.rotation.y += (target - p.rotation.y) * Math.min(1, dt * 6);
  });

  return (
    <group position={props.position}>
      {props.shadow !== false && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} renderOrder={1}>
          <planeGeometry args={[w * 1.1, w * 0.75]} />
          <meshBasicMaterial map={contactShadow()} transparent depthWrite={false} />
        </mesh>
      )}
      <group ref={pivot} rotation={[0, props.rotationY ?? 0, 0]}>
        <mesh material={mat} position={[0, h / 2 - 0.01, 0]}>
          <planeGeometry args={[w, h]} />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Rocking chair (ref: doll in the rocking chair). It rocks on its own —
 * but only while you aren't looking straight at it.
 */
export const RockingChair = (props: { position: V3; rotationY?: number; children?: ReactNode }) => {
  const R = 1.25; // runner radius
  const pivot = useRef<THREE.Group>(null);
  const amp = useRef(0.12);
  const geo = useMemo(() => {
    const b = new GeoBuilder<'wood'>();
    const add = (g: THREE.BufferGeometry, p: V3, r: V3 = [0, 0, 0]) => b.add('wood', g, p, r);
    // runners: arcs of radius R whose lowest point touches the floor
    for (const x of [-0.26, 0.26]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = -0.42 + (i / 16) * 0.84;
        pts.push(new THREE.Vector3(x, R - Math.cos(a) * R + 0.025, Math.sin(a) * R));
      }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 6), [0, 0, 0]);
    }
    // legs
    for (const x of [-0.25, 0.25]) {
      add(new THREE.CylinderGeometry(0.02, 0.022, 0.42, 6), [x, 0.25, 0.2]);
      add(new THREE.CylinderGeometry(0.02, 0.022, 0.42, 6), [x, 0.25, -0.2]);
    }
    // seat
    add(new THREE.BoxGeometry(0.56, 0.05, 0.5), [0, 0.47, 0]);
    // back posts, top rail, spindles
    for (const x of [-0.25, 0.25]) add(new THREE.CylinderGeometry(0.022, 0.026, 0.82, 8), [x, 0.88, -0.29], [-0.18, 0, 0]);
    add(new THREE.BoxGeometry(0.6, 0.1, 0.04), [0, 1.27, -0.37], [-0.18, 0, 0]);
    add(new THREE.SphereGeometry(0.035, 8, 6), [-0.27, 1.32, -0.37]);
    add(new THREE.SphereGeometry(0.035, 8, 6), [0.27, 1.32, -0.37]);
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.01, 0.012, 0.7, 5), [-0.18 + i * 0.072, 0.86, -0.3], [-0.18, 0, 0]);
    // arms
    for (const x of [-0.29, 0.29]) {
      add(new THREE.BoxGeometry(0.06, 0.03, 0.5), [x, 0.7, -0.02]);
      add(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 6), [x, 0.59, 0.18]);
    }
    return b.build().get('wood');
  }, []);

  useFrame(({ camera, clock }, dt) => {
    if (!pivot.current) return;
    const p = new THREE.Vector3();
    pivot.current.getWorldPosition(p);
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    const to = p.sub(camera.position).normalize();
    const watched = to.dot(d) > 0.86;
    // eases to a stop when watched; resumes the moment you look away
    amp.current += ((watched ? 0.0 : 0.13) - amp.current) * Math.min(1, dt * (watched ? 1.6 : 0.5));
    pivot.current.rotation.x = Math.sin(clock.elapsedTime * 1.55) * amp.current;
  });

  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]}>
      {/* rotate about the runner arc's centre so it rolls on the floor */}
      <group ref={pivot} position={[0, R, 0]}>
        <group position={[0, -R, 0]}>
          {geo && <mesh geometry={geo} material={M.blackWood()} />}
          {props.children}
        </group>
      </group>
    </group>
  );
};
