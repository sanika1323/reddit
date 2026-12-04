import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { GeoBuilder, archPanel, frustum, gablePrism } from './builder';
import {
  figureTexture,
  glowTexture,
  slateTexture,
  stoneTexture,
  windowLitTexture,
  worldUVBox,
} from './textures';
import { haunt } from './haunt';

// Blackwell Estate — a Second Empire mansion built procedurally.
// Local space: front facade faces +z, ground at y=0, centred on x=0.

type Slot = 'wall' | 'trim' | 'roof' | 'frame' | 'lit' | 'dark' | 'iron' | 'door';

const FLOORS = [1.7, 5.2, 8.5] as const; // window sill heights
const WIN_H = [2.5, 2.5, 1.9] as const;

// deterministic "is this window lit" pattern (roughly matches the reference)
const LIT_SEED = [1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1];

export type WindowInfo = { pos: THREE.Vector3; w: number; h: number; lit: boolean };

const buildMansion = () => {
  const b = new GeoBuilder<Slot>();
  const windows: WindowInfo[] = [];
  let litIdx = 0;

  const box = (
    slot: Slot,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    unit = 2
  ) => b.add(slot, worldUVBox(new THREE.BoxGeometry(w, h, d), w, h, d, unit), [x, y + h / 2, z]);

  /** A framed window on a facade plane whose front is at z (facing +z). */
  const windowAt = (x: number, y: number, z: number, w: number, h: number, forceLit?: boolean) => {
    const lit = forceLit ?? (LIT_SEED[litIdx++ % LIT_SEED.length] ?? 1) === 1;
    // surround + hood moulding + sill
    box('trim', w + 0.5, h + 0.55, 0.18, x, y - 0.25, z + 0.02);
    box('trim', w + 0.9, 0.18, 0.4, x, y - 0.32, z + 0.12); // sill
    b.add('trim', gablePrism(w + 0.9, 0.45, 0.32), [x, y + h + 0.32, z + 0.14]); // pediment hood
    box('frame', w + 0.08, h + 0.08, 0.1, x, y - 0.04, z + 0.12);
    // glass (arched)
    b.add(lit ? 'lit' : 'dark', archPanel(w, h), [x, y, z + 0.18]);
    // mullions
    box('frame', 0.07, h * 0.92, 0.05, x, y, z + 0.21);
    box('frame', w, 0.07, 0.05, x, y + h * 0.55, z + 0.21);
    box('frame', w, 0.05, 0.05, x, y + h * 0.28, z + 0.21);
    windows.push({ pos: new THREE.Vector3(x, y + h / 2, z + 0.25), w, h, lit });
  };

  /** Iron roof cresting: a row of spikes along x. */
  const cresting = (x0: number, x1: number, y: number, z: number) => {
    const n = Math.max(2, Math.round((x1 - x0) / 0.35));
    box('iron', x1 - x0, 0.05, 0.05, (x0 + x1) / 2, y + 0.35, z);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const tall = i % 3 === 0 ? 0.75 : 0.45;
      b.add('iron', new THREE.ConeGeometry(0.035, tall, 4), [x, y + tall / 2, z]);
    }
  };

  const chimney = (x: number, z: number, y0: number, h: number) => {
    box('wall', 1.1, h, 0.9, x, y0, z, 1);
    box('trim', 1.4, 0.25, 1.2, x, y0 + h, z);
    box('trim', 1.25, 0.2, 1.05, x, y0 + h - 0.5, z);
    b.add('frame', new THREE.CylinderGeometry(0.16, 0.18, 0.5, 8), [x - 0.25, y0 + h + 0.5, z]);
    b.add('frame', new THREE.CylinderGeometry(0.16, 0.18, 0.4, 8), [x + 0.25, y0 + h + 0.45, z]);
  };

  // ---------- plinth / main block (wings) ----------
  box('trim', 25.2, 0.9, 12.8, 0, 0, -6);
  box('wall', 24, 10.6, 12, 0, 0.9, -6);
  // string courses + cornice
  for (const y of [4.75, 8.1]) box('trim', 24.3, 0.22, 12.3, 0, y, -6);
  box('trim', 24.8, 0.45, 12.8, 0, 10.6, -6);
  box('trim', 25.2, 0.18, 13.2, 0, 11.05, -6);

  // wing windows (left & right)
  for (const sx of [-1, 1]) {
    for (const wx of [5.0, 7.2]) {
      FLOORS.forEach((fy, fi) => windowAt(sx * wx, fy, 0, 1.15, WIN_H[fi] ?? 2.4));
    }
  }

  // mansard over wings
  b.add('roof', frustum(24.4, 12.4, 20.2, 8.6, 4.2), [0, 11.23 + 2.1, -6]);
  box('trim', 20.6, 0.2, 9, 0, 15.33, -6);
  cresting(-10, 10, 15.53, -6);
  // dormers on the mansard
  for (const sx of [-1, 1]) {
    for (const dx of [5.0, 7.2]) {
      const x = sx * dx;
      box('trim', 1.5, 1.9, 1.6, x, 11.3, -0.6);
      b.add('roof', gablePrism(1.9, 0.9, 1.9), [x, 13.2, -0.6]);
      windowAt(x, 11.45, 0.2, 0.8, 1.25);
    }
  }

  // ---------- corner pavilions ----------
  for (const sx of [-1, 1]) {
    const cx = sx * 10.6;
    box('trim', 3.9, 0.9, 13.6, cx, 0, -5.6);
    box('wall', 3.6, 11.4, 13.0, cx, 0.9, -5.5);
    for (const y of [4.75, 8.1]) box('trim', 3.9, 0.22, 13.3, cx, y, -5.5);
    box('trim', 4.2, 0.45, 13.6, cx, 12.3, -5.5);
    FLOORS.forEach((fy, fi) => windowAt(cx, fy, 1.0, 1.25, WIN_H[fi] ?? 2.4));
    windowAt(cx, 9.9 + 0.6, 1.0, 1.0, 1.4); // attic
    // tall mansard cap with concave look (two stacked frustums)
    b.add('roof', frustum(4.1, 13.2, 3.3, 12.4, 2.6), [cx, 12.75 + 1.3, -5.5]);
    b.add('roof', frustum(3.3, 12.4, 1.6, 10.4, 1.8), [cx, 15.35 + 0.9, -5.5]);
    box('trim', 1.8, 0.15, 10.6, cx, 17.15, -5.5);
    cresting(cx - 0.8, cx + 0.8, 17.3, -0.4);
    chimney(sx * 11.6, -9.5, 13, 5.6);
  }
  chimney(-6.5, -4, 13.5, 4.6);
  chimney(6.2, -3.5, 13.5, 4.2);
  chimney(-3.4, -9, 13.5, 5.2);

  // ---------- central pavilion ----------
  box('trim', 9.2, 0.9, 3, 0, 0, 0.6);
  box('wall', 8.4, 11.2, 3, 0, 0.9, 0.5);
  for (const y of [4.75, 8.1]) box('trim', 8.7, 0.22, 3.3, 0, y, 0.5);
  box('trim', 9.0, 0.45, 3.5, 0, 12.1, 0.5);
  // pilasters / quoins
  for (const sx of [-1, 1]) box('trim', 0.5, 11.2, 0.25, sx * 4.0, 0.9, 2.05, 1);
  // windows on pavilion
  windowAt(-2.5, FLOORS[0], 2.0, 1.15, WIN_H[0]);
  windowAt(2.5, FLOORS[0], 2.0, 1.15, WIN_H[0]);
  windowAt(-2.5, FLOORS[1], 2.0, 1.15, WIN_H[1], true);
  windowAt(2.5, FLOORS[1], 2.0, 1.15, WIN_H[1], true);
  // grand centre window (the one the figure appears in)
  windowAt(0, 8.3, 2.0, 1.7, 2.9, true);
  const centreWindowIndex = windows.length - 1;
  windowAt(-2.5, FLOORS[2], 2.0, 1.0, WIN_H[2]);
  windowAt(2.5, FLOORS[2], 2.0, 1.0, WIN_H[2], true);
  // pediment gable over pavilion
  b.add('trim', gablePrism(9.4, 3.2, 3.6), [0, 12.55, 0.5]);
  b.add('roof', gablePrism(9.9, 3.5, 3.2), [0, 12.65, 0.2]);
  windowAt(0, 13.3, 2.3, 0.9, 1.3); // oculus-ish gable window
  // mansard roof behind the gable
  b.add('roof', frustum(8.8, 6, 6.0, 3.6, 3.6), [0, 12.55 + 1.8, -2.0]);

  // ---------- central tower ----------
  box('wall', 4.2, 6.4, 4.2, 0, 14.0, -3.4);
  box('trim', 4.6, 0.3, 4.6, 0, 20.4, -3.4);
  windowAt(0, 16.3, -3.4 + 2.1, 1.0, 2.2, true);
  for (const side of [-1, 1]) {
    b.add('lit', archPanel(1.0, 2.2), [side * 2.12, 16.3, -3.4], [0, (side * Math.PI) / 2, 0]);
  }
  b.add('roof', frustum(4.6, 4.6, 3.0, 3.0, 2.8), [0, 20.7 + 1.4, -3.4]);
  cresting(-1.5, 1.5, 23.5, -1.9);
  b.add('roof', new THREE.ConeGeometry(2.1, 5.8, 4), [0, 23.5 + 2.9, -3.4], [0, Math.PI / 4, 0]);
  b.add('iron', new THREE.CylinderGeometry(0.04, 0.06, 2.4, 6), [0, 30.2, -3.4]);
  b.add('iron', new THREE.SphereGeometry(0.14, 8, 6), [0, 29.6, -3.4]);
  b.add('iron', new THREE.BoxGeometry(0.7, 0.04, 0.04), [0, 30.5, -3.4]);
  // tower gable dormer
  box('trim', 1.1, 1.15, 0.9, 0, 21.05, -1.6);
  b.add('roof', gablePrism(1.4, 1.0, 1.0), [0, 22.2, -1.6]);
  windowAt(0, 21.2, -1.15, 0.5, 0.9, true);

  // ---------- far-left round turret ----------
  b.add('wall', new THREE.CylinderGeometry(1.7, 1.8, 14.5, 16), [-14.2, 7.25, -7]);
  b.add('trim', new THREE.CylinderGeometry(1.95, 1.95, 0.4, 16), [-14.2, 14.5, -7]);
  b.add('roof', new THREE.ConeGeometry(2.1, 6.5, 16), [-14.2, 14.7 + 3.25, -7]);
  b.add('iron', new THREE.CylinderGeometry(0.03, 0.05, 1.6, 6), [-14.2, 21.6, -7]);
  windowAt(-14.2, 9.5, -5.3, 0.7, 1.6);
  windowAt(-14.2, 5.5, -5.3, 0.7, 1.8);

  // ---------- porch ----------
  box('trim', 8.6, 1.5, 4.2, 0, 0, 4.0); // porch deck
  const colX = [-3.6, -1.5, 1.5, 3.6];
  for (const x of colX) {
    b.add('trim', new THREE.CylinderGeometry(0.28, 0.32, 3.9, 14), [x, 1.5 + 0.2 + 1.95, 5.7]);
    box('trim', 0.8, 0.25, 0.8, x, 1.5, 5.7);
    box('trim', 0.85, 0.3, 0.85, x, 5.55, 5.7);
  }
  box('trim', 8.8, 0.7, 1.2, 0, 5.85, 5.6); // entablature
  box('trim', 8.8, 0.7, 4.2, 0, 5.85, 4.0);
  // balustrade on porch roof
  box('trim', 8.8, 0.15, 0.3, 0, 7.4, 5.9);
  for (let i = 0; i < 22; i++) {
    b.add('trim', new THREE.CylinderGeometry(0.07, 0.1, 0.85, 6), [-4.2 + i * 0.4, 6.98, 5.9]);
  }
  // door
  box('trim', 2.6, 4.0, 0.25, 0, 1.5, 2.05);
  b.add('door', archPanel(2.0, 3.5), [0, 1.5, 2.2]);
  box('frame', 0.08, 3.0, 0.05, 0, 1.5, 2.24);
  // stairs
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const h = 1.5 - (i * 1.5) / steps;
    const w = 7.2 + i * 0.45;
    box('trim', w, h, 0.55, 0, 0, 6.3 + i * 0.5, 1);
  }
  // stair cheek walls with urns
  for (const sx of [-1, 1]) {
    box('wall', 0.7, 1.5, 4.4, sx * 5.4, 0, 8.0, 1);
    box('trim', 0.9, 0.2, 4.6, sx * 5.4, 1.5, 8.0);
    b.add('trim', new THREE.SphereGeometry(0.35, 10, 8), [sx * 5.4, 2.1, 10.0]);
  }

  return { geos: b.build(), windows, centreWindowIndex };
};

export const Mansion = (props: { position: [number, number, number] }) => {
  const { geos, windows, centreWindowIndex } = useMemo(() => buildMansion(), []);

  const mats = useMemo(() => {
    const stone = stoneTexture();
    const slate = slateTexture();
    const litTex = windowLitTexture();
    const m: Record<Slot, THREE.Material> = {
      wall: new THREE.MeshStandardMaterial({ map: stone, color: '#9b968e', roughness: 0.9 }),
      trim: new THREE.MeshStandardMaterial({ map: stone, color: '#bdb6aa', roughness: 0.86 }),
      roof: new THREE.MeshStandardMaterial({ map: slate, color: '#8b93a6', roughness: 0.55, metalness: 0.2 }),
      frame: new THREE.MeshStandardMaterial({ color: '#1a1511', roughness: 0.8 }),
      lit: new THREE.MeshStandardMaterial({
        color: '#000000',
        emissive: '#ffffff',
        emissiveMap: litTex,
        emissiveIntensity: 2.4,
        roughness: 0.3,
      }),
      dark: new THREE.MeshStandardMaterial({
        color: '#05070b',
        emissive: '#0d1626',
        emissiveIntensity: 0.6,
        roughness: 0.1,
        metalness: 0.8,
      }),
      iron: new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.45, metalness: 0.7 }),
      door: new THREE.MeshStandardMaterial({
        color: '#000000',
        emissive: '#ffffff',
        emissiveMap: litTex,
        emissiveIntensity: 3.2,
      }),
    };
    return m;
  }, []);

  const litMat = mats.lit as THREE.MeshStandardMaterial;
  const figureRef = useRef<THREE.Mesh>(null);
  const porchLight = useRef<THREE.PointLight>(null);
  const centre = windows[centreWindowIndex];

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // candle-like breathing of all interior light
    const flick = 0.92 + Math.sin(t * 2.3) * 0.04 + Math.sin(t * 7.1) * 0.025 + Math.random() * 0.03;
    litMat.emissiveIntensity = 2.4 * flick * (1 - haunt.figure * 0.25);
    if (porchLight.current) porchLight.current.intensity = 30 * flick;
    if (figureRef.current) {
      const m = figureRef.current.material as THREE.MeshBasicMaterial;
      m.opacity = haunt.figure * 0.92;
      figureRef.current.visible = haunt.figure > 0.01;
      figureRef.current.position.x = (centre?.pos.x ?? 0) + Math.sin(t * 0.7) * 0.08;
    }
  });

  const glow = useMemo(() => glowTexture(), []);
  const figTex = useMemo(() => figureTexture(), []);

  return (
    <group position={props.position}>
      {[...geos.entries()].map(([slot, geo]) => (
        <mesh key={slot} geometry={geo} material={mats[slot]} />
      ))}
      {/* the figure in the grand window */}
      {centre && (
        <mesh ref={figureRef} position={[centre.pos.x, centre.pos.y - 0.2, centre.pos.z - 0.06]} visible={false}>
          <planeGeometry args={[1.3, 2.4]} />
          <meshBasicMaterial map={figTex} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {/* porch lanterns */}
      {[-1.7, 1.7].map((x) => (
        <group key={x} position={[x, 4.1, 2.5]}>
          <mesh>
            <boxGeometry args={[0.28, 0.45, 0.28]} />
            <meshStandardMaterial color="#000" emissive="#ffb86b" emissiveIntensity={6} toneMapped={false} />
          </mesh>
          <sprite scale={[2.2, 2.2, 1]}>
            <spriteMaterial map={glow} color="#ff9b45" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      ))}
      <pointLight ref={porchLight} position={[0, 4.4, 6.5]} color="#ff9a4a" intensity={18} distance={16} decay={1.6} />
      {/* window light spilling into the mist */}
      <pointLight position={[0, 9.5, 5]} color="#ff8a3a" intensity={10} distance={14} decay={1.8} />
    </group>
  );
};
