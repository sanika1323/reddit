import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { cobbleTexture, grassTexture, leafTexture, puddleTexture } from './textures';

const pathShape = () => {
  // drive from the gate up to the forecourt in front of the stairs (shape in x / -z)
  const s = new THREE.Shape();
  const pts: Array<[number, number]> = [
    [-3.0, -16],
    [3.0, -16],
    [3.4, 13],
    [9.5, 15],
    [9.5, 25.5],
    [-9.5, 25.5],
    [-9.5, 15],
    [-3.4, 13],
  ];
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return new THREE.ShapeGeometry(s);
};

const LEAF_COLORS = ['#6b1e0c', '#8a3510', '#a1521a', '#4a1a0a', '#7a2a12', '#b5651d'];

const Leaves = () => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 420;
  const alpha = useMemo(() => leafTexture(), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    let s = 5;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      // cluster around the gate pillars and the path edges
      const cluster = r();
      let x: number;
      let z: number;
      if (cluster < 0.35) {
        x = -5.6 + (r() - 0.3) * 5;
        z = 3 + (r() - 0.2) * 6;
      } else if (cluster < 0.55) {
        x = 5.6 + (r() - 0.7) * 5;
        z = 3 + (r() - 0.2) * 6;
      } else {
        x = (r() > 0.5 ? 1 : -1) * (2.2 + r() * 9);
        z = 12 - r() * 30;
      }
      o.position.set(x, 0.02 + r() * 0.02, z);
      o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * Math.PI * 2);
      const sc = 0.18 + r() * 0.16;
      o.scale.set(sc, sc * 1.3, sc);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(LEAF_COLORS[Math.floor(r() * LEAF_COLORS.length)] ?? '#6b1e0c'));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial alphaMap={alpha} alphaTest={0.5} roughness={0.6} side={THREE.DoubleSide} />
    </instancedMesh>
  );
};

const FallingLeaves = () => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 26;
  const alpha = useMemo(() => leafTexture(), []);
  const seeds = useMemo(
    () => Array.from({ length: count }, (_, i) => ({ x: ((i * 37) % 30) - 15, z: ((i * 53) % 20) - 8, s: 0.6 + ((i * 13) % 10) / 10, o: i * 1.7 })),
    []
  );
  const o = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) m.setColorAt(i, c.set(LEAF_COLORS[i % LEAF_COLORS.length] ?? '#8a3510'));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    seeds.forEach((sd, i) => {
      const life = ((t * 0.08 * sd.s + sd.o * 0.13) % 1 + 1) % 1;
      o.position.set(sd.x + Math.sin(t * 0.9 + sd.o) * 1.2 + life * 6, 12 - life * 12, sd.z + Math.cos(t * 0.6 + sd.o) * 0.8);
      o.rotation.set(t * 1.3 + sd.o, t * 0.9, t * 1.7 + sd.o);
      o.scale.setScalar(0.22);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[1, 1.3]} />
      <meshStandardMaterial alphaMap={alpha} alphaTest={0.5} side={THREE.DoubleSide} roughness={0.7} />
    </instancedMesh>
  );
};

export const Ground = (props: { lowQuality: boolean }) => {
  const path = useMemo(() => pathShape(), []);
  const { cobble, puddle, grass } = useMemo(() => {
    const cobble = cobbleTexture().clone();
    cobble.repeat.set(0.42, 0.42);
    cobble.needsUpdate = true;
    const puddle = puddleTexture().clone();
    puddle.repeat.set(0.08, 0.08);
    puddle.needsUpdate = true;
    const grass = grassTexture().clone();
    grass.repeat.set(40, 40);
    grass.needsUpdate = true;
    return { cobble, puddle, grass };
  }, []);

  return (
    <group>
      {/* wet earth & dead grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -20]}>
        <planeGeometry args={[260, 200]} />
        <meshStandardMaterial map={grass} color="#7d8a7a" roughness={0.75} metalness={0.05} />
      </mesh>
      {/* the rain-soaked drive — mirror-wet so the lamp and windows bleed into it */}
      <mesh geometry={path} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        {props.lowQuality ? (
          <meshStandardMaterial map={cobble} roughnessMap={puddle} color="#9a9a9a" roughness={0.35} metalness={0.5} />
        ) : (
          <MeshReflectorMaterial
            map={cobble}
            roughnessMap={puddle}
            color="#a8a8a8"
            blur={[260, 80]}
            resolution={512}
            mixBlur={0.9}
            mixStrength={1.7}
            mixContrast={1.1}
            depthScale={0.6}
            minDepthThreshold={0.3}
            maxDepthThreshold={1.4}
            roughness={0.85}
            metalness={0.45}
            mirror={0.75}
          />
        )}
      </mesh>
      <Leaves />
      <FallingLeaves />
    </group>
  );
};
