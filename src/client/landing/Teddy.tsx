import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { furTexture } from './textures';

/**
 * An abandoned, rain-soaked teddy bear slumped against the gate pillar.
 * Its head turns to follow you — very slowly, only when you're not paying attention.
 */
export const Teddy = (props: { position: [number, number, number]; rotY: number }) => {
  const head = useRef<THREE.Group>(null);
  const { fur, muzzle, eye, ribbon } = useMemo(() => {
    const map = furTexture();
    return {
      fur: new THREE.MeshStandardMaterial({ map, color: '#b08a66', roughness: 1 }),
      muzzle: new THREE.MeshStandardMaterial({ map, color: '#d8b48c', roughness: 1 }),
      eye: new THREE.MeshStandardMaterial({ color: '#020202', roughness: 0.08, metalness: 0.4 }),
      ribbon: new THREE.MeshStandardMaterial({ color: '#7a0b0b', roughness: 0.55, emissive: '#1a0000' }),
    };
  }, []);

  useFrame(({ clock, camera }) => {
    if (!head.current) return;
    const t = clock.elapsedTime;
    // creep towards facing the camera over ~40s, then snap back with a tiny twitch
    const phase = (t % 46) / 46;
    const wp = new THREE.Vector3();
    head.current.getWorldPosition(wp);
    const toCam = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z) - props.rotY;
    const base = 0.55;
    const ease = phase < 0.9 ? THREE.MathUtils.smoothstep(phase, 0.1, 0.85) : 0;
    head.current.rotation.y = THREE.MathUtils.lerp(base, toCam, ease);
    head.current.rotation.z = 0.32 - ease * 0.2 + (phase > 0.88 && phase < 0.9 ? Math.sin(t * 60) * 0.05 : 0);
  });

  const s = (r: number, w = 18, h = 14) => <sphereGeometry args={[r, w, h]} />;

  return (
    <group position={props.position} rotation={[0, props.rotY, 0]} scale={1.55}>
      {/* body, slumped back */}
      <group rotation={[-0.32, 0, 0.05]}>
        <mesh material={fur} position={[0, 0.42, 0]} scale={[1, 1.15, 0.85]}>
          {s(0.34)}
        </mesh>
        <mesh material={muzzle} position={[0, 0.38, 0.24]} scale={[0.75, 0.9, 0.35]}>
          {s(0.26)}
        </mesh>
        {/* arms */}
        <mesh material={fur} position={[-0.36, 0.42, 0.08]} rotation={[0.3, 0, 0.9]} scale={[0.5, 1, 0.5]}>
          {s(0.22)}
        </mesh>
        <mesh material={fur} position={[0.36, 0.38, 0.1]} rotation={[0.6, 0, -1.2]} scale={[0.5, 1, 0.5]}>
          {s(0.22)}
        </mesh>
        {/* bow */}
        <group position={[0, 0.78, 0.2]} rotation={[0.3, 0, 0]}>
          <mesh material={ribbon}>{s(0.06, 8, 6)}</mesh>
          <mesh material={ribbon} position={[-0.11, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.7, 1, 0.45]}>
            <coneGeometry args={[0.1, 0.18, 8]} />
          </mesh>
          <mesh material={ribbon} position={[0.11, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.7, 1, 0.45]}>
            <coneGeometry args={[0.1, 0.18, 8]} />
          </mesh>
          <mesh material={ribbon} position={[-0.05, -0.12, 0.01]} rotation={[0, 0, 0.3]}>
            <boxGeometry args={[0.04, 0.18, 0.01]} />
          </mesh>
          <mesh material={ribbon} position={[0.06, -0.13, 0.01]} rotation={[0, 0, -0.35]}>
            <boxGeometry args={[0.04, 0.2, 0.01]} />
          </mesh>
        </group>
        {/* head */}
        <group ref={head} position={[0, 0.98, 0.02]} rotation={[0.1, 0.55, 0.32]}>
          <mesh material={fur} scale={[1.05, 0.95, 0.95]}>
            {s(0.27)}
          </mesh>
          <mesh material={fur} position={[-0.2, 0.2, -0.02]} scale={[1, 1, 0.55]}>
            {s(0.1, 12, 10)}
          </mesh>
          <mesh material={fur} position={[0.21, 0.19, -0.02]} scale={[1, 1, 0.55]}>
            {s(0.1, 12, 10)}
          </mesh>
          <mesh material={muzzle} position={[-0.2, 0.2, 0.02]} scale={[0.6, 0.6, 0.3]}>
            {s(0.1, 10, 8)}
          </mesh>
          <mesh material={muzzle} position={[0, -0.06, 0.22]} scale={[1, 0.78, 0.8]}>
            {s(0.11, 14, 10)}
          </mesh>
          <mesh material={eye} position={[0, -0.02, 0.32]}>
            {s(0.032, 10, 8)}
          </mesh>
          {/* one button eye, one empty socket with loose thread */}
          <mesh material={eye} position={[-0.1, 0.07, 0.235]}>
            {s(0.038, 10, 8)}
          </mesh>
          <mesh position={[0.1, 0.07, 0.232]} scale={[1, 1, 0.3]}>
            {s(0.033, 10, 8)}
            <meshStandardMaterial color="#1f120a" roughness={1} />
          </mesh>
          <mesh position={[0.1, 0.0, 0.25]} rotation={[0, 0, 0.2]}>
            <cylinderGeometry args={[0.004, 0.004, 0.12, 3]} />
            <meshStandardMaterial color="#c9b89a" />
          </mesh>
        </group>
      </group>
      {/* legs splayed forward */}
      <mesh material={fur} position={[-0.2, 0.13, 0.32]} rotation={[1.35, 0.25, 0]} scale={[0.55, 1, 0.55]}>
        {s(0.24)}
      </mesh>
      <mesh material={fur} position={[0.22, 0.12, 0.3]} rotation={[1.4, -0.35, 0]} scale={[0.55, 1, 0.55]}>
        {s(0.24)}
      </mesh>
      <mesh material={muzzle} position={[-0.27, 0.13, 0.55]} rotation={[0.2, 0.25, 0]} scale={[0.85, 0.9, 0.3]}>
        {s(0.12, 12, 10)}
      </mesh>
      <mesh material={muzzle} position={[0.31, 0.12, 0.52]} rotation={[0.2, -0.35, 0]} scale={[0.85, 0.9, 0.3]}>
        {s(0.12, 12, 10)}
      </mesh>
    </group>
  );
};
