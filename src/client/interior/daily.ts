import { WORD_POOL } from './words';

// The daily challenge: one shared seed per UTC day, so every player on Reddit
// gets the same word, maze, letter doors, clues and toy sequence.

/** UTC date key, e.g. "2026-12-05". `#day=YYYY-MM-DD` overrides it (testing). */
export const dayKey = (): string => {
  const m = /day=(\d{4}-\d{2}-\d{2})/.exec(
    typeof window !== 'undefined' ? window.location.hash : ''
  );
  return m?.[1] ?? new Date().toISOString().slice(0, 10);
};

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** Which playthrough this is: bumped on every New Game, so each new game gets new letters. */
export const runId = (): number => {
  try {
    return Number(window.localStorage.getItem('noge:run') ?? '0') || 0;
  } catch {
    return 0;
  }
};

export const nextRun = () => {
  try {
    window.localStorage.setItem('noge:run', String(runId() + 1));
  } catch {
    /* storage unavailable */
  }
};

/** Deterministic PRNG (mulberry32) for a named stream of this playthrough's challenge. */
export const dailyRng = (stream: string) => {
  let a = hash(`${dayKey()}:${runId()}:${stream}`);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * The word that opens her chest. Every playthrough (every New Game / Play
 * again) draws a fresh one at random from a large pool of real five-letter
 * words; a word does not come back until the whole pool has been used.
 */
const RUN_WORD = () => `noge:runword:${runId()}`;
const USED = 'noge:usedwords';

const pickFreshWord = () => {
  let used: string[] = [];
  try {
    used = JSON.parse(window.localStorage.getItem(USED) ?? '[]') as string[];
  } catch {
    used = [];
  }
  let left = WORD_POOL.filter((w) => !used.includes(w));
  if (!left.length) {
    used = [];
    left = [...WORD_POOL];
  }
  const word = left[Math.floor(Math.random() * left.length)] ?? 'HAUNT';
  try {
    window.localStorage.setItem(USED, JSON.stringify([...used, word]));
    window.localStorage.setItem(RUN_WORD(), word);
  } catch {
    /* storage unavailable: the word still holds for this page */
  }
  return word;
};

let memo: { run: number; word: string } | null = null;

export const dailyWord = () => {
  const run = runId();
  if (memo?.run === run) return memo.word;
  let word: string | null;
  try {
    word = window.localStorage.getItem(RUN_WORD());
  } catch {
    word = null;
  }
  if (!word || !WORD_POOL.includes(word)) word = pickFreshWord();
  memo = { run, word };
  return word;
};
