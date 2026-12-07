import { useMemo } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { GeoBuilder } from '../../landing/builder';
import { lace } from '../textures';

// A large antique porcelain doll, built around the face of the reference photo.
// Local space: she faces +z; the head pivots at the neck (NECK_Y) so it can turn
// all the way round while the body stays put.

export const NECK_Y = 1.13;
export const HEAD_R = 0.162;
export const HEAD_CY = 0.15; // head centre above the neck pivot

type Slot = 'face' | 'skin' | 'hair' | 'hairEnd' | 'lace' | 'dress' | 'boot' | 'ribbon';
type V3 = [number, number, number];

/** Radial folds on a lathe (skirts / collars), stronger towards the hem. */
const pleat = (g: THREE.BufferGeometry, folds: number, amount: number, yTop: number, yBottom: number) => {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = THREE.MathUtils.clamp((yTop - y) / (yTop - yBottom), 0, 1);
    const s = 1 + amount * k * (Math.sin(a * folds) * 0.7 + Math.sin(a * folds * 2.3 + 1.3) * 0.3);
    p.setXYZ(i, x * s, y, z * s);
  }
  g.computeVertexNormals();
  return g;
};

/** Curly volume: pushes vertices in and out along their normal with layered noise. */
const lumpy = (g: THREE.BufferGeometry, amount: number, freq: number, seed = 1) => {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  g.computeVertexNormals();
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const v =
      Math.sin(x * freq + seed) * Math.sin(y * freq * 1.3 + seed * 2.1) * Math.sin(z * freq * 0.9 + seed * 0.7) * 0.6 +
      Math.sin(x * freq * 2.7 + y * freq * 1.9 + seed) * 0.25 +
      Math.sin(z * freq * 3.1 - y * freq * 2.3 + seed * 3) * 0.15;
    const d = amount * v;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  g.computeVertexNormals();
  return g;
};

const lathe = (pts: Array<[number, number]>, seg = 40) =>
  new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg
  );

/** Head sphere with the photo face projected onto its front. */
const faceSphere = () => {
  const g = new THREE.SphereGeometry(HEAD_R, 44, 32);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, 0.512 + (p.getX(i) / HEAD_R) * 0.44, 0.46 + (p.getY(i) / HEAD_R) * 0.45);
  }
  return g;
};

const buildHead = () => {
  const b = new GeoBuilder<Slot>();
  const r = HEAD_R;
  const c: V3 = [0, HEAD_CY, 0];
  b.add('face', faceSphere(), c, [0, 0, 0], [1, 1.05, 0.95]);
  // hair: a curly crown, and a full mop round the back and sides that frames the face
  b.add('hair', lumpy(new THREE.SphereGeometry(r * 1.08, 48, 20, 0, Math.PI * 2, 0, 1.0), 0.012, 60, 2), [0, HEAD_CY + 0.006, -0.006], [0, 0, 0], [1.03, 1.05, 1.0]);
  b.add(
    'hair',
    lumpy(new THREE.SphereGeometry(r * 1.16, 56, 30, Math.PI / 2 + 0.9, Math.PI * 2 - 1.8, 0.2, 2.0), 0.018, 48, 5),
    [0, HEAD_CY - 0.01, -0.012],
    [0, 0, 0],
    [1.12, 1.05, 1.08]
  );
  // frizzy fringe over the forehead
  b.add('hairEnd', lumpy(new THREE.SphereGeometry(r * 1.1, 40, 10, Math.PI / 2 - 1.0, 2.0, 0.55, 0.42), 0.01, 70, 9), [0, HEAD_CY, 0.004]);
  // the bow on top
  b.add('ribbon', new THREE.SphereGeometry(0.05, 12, 8), [-0.05, HEAD_CY + r * 1.02, -0.03], [0, 0, 0.5], [1.1, 0.45, 0.6]);
  b.add('ribbon', new THREE.SphereGeometry(0.05, 12, 8), [0.05, HEAD_CY + r * 1.02, -0.03], [0, 0, -0.5], [1.1, 0.45, 0.6]);
  b.add('ribbon', new THREE.SphereGeometry(0.022, 10, 8), [0, HEAD_CY + r * 1.04, -0.03]);
  return b.build();
};

const buildBody = () => {
  const b = new GeoBuilder<Slot>();
  // boots and stockinged legs
  for (const sx of [-1, 1]) {
    b.add('boot', new THREE.SphereGeometry(0.06, 14, 10), [sx * 0.075, 0.045, 0.025], [0, 0, 0], [0.85, 0.8, 1.45]);
    b.add('boot', new THREE.CylinderGeometry(0.046, 0.05, 0.16, 14), [sx * 0.075, 0.12, 0]);
    b.add('lace', new THREE.CylinderGeometry(0.04, 0.045, 0.24, 12), [sx * 0.075, 0.32, 0]);
  }
  // skirt: a bell of stained lace with deep folds, two tiers and a frilled hem
  b.add('dress', pleat(lathe([[0.02, 0.8], [0.16, 0.795], [0.205, 0.72], [0.27, 0.58], [0.33, 0.46], [0.36, 0.4]], 64), 13, 0.07, 0.78, 0.4), [0, 0, 0]);
  b.add('lace', pleat(lathe([[0.3, 0.52], [0.35, 0.44], [0.39, 0.33], [0.405, 0.28], [0.395, 0.265]], 64), 17, 0.08, 0.52, 0.27), [0, 0, 0]);
  b.add('lace', pleat(lathe([[0.395, 0.29], [0.43, 0.25], [0.44, 0.235]], 64), 34, 0.06, 0.29, 0.235), [0, 0, 0]);
  // bodice, sash
  b.add('dress', lathe([[0.15, 0.78], [0.14, 0.86], [0.158, 0.95], [0.168, 1.02], [0.12, 1.075], [0.05, 1.095]], 32), [0, 0, 0], [0, 0, 0], [1, 1, 0.78]);
  b.add('ribbon', new THREE.TorusGeometry(0.152, 0.02, 6, 32), [0, 0.795, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
  b.add('ribbon', new THREE.SphereGeometry(0.04, 10, 8), [0, 0.8, -0.13], [0, 0, 0], [1.6, 1, 0.6]);
  b.add('ribbon', new THREE.CylinderGeometry(0.012, 0.03, 0.22, 6), [-0.035, 0.68, -0.135], [0.12, 0, 0.18], [1, 1, 0.4]);
  b.add('ribbon', new THREE.CylinderGeometry(0.012, 0.03, 0.2, 6), [0.04, 0.69, -0.135], [0.12, 0, -0.2], [1, 1, 0.4]);
  // puffed sleeves with frilled cuffs, porcelain arms and hands
  for (const sx of [-1, 1]) {
    b.add('lace', pleat(new THREE.SphereGeometry(0.08, 18, 12), 9, 0.08, 0.08, -0.08), [sx * 0.19, 0.99, 0], [0, 0, sx * 0.3], [1, 0.95, 0.95]);
    b.add('lace', pleat(new THREE.CylinderGeometry(0.045, 0.06, 0.035, 18, 1, true), 12, 0.15, 0.02, -0.02), [sx * 0.21, 0.915, 0.005], [0, 0, sx * 0.1]);
    b.add('skin', new THREE.CylinderGeometry(0.031, 0.027, 0.24, 12), [sx * 0.22, 0.79, 0.012], [0.05, 0, sx * 0.06]);
    b.add('skin', new THREE.SphereGeometry(0.036, 12, 10), [sx * 0.228, 0.655, 0.022], [0, 0, 0], [0.75, 1.25, 0.6]);
  }
  // lace collar and neck
  b.add('lace', pleat(new THREE.CylinderGeometry(0.068, 0.185, 0.06, 40, 1, true), 22, 0.12, 0.03, -0.03), [0, 1.075, 0], [0, 0, 0], [1, 1, 0.85]);
  b.add('skin', new THREE.CylinderGeometry(0.042, 0.048, 0.1, 14), [0, 1.12, 0]);
  // long curly hair resting down her back (stays with the body when the head turns)
  b.add('hairEnd', lumpy(new THREE.CylinderGeometry(0.12, 0.245, 0.44, 40, 10, true, Math.PI - 1.25, 2.5), 0.02, 40, 3), [0, 0.97, -0.04], [0, 0, 0], [1, 1, 0.92]);
  b.add('hairEnd', lumpy(new THREE.CylinderGeometry(0.13, 0.26, 0.36, 40, 8, true, Math.PI - 1.05, 2.1), 0.024, 34, 7), [0, 0.94, -0.055], [0, 0, 0], [1, 1, 0.92]);
  return b.build();
};

/** Alpha mask: solid hair with ragged, curly ends at the bottom (v = 0). */
const hairEnds = () => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#000';
    // lower edge: a row of rounded curl tips of random length
    for (let x = 0; x < 256; x += 3) {
      const tip = 128 - (10 + Math.abs(Math.sin(x * 0.21) * 22 + Math.sin(x * 0.057) * 18 + Math.random() * 10));
      ctx.fillRect(x, tip, 3, 128 - tip);
    }
    for (let i = 0; i < 70; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 256, 100 + Math.random() * 28, 2 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return new THREE.CanvasTexture(c);
};

/** The head group is named 'dollHead' so the game can turn it. */
/** Bent legs for when she sits (the body is lowered so the skirt rests on the seat). */
const SEAT_DROP = 0.36;
const buildSeatedLegs = () => {
  const b = new GeoBuilder<Slot>();
  for (const sx of [-1, 1]) {
    b.add('lace', new THREE.CylinderGeometry(0.048, 0.044, 0.3, 12), [sx * 0.08, 0.45, 0.17], [Math.PI / 2, 0, 0]);
    b.add('lace', new THREE.CylinderGeometry(0.042, 0.038, 0.36, 12), [sx * 0.08, 0.27, 0.32]);
    b.add('boot', new THREE.SphereGeometry(0.06, 14, 10), [sx * 0.08, 0.06, 0.36], [0, 0, 0], [0.85, 0.8, 1.45]);
    b.add('boot', new THREE.CylinderGeometry(0.046, 0.05, 0.12, 14), [sx * 0.08, 0.12, 0.33]);
  }
  return b.build();
};

export const NurseryDoll = (props: { seated?: boolean } = {}) => {
  const [faceTex, hairTex] = useTexture(['/girl-face.webp', '/doll-hair.webp']);
  const mats = useMemo(() => {
    if (faceTex) faceTex.colorSpace = THREE.SRGBColorSpace;
    if (hairTex) {
      hairTex.colorSpace = THREE.SRGBColorSpace;
      hairTex.wrapS = hairTex.wrapT = THREE.MirroredRepeatWrapping;
      hairTex.repeat.set(2, 1.5);
    }
    const laceTex = lace('doll', '#c9d2d4').clone();
    laceTex.wrapS = laceTex.wrapT = THREE.RepeatWrapping;
    laceTex.repeat.set(9, 4);
    laceTex.needsUpdate = true;
    const m: Record<Slot, THREE.Material> = {
      face: new THREE.MeshStandardMaterial({ map: faceTex ?? null, color: '#f4eee8', roughness: 0.5, metalness: 0 }),
      skin: new THREE.MeshStandardMaterial({ color: '#b9aa9c', roughness: 0.42 }),
      hair: new THREE.MeshStandardMaterial({ map: hairTex ?? null, color: '#8c7256', roughness: 0.82, side: THREE.DoubleSide }),
      hairEnd: new THREE.MeshStandardMaterial({
        map: hairTex ?? null,
        alphaMap: hairEnds(),
        alphaTest: 0.5,
        color: '#8c7256',
        roughness: 0.82,
        side: THREE.DoubleSide,
      }),
      lace: new THREE.MeshStandardMaterial({ map: laceTex, color: '#d9e0e2', roughness: 0.92, side: THREE.DoubleSide }),
      dress: new THREE.MeshStandardMaterial({ map: laceTex, color: '#b9c4c8', roughness: 0.95, side: THREE.DoubleSide }),
      boot: new THREE.MeshStandardMaterial({ color: '#d9cfbf', roughness: 0.45 }),
      ribbon: new THREE.MeshStandardMaterial({ color: '#8c7a62', roughness: 0.8 }),
    };
    return m;
  }, [faceTex, hairTex]);
  const head = useMemo(() => buildHead(), []);
  const body = useMemo(() => buildBody(), []);
  const legs = useMemo(() => (props.seated ? buildSeatedLegs() : null), [props.seated]);
  return (
    <group>
      <group position={[0, props.seated ? -SEAT_DROP : 0, 0]}>
        {[...body.entries()].map(([slot, g]) => (
          <mesh key={slot} geometry={g} material={mats[slot]} castShadow={false} userData={{ slot }} />
        ))}
        <group name="dollHead" position={[0, NECK_Y, 0]}>
          {[...head.entries()].map(([slot, g]) => (
            <mesh key={slot} geometry={g} material={mats[slot]} userData={{ slot }} />
          ))}
        </group>
      </group>
      {legs
        ? [...legs.entries()].map(([slot, g]) => <mesh key={`leg-${slot}`} geometry={g} material={mats[slot]} userData={{ slot }} />)
        : null}
    </group>
  );
};
