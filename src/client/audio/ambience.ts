// Procedural horror soundscape built on the Web Audio API — no audio files.
// Starts only after a user gesture (browser autoplay rules + Reddit feed etiquette).

type Ambience = {
  ctx: AudioContext;
  master: GainNode;
  bus: GainNode;
};

let A: Ambience | null = null;
let volume = 0.7;

export const noiseBuffer = (ctx: AudioContext, seconds: number, brown = false) => {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
};

const loopNoise = (a: Ambience, brown: boolean) => {
  const src = a.ctx.createBufferSource();
  src.buffer = noiseBuffer(a.ctx, 4, brown);
  src.loop = true;
  src.start();
  return src;
};

const startBeds = (a: Ambience) => {
  const { ctx, bus } = a;
  // wind: brown noise through a wandering band-pass
  const wind = loopNoise(a, true);
  const wf = ctx.createBiquadFilter();
  wf.type = 'bandpass';
  wf.frequency.value = 420;
  wf.Q.value = 0.8;
  const wg = ctx.createGain();
  wg.gain.value = 0.55;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoAmt = ctx.createGain();
  lfoAmt.gain.value = 260;
  lfo.connect(lfoAmt).connect(wf.frequency);
  const lfo2 = ctx.createOscillator();
  lfo2.frequency.value = 0.11;
  const lfo2Amt = ctx.createGain();
  lfo2Amt.gain.value = 0.3;
  lfo2.connect(lfo2Amt).connect(wg.gain);
  lfo.start();
  lfo2.start();
  wind.connect(wf).connect(wg).connect(bus);

  // light rain hiss
  const rain = loopNoise(a, false);
  const rf = ctx.createBiquadFilter();
  rf.type = 'highpass';
  rf.frequency.value = 3800;
  const rg = ctx.createGain();
  rg.gain.value = 0.045;
  rain.connect(rf).connect(rg).connect(bus);

  // low dread drone: two detuned sines a minor second apart
  const droneGain = ctx.createGain();
  droneGain.gain.value = 0.0;
  droneGain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 6);
  [55, 58.27, 110.3].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = i === 2 ? 0.25 : 0.6;
    o.connect(g).connect(droneGain);
    o.start();
  });
  droneGain.connect(bus);
};

export const startAmbience = () => {
  if (A) {
    void A.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(volume, ctx.currentTime + 3);
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  const bus = ctx.createGain();
  bus.connect(master);
  A = { ctx, master, bus };
  startBeds(A);
};

/** The live audio graph (null until the first user gesture). */
export const getAudio = () => A;

export const setVolume = (v: number) => {
  volume = v;
  if (A) A.master.gain.setTargetAtTime(v, A.ctx.currentTime, 0.1);
};

export const thunder = (distance = 0.6) => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + distance * 1.4;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 5, true);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(900, t);
  f.frequency.exponentialRampToValueAtTime(90, t + 3.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1.6, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 4.6);
  src.connect(f).connect(g).connect(bus);
  src.start(t);
};

/** a breathy whisper burst, panned to one side */
export const whisper = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 2.2);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 6;
  // formant-ish sweep: "hhhaaah…"
  f.frequency.setValueAtTime(1800, t);
  f.frequency.linearRampToValueAtTime(900, t + 0.6);
  f.frequency.linearRampToValueAtTime(2400, t + 1.4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.35, t + 0.25);
  g.gain.linearRampToValueAtTime(0.12, t + 0.9);
  g.gain.linearRampToValueAtTime(0.3, t + 1.3);
  g.gain.linearRampToValueAtTime(0, t + 2.1);
  const p = ctx.createStereoPanner();
  p.pan.value = Math.random() > 0.5 ? 0.8 : -0.8;
  src.connect(f).connect(g).connect(p).connect(bus);
  src.start(t);
};

/** UI hover tick: a tiny low wooden knock */
export const uiTick = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.18, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + 0.2);
};

/** Old phone ringtone. Returns a stop function. */
export const ringPhone = () => {
  if (!A) return () => undefined;
  const { ctx, bus } = A;
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(bus);
  const o1 = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  o1.frequency.value = 440;
  o2.frequency.value = 480;
  o1.connect(g);
  o2.connect(g);
  o1.start();
  o2.start();
  const t0 = ctx.currentTime;
  for (let i = 0; i < 20; i++) {
    const s = t0 + i * 3;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(0.12, s + 0.02);
    g.gain.setValueAtTime(0.12, s + 1.6);
    g.gain.linearRampToValueAtTime(0, s + 1.62);
  }
  return () => {
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    o1.stop(ctx.currentTime + 0.1);
    o2.stop(ctx.currentTime + 0.1);
  };
};

/** Line-static crackle for the phone call */
export const staticBurst = (seconds = 0.6, level = 0.2) => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, seconds);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2200;
  f.Q.value = 0.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.linearRampToValueAtTime(0, t + seconds);
  src.connect(f).connect(g).connect(bus);
  src.start(t);
};

// ───────────────────────── inside the house ─────────────────────────

/** A footstep on old boards. Stairs add a creak. */
export const footstep = (onStairs: boolean) => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.25, true);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 380 + Math.random() * 160;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.55, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  src.connect(f).connect(g).connect(bus);
  src.start(t);
  if (onStairs || Math.random() < 0.08) creak(onStairs ? 0.12 : 0.06);
};

/** Wooden creak: a slow, rough frequency glide. */
export const creak = (level = 0.1) => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.05;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  const f0 = 180 + Math.random() * 140;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * (0.7 + Math.random() * 0.2), t + 0.35);
  // roughness: amplitude modulation at ~30 Hz
  const am = ctx.createOscillator();
  am.frequency.value = 28 + Math.random() * 14;
  const amG = ctx.createGain();
  amG.gain.value = 0.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + 0.06);
  g.gain.linearRampToValueAtTime(0, t + 0.38);
  am.connect(amG).connect(g.gain);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 2.5;
  o.connect(bp).connect(g).connect(bus);
  o.start(t);
  am.start(t);
  o.stop(t + 0.45);
  am.stop(t + 0.45);
};

/** The front door slamming shut behind you. */
export const doorSlam = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 1.6, true);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(1400, t);
  f.frequency.exponentialRampToValueAtTime(120, t + 0.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(2.2, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  src.connect(f).connect(g).connect(bus);
  src.start(t);
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(70, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.5);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.9, t);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  o.connect(og).connect(bus);
  o.start(t);
  o.stop(t + 0.7);
  // the latch, a beat later
  window.setTimeout(() => creak(0.08), 350);
};

/** Someone walking on the floor above. */
export const footstepsAbove = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 220;
  const g = ctx.createGain();
  g.gain.value = 0.7;
  muffle.connect(g).connect(bus);
  for (let i = 0; i < 7; i++) {
    const t = ctx.currentTime + 0.3 + i * (0.62 + Math.random() * 0.08);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 0.2, true);
    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0.0001, t);
    eg.gain.exponentialRampToValueAtTime(1.0, t + 0.015);
    eg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    src.connect(eg).connect(muffle);
    src.start(t);
  }
};

// ---------------------------------------------------------------------------
// The nursery game: the girl's count, the doll's turn, the scare.

const env = (ctx: AudioContext, t: number, peak: number, attack: number, decay: number) => {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
};

/** A single music-box note (tine + soft octave). */
export const musicBox = (freq: number, level = 0.22) => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.01;
  [1, 2.01, 3.98].forEach((m, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * m;
    const g = env(ctx, t, level / (1 + i * 2.5), 0.004, 1.6 - i * 0.4);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 1.8);
  });
};

/** Porcelain grinding on porcelain: the doll's neck turning. */
export const neckGrind = (seconds = 0.6, level = 0.35) => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.01;
  const n = Math.max(3, Math.round(seconds * 14));
  for (let i = 0; i < n; i++) {
    const at = t + (i / n) * seconds + Math.random() * 0.02;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 0.06);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800 + Math.random() * 2600;
    f.Q.value = 6;
    const g = env(ctx, at, level * (0.5 + Math.random() * 0.6), 0.003, 0.05);
    src.connect(f).connect(g).connect(bus);
    src.start(at);
  }
  // a low ceramic scrape under the clicks
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(95, t);
  o.frequency.linearRampToValueAtTime(70, t + seconds);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 650;
  bp.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level * 0.35, t + 0.05);
  g.gain.linearRampToValueAtTime(0, t + seconds);
  o.connect(bp).connect(g).connect(bus);
  o.start(t);
  o.stop(t + seconds + 0.05);
};

/** Red light: a dissonant swell and a sub hit. */
export const redSting = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.01;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(300, t);
  lp.frequency.exponentialRampToValueAtTime(2600, t + 0.35);
  lp.frequency.exponentialRampToValueAtTime(500, t + 1.6);
  const g = env(ctx, t, 0.3, 0.08, 1.5);
  lp.connect(g).connect(bus);
  [146.8, 155.6, 207.7, 311.1].forEach((f) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.01);
    o.connect(lp);
    o.start(t);
    o.stop(t + 1.7);
  });
  const sub = ctx.createOscillator();
  sub.frequency.setValueAtTime(62, t);
  sub.frequency.exponentialRampToValueAtTime(34, t + 0.7);
  const sg = env(ctx, t, 1.0, 0.01, 0.8);
  sub.connect(sg).connect(bus);
  sub.start(t);
  sub.stop(t + 0.9);
};

/** The jump scare. */
export const scream = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.01;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 1.6);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1400, t);
  bp.frequency.exponentialRampToValueAtTime(3200, t + 0.25);
  bp.frequency.exponentialRampToValueAtTime(900, t + 1.4);
  bp.Q.value = 1.4;
  const g = env(ctx, t, 1.6, 0.015, 1.4);
  src.connect(bp).connect(g).connect(bus);
  src.start(t);
  [620, 655, 930].forEach((f) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.2);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 1.3);
    const vib = ctx.createOscillator();
    vib.frequency.value = 11;
    const vg = ctx.createGain();
    vg.gain.value = f * 0.04;
    vib.connect(vg).connect(o.frequency);
    const og = env(ctx, t, 0.16, 0.02, 1.25);
    o.connect(og).connect(bus);
    o.start(t);
    vib.start(t);
    o.stop(t + 1.4);
    vib.stop(t + 1.4);
  });
  const hit = ctx.createOscillator();
  hit.frequency.setValueAtTime(90, t);
  hit.frequency.exponentialRampToValueAtTime(30, t + 0.5);
  const hg = env(ctx, t, 1.4, 0.005, 0.6);
  hit.connect(hg).connect(bus);
  hit.start(t);
  hit.stop(t + 0.7);
};

/** A child's giggle somewhere in the dark. */
export const giggle = (level = 0.16) => {
  if (!A) return;
  const { ctx, bus } = A;
  const t0 = ctx.currentTime + 0.02;
  const pan = ctx.createStereoPanner();
  pan.pan.value = (Math.random() - 0.5) * 1.2;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1500;
  f.Q.value = 1.2;
  f.connect(pan).connect(bus);
  for (let i = 0; i < 6; i++) {
    const t = t0 + i * (0.11 + Math.random() * 0.03);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    const p = 620 - i * 22 + Math.random() * 40;
    o.frequency.setValueAtTime(p * 1.15, t);
    o.frequency.exponentialRampToValueAtTime(p, t + 0.08);
    const g = env(ctx, t, level, 0.01, 0.09);
    const br = ctx.createBufferSource();
    br.buffer = noiseBuffer(ctx, 0.12);
    const bg = env(ctx, t, level * 0.6, 0.01, 0.08);
    o.connect(g).connect(f);
    br.connect(bg).connect(f);
    o.start(t);
    br.start(t);
    o.stop(t + 0.14);
  }
};

/** Heavy double door dragging open on old hinges. */
export const longCreak = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.02;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(140, t);
  o.frequency.linearRampToValueAtTime(260, t + 0.8);
  o.frequency.linearRampToValueAtTime(110, t + 2.2);
  o.frequency.linearRampToValueAtTime(190, t + 2.9);
  const am = ctx.createOscillator();
  am.frequency.setValueAtTime(22, t);
  am.frequency.linearRampToValueAtTime(38, t + 2.9);
  const amG = ctx.createGain();
  amG.gain.value = 0.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.32, t + 0.2);
  g.gain.setValueAtTime(0.32, t + 2.6);
  g.gain.linearRampToValueAtTime(0, t + 3.1);
  am.connect(amG).connect(g.gain);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 760;
  bp.Q.value = 3;
  o.connect(bp).connect(g).connect(bus);
  o.start(t);
  am.start(t);
  o.stop(t + 3.2);
  am.stop(t + 3.2);
  window.setTimeout(() => creak(0.12), 3000);
};

/** Low heartbeat for the last seconds. */
export const heartbeat = (level = 0.7) => {
  if (!A) return;
  const { ctx, bus } = A;
  [0, 0.24].forEach((d, i) => {
    const t = ctx.currentTime + 0.01 + d;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(58, t);
    o.frequency.exponentialRampToValueAtTime(36, t + 0.18);
    const g = env(ctx, t, level * (i ? 0.6 : 1), 0.01, 0.2);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.3);
  });
};

/** A rising shimmer when she lets you pass. */
export const releaseSting = () => {
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.01;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 3);
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.setValueAtTime(400, t);
  hp.frequency.exponentialRampToValueAtTime(6000, t + 2.2);
  hp.Q.value = 2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 2.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
  src.connect(hp).connect(g).connect(bus);
  src.start(t);
};
