// Sounds of the four toys, and the music box that plays their song.
import { getAudio, musicBox, noiseBuffer } from './ambience';

export type ToyId = 'teddy' | 'doll' | 'horse' | 'soldier';

/** Each toy owns a note of her melody. */
export const TOY_NOTE: Record<ToyId, number> = { teddy: 523.3, doll: 659.3, horse: 784.0, soldier: 587.3 };

const env = (ctx: AudioContext, t: number, peak: number, a: number, d: number) => {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  return g;
};

/** Old growler inside the bear: a low, sad groan. */
const teddy = (ctx: AudioContext, bus: AudioNode, t: number) => {
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(150, t);
  o.frequency.linearRampToValueAtTime(118, t + 0.35);
  o.frequency.linearRampToValueAtTime(92, t + 0.75);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(650, t);
  f.frequency.linearRampToValueAtTime(420, t + 0.8);
  f.Q.value = 4;
  const g = env(ctx, t, 0.5, 0.08, 0.75);
  o.connect(f).connect(g).connect(bus);
  o.start(t);
  o.stop(t + 0.9);
};

/** Porcelain doll's crier: a thin "ma-ma". */
const doll = (ctx: AudioContext, bus: AudioNode, t: number) => {
  [0, 0.3].forEach((d, i) => {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(i ? 470 : 520, t + d);
    o.frequency.exponentialRampToValueAtTime(i ? 360 : 430, t + d + 0.25);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 2.5;
    const g = env(ctx, t + d, 0.35, 0.04, 0.24);
    o.connect(f).connect(g).connect(bus);
    o.start(t + d);
    o.stop(t + d + 0.32);
  });
};

/** Wooden horse: knocks on the boards and a rocker creak. */
const horse = (ctx: AudioContext, bus: AudioNode, t: number) => {
  [0, 0.17, 0.42, 0.59].forEach((d) => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer(ctx, 0.08);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900 + Math.random() * 300;
    f.Q.value = 5;
    const g = env(ctx, t + d, 0.9, 0.002, 0.07);
    s.connect(f).connect(g).connect(bus);
    s.start(t + d);
  });
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(180, t + 0.1);
  o.frequency.linearRampToValueAtTime(240, t + 0.55);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 820;
  f.Q.value = 6;
  const g = env(ctx, t + 0.1, 0.12, 0.1, 0.5);
  o.connect(f).connect(g).connect(bus);
  o.start(t + 0.1);
  o.stop(t + 0.8);
};

/** Tin drummer: a dry little roll on a dented drum. */
const soldier = (ctx: AudioContext, bus: AudioNode, t: number) => {
  for (let i = 0; i < 7; i++) {
    const d = i * 0.065 + (i > 4 ? 0.12 : 0);
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer(ctx, 0.06);
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2400;
    const g = env(ctx, t + d, i > 4 ? 0.6 : 0.35, 0.002, 0.05);
    s.connect(f).connect(g).connect(bus);
    s.start(t + d);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(240, t + d);
    o.frequency.exponentialRampToValueAtTime(140, t + d + 0.06);
    const og = env(ctx, t + d, 0.25, 0.002, 0.06);
    o.connect(og).connect(bus);
    o.start(t + d);
    o.stop(t + d + 0.08);
  }
};

const SOUNDS: Record<ToyId, typeof teddy> = { teddy, doll, horse, soldier };

/** The toy's own sound plus its note on the music box. */
export const toySound = (id: ToyId, withNote = true) => {
  const a = getAudio();
  if (!a) return;
  const t = a.ctx.currentTime + 0.01;
  SOUNDS[id](a.ctx, a.bus, t);
  if (withNote) musicBox(TOY_NOTE[id], 0.2);
};

/** A stray note nobody played (it does not count). */
export const strayNote = () => {
  const pool = [554.4, 698.5, 830.6, 466.2];
  musicBox(pool[Math.floor(Math.random() * pool.length)] ?? 554.4, 0.16);
};

/** Clockwork ticking inside the chest. */
export const clockwork = (beats = 6) => {
  const a = getAudio();
  if (!a) return;
  const { ctx, bus } = a;
  for (let i = 0; i < beats; i++) {
    const t = ctx.currentTime + 0.02 + i * 0.16;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer(ctx, 0.03);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = i % 2 ? 3800 : 2900;
    f.Q.value = 8;
    const g = env(ctx, t, 0.28, 0.001, 0.025);
    s.connect(f).connect(g).connect(bus);
    s.start(t);
  }
};

/** The melody resolves: the song she was waiting to hear. */
export const resolveChord = () => {
  [523.3, 659.3, 784.0, 1046.5].forEach((f, i) => window.setTimeout(() => musicBox(f, 0.22), i * 260));
  window.setTimeout(() => {
    musicBox(523.3, 0.18);
    musicBox(784.0, 0.14);
  }, 1300);
};
