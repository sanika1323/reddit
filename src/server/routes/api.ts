import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type { InitResponse, LeaderboardResponse } from '../../shared/api';

type ErrorResponse = {
  status: 'error';
  message: string;
};

// The night's clock: ten minutes from her first game to her telephone (keep in
// step with TIME_LIMIT in src/client/interior/run.ts). A few seconds of slack
// for the round trip.
const TIME_LIMIT = 10 * 60;
const MIN_SECONDS = 30;

const BEST = 'lb:best';
const START = (user: string) => `run:start:${user}`;
const ESCAPED = 'stats:escaped';
const TRAPPED = 'stats:trapped';
const WALLET = (user: string) => `coins:${user}`;

/** Coins for an escape (keep in step with coinsFor in src/client/interior/run.ts). */
const coinsFor = (seconds: number) => 100 + Math.round(((Math.max(0, TIME_LIMIT - seconds) / TIME_LIMIT) * 900) / 10) * 10;
const ratingFor = (seconds: number) => (seconds < 240 ? 'S' : seconds < 360 ? 'A' : seconds < 480 ? 'B' : 'C');

const num = (v: string | undefined) => (v ? Number(v) || 0 : 0);

const leaderboard = async (user: string | undefined, recorded: number | null, coins = 0): Promise<LeaderboardResponse> => {
  const [rows, escaped, trapped] = await Promise.all([redis.zRange(BEST, 0, 9), redis.get(ESCAPED), redis.get(TRAPPED)]);
  let me: LeaderboardResponse['me'] = null;
  if (user) {
    const [rank, score] = await Promise.all([redis.zRank(BEST, user), redis.zScore(BEST, user)]);
    if (rank !== undefined && score !== undefined) me = { rank: rank + 1, seconds: score };
  }
  const wallet = user ? num(await redis.get(WALLET(user))) : 0;
  return {
    top: rows.map((r) => ({ name: r.member, seconds: r.score })),
    me,
    recorded,
    coins,
    wallet,
    rating: recorded !== null ? ratingFor(recorded) : '',
    escaped: num(escaped),
    trapped: num(trapped),
  };
};

export const api = new Hono();

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'postId is required but missing from context' }, 400);
  }
  const username = await reddit.getCurrentUsername();
  return c.json<InitResponse>({ type: 'init', postId, username: username ?? 'anonymous' });
});

/** Her first game began: remember when, so a finished time can be checked. */
api.post('/run/start', async (c) => {
  const user = await reddit.getCurrentUsername();
  if (user) {
    await redis.set(START(user), String(Date.now()), { expiration: new Date(Date.now() + 24 * 3600 * 1000) });
  }
  return c.json({ ok: true });
});

/** She was answered: record the time (best time per redditor) and return the board. */
api.post('/run/finish', async (c) => {
  const user = await reddit.getCurrentUsername();
  const body = await c.req.json<{ seconds?: number }>().catch(() => ({ seconds: 0 }));
  const seconds = Math.round((Number(body.seconds) || 0) * 10) / 10;
  let recorded: number | null = null;
  let coins = 0;
  if (user && seconds >= MIN_SECONDS && seconds <= TIME_LIMIT + 5) {
    const started = num(await redis.get(START(user)));
    // the run must have been started, and can't have taken less time than has really passed
    const wall = started ? (Date.now() - started) / 1000 : 0;
    if (started && wall + 5 >= seconds) {
      const best = await redis.zScore(BEST, user);
      if (best === undefined || seconds < best) await redis.zAdd(BEST, { member: user, score: seconds });
      await redis.del(START(user));
      await redis.incrBy(ESCAPED, 1);
      // only a real escape earns coins
      coins = coinsFor(seconds);
      await redis.incrBy(WALLET(user), coins);
      recorded = seconds;
    }
  }
  return c.json<LeaderboardResponse>(await leaderboard(user, recorded, coins));
});

/** Trapped in the dark: count it. */
api.post('/run/trapped', async (c) => {
  await redis.incrBy(TRAPPED, 1);
  return c.json({ ok: true });
});

api.get('/run/leaderboard', async (c) => {
  const user = await reddit.getCurrentUsername();
  return c.json<LeaderboardResponse>(await leaderboard(user, null));
});
