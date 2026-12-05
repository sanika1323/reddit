// The girl's voice: pre-rendered, processed lines (public/voice/*.mp3) played
// through Web Audio with a little room, so she sounds close and wrong.
import { getAudio, noiseBuffer } from './ambience';

/** Spoken length of each line in seconds (without the reverb tail). */
export const VOICE = {
  p_here: 1.68,
  p_closer: 2.59,
  p_find: 2.26,
  p_look: 2.5,
  g_1: 2.74,
  g_2: 1.49,
  g_3: 1.71,
  r_see: 1.63,
  r_move: 1.23,
  c_caught: 1.85,
  w_found: 1.42,
  m_play: 2.31,
  m_remember: 1.51,
  m_watch: 1.47,
  m_turn: 1.18,
  m_wrong: 2.02,
  m_used: 1.8,
  m_look: 1.39,
  m_forget: 1.75,
  m_forgot: 1.8,
  m_thanks: 1.8,
  z_find: 5.55,
  z_wrong1: 2.21,
  z_wrong2: 2.02,
  z_wrong3: 2.28,
  z_yes: 1.9,
  z_lost: 1.68,
  z_cold: 2.02,
  z_behind: 1.99,
  z_see: 1.44,
  z_remember: 1.54,
  ...Object.fromEntries('abcdefghijklmnopqrstuvwxyz'.split('').map((c) => [`l_${c}`, 0.9])),
} as Record<string, number>;
export type VoiceId = string;

const buffers = new Map<VoiceId, AudioBuffer>();
const loading = new Map<VoiceId, Promise<void>>();
const live = new Set<AudioBufferSourceNode>();

const load = (id: VoiceId) => {
  const a = getAudio();
  if (!a || buffers.has(id)) return Promise.resolve();
  const busy = loading.get(id);
  if (busy) return busy;
  const p = fetch(`/voice/${id}.mp3`)
    .then((r) => r.arrayBuffer())
    .then((b) => a.ctx.decodeAudioData(b))
    .then((buf) => {
      buffers.set(id, buf);
    })
    .catch(() => {
      /* missing line: stay silent */
    });
  loading.set(id, p);
  return p;
};

/** Fetch and decode lines ahead of time (call after the audio is unlocked). */
export const preloadVoices = (ids: VoiceId[]) => {
  ids.forEach((id) => void load(id));
};

/**
 * Play one of her lines. `close` puts her right at your ear (drier, louder);
 * `pan` places her in the room (-1 left … 1 right).
 */
export const playVoice = (id: VoiceId, opts: { gain?: number; pan?: number; close?: boolean; delay?: number } = {}) => {
  const a = getAudio();
  if (!a) return;
  const go = () => {
    const buf = buffers.get(id);
    if (!buf) return;
    const { ctx, bus } = a;
    const t = ctx.currentTime + (opts.delay ?? 0) + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    // a hair slower and lower now and then: she never says it the same way twice
    src.playbackRate.value = 0.97 + Math.random() * 0.06;
    const g = ctx.createGain();
    g.gain.value = (opts.gain ?? 1) * (opts.close ? 1.35 : 0.95);
    const pan = ctx.createStereoPanner();
    pan.pan.value = opts.pan ?? 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = opts.close ? 9000 : 5200;
    src.connect(lp).connect(g).connect(pan).connect(bus);
    src.start(t);
    live.add(src);
    src.onended = () => live.delete(src);
  };
  if (buffers.has(id)) go();
  else void load(id).then(go);
};

/** Cut her off mid-word (the scare, a wrong answer). */
export const stopVoices = () => {
  live.forEach((s) => {
    try {
      s.stop();
    } catch {
      /* already stopped */
    }
  });
  live.clear();
};

/** A slow breath right beside you. */
export const breath = (level = 0.12) => {
  const a = getAudio();
  if (!a) return;
  const { ctx, bus } = a;
  const t = ctx.currentTime + 0.02;
  [0, 1.3].forEach((d, i) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 1.3);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = i ? 900 : 1300;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(level * (i ? 0.8 : 1), t + d + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.15);
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 1.6;
    src.connect(bp).connect(g).connect(pan).connect(bus);
    src.start(t + d);
  });
};

/** A low supernatural undertone that can be faded in and out. */
let drone: { g: GainNode; stop: () => void } | null = null;
export const undertone = (level: number, seconds = 2) => {
  const a = getAudio();
  if (!a) return;
  const { ctx, bus } = a;
  if (!drone && level > 0) {
    const g = ctx.createGain();
    g.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    lp.connect(g).connect(bus);
    const oscs = [41.2, 41.9, 61.7, 87.3].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = i < 2 ? 0.18 : 0.25;
      o.connect(og).connect(lp);
      o.start();
      return o;
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lg = ctx.createGain();
    lg.gain.value = 140;
    lfo.connect(lg).connect(lp.frequency);
    lfo.start();
    drone = {
      g,
      stop: () => {
        oscs.forEach((o) => o.stop());
        lfo.stop();
      },
    };
  }
  if (!drone) return;
  const now = ctx.currentTime;
  drone.g.gain.cancelScheduledValues(now);
  drone.g.gain.setValueAtTime(drone.g.gain.value, now);
  drone.g.gain.linearRampToValueAtTime(level, now + Math.max(0.02, seconds));
};

/** Kill the undertone at once (strategic silence before a scare). */
export const silence = () => undertone(0, 0.04);
