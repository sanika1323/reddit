import * as THREE from 'three';

// Pieces of her: the sculpted face, and the canvas textures for her hair and gown.

const sstep = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const mix = (a: readonly number[], b: readonly number[], k: number) => [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k, a[2]! + (b[2]! - a[2]!) * k];
const angTo = (n: THREE.Vector3, d: THREE.Vector3) => Math.acos(Math.min(1, Math.max(-1, n.dot(d))));

/**
 * Her face, sculpted from a sphere: narrow jaw, deep eye sockets, a thin nose,
 * hollow cheeks, lips. Coloured per vertex. Two colourings are kept in
 * geometry.userData: `scary` (grey skin, black-ringed eyes, blood from the
 * mouth) and `calm` (warm skin, no blood) for when she is at peace.
 */
export const buildFace = (R: number) => {
  const g = new THREE.SphereGeometry(R, 84, 64);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  const eyes = [-1, 1].map((sx) => new THREE.Vector3(sx * 0.36, 0.11, 0.93).normalize());
  const bags = [-1, 1].map((sx) => new THREE.Vector3(sx * 0.36, 0.0, 0.93).normalize());
  const brows = [-1, 1].map((sx) => new THREE.Vector3(sx * 0.34, 0.3, 0.89).normalize());
  const hollows = [-1, 1].map((sx) => new THREE.Vector3(sx * 0.62, -0.25, 0.74).normalize());
  const bones = [-1, 1].map((sx) => new THREE.Vector3(sx * 0.62, 0.0, 0.78).normalize());
  const scary: number[] = [];
  const calm: number[] = [];
  for (let i = 0; i < p.count; i++) {
    n.set(p.getX(i), p.getY(i), p.getZ(i)).divideScalar(R);
    let X = n.x * R * 0.86;
    const Y = n.y * R * 1.08;
    let Z = n.z * R * 0.95;
    // a narrow, pointed jaw
    if (n.y < -0.1) {
      const t = (-n.y - 0.1) / 0.9;
      X *= 1 - 0.32 * Math.pow(t, 1.2);
      Z *= 1 - 0.1 * t * (n.z < 0 ? 1.6 : 1);
    }
    if (n.y < -0.55 && n.z > 0.3) Z += 0.006 * sstep((-n.y - 0.55) / 0.3) * n.z;
    let d = 0;
    let sock = 0;
    for (const e of eyes) {
      const a = angTo(n, e);
      if (a < 0.3) d -= 0.0135 * Math.pow(1 - (a / 0.3) ** 2, 2);
      sock = Math.max(sock, 1 - sstep(a / 0.5));
    }
    for (const e of bags) sock = Math.max(sock, (1 - sstep(angTo(n, e) / 0.4)) * 0.85);
    for (const e of brows) {
      const a = angTo(n, e);
      if (a < 0.22) d += 0.003 * (1 - a / 0.22);
    }
    for (const e of hollows) {
      const a = angTo(n, e);
      if (a < 0.32) d -= 0.0045 * (1 - a / 0.32);
    }
    for (const e of bones) {
      const a = angTo(n, e);
      if (a < 0.2) d += 0.0028 * (1 - a / 0.2);
    }
    // the nose: a thin ridge from between the eyes to a small tip
    if (n.z > 0.6 && n.y < 0.08 && n.y > -0.32) {
      const k = sstep((0.06 - n.y) / 0.26);
      const fall = n.y < -0.22 ? 1 - sstep((-0.22 - n.y) / 0.09) : 1;
      const sig = 0.03 + 0.04 * k;
      d += (0.002 + 0.011 * k) * fall * Math.exp(-(n.x * n.x) / (2 * sig * sig));
    }
    // lips and the line of the mouth
    let lip = 0;
    if (n.z > 0.7 && Math.abs(n.x) < 0.24) {
      const w = 1 - Math.abs(n.x) / 0.24;
      lip = Math.exp(-(((n.y + 0.45) / 0.07) ** 2)) * w;
      d += 0.0028 * lip;
      d -= 0.0035 * Math.exp(-(((n.y + 0.46) / 0.014) ** 2)) * w;
    }
    p.setXYZ(i, X + n.x * d, Y + n.y * d, Z + n.z * d);

    // --- colour ---
    const noise = 0.03 * Math.sin(n.x * 40 + n.y * 13) * Math.sin(n.y * 31 + n.z * 7);
    let s = [0.56 + noise, 0.545 + noise, 0.54 + noise];
    let c = [0.66 + noise, 0.56 + noise, 0.5 + noise];
    // greyish hollows under the cheekbones
    for (const e of hollows) s = mix(s, [0.6, 0.6, 0.64], (1 - sstep(angTo(n, e) / 0.34)) * 0.45);
    // black-ringed, sunken eyes (soft shadow when calm)
    s = mix(s, [0.05, 0.03, 0.035], Math.pow(sock, 0.6));
    c = mix(c, [0.46, 0.36, 0.34], sock * 0.5);
    // lips
    s = mix(s, [0.34, 0.04, 0.05], lip * 0.9);
    c = mix(c, [0.62, 0.34, 0.32], lip * 0.8);
    // blood from the corners of the mouth, down to the chin
    if (n.z > 0.35 && n.y < -0.44 && n.y > -0.92) {
      for (const sx of [-1, 1]) {
        const x0 = sx * (0.12 + 0.02 * Math.sin(n.y * 30)) - sx * (-0.44 - n.y) * 0.05;
        const wv = 0.03 + 0.02 * (-0.44 - n.y);
        const k = Math.exp(-(((n.x - x0) / wv) ** 2)) * (1 - sstep((-n.y - 0.8) / 0.12));
        s = mix(s, [0.38, 0.015, 0.02], k * 0.95);
      }
      // the centre drip
      const k2 = Math.exp(-((n.x / 0.025) ** 2)) * (1 - sstep((-n.y - 0.66) / 0.08)) * sstep((-n.y - 0.46) / 0.04);
      s = mix(s, [0.32, 0.01, 0.02], k2 * 0.85);
    }
    // a blush when calm
    for (const e of bones) c = mix(c, [0.78, 0.5, 0.48], (1 - sstep(angTo(n, e) / 0.3)) * 0.35);
    scary.push(s[0]!, s[1]!, s[2]!);
    calm.push(c[0]!, c[1]!, c[2]!);
  }
  g.computeVertexNormals();
  const sc = new THREE.Float32BufferAttribute(scary, 3);
  const ca = new THREE.Float32BufferAttribute(calm, 3);
  g.setAttribute('color', sc);
  g.userData = { scary: sc, calm: ca };
  return g;
};

let hairTex: THREE.Texture | null = null;
/** Straight black hair: dark base, fine streaks, a faint sheen. */
export const hairTexture = () => {
  if (hairTex) return hairTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#0b0908';
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256;
      const w = 0.5 + Math.random() * 1.2;
      const l = Math.random() < 0.5 ? 'rgba(48,42,38,' : 'rgba(4,3,3,';
      g.strokeStyle = `${l}${0.3 + Math.random() * 0.5})`;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + Math.random() * 6 - 3, 170, x + Math.random() * 8 - 4, 340, x + Math.random() * 10 - 5, 512);
      g.stroke();
    }
    const sheen = g.createLinearGradient(0, 0, 0, 512);
    sheen.addColorStop(0, 'rgba(90,84,80,0)');
    sheen.addColorStop(0.18, 'rgba(90,84,80,0.16)');
    sheen.addColorStop(0.32, 'rgba(90,84,80,0)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, 256, 512);
  }
  hairTex = new THREE.CanvasTexture(c);
  hairTex.colorSpace = THREE.SRGBColorSpace;
  hairTex.wrapS = THREE.RepeatWrapping;
  hairTex.wrapT = THREE.ClampToEdgeWrapping;
  return hairTex;
};

let endsTex: THREE.Texture | null = null;
/** Alpha: solid hair with ragged, uneven strand ends at the bottom (v = 0). */
export const hairEnds = () => {
  if (endsTex) return endsTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#000';
    for (let x = 0; x < 512; x += 2) {
      const tip = 256 - (4 + Math.abs(Math.sin(x * 0.05) * 14 + Math.sin(x * 0.013) * 10 + Math.random() * 12));
      g.fillRect(x, tip, 2, 256 - tip);
    }
  }
  endsTex = new THREE.CanvasTexture(c);
  endsTex.wrapS = THREE.RepeatWrapping;
  return endsTex;
};

let gownTex: THREE.Texture | null = null;
/** Her white nightgown: off-white cotton, grime towards the hem, old stains. */
export const gownTexture = () => {
  if (gownTex) return gownTex;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#e4e1d9';
    g.fillRect(0, 0, 512, 512);
    // weave
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '150,145,135'},0.08)`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 1, 3);
    }
    // the hem is at the top of the canvas (v = 1): dirt and damp
    const hem = g.createLinearGradient(0, 0, 0, 200);
    hem.addColorStop(0, 'rgba(70,58,46,0.55)');
    hem.addColorStop(1, 'rgba(70,58,46,0)');
    g.fillStyle = hem;
    g.fillRect(0, 0, 512, 200);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = `rgba(${90 + Math.random() * 40},${70 + Math.random() * 30},${50},${0.1 + Math.random() * 0.15})`;
      g.beginPath();
      g.ellipse(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 30, 5 + Math.random() * 20, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  gownTex = new THREE.CanvasTexture(c);
  gownTex.colorSpace = THREE.SRGBColorSpace;
  return gownTex;
};

let crackTex: THREE.Texture | null = null;
/**
 * Porcelain skin: cold, bloodless white with fine dark cracks, like the
 * reference portrait of her (the cracks branch and thin out as they go).
 */
export const crackedSkinTexture = () => {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#e4e6e8';
    g.fillRect(0, 0, 512, 512);
    // faint blotches: grey-blue bruising under the surface
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(150,160,175,${0.04 + Math.random() * 0.06})`;
      g.beginPath();
      g.arc(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 40, 0, Math.PI * 2);
      g.fill();
    }
    const crack = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      g.strokeStyle = `rgba(40,36,38,${0.35 + w * 0.25})`;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < len; i++) {
        a += (Math.random() - 0.5) * 0.9;
        x += Math.cos(a) * 6;
        y += Math.sin(a) * 6;
        g.lineTo(x, y);
        if (depth > 0 && Math.random() < 0.12) crack(x, y, a + (Math.random() < 0.5 ? 0.9 : -0.9), Math.floor(len / 2), w * 0.6, depth - 1);
      }
      g.stroke();
    };
    for (let i = 0; i < 9; i++) crack(Math.random() * 512, Math.random() * 512, Math.random() * Math.PI * 2, 10 + Math.floor(Math.random() * 14), 1.6, 2);
  }
  crackTex = new THREE.CanvasTexture(c);
  crackTex.colorSpace = THREE.SRGBColorSpace;
  return crackTex;
};
