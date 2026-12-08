// The whole night against the clock.
//
// The clock starts when her first game begins (the nursery passage) and stops
// the moment you answer her telephone. You have TIME_LIMIT seconds end to end.
// If the clock runs out — or she catches you MAX_CATCHES times in the passage —
// the lights die, a bolt slides home and you are trapped in the dark: game over.
// A finished run's time goes to the Reddit leaderboard (fastest first).
import { runId } from './daily';
import { player } from './playerState';
import { input } from './input';

/** Ten minutes, end to end. */
export const TIME_LIMIT = 10 * 60;
/** Caught this many times in "Don't let her move" and she keeps you. */
export const MAX_CATCHES = 2;

export type TrapReason = 'caught' | 'time' | 'toys' | 'maze' | 'phone';

type Saved = {
  elapsed: number;
  started: boolean;
  over: TrapReason | '';
  /** final time in seconds once she has been answered (0 = not yet) */
  done: number;
  catches: number;
};

export const clock = {
  elapsed: 0,
  started: false,
  over: '' as TrapReason | '',
  done: 0,
  catches: 0,
  /** which run this state belongs to */
  run: -1,
  /** the leaderboard after a finished run (filled in when the server answers) */
  board: null as Leaderboard | null,
};

export type LeaderRow = { name: string; seconds: number };
export type Leaderboard = {
  top: LeaderRow[];
  /** coins this run earned (0 if not recorded) and the redditor's total */
  coins: number;
  wallet: number;
  rating: string;
  me: { rank: number; seconds: number } | null;
  /** this run's time, as the server recorded it (null if it could not record it) */
  recorded: number | null;
  escaped: number;
  trapped: number;
};

const key = (run = runId()) => `noge:clock:${run}`;

const read = (run: number): Saved | null => {
  try {
    const raw = window.localStorage.getItem(key(run));
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
};

const save = () => {
  try {
    const s: Saved = { elapsed: clock.elapsed, started: clock.started, over: clock.over, done: clock.done, catches: clock.catches };
    window.localStorage.setItem(key(clock.run), JSON.stringify(s));
  } catch {
    /* storage unavailable: the clock still runs for this visit */
  }
};

/** Load this run's clock (call when you enter the house). */
export const loadClock = () => {
  const run = runId();
  const s = read(run);
  clock.run = run;
  clock.elapsed = s?.elapsed ?? 0;
  clock.started = s?.started ?? false;
  clock.over = s?.over ?? '';
  clock.done = s?.done ?? 0;
  clock.catches = s?.catches ?? 0;
  clock.board = null;
};

/** Is the current run lost (trapped in the dark)? Used by the title screen. */
export const runIsOver = () => Boolean(read(runId())?.over);

const post = (path: string, body: unknown = {}) =>
  fetch(`/api/run/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Her first game begins: the clock starts (once per run). */
export const startClock = () => {
  if (clock.started || clock.over || clock.done) return;
  clock.started = true;
  clock.elapsed = 0;
  save();
  void post('start').catch(() => undefined);
};

let saveIn = 0;
/** Advance the clock; called every frame by the HUD. */
export const tickClock = (dt: number) => {
  if (!clock.started || clock.over || clock.done) return;
  if (!input.enabled) return; // paused
  clock.elapsed += dt;
  saveIn -= dt;
  if (saveIn <= 0) {
    saveIn = 1;
    save();
  }
  if (clock.elapsed >= TIME_LIMIT) {
    clock.elapsed = TIME_LIMIT;
    trap('time');
  }
};

export const timeLeft = () => Math.max(0, TIME_LIMIT - clock.elapsed);

/** She caught you in the passage. Returns true if that was the last chance. */
export const addCatch = () => {
  clock.catches++;
  save();
  return clock.catches >= MAX_CATCHES;
};

/** Game over: trapped in the dark. */
export const trap = (reason: TrapReason) => {
  if (clock.over || clock.done) return;
  clock.over = reason;
  save();
  player.locked = true;
  player.pinned = true;
  void post('trapped', { reason }).catch(() => undefined);
};

/** You answered her: the clock stops and the time goes to the leaderboard. */
export const stopClock = () => {
  if (!clock.started || clock.over || clock.done) return;
  clock.done = Math.max(1, Math.round(clock.elapsed * 10) / 10);
  save();
  void post('finish', { seconds: clock.done })
    .then((r) => (r.ok ? (r.json() as Promise<Leaderboard>) : null))
    .then((b) => {
      if (b) clock.board = b;
    })
    .catch(() => undefined);
};

/** Read the leaderboard (title screen, end screen). */
export const fetchLeaderboard = (): Promise<Leaderboard | null> =>
  fetch('/api/run/leaderboard')
    .then((r) => (r.ok ? (r.json() as Promise<Leaderboard>) : null))
    .catch(() => null);

/** Coins for an escape: the faster you answer her, the more you earn. */
export const coinsFor = (seconds: number) => {
  const left = Math.max(0, TIME_LIMIT - seconds);
  return 100 + Math.round((left / TIME_LIMIT) * 900 / 10) * 10;
};
/** S under 4 minutes, A under 6, B under 8, C otherwise. */
export const ratingFor = (seconds: number) => (seconds < 240 ? 'S' : seconds < 360 ? 'A' : seconds < 480 ? 'B' : 'C');

/** "4:07.3" */
export const formatTime = (seconds: number, tenths = false) => {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const t = tenths ? `.${Math.floor((rest - whole) * 10)}` : '';
  return `${m}:${String(whole).padStart(2, '0')}${t}`;
};
