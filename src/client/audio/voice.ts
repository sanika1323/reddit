// Dialogue system: every line the girl speaks goes through here. Lines are
// listed (with subtitles) in lines.ts and stored per scene in
// public/audio/voice/<scene>/<id>.mp3. One line at a time — a new line cuts the
// previous one unless it is queued with sayLines(). Lines can be placed in the
// world (she speaks from another room) and every line gets a subtitle, even if
// its audio file is missing.
import { getAudio, noiseBuffer } from './ambience';
import { LINES } from './lines';

export type VoiceId = string;

/** Spoken length of each line in seconds. */
export const VOICE: Record<string, number> = Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, v.dur]));

/** Where the player's ears are (kept up to date by the Player). */
export const listener = { x: 0, y: 1.6, z: 0, yaw: 0 };

/** The subtitle on screen and a log of everything she has said. */
export const subtitles = { text: '', id: 0, until: 0, log: [] as string[] };

const url = (id: VoiceId) => `/audio/voice/${LINES[id]?.scene ?? 'misc'}/${id}.mp3`;
const buffers = new Map<VoiceId, AudioBuffer>();
const loading = new Map<VoiceId, Promise<void>>();
const live = new Set<AudioBufferSourceNode>();
const timers = new Set<number>();
let speaking: AudioBufferSourceNode | null = null;
let seq = 0;

const later = (ms: number, fn: () => void) => {
  const h = window.setTimeout(() => {
    timers.delete(h);
    fn();
  }, ms);
  timers.add(h);
};

const load = (id: VoiceId) => {
  const a = getAudio();
  if (!a || buffers.has(id)) return Promise.resolve();
  const busy = loading.get(id);
  if (busy) return busy;
  const p = fetch(url(id))
    .then((r) => {
      if (!r.ok) throw new Error(`missing ${id}`);
      return r.arrayBuffer();
    })
    .then((b) => a.ctx.decodeAudioData(b))
    .then((buf) => {
      buffers.set(id, buf);
    })
    .catch(() => {
      /* missing line: the subtitle still shows, the game goes on */
    });
  loading.set(id, p);
  return p;
};

/** Fetch and decode lines ahead of time (call after the audio is unlocked). */
export const preloadVoices = (ids: VoiceId[]) => {
  ids.forEach((id) => void load(id));
};

const showSubtitle = (id: VoiceId) => {
  const line = LINES[id];
  if (!line || id.startsWith('l_')) return;
  subtitles.text = line.text;
  subtitles.id++;
  subtitles.until = performance.now() + (line.dur + 0.9) * 1000;
  subtitles.log.push(line.text);
  if (subtitles.log.length > 40) subtitles.log.shift();
};

export type VoiceOpts = {
  gain?: number;
  pan?: number;
  /** right at your ear: drier and louder */
  close?: boolean;
  delay?: number;
  /** speak from a point in the world (stereo position and distance) */
  from?: [number, number, number];
  /** through walls or floors: muffled */
  muffled?: boolean;
  /** over a telephone line */
  phone?: boolean;
  /** let it play over the current line instead of cutting it */
  overlap?: boolean;
};

/** Play one of her lines (with its subtitle). */
export const playVoice = (id: VoiceId, opts: VoiceOpts = {}) => {
  const a = getAudio();
  const go = () => {
    if (!opts.overlap && speaking) {
      try {
        speaking.stop();
      } catch {
        /* already stopped */
      }
      speaking = null;
    }
    showSubtitle(id);
    const buf = buffers.get(id);
    if (!a || !buf) return;
    const { ctx, bus } = a;
    const t = ctx.currentTime + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.985 + Math.random() * 0.03;
    let pan = opts.pan ?? 0;
    let gain = (opts.gain ?? 1) * (opts.close ? 1.3 : 0.95);
    if (opts.from) {
      const dx = opts.from[0] - listener.x;
      const dz = opts.from[2] - listener.z;
      const d = Math.hypot(dx, dz, opts.from[1] - listener.y);
      // angle of the source relative to where you face (yaw 0 looks down -z)
      const rel = Math.atan2(dx, -dz) + listener.yaw;
      pan = Math.max(-0.9, Math.min(0.9, Math.sin(rel)));
      gain *= 1 / (1 + d * 0.09);
    }
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = opts.muffled ? 900 : opts.close ? 9000 : 6000;
    let head: AudioNode = lp;
    if (opts.phone) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 420;
      lp.frequency.value = 3200;
      hp.connect(lp);
      head = hp;
    }
    src.connect(head);
    lp.connect(g).connect(p).connect(bus);
    src.start(t);
    live.add(src);
    if (!opts.overlap) speaking = src;
    src.onended = () => {
      live.delete(src);
      if (speaking === src) speaking = null;
    };
  };
  const start = () => (opts.delay ? later(opts.delay * 1000, go) : go());
  if (!a || buffers.has(id)) start();
  else void load(id).then(start);
};

/**
 * Say several lines one after another with natural pauses. `gap` is the silence
 * after each line (seconds; a number or one value per line). Starting a new
 * sequence, or stopVoices(), cancels the previous one. Calls `done` at the end.
 */
export const sayLines = (ids: VoiceId[], opts: VoiceOpts & { gap?: number | number[]; done?: () => void } = {}) => {
  const my = ++seq;
  ids.forEach((id) => void load(id));
  let at = opts.delay ?? 0;
  ids.forEach((id, i) => {
    later(at * 1000, () => {
      if (my !== seq) return;
      playVoice(id, { ...opts, delay: 0 });
    });
    const gap = Array.isArray(opts.gap) ? (opts.gap[i] ?? 0.9) : (opts.gap ?? 0.9);
    at += (LINES[id]?.dur ?? 1.5) + gap;
  });
  later(at * 1000, () => {
    if (my === seq) opts.done?.();
  });
  return at;
};

/** Cut her off (the scare, a wrong answer) and cancel any queued lines. */
export const stopVoices = () => {
  seq++;
  timers.forEach((h) => window.clearTimeout(h));
  timers.clear();
  live.forEach((s) => {
    try {
      s.stop();
    } catch {
      /* already stopped */
    }
  });
  live.clear();
  speaking = null;
};

/** A telephone ringing somewhere in the house, placed in the world. Returns stop(). */
export const startRinger = (pos: [number, number, number], every = 5, clean = false) => {
  let stopped = false;
  const ring = () => {
    if (stopped) return;
    const a = getAudio();
    if (a) {
      const { ctx, bus } = a;
      const dx = pos[0] - listener.x;
      const dz = pos[2] - listener.z;
      const d = Math.hypot(dx, dz, pos[1] - listener.y);
      const pan = Math.max(-0.9, Math.min(0.9, Math.sin(Math.atan2(dx, -dz) + listener.yaw)));
      const level = 0.16 / (1 + d * 0.22);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = d > 6 ? 1400 : 3500;
      lp.connect(p).connect(bus);
      [0, 0.45].forEach((off) => {
        const t = ctx.currentTime + 0.02 + off;
        [440, 480].forEach((f) => {
          const o = ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.value = f;
          const am = ctx.createOscillator();
          am.frequency.value = 20;
          const amg = ctx.createGain();
          amg.gain.value = 0.5;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(level, t + 0.02);
          g.gain.setValueAtTime(level, t + 0.36);
          g.gain.linearRampToValueAtTime(0, t + 0.4);
          am.connect(amg).connect(g.gain);
          o.connect(g).connect(lp);
          o.start(t);
          am.start(t);
          o.stop(t + 0.42);
          am.stop(t + 0.42);
        });
      });
      // the line crackles: it is broken
      if (!clean) {
        const n = ctx.createBufferSource();
        n.buffer = noiseBuffer(ctx, 0.9);
        const ng = ctx.createGain();
        ng.gain.value = level * 0.25;
        n.connect(ng).connect(lp);
        n.start(ctx.currentTime + 0.02);
      }
    }
    window.setTimeout(ring, every * 1000 + (clean ? 0 : Math.random() * 1200));
  };
  ring();
  return () => {
    stopped = true;
  };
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
