import * as THREE from 'three';

// Procedural textures for the mansion interior. Everything is painted on canvas
// at runtime — no image downloads, nothing for Reddit's CSP to block.

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void;

const cache = new Map<string, THREE.CanvasTexture>();

const rng = (seed: number) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
};

const make = (
  key: string,
  w: number,
  h: number,
  paint: Painter,
  opts: { srgb?: boolean; repeat?: [number, number]; seed?: number } = {}
): THREE.CanvasTexture => {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d canvas unavailable');
  paint(ctx, w, h, rng(opts.seed ?? key.length * 977 + w));
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
};

/** A repeat-adjusted clone sharing the same image. */
export const tiled = (tex: THREE.Texture, rx: number, ry: number) => {
  const t = tex.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
};

// ───────────────────────── helpers ─────────────────────────

const blot = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, a: number) => {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color.replace('A', String(a)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const grain = (ctx: CanvasRenderingContext2D, w: number, h: number, r: () => number, n: number, a: number) => {
  for (let i = 0; i < n; i++) {
    const v = r() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${r() * a})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5);
  }
};

const streaks = (ctx: CanvasRenderingContext2D, w: number, h: number, r: () => number, n: number, a: number) => {
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h * 0.4;
    const len = h * (0.2 + r() * 0.7);
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, `rgba(10,8,5,${a * (0.5 + r() * 0.5)})`);
    g.addColorStop(1, 'rgba(10,8,5,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + r() * 6, len);
  }
};

/** One ornate damask motif (acanthus leaves, tendrils, a central jewel) centred at (cx, cy). */
const damask = (ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, fill: string, line: string) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.strokeStyle = line;
  ctx.lineCap = 'round';
  for (const m of [1, -1]) {
    ctx.save();
    ctx.scale(m, 1);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.35, -s * 0.85, s * 0.6, -s * 0.55, s * 0.42, -s * 0.25);
    ctx.bezierCurveTo(s * 0.3, -s * 0.05, s * 0.55, s * 0.05, s * 0.62, s * 0.28);
    ctx.bezierCurveTo(s * 0.66, s * 0.55, s * 0.35, s * 0.78, s * 0.12, s * 0.7);
    ctx.bezierCurveTo(s * 0.2, s * 0.88, s * 0.08, s * 0.98, 0, s);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.62);
    ctx.bezierCurveTo(s * 0.22, -s * 0.45, s * 0.26, -s * 0.12, s * 0.1, 0.02 * s);
    ctx.moveTo(s * 0.1, s * 0.1);
    ctx.bezierCurveTo(s * 0.35, s * 0.15, s * 0.45, s * 0.4, s * 0.2, s * 0.55);
    ctx.stroke();
    // tendrils curling out of the leaf
    ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath();
    ctx.moveTo(s * 0.42, -s * 0.25);
    ctx.quadraticCurveTo(s * 0.85, -s * 0.35, s * 0.82, -s * 0.72);
    ctx.moveTo(s * 0.6, s * 0.45);
    ctx.quadraticCurveTo(s * 0.95, s * 0.6, s * 0.85, s * 0.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.8, -s * 0.76, s * 0.05, 0, Math.PI * 2);
    ctx.arc(s * 0.84, s * 0.98, s * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.08, s * 0.08, s * 0.17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
};

const wallpaper = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  r: () => number,
  base: string,
  motif: string,
  line: string,
  peel: { plaster: string; count: number },
  stainA: number
) => {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  // faint woven stripes
  for (let x = 0; x < w; x += 4) {
    ctx.fillStyle = `rgba(255,255,255,${0.012 + (x % 16 === 0 ? 0.02 : 0)})`;
    ctx.fillRect(x, 0, 1, h);
  }
  const s = w * 0.17;
  for (let row = -1; row <= 3; row++) {
    for (let col = -1; col <= 2; col++) {
      const x = col * (w / 2) + (row % 2 ? w / 4 : 0) + w / 4;
      const y = row * (h / 2) + h / 4;
      // embossed: shadow, then motif
      damask(ctx, x + 1.5, y + 1.5, s, 'rgba(0,0,0,0.18)', 'rgba(0,0,0,0.18)');
      damask(ctx, x, y, s, motif, line);
    }
  }
  grain(ctx, w, h, r, 9000, 0.1);
  streaks(ctx, w, h, r, 46, stainA);
  for (let i = 0; i < 12; i++) blot(ctx, r() * w, r() * h, 30 + r() * 90, 30 + r() * 120, 'rgba(12,9,6,A)', stainA * 0.8);
  // small torn patches where the paper has come away
  for (let i = 0; i < peel.count; i++) {
    const x = r() * w;
    const y = r() * h;
    const size = 10 + r() * 26;
    const pts = 11;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * Math.PI);
    ctx.beginPath();
    for (let k = 0; k < pts; k++) {
      const a = (k / pts) * Math.PI * 2;
      const rr = size * (0.45 + r() * 0.6) * (k % 2 ? 1 : 0.7);
      if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 1.4);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 1.4);
    }
    ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = peel.plaster;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.clip();
    grain(ctx, size * 2, size * 3, r, 120, 0.3);
    ctx.restore();
  }
};

// ───────────────────────── surfaces ─────────────────────────

/** Passage: very dark ornamental paper above the panelling (ref: corridor). */
export const darkOrnatePaper = () =>
  make('darkPaper', 512, 512, (ctx, w, h, r) =>
    wallpaper(ctx, w, h, r, '#1b1411', 'rgba(110,80,48,0.3)', 'rgba(140,104,66,0.22)', { plaster: '#2a221d', count: 0 }, 0.2)
  );

/** Wood grain: vertical boards / panelling. */
export const woodTexture = (tone: 'dark' | 'warm' | 'black' = 'dark') =>
  make(`wood-${tone}`, 256, 512, (ctx, w, h, r) => {
    const base = tone === 'warm' ? [92, 58, 34] : tone === 'black' ? [26, 19, 15] : [52, 34, 22];
    ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      const x = r() * w;
      const l = (r() - 0.5) * 34;
      ctx.strokeStyle = `rgba(${(base[0] ?? 0) + l},${(base[1] ?? 0) + l * 0.7},${(base[2] ?? 0) + l * 0.5},0.55)`;
      ctx.lineWidth = 0.6 + r() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      let cx = x;
      for (let y = 0; y <= h; y += 32) {
        cx += (r() - 0.5) * 3;
        ctx.lineTo(cx, y);
      }
      ctx.stroke();
    }
    // knots
    for (let i = 0; i < 3; i++) {
      const x = r() * w;
      const y = r() * h;
      for (let k = 6; k > 0; k--) {
        ctx.strokeStyle = `rgba(20,10,4,${0.12 * k})`;
        ctx.beginPath();
        ctx.ellipse(x, y, k * 2.2, k * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    grain(ctx, w, h, r, 2500, 0.1);
  });

/** Worn floorboards with grime between planks and a layer of dust. */
export const floorboards = (dust: number) =>
  make(`floor-${dust}`, 512, 512, (ctx, w, h, r) => {
    const planks = 6;
    const pw = w / planks;
    for (let p = 0; p < planks; p++) {
      let y = -r() * 200;
      while (y < h) {
        const len = 180 + r() * 260;
        const l = 38 + r() * 22;
        ctx.fillStyle = `rgb(${l + 6},${l * 0.68},${l * 0.45})`;
        ctx.fillRect(p * pw, y, pw, len);
        for (let k = 0; k < 18; k++) {
          ctx.strokeStyle = `rgba(${15 + r() * 20},${8 + r() * 10},4,0.4)`;
          ctx.lineWidth = 0.5 + r() * 1.5;
          const gx = p * pw + r() * pw;
          ctx.beginPath();
          ctx.moveTo(gx, y);
          ctx.lineTo(gx + (r() - 0.5) * 4, y + len);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(p * pw, y, pw, 2);
        y += len;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(p * pw, 0, 2, h);
      // worn, polished centre line
      const g = ctx.createLinearGradient(p * pw, 0, p * pw + pw, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.25)');
      g.addColorStop(0.5, 'rgba(255,220,180,0.04)');
      g.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = g;
      ctx.fillRect(p * pw, 0, pw, h);
    }
    // dust: pale soft drifts
    for (let i = 0; i < 40 * dust; i++)
      blot(ctx, r() * w, r() * h, 20 + r() * 80, 15 + r() * 60, 'rgba(150,145,130,A)', 0.08 + r() * 0.12);
    grain(ctx, w, h, r, 6000, 0.12);
  });

/** Ornate runner carpet (corridor): oxblood field, dark medallions, gold border. */
export const runnerCarpet = () =>
  make('runner', 256, 1024, (ctx, w, h, r) => {
    ctx.fillStyle = '#1d0d0b';
    ctx.fillRect(0, 0, w, h);
    // borders
    const band = (x: number, bw: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, 0, bw, h);
      ctx.fillRect(w - x - bw, 0, bw, h);
    };
    band(0, 10, '#0c0605');
    band(10, 6, '#7a5a2c');
    band(16, 26, '#2a120e');
    band(42, 4, '#7a5a2c');
    // border motifs
    ctx.fillStyle = '#6e4b22';
    for (let y = 0; y < h; y += 26) {
      for (const x of [29, w - 29]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 8, y + 13);
        ctx.lineTo(x, y + 26);
        ctx.lineTo(x - 8, y + 13);
        ctx.closePath();
        ctx.fill();
      }
    }
    // field medallions
    for (let y = 64; y < h; y += 128) {
      ctx.save();
      ctx.translate(w / 2, y);
      ctx.fillStyle = '#3a1712';
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.lineTo(58, 0);
      ctx.lineTo(0, 56);
      ctx.lineTo(-58, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a6a34';
      ctx.lineWidth = 2;
      ctx.stroke();
      damask(ctx, 0, 0, 26, '#6b4a22', 'rgba(140,105,55,0.8)');
      ctx.restore();
      for (const sx of [-1, 1]) damask(ctx, w / 2 + sx * 52, y + 64, 12, '#4b221a', 'rgba(110,60,40,0.8)');
    }
    // wear down the middle of the runner
    for (let i = 0; i < 30; i++) blot(ctx, w / 2 + (r() - 0.5) * 80, r() * h, 25 + r() * 30, 40 + r() * 70, 'rgba(120,100,85,A)', 0.08);
    grain(ctx, w, h, r, 12000, 0.18);
  });

/** Tufted upholstery: diamond-buttoned velvet. */
export const tufted = (key: string, color: [number, number, number]) =>
  make(`tuft-${key}`, 256, 256, (ctx, w, h, r) => {
    const [cr, cg, cb] = color;
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    ctx.fillRect(0, 0, w, h);
    const step = w / 4;
    for (let row = 0; row <= 4; row++) {
      for (let col = 0; col <= 4; col++) {
        const x = col * step + (row % 2 ? step / 2 : 0);
        const y = row * step;
        // puffed cushion between buttons
        const g = ctx.createRadialGradient(x + step / 2, y + step / 2, 2, x + step / 2, y + step / 2, step * 0.62);
        g.addColorStop(0, 'rgba(255,255,255,0.07)');
        g.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, step, step);
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1.2;
        for (const [dx, dy] of [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ] as const) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (dx * step) / 3, y + (dy * step) / 3);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    grain(ctx, w, h, r, 4000, 0.15);
    for (let i = 0; i < 6; i++) blot(ctx, r() * w, r() * h, 20 + r() * 40, 20 + r() * 40, 'rgba(170,160,140,A)', 0.12);
  });

/** Plain velvet with soft vertical sheen (drapes). */
export const velvet = (key: string, color: [number, number, number]) =>
  make(`velvet-${key}`, 256, 256, (ctx, w, h, r) => {
    const [cr, cg, cb] = color;
    const g = ctx.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 8; i++) {
      const k = i % 2 ? 0.55 : 1.15;
      g.addColorStop(i / 8, `rgb(${cr * k},${cg * k},${cb * k})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, r, 3000, 0.12);
    streaks(ctx, w, h, r, 10, 0.25);
  });

export const marble = () =>
  make('marble', 256, 256, (ctx, w, h, r) => {
    ctx.fillStyle = '#2b302f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(${120 + r() * 60},${130 + r() * 50},${120 + r() * 40},${0.12 + r() * 0.2})`;
      ctx.lineWidth = 0.5 + r() * 2;
      ctx.beginPath();
      let x = r() * w;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < h) {
        x += (r() - 0.5) * 40;
        y += 10 + r() * 20;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    grain(ctx, w, h, r, 3000, 0.15);
  });

/** Antique lace: cream cotton, floral eyelets, foxing stains. */
export const lace = (key: string, base: string) =>
  make(`lace-${key}`, 256, 256, (ctx, w, h, r) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,250,235,0.35)';
    ctx.lineWidth = 1;
    for (let y = 8; y < h; y += 22) {
      for (let x = (y / 22) % 2 ? 11 : 0; x < w; x += 22) {
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          ctx.moveTo(x, y);
          ctx.ellipse(x + Math.cos(a) * 3.5, y + Math.sin(a) * 3.5, 3, 1.6, a, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
    }
    for (let i = 0; i < 40; i++) blot(ctx, r() * w, r() * h, 3 + r() * 16, 3 + r() * 16, 'rgba(110,80,40,A)', 0.25 + r() * 0.3);
    grain(ctx, w, h, r, 3000, 0.12);
  });

/** Flame sprite (alpha). */
export const flameTexture = () =>
  make(
    'flame',
    64,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w / 2, h * 0.68, 1, w / 2, h * 0.6, h * 0.42);
      g.addColorStop(0, 'rgba(255,255,235,1)');
      g.addColorStop(0.25, 'rgba(255,210,120,0.95)');
      g.addColorStop(0.6, 'rgba(255,120,30,0.5)');
      g.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.05);
      ctx.bezierCurveTo(w * 0.85, h * 0.45, w * 0.8, h * 0.85, w / 2, h * 0.92);
      ctx.bezierCurveTo(w * 0.2, h * 0.85, w * 0.15, h * 0.45, w / 2, h * 0.05);
      ctx.fill();
    },
    { srgb: true }
  );

/** Soft round glow (sprites, light halos). */
export const glowTexture = () =>
  make('iglow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

/** Corner cobweb (alpha): radial threads + sagging spiral. Corner at (0,0). */
export const cobwebTexture = () =>
  make(
    'cobweb',
    256,
    256,
    (ctx, w, h, r) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(235,235,230,0.55)';
      const rays = 9;
      const angles: number[] = [];
      for (let i = 0; i <= rays; i++) angles.push((i / rays) * (Math.PI / 2) + (r() - 0.5) * 0.08);
      ctx.lineWidth = 1.1;
      for (const a of angles) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * w * 1.2, Math.sin(a) * h * 1.2);
        ctx.stroke();
      }
      ctx.lineWidth = 0.8;
      for (let ring = 14; ring < w * 1.1; ring += 11 + r() * 6) {
        ctx.beginPath();
        angles.forEach((a, i) => {
          const rr = ring * (0.96 + r() * 0.08);
          const x = Math.cos(a) * rr;
          const y = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else {
            const pa = angles[i - 1] ?? a;
            const mx = Math.cos((a + pa) / 2) * rr * 0.9;
            const my = Math.sin((a + pa) / 2) * rr * 0.9;
            ctx.quadraticCurveTo(mx, my, x, y);
          }
        });
        ctx.stroke();
      }
      // dusty clumps
      for (let i = 0; i < 18; i++) blot(ctx, r() * w * 0.7, r() * h * 0.7, 4 + r() * 12, 3 + r() * 8, 'rgba(230,230,225,A)', 0.25);
    },
    { srgb: true }
  );

/** Draped sheet-web (alpha) for furniture and chandeliers. */
export const webSheet = () =>
  make(
    'websheet',
    256,
    256,
    (ctx, w, h, r) => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        ctx.strokeStyle = `rgba(230,230,225,${0.12 + r() * 0.3})`;
        ctx.lineWidth = 0.6 + r() * 0.8;
        const x0 = r() * w;
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.quadraticCurveTo(x0 + (r() - 0.5) * 80, h * (0.4 + r() * 0.5), x0 + (r() - 0.5) * 120, h);
        ctx.stroke();
      }
      for (let i = 0; i < 30; i++) blot(ctx, r() * w, r() * h, 10 + r() * 30, 6 + r() * 16, 'rgba(230,230,225,A)', 0.18);
      // fade to nothing at the edges
      const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.55);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    },
    { srgb: true }
  );

/** The haunted family photograph: a family on a staircase, and a veiled figure that shouldn't be there. */
export const familyPhoto = () =>
  make(
    'familyphoto',
    384,
    512,
    (ctx, w, h, r) => {
      // sepia-grey wash
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#9c9a94');
      bg.addColorStop(0.5, '#6e6c67');
      bg.addColorStop(1, '#3d3b37');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // staircase rising up-right
      for (let i = 0; i < 16; i++) {
        const y = h - i * 26;
        const x0 = i * 9;
        ctx.fillStyle = `rgba(${200 - i * 5},${198 - i * 5},${190 - i * 5},0.9)`;
        ctx.fillRect(x0, y - 8, w - x0 * 0.4, 8);
        ctx.fillStyle = 'rgba(40,40,38,0.6)';
        ctx.fillRect(x0, y, w - x0 * 0.4, 18);
      }
      // banister
      ctx.strokeStyle = 'rgba(30,30,28,0.9)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(w * 0.62, h * 0.95);
      ctx.lineTo(w * 1.02, h * 0.05);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const t = i / 14;
        const x = w * 0.62 + t * w * 0.4;
        const y = h * 0.95 - t * h * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 60);
        ctx.stroke();
      }
      // family: father, mother behind, two children in front
      const figure = (x: number, y: number, s: number, dress: boolean, face: string) => {
        ctx.fillStyle = '#1b1a18';
        ctx.beginPath();
        if (dress) {
          ctx.moveTo(x - s * 0.18, y - s * 0.75);
          ctx.lineTo(x + s * 0.18, y - s * 0.75);
          ctx.lineTo(x + s * 0.36, y);
          ctx.lineTo(x - s * 0.36, y);
        } else {
          ctx.moveTo(x - s * 0.22, y - s * 0.78);
          ctx.lineTo(x + s * 0.22, y - s * 0.78);
          ctx.lineTo(x + s * 0.2, y);
          ctx.lineTo(x - s * 0.2, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = face;
        ctx.beginPath();
        ctx.ellipse(x, y - s * 0.88, s * 0.1, s * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        // eyes are just dark smudges
        ctx.fillStyle = 'rgba(20,20,20,0.8)';
        ctx.fillRect(x - s * 0.05, y - s * 0.9, s * 0.03, s * 0.02);
        ctx.fillRect(x + s * 0.02, y - s * 0.9, s * 0.03, s * 0.02);
      };
      ctx.filter = 'blur(1.6px)';
      figure(w * 0.36, h * 0.62, 170, false, '#bdb9b1');
      figure(w * 0.55, h * 0.58, 150, true, '#b3b0a8');
      figure(w * 0.38, h * 0.92, 110, true, '#c4c1b9');
      ctx.filter = 'none';
      // the veiled one: blurred, translucent, standing where nobody stood
      ctx.save();
      ctx.filter = 'blur(5px)';
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#e8e6e0';
      ctx.beginPath();
      ctx.ellipse(w * 0.6, h * 0.66, 18, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.53, h * 0.68);
      ctx.bezierCurveTo(w * 0.45, h * 0.85, w * 0.48, h * 0.95, w * 0.42, h * 1.0);
      ctx.lineTo(w * 0.82, h);
      ctx.bezierCurveTo(w * 0.74, h * 0.9, w * 0.72, h * 0.8, w * 0.66, h * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.filter = 'none';
      // age: vignette, scratches, silvering
      const v = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.8);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,0.75)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(230,230,220,0.35)';
      for (let i = 0; i < 25; i++) {
        ctx.lineWidth = 0.5 + r();
        const x = r() * w;
        ctx.beginPath();
        ctx.moveTo(x, r() * h);
        ctx.lineTo(x + (r() - 0.5) * 30, r() * h);
        ctx.stroke();
      }
      grain(ctx, w, h, r, 14000, 0.22);
    },
    { seed: 99 }
  );

/** Dark oil painting: a moonlit moor (for the passage). */
export const oilPainting = (seed: number) =>
  make(
    `oil-${seed}`,
    256,
    320,
    (ctx, w, h, r) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0f1418');
      sky.addColorStop(0.55, '#3a3a2c');
      sky.addColorStop(1, '#120d08');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      blot(ctx, w * (0.3 + r() * 0.4), h * 0.25, 30, 30, 'rgba(230,220,180,A)', 0.4);
      ctx.fillStyle = '#0b0806';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.7);
      for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h * (0.62 + r() * 0.1));
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fill();
      // a lone dead tree, or a distant house
      ctx.strokeStyle = '#070504';
      ctx.lineWidth = 4;
      const tx = w * (0.2 + r() * 0.6);
      ctx.beginPath();
      ctx.moveTo(tx, h * 0.68);
      ctx.lineTo(tx + 6, h * 0.38);
      ctx.lineTo(tx - 18, h * 0.28);
      ctx.moveTo(tx + 6, h * 0.45);
      ctx.lineTo(tx + 30, h * 0.33);
      ctx.stroke();
      // craquelure + varnish
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 120; i++) {
        const x = r() * w;
        const y = r() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (r() - 0.5) * 18, y + (r() - 0.5) * 18);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(90,60,10,0.18)';
      ctx.fillRect(0, 0, w, h);
      grain(ctx, w, h, r, 5000, 0.15);
    },
    { seed }
  );

/** Moonlit sky seen through window glass. */
export const nightGlass = () =>
  make('nightglass', 128, 256, (ctx, w, h, r) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5d7aa6');
    g.addColorStop(0.6, '#2b3c5c');
    g.addColorStop(1, '#141d2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // grime and rain streaks on the glass
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = `rgba(200,215,240,${0.05 + r() * 0.12})`;
      ctx.lineWidth = 1;
      const x = r() * w;
      const y = r() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 3, y + 10 + r() * 30);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) blot(ctx, r() * w, r() * h, 10 + r() * 30, 10 + r() * 30, 'rgba(10,12,16,A)', 0.35);
  });

/** Light-shaft gradient: bright at the source (top), fading along its length. */
export const shaftTexture = () =>
  make('shaft', 64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const s = ctx.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,1)');
    s.addColorStop(0.25, 'rgba(0,0,0,0)');
    s.addColorStop(0.75, 'rgba(0,0,0,0)');
    s.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });

/** Lampshade fabric: aged linen with visible weave. */
export const shadeTexture = () =>
  make('shade', 128, 128, (ctx, w, h, r) => {
    ctx.fillStyle = '#e9d9bc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,90,60,0.15)';
    for (let i = 0; i < w; i += 3) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) blot(ctx, r() * w, r() * h, 6 + r() * 18, 6 + r() * 18, 'rgba(120,80,40,A)', 0.2);
  });

/** Moonlight pooled on the floor through a 2×3-pane window. */
export const windowPatch = () =>
  make('windowpatch', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.filter = 'blur(6px)';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const cols = 2;
    const rows = 3;
    const pad = 22;
    const gap = 12;
    const cw = (w - pad * 2 - gap * (cols - 1)) / cols;
    const ch = (h - pad * 2 - gap * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) ctx.fillRect(pad + c * (cw + gap), pad + r * (ch + gap), cw, ch);
    ctx.filter = 'none';
  });

/** Faded oriental rug, moth-eaten and grey with dust. */
export const rugTexture = () =>
  make('rug', 512, 512, (ctx, w, h, r) => {
    ctx.fillStyle = '#3a1814';
    ctx.fillRect(0, 0, w, h);
    const band = (inset: number, bw: number, c: string) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = bw;
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    };
    band(14, 22, '#1a2a2c');
    band(36, 6, '#8a6a3a');
    band(52, 20, '#2b1210');
    band(66, 4, '#7a5a32');
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = '#1d2c2e';
    ctx.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const rr = k % 2 ? 120 : 150;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.75);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    damask(ctx, w / 2, h / 2, 52, 'rgba(110,78,42,0.75)', 'rgba(170,130,72,0.6)');
    for (const [x, y] of [
      [130, 130],
      [w - 130, 130],
      [130, h - 130],
      [w - 130, h - 130],
    ] as const)
      damask(ctx, x, y, 34, '#4b2a1c', 'rgba(120,80,50,0.6)');
    // fade, dust, worn holes
    for (let i = 0; i < 30; i++) blot(ctx, r() * w, r() * h, 30 + r() * 80, 30 + r() * 80, 'rgba(140,130,115,A)', 0.12 + r() * 0.1);
    for (let i = 0; i < 5; i++) blot(ctx, r() * w, r() * h, 6 + r() * 14, 5 + r() * 10, 'rgba(10,8,6,A)', 0.9);
    grain(ctx, w, h, r, 16000, 0.2);
  });

// ───────────────────────── decayed plaster (ref: portrait wall) ─────────────────────────

/** Tileable value-noise fbm on a `period`-sized lattice (wraps seamlessly). */
const fbmField = (w: number, h: number, period: number, octaves: number, seed: number) => {
  const r = rng(seed);
  const lat = (p: number) => Array.from({ length: p * p }, () => r());
  const out = new Float32Array(w * h);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const p = period << o;
    const g = lat(p);
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * p;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * p;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const i00 = g[(y0 % p) * p + (x0 % p)] ?? 0;
        const i10 = g[(y0 % p) * p + ((x0 + 1) % p)] ?? 0;
        const i01 = g[((y0 + 1) % p) * p + (x0 % p)] ?? 0;
        const i11 = g[((y0 + 1) % p) * p + ((x0 + 1) % p)] ?? 0;
        const v = (i00 * (1 - sx) + i10 * sx) * (1 - sy) + (i01 * (1 - sx) + i11 * sx) * sy;
        out[y * w + x] = (out[y * w + x] ?? 0) + v * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) / total;
  return out;
};

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * Old painted plaster, rotting off the wall: cloudy mottled paint, large
 * flaking patches exposing the brown under-layer (with dark curled edges),
 * hairline cracks and water stains. Tiles seamlessly.
 */
const plaster = (key: string, paint: RGB, paintLight: RGB, paintDark: RGB, under: RGB, peelAmount: number, seed: number) =>
  make(`plaster-${key}`, 1024, 1024, (ctx, w, h, r) => {
    const cloud = fbmField(w, h, 5, 5, seed);
    const peel = fbmField(w, h, 4, 6, seed + 7);
    const fine = fbmField(w, h, 24, 3, seed + 13);
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const thr = 0.665 - peelAmount * 0.05;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const c = cloud[i] ?? 0.5;
        const p = (peel[i] ?? 0) + ((fine[i] ?? 0.5) - 0.5) * 0.3;
        const f = fine[i] ?? 0.5;
        // mottled paint
        let col: RGB = c < 0.5 ? mix(paintDark, paint, c * 2) : mix(paint, paintLight, (c - 0.5) * 2);
        col = mix(col, paintDark, Math.max(0, 0.45 - f) * 0.6);
        if (p > thr) {
          // exposed plaster under-layer, darker in its pits
          const depth = Math.min(1, (p - thr) / 0.12);
          col = mix(under, mix(under, [40, 28, 18], 0.5), Math.max(0, 0.5 - f) * 1.4);
          // dark curled edge right at the boundary, then a pale chipped lip
          if (depth < 0.12) col = mix(col, [18, 14, 10], 1 - depth / 0.12);
          else if (depth < 0.22) col = mix(col, [180, 160, 130], 0.25);
        } else if (p > thr - 0.025) {
          // lifting paint casts a thin shadow
          col = mix(col, [8, 10, 12], 0.55);
        }
        d[i * 4] = col[0];
        d[i * 4 + 1] = col[1];
        d[i * 4 + 2] = col[2];
        d[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // water stains running down from the top
    streaks(ctx, w, h, r, 34, 0.32);
    for (let i = 0; i < 6; i++) blot(ctx, r() * w, r() * h * 0.6, 40 + r() * 80, 60 + r() * 140, 'rgba(20,16,10,A)', 0.22);
    // hairline cracks
    ctx.strokeStyle = 'rgba(8,8,8,0.6)';
    for (let k = 0; k < 7; k++) {
      ctx.lineWidth = 0.6 + r() * 0.8;
      let x = r() * w;
      let y = r() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const steps = 10 + Math.floor(r() * 18);
      let a = r() * Math.PI * 2;
      for (let s = 0; s < steps; s++) {
        a += (r() - 0.5) * 1.1;
        x += Math.cos(a) * 7;
        y += Math.sin(a) * 7 + 2;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    grain(ctx, w, h, r, 14000, 0.14);
  });

/** Grand Hall walls: dark slate-blue paint over brown plaster. */
export const bluePlaster = () => plaster('blue', [104, 110, 102], [134, 138, 126], [62, 68, 64], [128, 110, 90], -0.7, 41);

/** Parlour walls: faded ochre-brown paint, flaking. */
export const brownPlaster = () => plaster('brown', [92, 66, 44], [116, 88, 60], [52, 36, 24], [122, 102, 80], -1.2, 57);

// ───────────────────────── ground floor: stone + the chest ─────────────────────────

/** Worn stone flags, grimed with earth and dust (ref: haunted hall floor). Tiles seamlessly. */
export const flagstones = () =>
  make('flagstones', 1024, 1024, (ctx, w, h, r) => {
    const tone = fbmField(w, h, 6, 5, 77);
    const dirt = fbmField(w, h, 3, 5, 91);
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const rows = 4;
    const rh = h / rows;
    for (let y = 0; y < h; y++) {
      const row = Math.floor(y / rh);
      const cols = row % 2 ? 3 : 4;
      const cw = w / cols;
      const off = row % 2 ? cw / 2 : 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const xx = (x + off) % w;
        const col = Math.floor(xx / cw);
        const seed = (row * 7 + col * 13) % 11;
        // distance to the slab edge → mortar joint
        const ex = Math.min(xx - col * cw, (col + 1) * cw - xx);
        const ey = Math.min(y - row * rh, (row + 1) * rh - y);
        const edge = Math.min(ex, ey);
        const t = tone[i] ?? 0.5;
        let base = 52 + seed * 3 + (t - 0.5) * 40;
        let rr = base * 0.95;
        let gg = base;
        let bb = base * 1.06;
        if (edge < 4) {
          rr = gg = bb = 14 + edge * 3;
        } else if (edge < 10) {
          base *= 0.75 + edge * 0.025;
          rr = base * 0.95;
          gg = base;
          bb = base * 1.05;
        }
        // earth and dust settled over everything
        const dd = Math.max(0, (dirt[i] ?? 0) - 0.48) * 2.2;
        rr = rr * (1 - dd) + 88 * dd;
        gg = gg * (1 - dd) + 80 * dd;
        bb = bb * (1 - dd) + 68 * dd;
        d[i * 4] = rr;
        d[i * 4 + 1] = gg;
        d[i * 4 + 2] = bb;
        d[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // cracks across slabs
    ctx.strokeStyle = 'rgba(10,10,10,0.7)';
    for (let k = 0; k < 14; k++) {
      ctx.lineWidth = 0.8 + r();
      let x = r() * w;
      let y = r() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 8 + r() * 12; s++) {
        x += (r() - 0.5) * 30;
        y += (r() - 0.5) * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    grain(ctx, w, h, r, 30000, 0.16);
  });

/**
 * Carved chest wood (ref: the sanduk): warm reddish timber with deep scrolling
 * acanthus relief, faked with shadow/highlight passes, then a coat of dust.
 */
export const carvedWood = (dust: number) =>
  make(`carved-${dust}`, 512, 512, (ctx, w, h, r) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#6e3b20');
    g.addColorStop(0.5, '#86492a');
    g.addColorStop(1, '#5c311b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = `rgba(${40 + r() * 30},${18 + r() * 14},8,${0.25 + r() * 0.3})`;
      ctx.lineWidth = 0.6 + r() * 1.6;
      const y = r() * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 14, w * 0.7, y + (r() - 0.5) * 14, w, y + (r() - 0.5) * 8);
      ctx.stroke();
    }
    // relief scrollwork: each stroke drawn as shadow → highlight → body
    const scroll = (cx: number, cy: number, s: number, flip: number) => {
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + s);
        ctx.bezierCurveTo(cx + flip * s * 1.2, cy + s * 0.6, cx + flip * s * 1.1, cy - s * 0.6, cx + flip * s * 0.2, cy - s * 0.7);
        ctx.bezierCurveTo(cx - flip * s * 0.4, cy - s * 0.8, cx - flip * s * 0.5, cy - s * 0.1, cx, cy - s * 0.05);
        ctx.bezierCurveTo(cx + flip * s * 0.3, cy, cx + flip * s * 0.35, cy - s * 0.35, cx + flip * s * 0.1, cy - s * 0.4);
        ctx.moveTo(cx, cy + s);
        ctx.bezierCurveTo(cx - flip * s * 0.6, cy + s * 1.3, cx - flip * s * 1.3, cy + s * 0.9, cx - flip * s * 1.1, cy + s * 0.3);
      };
      ctx.lineCap = 'round';
      ctx.lineWidth = s * 0.28;
      ctx.translate(3, 4);
      ctx.strokeStyle = 'rgba(20,8,2,0.85)';
      path();
      ctx.stroke();
      ctx.translate(-5, -6);
      ctx.strokeStyle = 'rgba(210,140,90,0.45)';
      path();
      ctx.stroke();
      ctx.translate(2, 2);
      ctx.lineWidth = s * 0.22;
      ctx.strokeStyle = '#7d4426';
      path();
      ctx.stroke();
    };
    scroll(w * 0.22, h * 0.42, 52, 1);
    scroll(w * 0.78, h * 0.42, 52, -1);
    scroll(w * 0.3, h * 0.78, 34, -1);
    scroll(w * 0.7, h * 0.78, 34, 1);
    scroll(w * 0.5, h * 0.16, 30, 1);
    // dark crevices + wear
    for (let i = 0; i < 20; i++) blot(ctx, r() * w, r() * h, 10 + r() * 40, 8 + r() * 30, 'rgba(15,6,2,A)', 0.25);
    // dust settled into it, heavier towards the top
    for (let i = 0; i < 40 * dust; i++) {
      const y = Math.pow(r(), 1.6) * h;
      blot(ctx, r() * w, y, 20 + r() * 70, 10 + r() * 30, 'rgba(165,158,145,A)', 0.08 + r() * 0.06 * dust);
    }
    // fine dust film over the whole surface
    for (let i = 0; i < 2500 * dust; i++) {
      ctx.fillStyle = `rgba(190,182,168,${0.05 + r() * 0.12})`;
      ctx.fillRect(r() * w, Math.pow(r(), 1.3) * h, 1 + r() * 2, 1 + r() * 2);
    }
    grain(ctx, w, h, r, 9000, 0.16);
  });
