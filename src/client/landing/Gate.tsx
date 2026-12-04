import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { GeoBuilder } from './builder';
import { glowTexture, plaqueTexture, stoneTexture, worldUVBox } from './textures';
import { haunt } from './haunt';

type Slot = 'stone' | 'cap' | 'iron';

const LEAF = 4.8; // gate leaf length (hinge → centre)
const OPEN = THREE.MathUtils.degToRad(52);

/** One gate leaf, hinge at origin, extending along +x. */
const addLeaf = (b: GeoBuilder<Slot>, hingeX: number, z: number, rotY: number, mirror: boolean) => {
  const leaf = new GeoBuilder<'iron'>();
  const sgn = mirror ? -1 : 1;
  const top = (u: number) => 3.0 + Math.sin(u * Math.PI * 0.5 + 0.2) * 0.65; // arched top, high at centre
  const bars = 23;
  for (let i = 0; i <= bars; i++) {
    const u = i / bars;
    const x = sgn * u * LEAF;
    const h = top(u);
    leaf.add('iron', new THREE.CylinderGeometry(0.025, 0.025, h, 5), [x, h / 2 + 0.1, 0]);
    // spear finial
    leaf.add('iron', new THREE.ConeGeometry(0.06, 0.28, 4), [x, h + 0.24, 0]);
  }
  // rails
  for (const y of [0.25, 1.25, 2.3]) {
    leaf.add('iron', new THREE.BoxGeometry(LEAF, 0.07, 0.06), [(sgn * LEAF) / 2, y, 0]);
  }
  // arched upper rail following the top curve
  const seg = 12;
  for (let i = 0; i < seg; i++) {
    const u0 = i / seg;
    const u1 = (i + 1) / seg;
    const p0 = new THREE.Vector3(sgn * u0 * LEAF, top(u0) - 0.25, 0);
    const p1 = new THREE.Vector3(sgn * u1 * LEAF, top(u1) - 0.25, 0);
    const len = p0.distanceTo(p1);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    leaf.add('iron', new THREE.BoxGeometry(len + 0.01, 0.06, 0.06), [mid.x, mid.y, 0], [0, 0, ang]);
  }
  // scrollwork rings between the rails
  for (let i = 0; i < 7; i++) {
    const x = sgn * (0.35 + i * 0.68);
    leaf.add('iron', new THREE.TorusGeometry(0.22, 0.025, 5, 16), [x, 1.78, 0]);
    leaf.add('iron', new THREE.TorusGeometry(0.12, 0.02, 5, 12), [x, 0.75, 0]);
  }
  // hinge post
  leaf.add('iron', new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6), [0, 1.7, 0]);
  const g = leaf.build().get('iron');
  if (g) b.add('iron', g, [hingeX, 0, z], [0, rotY, 0]);
};

const buildGate = () => {
  const b = new GeoBuilder<Slot>();
  const box = (slot: Slot, w: number, h: number, d: number, x: number, y: number, z: number) =>
    b.add(slot, worldUVBox(new THREE.BoxGeometry(w, h, d), w, h, d, 1.5), [x, y + h / 2, z]);

  const pillar = (x: number, z: number, h: number, w: number) => {
    box('stone', w + 0.3, 0.5, w + 0.3, x, 0, z);
    box('stone', w, h, w, x, 0.5, z);
    box('cap', w + 0.1, 0.18, w + 0.1, x, 0.5 + h * 0.62, z);
    box('cap', w + 0.35, 0.3, w + 0.35, x, 0.5 + h, z);
    b.add('cap', new THREE.ConeGeometry((w + 0.15) * 0.72, 0.55, 4), [x, 0.8 + h + 0.27, z], [0, Math.PI / 4, 0]);
  };

  // main gate pillars
  pillar(-5.6, 3, 4.6, 1.55);
  pillar(5.6, 3, 4.6, 1.55);
  // outer pillars
  pillar(-12.4, 3, 3.6, 1.2);
  pillar(12.4, 3, 3.6, 1.2);

  // gate leaves, swung open inward
  addLeaf(b, -4.8, 3, OPEN, false);
  addLeaf(b, 4.8, 3, -OPEN, true);

  // fences on low walls
  const fence = (x0: number, x1: number, z: number) => {
    const len = Math.abs(x1 - x0);
    const cx = (x0 + x1) / 2;
    box('stone', len, 0.65, 0.7, cx, 0, z);
    box('cap', len, 0.12, 0.85, cx, 0.65, z);
    const n = Math.round(len / 0.22);
    for (let i = 0; i <= n; i++) {
      const x = Math.min(x0, x1) + (len * i) / n;
      b.add('iron', new THREE.CylinderGeometry(0.022, 0.022, 2.2, 5), [x, 0.77 + 1.1, z]);
      b.add('iron', new THREE.ConeGeometry(0.05, 0.22, 4), [x, 0.77 + 2.3, z]);
    }
    for (const y of [1.0, 2.6]) b.add('iron', new THREE.BoxGeometry(len, 0.06, 0.05), [cx, y, z]);
  };
  fence(-6.38, -11.8, 3);
  fence(6.38, 11.8, 3);
  fence(-13.0, -34, 3);
  fence(13.0, 34, 3);

  // lamp post on the left pillar
  b.add('iron', new THREE.CylinderGeometry(0.09, 0.14, 0.6, 8), [-5.6, 5.65 + 0.3, 3]);
  b.add('iron', new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), [-5.6, 6.25 + 0.3, 3]);
  return b.build();
};

const Lantern = (props: { position: [number, number, number] }) => {
  const light = useRef<THREE.PointLight>(null);
  const glass = useRef<THREE.MeshStandardMaterial>(null);
  const halo = useRef<THREE.SpriteMaterial>(null);
  const glow = useMemo(() => glowTexture(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    let f = 0.85 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.04 + Math.random() * 0.08;
    if (haunt.lampDying > 0) f *= Math.random() < haunt.lampDying ? 0.08 : 1;
    if (light.current) light.current.intensity = 26 * f;
    if (glass.current) glass.current.emissiveIntensity = 5 * f;
    if (halo.current) halo.current.opacity = 0.7 * f;
  });
  return (
    <group position={props.position}>
      {/* frame */}
      <mesh position={[0, 0.62, 0]}>
        <coneGeometry args={[0.42, 0.42, 4]} />
        <meshStandardMaterial color="#0b0b0c" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.88, 0]}>
        <sphereGeometry args={[0.07, 8, 6]} />
        <meshStandardMaterial color="#0b0b0c" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.42, 0]}>
        <cylinderGeometry args={[0.22, 0.12, 0.18, 4]} />
        <meshStandardMaterial color="#0b0b0c" metalness={0.7} roughness={0.4} />
      </mesh>
      {[
        [-0.2, -0.2],
        [0.2, -0.2],
        [-0.2, 0.2],
        [0.2, 0.2],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x ?? 0, 0.06, z ?? 0]}>
          <boxGeometry args={[0.04, 0.82, 0.04]} />
          <meshStandardMaterial color="#0b0b0c" metalness={0.7} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[0.38, 0.78, 0.38]} />
        <meshStandardMaterial
          ref={glass}
          color="#000"
          emissive="#ffae52"
          emissiveIntensity={5}
          transparent
          opacity={0.92}
          toneMapped={false}
        />
      </mesh>
      <sprite scale={[4.5, 4.5, 1]}>
        <spriteMaterial ref={halo} map={glow} color="#ff8c32" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <pointLight ref={light} position={[0.3, -0.4, 0.9]} color="#ff9440" intensity={26} distance={24} decay={1.5} />
    </group>
  );
};

const Crow = (props: { position: [number, number, number]; rotY: number }) => {
  const head = useRef<THREE.Group>(null);
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.35, metalness: 0.3 }),
    []
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!head.current) return;
    // twitchy, stepped head turns — a crow never moves smoothly
    const step = Math.floor(t / 1.7);
    const target = Math.sin(step * 12.9898) * 0.9;
    head.current.rotation.y += (target - head.current.rotation.y) * 0.35;
    head.current.rotation.z = Math.sin(step * 4.1) * 0.15;
  });
  return (
    <group position={props.position} rotation={[0, props.rotY, 0]} scale={0.9}>
      <mesh material={mat} scale={[0.22, 0.24, 0.42]} position={[0, 0.3, 0]} rotation={[-0.35, 0, 0]}>
        <sphereGeometry args={[1, 14, 10]} />
      </mesh>
      <mesh material={mat} position={[0, 0.27, -0.48]} rotation={[0.45, 0, 0]}>
        <boxGeometry args={[0.18, 0.03, 0.42]} />
      </mesh>
      <group ref={head} position={[0, 0.52, 0.3]}>
        <mesh material={mat}>
          <sphereGeometry args={[0.13, 12, 10]} />
        </mesh>
        <mesh material={mat} position={[0, -0.02, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.045, 0.2, 6]} />
        </mesh>
        <mesh position={[0.07, 0.03, 0.08]}>
          <sphereGeometry args={[0.018, 6, 6]} />
          <meshBasicMaterial color="#c9a54a" toneMapped={false} />
        </mesh>
        <mesh position={[-0.07, 0.03, 0.08]}>
          <sphereGeometry args={[0.018, 6, 6]} />
          <meshBasicMaterial color="#c9a54a" toneMapped={false} />
        </mesh>
      </group>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} material={mat} position={[x, 0.05, 0.05]}>
          <cylinderGeometry args={[0.012, 0.012, 0.18, 4]} />
        </mesh>
      ))}
    </group>
  );
};

export const Gate = () => {
  const geos = useMemo(() => buildGate(), []);
  const mats = useMemo(() => {
    const stone = stoneTexture();
    return {
      stone: new THREE.MeshStandardMaterial({ map: stone, color: '#6f6a63', roughness: 0.95 }),
      cap: new THREE.MeshStandardMaterial({ map: stone, color: '#8c867d', roughness: 0.9 }),
      iron: new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.5, metalness: 0.75 }),
    } satisfies Record<Slot, THREE.Material>;
  }, []);
  const plaque = useMemo(() => plaqueTexture(), []);

  return (
    <group>
      {[...geos.entries()].map(([slot, geo]) => (
        <mesh key={slot} geometry={geo} material={mats[slot]} />
      ))}
      {/* estate plaque on the left pillar, facing the camera */}
      <mesh position={[-5.6, 2.7, 3.79]}>
        <boxGeometry args={[1.35, 0.8, 0.06]} />
        <meshStandardMaterial map={plaque} roughness={0.45} metalness={0.65} color="#ffffff" />
      </mesh>
      <Lantern position={[-5.6, 7.35, 3]} />
      {/* warm spill so the pillar face and plaque catch the lamp, as in a cinematic key */}
      <pointLight position={[-4.2, 3.6, 7.4]} color="#ff8f3a" intensity={12} distance={10} decay={1.6} />
      <Crow position={[12.4, 4.42, 3.62]} rotY={-0.6} />
    </group>
  );
};
