import { useMemo } from 'react';
import * as THREE from 'three';
import { GeoBuilder } from '../../landing/builder';
import { buildFace, crackedSkinTexture, gownTexture, hairTexture, hairEnds } from './girlParts';

// Her: a pale girl in a white nightgown, long black hair hanging round her
// face, a rag doll dangling from one hand. Everything is modelled in 3D; the
// face is sculpted (sunken, dark-ringed eyes, real eyeballs, a bloodied mouth).
//
// Local space: she faces +z, feet on y = 0. The head pivots at the neck
// (NECK_Y): ALL of her hair belongs to the head, so when her head turns round
// the hair turns with it.

export const NECK_Y = 1.13;
export const HEAD_R = 0.1;
export const HEAD_CY = 0.105; // head centre above the neck pivot

type Slot = 'skin' | 'hair' | 'hairEnd' | 'lace' | 'dress' | 'boot' | 'ribbon' | 'eye' | 'iris' | 'mouth' | 'lid' | 'smile';
type V3 = [number, number, number];

const lathe = (pts: Array<[number, number]>, seg = 40) =>
  new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg
  );

/** Folds and creases in cloth: radial folds stronger towards the hem plus small wrinkles. */
const cloth = (g: THREE.BufferGeometry, folds: number, amount: number, yTop: number, yBottom: number) => {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = THREE.MathUtils.clamp((yTop - y) / (yTop - yBottom), 0, 1);
    const s = 1 + amount * k * (Math.sin(a * folds) * 0.6 + Math.sin(a * folds * 2.3 + 1.3) * 0.25) + 0.012 * Math.sin(y * 60 + a * 5);
    p.setXYZ(i, x * s, y, z * s);
  }
  g.computeVertexNormals();
  return g;
};

/** A segment between two points, as a tapered cylinder. */
const limb = (b: GeoBuilder<Slot>, slot: Slot, a: V3, c: V3, ra: number, rc: number) => {
  const dir = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const len = dir.length();
  const r = (ra + rc) / 2;
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 6, 12);
  // taper: narrower towards c
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.clamp(p.getY(i) / len + 0.5, 0, 1);
    const s = (ra + (rc - ra) * k) / r;
    p.setXYZ(i, p.getX(i) * s, p.getY(i), p.getZ(i) * s);
  }
  g.computeVertexNormals();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  b.add(slot, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
};

/** Long black hair: an open curtain round the back and sides, parted round the face. */
const hairCurtain = () => {
  // profile below the head centre: [y, half-width (x), depth behind (z)]; in front it stays closer
  const prof: Array<[number, number, number]> = [
    [0.05, 0.1, 0.112],
    [0.0, 0.106, 0.116],
    [-0.07, 0.11, 0.12],
    [-0.13, 0.128, 0.13],
    [-0.19, 0.158, 0.155],
    [-0.27, 0.168, 0.172],
    [-0.38, 0.166, 0.175],
    [-0.48, 0.158, 0.17],
  ];
  const rows = 34;
  const cols = 90;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const at = (y: number) => {
    for (let i = 0; i < prof.length - 1; i++) {
      const [y0, x0, z0] = prof[i]!;
      const [y1, x1, z1] = prof[i + 1]!;
      if (y <= y0 && y >= y1) {
        const k = (y0 - y) / (y0 - y1);
        const s = k * k * (3 - 2 * k);
        return [x0 + (x1 - x0) * s, z0 + (z1 - z0) * s] as const;
      }
    }
    return [prof[prof.length - 1]![1], prof[prof.length - 1]![2]] as const;
  };
  const yTop = prof[0]![0];
  const yBot = prof[prof.length - 1]![0];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = yTop + (yBot - yTop) * v;
    const [rx, rz] = at(y);
    // the parting round the face: wide at the face, narrower lower down so strands fall over the chest
    const gap = y > -0.1 ? 0.95 : 0.95 - Math.min(1, (-0.1 - y) / 0.14) * 0.22;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const phi = gap + u * (Math.PI * 2 - 2 * gap);
      // clumps of straight hair
      const clump = 1 + 0.03 * Math.sin(phi * 23 + y * 4) + 0.02 * Math.sin(phi * 61) + (y < -0.15 ? 0.025 * Math.sin(phi * 9 + 1) : 0);
      const front = Math.cos(phi) > 0 ? Math.min(rz, 0.14) : rz;
      pos.push(Math.sin(phi) * rx * clump, y, Math.cos(phi) * front * clump);
      uv.push(u * 3, 1 - v);
    }
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

/** The hair over her skull: a sphere with the face cut out (oval, wider at the eyes). */
const scalp = () => {
  const g = new THREE.SphereGeometry(HEAD_R * 1.075, 96, 64, 0, Math.PI * 2, 0, 1.95);
  const src = g.toNonIndexed();
  const p = src.getAttribute('position') as THREE.BufferAttribute;
  const uv = src.getAttribute('uv') as THREE.BufferAttribute;
  const keep: number[] = [];
  const kuv: number[] = [];
  const v = new THREE.Vector3();
  for (let t = 0; t < p.count; t += 3) {
    v.set(0, 0, 0);
    for (let k = 0; k < 3; k++) v.add(new THREE.Vector3(p.getX(t + k), p.getY(t + k), p.getZ(t + k)));
    v.normalize();
    const theta = Math.acos(v.y); // from the crown
    const phi = Math.atan2(v.x, v.z); // 0 = straight ahead
    // the face opening: starts below the hairline, widest at the eyes
    const open = theta > 0.82 ? 0.38 + 0.42 * Math.sin(Math.min(1, (theta - 0.82) / 0.75) * Math.PI * 0.5) : -1;
    if (Math.abs(phi) < open) continue;
    for (let k = 0; k < 3; k++) {
      // shape it like the head (and a touch fuller)
      keep.push(p.getX(t + k) * 0.92, p.getY(t + k) * 1.09, p.getZ(t + k) * 1.0);
      kuv.push(uv.getX(t + k) * 3, uv.getY(t + k));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(kuv, 2));
  out.computeVertexNormals();
  g.dispose();
  src.dispose();
  return out;
};

const buildHead = () => {
  const b = new GeoBuilder<Slot>();
  const c: V3 = [0, HEAD_CY, 0];
  // the scalp: covers the head, with a face-shaped opening and a centre parting
  b.add('hair', scalp(), [0, HEAD_CY + 0.002, -0.002]);
  // the long curtain
  b.add('hairEnd', hairCurtain(), c);
  // eyes: white, wide, with small dark irises staring straight ahead
  for (const sx of [-1, 1]) {
    const ex = sx * 0.029;
    b.add('eye', new THREE.SphereGeometry(0.0112, 16, 12), [ex, HEAD_CY + 0.011, 0.07], [0, 0, 0], [1.15, 0.85, 1]);
    b.add('iris', new THREE.SphereGeometry(0.0058, 12, 10), [ex, HEAD_CY + 0.0118, 0.0806], [0, 0, 0], [1, 1, 0.45]);
    // a small dark pupil in the pale iris
    b.add('mouth', new THREE.SphereGeometry(0.0024, 10, 8), [ex, HEAD_CY + 0.0118, 0.0822], [0, 0, 0], [1, 1, 0.4]);
    // closed lids (only shown when she is at peace)
    b.add('lid', new THREE.SphereGeometry(0.0136, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), [ex, HEAD_CY + 0.011, 0.0715], [Math.PI / 2 - 0.15, 0, 0], [1, 1, 0.92]);
  }
  // a dark, half-open mouth — or a faint smile at the end
  b.add('mouth', new THREE.SphereGeometry(0.016, 14, 8), [0, HEAD_CY - 0.05, 0.079], [0, 0, 0], [1, 0.38, 0.5]);
  b.add('smile', new THREE.TorusGeometry(0.014, 0.0018, 6, 16, Math.PI * 0.8), [0, HEAD_CY - 0.044, 0.087], [0, 0, Math.PI + Math.PI * 0.1]);
  return b.build();
};

const buildBody = () => {
  const b = new GeoBuilder<Slot>();
  // bare legs and feet (dirty soles)
  for (const sx of [-1, 1]) {
    limb(b, 'skin', [sx * 0.068, 0.5, 0], [sx * 0.072, 0.27, 0.01], 0.036, 0.03);
    limb(b, 'skin', [sx * 0.072, 0.27, 0.01], [sx * 0.074, 0.06, -0.005], 0.03, 0.022);
    b.add('boot', new THREE.SphereGeometry(0.03, 12, 10), [sx * 0.075, 0.025, 0.035], [0, sx * 0.1, 0], [0.9, 0.55, 2.1]);
    for (let t = 0; t < 4; t++) b.add('boot', new THREE.SphereGeometry(0.009, 8, 6), [sx * (0.062 + t * 0.008), 0.012, 0.09 - t * 0.004]);
  }
  // the nightgown: a loose shift to the knees, creased and stained
  b.add(
    'dress',
    cloth(lathe([[0.04, 1.1], [0.1, 1.085], [0.152, 1.045], [0.158, 1.0], [0.15, 0.92], [0.142, 0.84], [0.152, 0.74], [0.175, 0.62], [0.2, 0.5], [0.215, 0.43], [0.212, 0.415]], 64), 11, 0.09, 0.85, 0.42),
    [0, 0, 0],
    [0, 0, 0],
    [1, 1, 0.74]
  );
  b.add('lace', new THREE.TorusGeometry(0.06, 0.009, 6, 28), [0, 1.1, 0.004], [Math.PI / 2 + 0.12, 0, 0], [1, 0.85, 1]);
  // short loose sleeves
  for (const sx of [-1, 1]) {
    b.add('dress', cloth(new THREE.CylinderGeometry(0.036, 0.05, 0.15, 18, 2, true), 7, 0.08, 0.07, -0.07), [sx * 0.178, 0.97, 0], [0, 0, sx * 0.2]);
  }
  b.add('skin', new THREE.CylinderGeometry(0.032, 0.038, 0.08, 14), [0, 1.12, 0]);
  // arms: the left hangs with fingers spread like claws, the right holds the rag doll by its leg
  for (const sx of [-1, 1]) {
    const sh: V3 = [sx * 0.2, 0.95, 0];
    const el: V3 = [sx * 0.218, 0.74, sx > 0 ? 0.02 : 0.0];
    const wr: V3 = [sx * 0.212, 0.56, sx > 0 ? 0.05 : 0.03];
    limb(b, 'skin', sh, el, 0.026, 0.021);
    limb(b, 'skin', el, wr, 0.021, 0.017);
    b.add('skin', new THREE.SphereGeometry(0.024, 12, 10), [wr[0], wr[1] - 0.028, wr[2]], [0, 0, 0], [0.6, 1.05, 0.9]);
    for (let f = 0; f < 4; f++) {
      const spread = sx < 0 ? (f - 1.5) * 0.18 : (f - 1.5) * 0.05;
      const curl = sx < 0 ? 0.35 : 1.2;
      const fx = wr[0] + (f - 1.5) * 0.008 * (sx < 0 ? 1.6 : 1);
      const base: V3 = [fx, wr[1] - 0.05, wr[2] + 0.004];
      const tip: V3 = [fx + Math.sin(spread) * 0.05, wr[1] - 0.05 - Math.cos(spread) * 0.045, wr[2] + 0.01 + curl * 0.02];
      limb(b, 'skin', base, tip, 0.0055, 0.0045);
    }
  }
  // the rag doll, hanging upside down from her right hand
  const hx = 0.2;
  const hy = 0.49;
  const hz = 0.07;
  limb(b, 'ribbon', [hx, hy + 0.02, hz], [hx - 0.01, hy - 0.08, hz], 0.012, 0.014);
  limb(b, 'ribbon', [hx + 0.03, hy - 0.04, hz], [hx + 0.005, hy - 0.09, hz], 0.012, 0.014);
  b.add('ribbon', new THREE.CylinderGeometry(0.03, 0.036, 0.11, 12), [hx + 0.004, hy - 0.15, hz], [0, 0, 0.08]);
  b.add('lace', cloth(new THREE.CylinderGeometry(0.036, 0.05, 0.06, 14, 1, true), 6, 0.15, 0.03, -0.03), [hx + 0.006, hy - 0.12, hz], [Math.PI, 0, 0.08]);
  b.add('ribbon', new THREE.SphereGeometry(0.038, 14, 12), [hx + 0.012, hy - 0.24, hz]);
  limb(b, 'ribbon', [hx - 0.02, hy - 0.18, hz], [hx - 0.04, hy - 0.27, hz + 0.01], 0.01, 0.009);
  limb(b, 'ribbon', [hx + 0.03, hy - 0.18, hz], [hx + 0.05, hy - 0.26, hz - 0.01], 0.01, 0.009);
  for (let i = 0; i < 6; i++) b.add('hair', new THREE.CylinderGeometry(0.004, 0.003, 0.07, 5), [hx + 0.012 + (i - 2.5) * 0.009, hy - 0.3, hz + Math.sin(i) * 0.012], [0.1 * Math.sin(i * 2), 0, 0.15 * Math.cos(i)]);
  return b.build();
};

/** Material for the sculpted face: vertex colours (pale skin, dark sockets, blood). */
const faceMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });

/** Bent legs for when she sits (the body is lowered so the gown rests on the seat). */
const SEAT_DROP = 0.36;
const buildSeatedLegs = () => {
  const b = new GeoBuilder<Slot>();
  for (const sx of [-1, 1]) {
    limb(b, 'skin', [sx * 0.07, 0.46, 0.02], [sx * 0.075, 0.45, 0.32], 0.038, 0.032);
    limb(b, 'skin', [sx * 0.075, 0.45, 0.32], [sx * 0.078, 0.07, 0.33], 0.032, 0.024);
    b.add('boot', new THREE.SphereGeometry(0.03, 12, 10), [sx * 0.078, 0.025, 0.37], [0, 0, 0], [0.9, 0.55, 2.1]);
  }
  return b.build();
};

// --- her face, from the reference portrait --------------------------------
// A curved mask just in front of the sculpted face, carrying the photograph of
// her face (soft oval edges blend into the head and hair). It sits outside the
// sculpted eyes and mouth, so it covers them wherever she appears.
const PHOTO_R = 0.112;
/** face width / height on the head (metres) and where the chin sits below the head centre */
const PHOTO_W = 0.15;
const PHOTO_H = 0.185;
const PHOTO_BOTTOM = -0.1;
const buildPhotoFace = () => {
  const g = new THREE.SphereGeometry(PHOTO_R, 40, 32, Math.PI / 2 - 0.95, 1.9, 0.5, 1.95);
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    // project the photo straight onto the front of the head
    uv.setXY(i, 0.5 + pos.getX(i) / PHOTO_W, (pos.getY(i) - PHOTO_BOTTOM) / PHOTO_H);
  }
  uv.needsUpdate = true;
  return g;
};
let photoTex: THREE.Texture | null = null;
const photoFaceTexture = () => {
  if (photoTex) return photoTex;
  photoTex = new THREE.TextureLoader().load('/girl-face.webp');
  photoTex.colorSpace = THREE.SRGBColorSpace;
  photoTex.wrapS = photoTex.wrapT = THREE.ClampToEdgeWrapping;
  photoTex.anisotropy = 4;
  return photoTex;
};

export const NurseryDoll = (props: { seated?: boolean } = {}) => {
  const mats = useMemo(() => {
    const hairMap = hairTexture();
    const m: Record<Slot, THREE.MeshStandardMaterial> = {
      skin: new THREE.MeshStandardMaterial({ map: crackedSkinTexture(), color: '#d4d8dc', roughness: 0.55 }),
      hair: new THREE.MeshStandardMaterial({ map: hairMap, color: '#6a6a6c', roughness: 0.62, side: THREE.DoubleSide }),
      hairEnd: new THREE.MeshStandardMaterial({ map: hairMap, alphaMap: hairEnds(), alphaTest: 0.45, color: '#6a6a6c', roughness: 0.62, side: THREE.DoubleSide }),
      lace: new THREE.MeshStandardMaterial({ color: '#e2dfd8', roughness: 0.9, side: THREE.DoubleSide }),
      dress: new THREE.MeshStandardMaterial({ map: gownTexture(), color: '#f0ede6', roughness: 0.95, side: THREE.DoubleSide }),
      boot: new THREE.MeshStandardMaterial({ color: '#cfcac2', roughness: 0.85 }),
      ribbon: new THREE.MeshStandardMaterial({ color: '#d8d3ca', roughness: 0.95 }),
      eye: new THREE.MeshStandardMaterial({ color: '#cfc9bd', roughness: 0.2 }),
      iris: new THREE.MeshStandardMaterial({ color: '#c8b994', emissive: '#3a3020', emissiveIntensity: 0.35, roughness: 0.1 }),
      mouth: new THREE.MeshStandardMaterial({ color: '#120304', roughness: 0.4 }),
      lid: new THREE.MeshStandardMaterial({ color: '#b9b4b4', roughness: 0.6 }),
      smile: new THREE.MeshStandardMaterial({ color: '#8c7a78', roughness: 0.6 }),
    };
    return m;
  }, []);
  const face = useMemo(() => buildFace(HEAD_R), []);
  const photoFace = useMemo(() => buildPhotoFace(), []);
  const photoMat = useMemo(() => {
    const map = photoFaceTexture();
    return new THREE.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: '#ffffff',
      emissiveIntensity: 0.12,
      transparent: true,
      alphaTest: 0.03,
      roughness: 0.6,
    });
  }, []);
  const fMat = useMemo(() => faceMat(), []);
  const head = useMemo(() => buildHead(), []);
  const body = useMemo(() => buildBody(), []);
  const legs = useMemo(() => (props.seated ? buildSeatedLegs() : null), [props.seated]);
  const hidden = (slot: Slot) => slot === 'lid' || slot === 'smile';
  return (
    <group>
      <group position={[0, props.seated ? -SEAT_DROP : 0, 0]}>
        {[...body.entries()].map(([slot, g]) => (
          <mesh key={slot} geometry={g} material={mats[slot]} castShadow={false} userData={{ slot }} />
        ))}
        <group name="dollHead" position={[0, NECK_Y, 0]}>
          <mesh geometry={face} material={fMat} position={[0, HEAD_CY, 0]} userData={{ slot: 'face' }} />
          <mesh geometry={photoFace} material={photoMat} position={[0, HEAD_CY, 0]} userData={{ slot: 'photo' }} renderOrder={2} />
          {[...head.entries()].map(([slot, g]) => (
            <mesh key={slot} geometry={g} material={mats[slot]} userData={{ slot }} visible={!hidden(slot)} />
          ))}
        </group>
      </group>
      {legs
        ? [...legs.entries()].map(([slot, g]) => <mesh key={`leg-${slot}`} geometry={g} material={mats[slot]} userData={{ slot }} />)
        : null}
    </group>
  );
};
