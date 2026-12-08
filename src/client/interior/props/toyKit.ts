import * as THREE from 'three';
import { GeoBuilder } from '../../landing/builder';

// Her four old toys, modelled in 3D: a worn teddy bear, a porcelain doll, a
// rocking horse and a toy soldier. Local space: each toy faces +z and is
// centred on its own middle (y from -h/2 to +h/2), `h` being its height.

export type ToyKind = 'teddy' | 'doll' | 'horse' | 'soldier';
type V3 = [number, number, number];

/** Push vertices in and out along their normal (worn plush / lumpy curls). */
const lumpy = (g: THREE.BufferGeometry, amount: number, freq: number, seed = 1) => {
  const geo = g.index ? g.toNonIndexed() : g;
  geo.computeVertexNormals();
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const d = amount * (Math.sin(x * freq + seed) * Math.sin(y * freq * 1.3 + seed * 2) * Math.sin(z * freq * 0.8 + seed * 0.7) + Math.sin((x + y) * freq * 2.4 + seed) * 0.3);
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  geo.computeVertexNormals();
  return geo;
};
const sph = (r: number, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
const cyl = (rt: number, rb: number, h: number, s = 14) => new THREE.CylinderGeometry(rt, rb, h, s);
const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 12);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

// ───────────────────────────────── canvas textures ─────────────────────────────────

let furTex: THREE.Texture | null = null;
/** Matted plush: short strokes in two tones, with bald worn patches. */
const fur = () => {
  if (furTex) return furTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#7a5434';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const a = Math.random() * Math.PI;
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(52,32,18,0.55)' : 'rgba(150,112,72,0.5)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4);
      g.stroke();
    }
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(120,92,62,0.35)';
      g.beginPath();
      g.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 18, 6 + Math.random() * 12, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  furTex = new THREE.CanvasTexture(c);
  furTex.colorSpace = THREE.SRGBColorSpace;
  furTex.wrapS = furTex.wrapT = THREE.RepeatWrapping;
  furTex.repeat.set(2, 2);
  return furTex;
};

let dollFaceTex: THREE.Texture | null = null;
/** A porcelain doll's painted face (dolls really are painted), with a hairline crack. */
const dollFace = () => {
  if (dollFaceTex) return dollFaceTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#efe4d8';
    g.fillRect(0, 0, 256, 256);
    // the face is painted on the front of the sphere: u 0.25 = straight ahead
    const cx = 64;
    const cy = 128;
    const blush = (x: number) => {
      const r = g.createRadialGradient(x, cy + 14, 0, x, cy + 14, 13);
      r.addColorStop(0, 'rgba(214,120,120,0.55)');
      r.addColorStop(1, 'rgba(214,120,120,0)');
      g.fillStyle = r;
      g.fillRect(x - 14, cy, 28, 30);
    };
    blush(cx - 17);
    blush(cx + 17);
    for (const sx of [-1, 1]) {
      const ex = cx + sx * 12;
      g.fillStyle = '#f6f2ec';
      g.beginPath();
      g.ellipse(ex, cy - 2, 7, 5.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3b5a78';
      g.beginPath();
      g.arc(ex, cy - 1.5, 4.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0b0a0a';
      g.beginPath();
      g.arc(ex, cy - 1.5, 2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2a1a12';
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(ex, cy - 2, 7.5, 6, 0, Math.PI * 1.05, Math.PI * 1.95);
      g.stroke();
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(ex - 6, cy - 11);
      g.quadraticCurveTo(ex, cy - 14, ex + 6, cy - 11);
      g.stroke();
    }
    g.fillStyle = '#9a2b2b';
    g.beginPath();
    g.ellipse(cx, cy + 20, 4.5, 2.6, 0, 0, Math.PI * 2);
    g.fill();
    // the crack
    g.strokeStyle = 'rgba(40,28,22,0.75)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(cx + 22, cy - 30);
    g.lineTo(cx + 15, cy - 16);
    g.lineTo(cx + 18, cy - 8);
    g.lineTo(cx + 11, cy + 6);
    g.stroke();
  }
  dollFaceTex = new THREE.CanvasTexture(c);
  dollFaceTex.colorSpace = THREE.SRGBColorSpace;
  return dollFaceTex;
};

let soldierFaceTex: THREE.Texture | null = null;
const soldierFace = () => {
  if (soldierFaceTex) return soldierFaceTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#e8c6a6';
    g.fillRect(0, 0, 128, 128);
    const cx = 32;
    for (const sx of [-1, 1]) {
      g.fillStyle = 'rgba(205,80,70,0.6)';
      g.beginPath();
      g.arc(cx + sx * 11, 76, 6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.beginPath();
      g.arc(cx + sx * 7, 60, 2.8, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#2a1a12';
    g.fillRect(cx - 9, 82, 18, 3);
    g.fillRect(cx - 10, 51, 7, 1.5);
    g.fillRect(cx + 3, 51, 7, 1.5);
  }
  soldierFaceTex = new THREE.CanvasTexture(c);
  soldierFaceTex.colorSpace = THREE.SRGBColorSpace;
  return soldierFaceTex;
};

let dappleTex: THREE.Texture | null = null;
/** Painted dapple-grey of an old rocking horse, the paint chipped to bare wood. */
const dapple = () => {
  if (dappleTex) return dappleTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#dcd6cc';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(110,104,98,${0.2 + Math.random() * 0.3})`;
      g.beginPath();
      g.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 7, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 14; i++) {
      g.fillStyle = 'rgba(120,82,48,0.85)';
      g.beginPath();
      g.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 10, 2 + Math.random() * 5, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  dappleTex = new THREE.CanvasTexture(c);
  dappleTex.colorSpace = THREE.SRGBColorSpace;
  dappleTex.wrapS = dappleTex.wrapT = THREE.RepeatWrapping;
  return dappleTex;
};

// ───────────────────────────────── the toys ─────────────────────────────────

export type ToySlot = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
export type Built = { geo: Map<ToySlot, THREE.BufferGeometry>; head?: Map<ToySlot, THREE.BufferGeometry>; headAt?: V3; h: number };

/** Teddy (seated): a = fur, b = pale muzzle/pads, c = black beads, d = ribbon, e = button eye, f = thread. */
const buildTeddy = (): Built => {
  const b = new GeoBuilder<ToySlot>();
  const y0 = -0.23;
  b.add('a', lumpy(sph(0.125, 22, 18), 0.006, 60, 1), [0, y0 + 0.15, 0], [0, 0, 0], [1, 1.08, 0.88]);
  b.add('b', sph(0.07, 16, 12), [0, y0 + 0.15, 0.075], [0, 0, 0], [1, 1.2, 0.5]);
  b.add('a', lumpy(sph(0.1, 22, 18), 0.005, 70, 3), [0, y0 + 0.335, 0.005]);
  b.add('b', sph(0.045, 14, 10), [0, y0 + 0.31, 0.085], [0, 0, 0], [1.15, 0.85, 0.9]);
  b.add('c', sph(0.014, 10, 8), [0, y0 + 0.325, 0.125], [0, 0, 0], [1.3, 0.85, 0.8]);
  b.add('f', box(0.002, 0.022, 0.004), [0, y0 + 0.302, 0.128]);
  b.add('c', sph(0.012, 10, 8), [-0.037, y0 + 0.36, 0.088]);
  // the other eye is a mismatched button, hanging loose on its thread
  b.add('e', cyl(0.014, 0.014, 0.005, 14), [0.04, y0 + 0.34, 0.098], [Math.PI / 2 - 0.3, 0, 0]);
  b.add('f', box(0.002, 0.02, 0.002), [0.04, y0 + 0.352, 0.096]);
  for (const sx of [-1, 1]) {
    b.add('a', sph(0.04, 14, 10), [sx * 0.072, y0 + 0.415, -0.005], [0, 0, 0], [1, 1, 0.55]);
    b.add('b', sph(0.026, 12, 8), [sx * 0.072, y0 + 0.413, 0.012], [0, 0, 0], [1, 1, 0.3]);
    // arms reaching forward a little, legs out in front (sitting)
    b.add('a', lumpy(cap(0.036, 0.09), 0.004, 80, sx), [sx * 0.125, y0 + 0.17, 0.035], [0.5, 0, sx * 0.35]);
    b.add('a', lumpy(cap(0.045, 0.08), 0.004, 80, sx * 2), [sx * 0.07, y0 + 0.055, 0.085], [Math.PI / 2 - 0.15, 0, 0]);
    b.add('b', sph(0.04, 14, 10), [sx * 0.07, y0 + 0.06, 0.16], [0, 0, 0], [1, 1.05, 0.35]);
  }
  b.add('d', new THREE.TorusGeometry(0.068, 0.012, 8, 24), [0, y0 + 0.255, 0.01], [Math.PI / 2 + 0.15, 0, 0]);
  b.add('d', sph(0.026, 12, 8), [0.035, y0 + 0.245, 0.075], [0, 0, 0.5], [1.4, 0.8, 0.6]);
  b.add('d', sph(0.026, 12, 8), [0.075, y0 + 0.245, 0.06], [0, 0, -0.5], [1.4, 0.8, 0.6]);
  return { geo: b.build(), h: 0.46 };
};

/** Porcelain doll: a = dress, b = porcelain, c = hair, d = shoes/ribbon, e = lace, f = painted face. */
const buildDoll = (): Built => {
  const b = new GeoBuilder<ToySlot>();
  const y0 = -0.3;
  for (const sx of [-1, 1]) {
    b.add('b', cyl(0.018, 0.016, 0.12, 10), [sx * 0.035, y0 + 0.08, 0]);
    b.add('d', sph(0.024, 12, 10), [sx * 0.035, y0 + 0.018, 0.012], [0, 0, 0], [0.8, 0.7, 1.3]);
    b.add('e', cyl(0.022, 0.02, 0.05, 10), [sx * 0.035, y0 + 0.12, 0]);
  }
  const skirt = new THREE.LatheGeometry(
    [[0.03, 0.36], [0.07, 0.355], [0.095, 0.3], [0.125, 0.22], [0.14, 0.15], [0.142, 0.135]].map(([r, y]) => new THREE.Vector2(r, y)),
    36
  );
  b.add('a', lumpy(skirt, 0.004, 70, 2), [0, y0, 0]);
  b.add('e', new THREE.TorusGeometry(0.138, 0.009, 6, 36), [0, y0 + 0.14, 0], [Math.PI / 2, 0, 0]);
  b.add('a', cyl(0.06, 0.07, 0.1, 18), [0, y0 + 0.4, 0], [0, 0, 0], [1, 1, 0.8]);
  b.add('e', new THREE.TorusGeometry(0.055, 0.012, 6, 24), [0, y0 + 0.45, 0], [Math.PI / 2, 0, 0]);
  for (const sx of [-1, 1]) {
    b.add('a', sph(0.035, 12, 10), [sx * 0.075, y0 + 0.43, 0]);
    b.add('b', cyl(0.014, 0.012, 0.12, 10), [sx * 0.085, y0 + 0.355, 0.01], [0.1, 0, sx * 0.12]);
    b.add('b', sph(0.016, 10, 8), [sx * 0.092, y0 + 0.29, 0.016]);
  }
  b.add('b', cyl(0.018, 0.02, 0.04, 10), [0, y0 + 0.47, 0]);
  const head = new GeoBuilder<ToySlot>();
  const hy = 0.075;
  const face = sph(0.07, 32, 24);
  head.add('f', face, [0, hy, 0]);
  // brown ringlets and a fringe
  head.add('c', lumpy(new THREE.SphereGeometry(0.076, 28, 16, 0, Math.PI * 2, 0, 1.25), 0.005, 90, 4), [0, hy + 0.004, -0.004]);
  head.add('c', lumpy(new THREE.SphereGeometry(0.078, 28, 16, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, 0.9, 1.4), 0.006, 70, 6), [0, hy, -0.006]);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i - 3) * 0.42;
    head.add('c', lumpy(cap(0.016, 0.08), 0.003, 150, i), [Math.sin(a) * 0.065, hy - 0.08, Math.cos(a) * 0.062], [0, 0, 0]);
  }
  head.add('d', sph(0.03, 10, 8), [-0.045, hy + 0.07, -0.01], [0, 0, 0.5], [1.2, 0.6, 0.7]);
  head.add('d', sph(0.03, 10, 8), [0.0, hy + 0.08, -0.015], [0, 0, -0.5], [1.2, 0.6, 0.7]);
  return { geo: b.build(), head: head.build(), headAt: [0, y0 + 0.49, 0], h: 0.6 };
};

/** Rocking horse: a = dapple paint, b = mane/tail, c = saddle, d = wood rockers, e = black eyes/hooves, f = brass. */
const buildHorse = (): Built => {
  const b = new GeoBuilder<ToySlot>();
  const y0 = -0.275;
  // the rockers: two long shallow arcs
  for (const sx of [-1, 1]) {
    b.add('d', new THREE.TorusGeometry(0.62, 0.012, 6, 40, 0.72), [sx * 0.07, y0 + 0.64, 0], [0, Math.PI / 2, -Math.PI / 2 - 0.36], [1, 1, 1.6]);
  }
  b.add('d', box(0.16, 0.012, 0.03), [0, y0 + 0.035, 0.2]);
  b.add('d', box(0.16, 0.012, 0.03), [0, y0 + 0.035, -0.2]);
  // legs splayed out to the rockers
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      b.add('a', cyl(0.016, 0.012, 0.2, 10), [sx * 0.05, y0 + 0.14, sz * 0.13], [sz * 0.45, 0, sx * 0.12]);
      b.add('e', cyl(0.014, 0.017, 0.025, 10), [sx * 0.063, y0 + 0.045, sz * 0.175], [sz * 0.45, 0, sx * 0.12]);
    }
  // barrel body, chest, rump
  b.add('a', cap(0.065, 0.2), [0, y0 + 0.27, 0], [Math.PI / 2, 0, 0], [1, 1, 0.95]);
  // neck rises forward, head points down a little
  b.add('a', cap(0.042, 0.12), [0, y0 + 0.37, 0.14], [-0.55, 0, 0], [0.85, 1, 1]);
  b.add('a', cap(0.036, 0.1), [0, y0 + 0.43, 0.21], [Math.PI / 2 - 0.3, 0, 0], [0.85, 1, 1]);
  b.add('a', sph(0.03, 12, 10), [0, y0 + 0.41, 0.28], [0, 0, 0], [0.85, 0.8, 1]);
  b.add('e', sph(0.007, 8, 6), [-0.03, y0 + 0.45, 0.215]);
  b.add('e', sph(0.007, 8, 6), [0.03, y0 + 0.45, 0.215]);
  b.add('e', sph(0.005, 6, 6), [-0.012, y0 + 0.41, 0.308]);
  b.add('e', sph(0.005, 6, 6), [0.012, y0 + 0.41, 0.308]);
  for (const sx of [-1, 1]) b.add('a', new THREE.ConeGeometry(0.012, 0.035, 8), [sx * 0.02, y0 + 0.49, 0.18], [-0.3, 0, sx * 0.2]);
  // mane down the neck, and a long tail
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    b.add('b', lumpy(sph(0.022, 10, 8), 0.004, 120, i), [0, y0 + 0.47 - k * 0.15, 0.17 - k * 0.11], [0, 0, 0], [0.6, 1, 1.2]);
  }
  b.add('b', lumpy(cap(0.022, 0.16), 0.005, 90, 3), [0, y0 + 0.22, -0.2], [-0.5, 0, 0]);
  // saddle, stirrups, bridle
  b.add('c', sph(0.07, 18, 10), [0, y0 + 0.33, -0.01], [0, 0, 0], [1.05, 0.35, 1.25]);
  b.add('c', box(0.15, 0.06, 0.07), [0, y0 + 0.28, -0.01]);
  for (const sx of [-1, 1]) b.add('f', new THREE.TorusGeometry(0.012, 0.003, 6, 12), [sx * 0.08, y0 + 0.22, -0.01], [0, Math.PI / 2, 0]);
  b.add('c', new THREE.TorusGeometry(0.035, 0.005, 6, 16), [0, y0 + 0.42, 0.25], [0.4, 0, 0], [1, 0.8, 1]);
  return { geo: b.build(), h: 0.55 };
};

/** Toy soldier: a = red tunic, b = black (busby, trousers, boots), c = skin face, d = white belts, e = gold, f = wood stand. */
const buildSoldier = (): Built => {
  const b = new GeoBuilder<ToySlot>();
  const y0 = -0.24;
  b.add('f', cyl(0.07, 0.075, 0.02, 20), [0, y0 + 0.01, 0]);
  for (const sx of [-1, 1]) {
    b.add('b', cyl(0.022, 0.022, 0.16, 12), [sx * 0.027, y0 + 0.1, 0]);
    b.add('b', sph(0.024, 10, 8), [sx * 0.027, y0 + 0.028, 0.01], [0, 0, 0], [1, 0.6, 1.3]);
  }
  b.add('a', cyl(0.05, 0.055, 0.13, 18), [0, y0 + 0.245, 0], [0, 0, 0], [1, 1, 0.85]);
  b.add('d', box(0.11, 0.016, 0.1), [0, y0 + 0.19, 0]);
  b.add('e', cyl(0.012, 0.012, 0.004, 10), [0, y0 + 0.19, 0.047], [Math.PI / 2, 0, 0]);
  b.add('d', box(0.012, 0.15, 0.005), [0, y0 + 0.25, 0.044], [0, 0, 0.55]);
  b.add('d', box(0.012, 0.15, 0.005), [0, y0 + 0.25, 0.044], [0, 0, -0.55]);
  for (let i = 0; i < 3; i++) b.add('e', sph(0.005, 8, 6), [0, y0 + 0.22 + i * 0.03, 0.047]);
  for (const sx of [-1, 1]) {
    b.add('e', sph(0.025, 12, 8), [sx * 0.06, y0 + 0.305, 0], [0, 0, 0], [1.1, 0.5, 1]);
    b.add('a', cyl(0.016, 0.015, 0.12, 10), [sx * 0.066, y0 + 0.24, 0]);
    b.add('c', sph(0.014, 10, 8), [sx * 0.066, y0 + 0.17, 0.004]);
  }
  // a rifle at his shoulder
  b.add('f', box(0.008, 0.2, 0.01), [0.08, y0 + 0.26, 0.02], [0, 0, -0.08]);
  b.add('e', box(0.005, 0.06, 0.005), [0.087, y0 + 0.37, 0.02], [0, 0, -0.08]);
  b.add('c', cyl(0.035, 0.034, 0.06, 20), [0, y0 + 0.345, 0], [0, -Math.PI / 2, 0]);
  b.add('b', cyl(0.042, 0.04, 0.11, 22), [0, y0 + 0.43, 0]);
  b.add('e', cyl(0.043, 0.043, 0.008, 22), [0, y0 + 0.38, 0]);
  b.add('e', box(0.01, 0.07, 0.006), [0, y0 + 0.35, 0.036], [0.15, 0, 0]);
  return { geo: b.build(), h: 0.48 };
};

const BUILD: Record<ToyKind, () => Built> = { teddy: buildTeddy, doll: buildDoll, horse: buildHorse, soldier: buildSoldier };
const cache = new Map<ToyKind, Built>();
export const built = (k: ToyKind) => {
  let v = cache.get(k);
  if (!v) {
    v = BUILD[k]();
    cache.set(k, v);
  }
  return v;
};

export const TOY_HEIGHT: Record<ToyKind, number> = { teddy: 0.46, doll: 0.6, horse: 0.55, soldier: 0.48 };

/** Fresh materials for one toy (so each can glow on its own). */
export const makeToyMats = (k: ToyKind): Record<ToySlot, THREE.MeshStandardMaterial> => {
  const m = (color: string, rough = 0.7, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: new THREE.Color('#9fc4ff'), emissiveIntensity: 0, ...extra });
  if (k === 'teddy')
    return { a: m('#ffffff', 0.95, { map: fur() }), b: m('#c9ab84', 0.95), c: m('#0c0908', 0.25), d: m('#7a1f1c', 0.6), e: m('#5d6b74', 0.4), f: m('#1a1210', 0.9) };
  if (k === 'doll')
    return { a: m('#b78a8e', 0.85), b: m('#efe4d8', 0.35), c: m('#5a3a22', 0.75), d: m('#3a2418', 0.5), e: m('#e9e3d6', 0.9), f: m('#ffffff', 0.35, { map: dollFace() }) };
  if (k === 'horse')
    return { a: m('#ffffff', 0.55, { map: dapple() }), b: m('#2a221d', 0.9), c: m('#7c1d1a', 0.5), d: m('#5b3a20', 0.65), e: m('#0b0908', 0.3), f: m('#b08a44', 0.35, { metalness: 0.6 }) };
  return { a: m('#9c1d1a', 0.55), b: m('#0f0d0c', 0.45), c: m('#ffffff', 0.5, { map: soldierFace() }), d: m('#e6e0d2', 0.6), e: m('#c9a24a', 0.3, { metalness: 0.7 }), f: m('#6b4a2a', 0.7) };
};

