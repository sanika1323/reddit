import * as THREE from 'three';

// Procedural canvas textures. Nothing is fetched at runtime, so every asset ships
// inside the bundle and works under Reddit's webview CSP.

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

const cache = new Map<string, THREE.Texture>();

const rand = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const make = (
  key: string,
  w: number,
  h: number,
  paint: Painter,
  opts: { srgb?: boolean; repeat?: boolean } = {}
): THREE.Texture => {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat !== false) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
};

const speckle = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  r: () => number,
  count: number,
  alpha: number,
  light: boolean
) => {
  for (let i = 0; i < count; i++) {
    const v = light ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${r() * alpha})`;
    const s = r() * 2.2 + 0.4;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
};

const grime = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  r: () => number,
  streaks: number
) => {
  // vertical rain-streak staining
  for (let i = 0; i < streaks; i++) {
    const x = r() * w;
    const len = h * (0.2 + r() * 0.8);
    const y = r() * h * 0.3;
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, `rgba(0,0,0,${0.18 + r() * 0.25})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 1 + r() * 4, len);
  }
};

/** Weathered ashlar stone blocks — 1 texture repeat = 2m x 2m */
export const stoneTexture = () =>
  make('stone', 512, 512, (ctx, w, h) => {
    const r = rand(7);
    ctx.fillStyle = '#4a4744';
    ctx.fillRect(0, 0, w, h);
    const rows = 8;
    const rh = h / rows;
    for (let y = 0; y < rows; y++) {
      const cols = 4;
      const cw = w / cols;
      const off = (y % 2) * cw * 0.5;
      for (let x = -1; x < cols + 1; x++) {
        const l = 58 + r() * 26;
        const t = r() * 8;
        ctx.fillStyle = `rgb(${l + t},${l + t * 0.6},${l - 4})`;
        ctx.fillRect(x * cw + off + 2, y * rh + 2, cw - 4, rh - 4);
      }
    }
    speckle(ctx, w, h, r, 9000, 0.25, false);
    speckle(ctx, w, h, r, 4000, 0.12, true);
    grime(ctx, w, h, r, 120);
    // moss in mortar near the bottom
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(40,60,30,${r() * 0.25})`;
      ctx.fillRect(r() * w, h - r() * r() * h * 0.5, 3, 2);
    }
  });

/** Slate shingles */
export const slateTexture = () =>
  make('slate', 512, 512, (ctx, w, h) => {
    const r = rand(11);
    ctx.fillStyle = '#16181d';
    ctx.fillRect(0, 0, w, h);
    const rows = 16;
    const rh = h / rows;
    for (let y = 0; y < rows; y++) {
      const cols = 10;
      const cw = w / cols;
      const off = (y % 2) * cw * 0.5;
      for (let x = -1; x <= cols; x++) {
        const l = 26 + r() * 22;
        ctx.fillStyle = `rgb(${l},${l + 2},${l + 8})`;
        ctx.beginPath();
        const x0 = x * cw + off + 1;
        const y0 = y * rh;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + cw - 2, y0);
        ctx.lineTo(x0 + cw - 2, y0 + rh * 0.75);
        ctx.quadraticCurveTo(x0 + cw / 2, y0 + rh * 1.05, x0, y0 + rh * 0.75);
        ctx.closePath();
        ctx.fill();
      }
    }
    speckle(ctx, w, h, r, 6000, 0.2, true);
    grime(ctx, w, h, r, 60);
  });

/** Wet cobblestones — colour map */
export const cobbleTexture = () =>
  make('cobble', 512, 512, (ctx, w, h) => {
    const r = rand(3);
    ctx.fillStyle = '#0d0d0e';
    ctx.fillRect(0, 0, w, h);
    const n = 9;
    const s = w / n;
    for (let y = 0; y < n * 1.6; y++) {
      for (let x = 0; x < n + 1; x++) {
        const cx = x * s + (y % 2) * s * 0.5 + (r() - 0.5) * 8;
        const cy = y * s * 0.62 + (r() - 0.5) * 6;
        const l = 30 + r() * 30;
        ctx.fillStyle = `rgb(${l},${l - 2},${l - 4})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, s * 0.44, s * 0.3, r() * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.05})`;
        ctx.beginPath();
        ctx.ellipse(cx - 4, cy - 4, s * 0.2, s * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    speckle(ctx, w, h, r, 5000, 0.3, false);
  });

/** Roughness map for the wet path: dark = mirror-wet puddles */
export const puddleTexture = () =>
  make(
    'puddle',
    256,
    256,
    (ctx, w, h) => {
      const r = rand(19);
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(0,0,0,0.95)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.6)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.translate(r() * w, r() * h);
        ctx.scale(10 + r() * 40, 6 + r() * 20);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    { srgb: false }
  );

export const grassTexture = () =>
  make('grass', 256, 256, (ctx, w, h) => {
    const r = rand(23);
    ctx.fillStyle = '#0f120d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) {
      const l = 14 + r() * 22;
      ctx.fillStyle = `rgba(${l + 6},${l + 10},${l},0.7)`;
      ctx.fillRect(r() * w, r() * h, 1, 2 + r() * 4);
    }
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = `rgba(${90 + r() * 60},${30 + r() * 30},10,${r() * 0.5})`;
      ctx.fillRect(r() * w, r() * h, 3, 2);
    }
  });

export const barkTexture = () =>
  make('bark', 128, 256, (ctx, w, h) => {
    const r = rand(29);
    ctx.fillStyle = '#17130f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const l = 20 + r() * 22;
      ctx.strokeStyle = `rgba(${l},${l - 3},${l - 6},0.8)`;
      ctx.lineWidth = 1 + r() * 3;
      const x = r() * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (r() - 0.5) * 20, h / 3, x + (r() - 0.5) * 20, (h * 2) / 3, x, h);
      ctx.stroke();
    }
  });

/** Worn plush fabric for the bear */
export const furTexture = () =>
  make('fur', 256, 256, (ctx, w, h) => {
    const r = rand(31);
    ctx.fillStyle = '#5a3c24';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      const l = r();
      ctx.fillStyle =
        l > 0.5
          ? `rgba(140,100,64,${r() * 0.35})`
          : `rgba(20,12,6,${r() * 0.4})`;
      ctx.fillRect(r() * w, r() * h, 1, 1 + r() * 3);
    }
    // dirt / damp patches
    for (let i = 0; i < 14; i++) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(10,8,5,0.45)');
      g.addColorStop(1, 'rgba(10,8,5,0)');
      ctx.save();
      ctx.translate(r() * w, r() * h);
      ctx.scale(10 + r() * 30, 10 + r() * 30);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

export const moonTexture = () =>
  make(
    'moon',
    512,
    256,
    (ctx, w, h) => {
      const r = rand(37);
      ctx.fillStyle = '#e8e6df';
      ctx.fillRect(0, 0, w, h);
      // maria
      for (let i = 0; i < 22; i++) {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(120,122,128,0.55)');
        g.addColorStop(1, 'rgba(120,122,128,0)');
        ctx.save();
        ctx.translate(w * (0.25 + r() * 0.5), h * (0.25 + r() * 0.5));
        ctx.scale(20 + r() * 60, 15 + r() * 40);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // craters
      for (let i = 0; i < 160; i++) {
        const x = r() * w;
        const y = r() * h;
        const s = 1 + r() * r() * 9;
        ctx.strokeStyle = `rgba(90,90,96,${0.2 + r() * 0.3})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.arc(x - s * 0.2, y - s * 0.2, s * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      speckle(ctx, w, h, r, 4000, 0.15, false);
    },
    { repeat: false }
  );

/** Bronze estate plaque with engraved lettering */
export const plaqueTexture = () =>
  make(
    'plaque',
    512,
    300,
    (ctx, w, h) => {
      const r = rand(41);
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#4b3720');
      g.addColorStop(0.5, '#6a4f2e');
      g.addColorStop(1, '#3a2a17');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // verdigris + wear
      for (let i = 0; i < 3000; i++) {
        ctx.fillStyle =
          r() > 0.7
            ? `rgba(60,90,70,${r() * 0.25})`
            : `rgba(0,0,0,${r() * 0.25})`;
        ctx.fillRect(r() * w, r() * h, 2, 2);
      }
      // ornate border
      ctx.strokeStyle = 'rgba(190,150,90,0.8)';
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.lineWidth = 2;
      ctx.strokeRect(32, 32, w - 64, h - 64);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 70px "Cinzel", "Times New Roman", serif';
      const text = (t: string, y: number) => {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillText(t, w / 2 + 3, y + 3);
        ctx.fillStyle = '#d2ad6e';
        ctx.fillText(t, w / 2, y);
      };
      text('BLACKWELL', h * 0.38);
      text('ESTATE', h * 0.66);
    },
    { repeat: false }
  );

/** Generic soft radial sprite (glows, moon halo) */
export const glowTexture = () =>
  make(
    'glow',
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { repeat: false }
  );

/** Leaf sprite (alpha) */
export const leafTexture = () =>
  make(
    'leaf',
    64,
    64,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(w / 2, 4);
      ctx.bezierCurveTo(w - 4, h * 0.3, w - 8, h * 0.75, w / 2, h - 4);
      ctx.bezierCurveTo(8, h * 0.75, 4, h * 0.3, w / 2, 4);
      ctx.fill();
    },
    { repeat: false }
  );

/** Warm interior seen through glass: lamp gradient, curtain edges, mullion shadow */
export const windowLitTexture = () =>
  make(
    'windowLit',
    128,
    256,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.62, 4, w * 0.5, h * 0.55, h * 0.6);
      g.addColorStop(0, '#fff1c4');
      g.addColorStop(0.35, '#ffb455');
      g.addColorStop(0.75, '#b8541a');
      g.addColorStop(1, '#3a1406');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // heavy drapes on both sides
      const drape = (x0: number, dir: number) => {
        const dg = ctx.createLinearGradient(x0, 0, x0 + dir * w * 0.3, 0);
        dg.addColorStop(0, 'rgba(25,6,2,0.95)');
        dg.addColorStop(1, 'rgba(25,6,2,0)');
        ctx.fillStyle = dg;
        ctx.fillRect(Math.min(x0, x0 + dir * w * 0.3), 0, w * 0.3, h);
      };
      drape(0, 1);
      drape(w, -1);
      // dark top
      const tg = ctx.createLinearGradient(0, 0, 0, h * 0.3);
      tg.addColorStop(0, 'rgba(20,5,0,0.85)');
      tg.addColorStop(1, 'rgba(20,5,0,0)');
      ctx.fillStyle = tg;
      ctx.fillRect(0, 0, w, h * 0.3);
    },
    { repeat: false }
  );

/** A gaunt figure silhouette for the "someone is watching" window event */
export const figureTexture = () =>
  make(
    'figure',
    128,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(4,2,2,1)';
      // head
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.3, w * 0.13, h * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
      // long hair / veil + shoulders
      ctx.beginPath();
      ctx.moveTo(w * 0.36, h * 0.3);
      ctx.bezierCurveTo(w * 0.3, h * 0.45, w * 0.14, h * 0.5, w * 0.1, h);
      ctx.lineTo(w * 0.9, h);
      ctx.bezierCurveTo(w * 0.86, h * 0.5, w * 0.7, h * 0.45, w * 0.64, h * 0.3);
      ctx.closePath();
      ctx.fill();
    },
    { repeat: false }
  );

/** Re-scale a BoxGeometry's UVs so textures tile in world units. */
export const worldUVBox = (
  geo: THREE.BufferGeometry,
  w: number,
  h: number,
  d: number,
  unit = 2
) => {
  const uv = geo.getAttribute('uv');
  if (!uv) return geo;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z; 4 verts each
  const dims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = dims[f] ?? [1, 1];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * su) / unit, (uv.getY(idx) * sv) / unit);
    }
  }
  uv.needsUpdate = true;
  return geo;
};
