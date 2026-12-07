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
 * Her words: real five-letter words (each with five different letters) from
 * her story: a lonely child, a telephone nobody answered, waiting by the window.
 */
export const WORDS = [
  'ALONE', 'PHONE', 'CHILD', 'VOICE', 'HOPED', 'DIALS', 'RINGS', 'CRIED', 'TEARS', 'NIGHT',
  'LIGHT', 'GHOST', 'DREAM', 'WAITS', 'HOUSE', 'HEART', 'MOURN', 'YEARN', 'LOVED', 'ANGEL',
].filter((w) => w.length === 5 && new Set(w).size === 5);

export const dailyWord = () => {
  const r = dailyRng('word');
  return WORDS[Math.floor(r() * WORDS.length)] ?? 'HAUNT';
};
