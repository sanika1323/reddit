import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { M } from '../materials';
import { doorState } from '../bedroomState';

type V3 = [number, number, number];

/**
 * A pair of old panelled doors that can swing open (away from the side they
 * face). How open they are comes from doorState[which] (0 shut … 1 open).
 */
export const SwingDoors = (props: { which: 'front' | 'bedroom'; position: V3; rotationY: number; width: number; height: number }) => {
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const shown = useRef(0);
  const w = props.width / 2 - 0.02;
  const h = props.height - 0.04;

  useFrame((_, dt) => {
    const want = doorState[props.which];
    // heavy doors: they ease open slowly and never snap
    shown.current += (want - shown.current) * Math.min(1, dt * 0.9);
    const k = shown.current;
    const a = k * 1.45;
    if (left.current) left.current.rotation.y = a + Math.sin(k * 9) * 0.01 * (1 - k);
    if (right.current) right.current.rotation.y = -a;
  });

  const leaf = (sign: 1 | -1) => (
    <>
      <mesh position={[(sign * w) / 2, h / 2, 0]} material={M.doorPanel()}>
        <boxGeometry args={[w, h, 0.06]} />
      </mesh>
      {[0.28, 0.62].map((f) => (
        <mesh key={f} position={[(sign * w) / 2, h * f, 0.04]} material={M.darkWood()}>
          <boxGeometry args={[w - 0.16, h * 0.26, 0.025]} />
        </mesh>
      ))}
      <mesh position={[sign * (w - 0.08), h * 0.47, 0.06]} material={M.brass()}>
        <sphereGeometry args={[0.035, 10, 8]} />
      </mesh>
    </>
  );

  return (
    <group position={props.position} rotation={[0, props.rotationY, 0]}>
      {/* frame */}
      <mesh position={[-props.width / 2 - 0.07, props.height / 2, 0.03]} material={M.blackWood()}>
        <boxGeometry args={[0.14, props.height + 0.1, 0.16]} />
      </mesh>
      <mesh position={[props.width / 2 + 0.07, props.height / 2, 0.03]} material={M.blackWood()}>
        <boxGeometry args={[0.14, props.height + 0.1, 0.16]} />
      </mesh>
      <mesh position={[0, props.height + 0.1, 0.03]} material={M.blackWood()}>
        <boxGeometry args={[props.width + 0.42, 0.2, 0.2]} />
      </mesh>
      <group ref={left} position={[-props.width / 2 + 0.01, 0, 0]}>
        {leaf(1)}
      </group>
      <group ref={right} position={[props.width / 2 - 0.01, 0, 0]}>
        {leaf(-1)}
      </group>
    </group>
  );
};
