// Player settings + light local progress. localStorage can be missing or throw
// inside some embedded webviews, so every access is guarded.

export type Settings = { volume: number; sensitivity: number; reduceEffects: boolean };

const KEY = 'noge:settings';
const PROGRESS = 'noge:progress';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<T>) } : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — settings just won't persist */
  }
};

export const isTouch = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export const loadSettings = (): Settings =>
  read<Settings>(KEY, {
    volume: 0.7,
    sensitivity: 0.5,
    reduceEffects: isTouch() || window.innerWidth < 640,
  });

export const saveSettings = (s: Settings) => write(KEY, s);

export type Progress = { night: number; startedAt: number } | null;

export const loadProgress = (): Progress => {
  const p = read<{ night: number; startedAt: number }>(PROGRESS, { night: 0, startedAt: 0 });
  return p.night > 0 ? p : null;
};

export const saveProgress = (night: number) => write(PROGRESS, { night, startedAt: Date.now() });

export const CREDITS = {
  title: 'No One Gets Out',
  lines: [
    ['Story, direction & code', 'Chirag Deshmukh'],
    ['Built on', 'Reddit Devvit · React · three.js'],
    ['Sound', 'Synthesised live in your browser'],
  ],
} as const;
