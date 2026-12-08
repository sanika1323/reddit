import { useEffect, useRef, useState } from 'react';
import {
  clock,
  fetchLeaderboard,
  formatTime,
  loadClock,
  MAX_CATCHES,
  startClock,
  tickClock,
  timeLeft,
  TIME_LIMIT,
  type Leaderboard,
  type TrapReason,
} from '../interior/run';
import { fx } from '../interior/fx';
import { player } from '../interior/playerState';
import { input } from '../interior/input';
import { storyDone } from '../interior/bedroomState';
import { stopFlashback } from '../interior/flashback';
import { creak, doorSlam, footstepsAbove, giggle, heartbeat, lockClunk, staticBurst, whisper } from '../audio/ambience';
import { breath, playVoice, silence, stopVoices } from '../audio/voice';
import { freshNight } from './night';

/** The fastest runs on Reddit. */
export const LeaderboardList = (p: { board: Leaderboard | null; loading?: boolean }) => {
  const { board } = p;
  if (!board) return <p className="noge-lb-empty">{p.loading ? 'Reading the guest book…' : 'The guest book could not be reached.'}</p>;
  return (
    <div className="noge-lb">
      <p className="noge-lb-title">Fastest to answer her</p>
      {board.top.length ? (
        <ol>
          {board.top.map((r, i) => (
            <li key={r.name} className={board.me && board.me.rank === i + 1 ? 'is-me' : ''}>
              <span className="noge-lb-rank">{i + 1}</span>
              <span className="noge-lb-name">u/{r.name}</span>
              <span className="noge-lb-time">{formatTime(r.seconds, true)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="noge-lb-empty">No one has answered her yet. Be the first.</p>
      )}
      {board.me && board.me.rank > board.top.length && (
        <p className="noge-lb-mine">
          Your best: #{board.me.rank} · {formatTime(board.me.seconds, true)}
        </p>
      )}
      <p className="noge-lb-stats">
        {board.escaped} escaped · {board.trapped} trapped in the dark
      </p>
    </div>
  );
};

/** The victory screen's numbers: time, coins, rating, and the leaderboard. */
export const RunResult = () => {
  const [board, setBoard] = useState<Leaderboard | null>(clock.board);
  const [loading, setLoading] = useState(!clock.board);
  useEffect(() => {
    if (clock.board) return;
    let alive = true;
    // the finish call may still be on its way: give it a moment, then read the board
    const h = window.setTimeout(() => {
      const ready = clock.board;
      void (ready ? Promise.resolve(ready) : fetchLeaderboard()).then((b) => {
        if (!alive) return;
        setBoard(b);
        setLoading(false);
      });
    }, 1200);
    return () => {
      alive = false;
      window.clearTimeout(h);
    };
  }, []);
  const coins = board?.coins ?? 0;
  return (
    <div className="noge-result">
      {clock.done > 0 && (
        <div className="noge-result-stats">
          <div>
            <span>Time</span>
            <b>{formatTime(clock.done, true)}</b>
          </div>
          <div>
            <span>Rating</span>
            <b className={`noge-rating is-${(board?.rating || '').toLowerCase()}`}>{board?.rating || '—'}</b>
          </div>
          <div>
            <span>Coins</span>
            <b className="noge-coins">{coins ? `+${coins}` : '—'}</b>
          </div>
        </div>
      )}
      {board && board.wallet > 0 && (
        <p className="noge-result-wallet">
          Your coins: {board.wallet}
          {board.me ? ` · #${board.me.rank} on Reddit` : ''}
        </p>
      )}
      {clock.done > 0 && board && board.recorded === null && (
        <p className="noge-lb-empty">This escape wasn't recorded (log in to Reddit to earn coins and a place on the board).</p>
      )}
      <LeaderboardList board={board} loading={loading} />
      <p className="noge-result-tip">Faster escapes earn more coins. Every new night has a new word to find.</p>
    </div>
  );
};

const TEXT: Record<TrapReason, { l1: string; why: string }> = {
  caught: { l1: 'She caught you again.', why: `She caught you ${MAX_CATCHES} times. Now you stay in the dark with her.` },
  time: { l1: 'The clock runs out.', why: `You had ${Math.round(TIME_LIMIT / 60)} minutes to answer her. Now the house keeps you.` },
  toys: { l1: 'You forgot her again.', why: 'Three wrong answers. She keeps you in her nursery, forever.' },
  maze: { l1: 'You stepped on her toys.', why: 'The floor gave way to small cold hands. The maze keeps you.' },
  phone: { l1: 'The line goes dead.', why: 'Two failed connections. Her room keeps you, the way it kept her.' },
};

/** Supernatural restraints closing in from the edges of the screen. */
const Restraints = () => (
  <svg className="noge-restraints" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
    {[
      'M-5 10 C 20 20, 30 45, 50 50',
      'M105 15 C 80 25, 70 40, 50 50',
      'M-5 85 C 20 75, 35 60, 50 50',
      'M105 90 C 85 70, 65 62, 50 50',
      'M30 -5 C 35 20, 45 35, 50 50',
      'M70 105 C 62 80, 55 65, 50 50',
    ].map((d, i) => (
      <path key={i} d={d} pathLength={1} style={{ animationDelay: `${0.5 + i * 0.12}s` }} />
    ))}
  </svg>
);

/** Trapped in the dark: the game-over sequence. */
const Trapped = (p: { reason: TrapReason }) => {
  const t = TEXT[p.reason];
  const bound = p.reason === 'caught' || p.reason === 'maze';
  useEffect(() => {
    stopFlashback();
    stopVoices();
    silence();
    player.locked = true;
    player.pinned = true;
    player.shake = 0.8;
    input.enabled = false;
    const hs: number[] = [];
    const at = (s: number, fn: () => void) => hs.push(window.setTimeout(fn, s * 1000));
    if (bound) {
      // the struggle: breath, the camera shaking against the hold
      at(0.3, () => breath(0.2));
      at(0.6, () => staticBurst(0.8, 0.12));
      [0.9, 1.5, 2.2].forEach((s) => at(s, () => (player.shake = 0.6)));
    }
    at(0.5, () => lockClunk());
    at(1.7, () => doorSlam());
    for (let i = 0; i < 9; i++) at(2.4 + i * (0.62 + i * 0.05), () => heartbeat(0.75 - i * 0.05));
    at(3.2, () => giggle(0.18));
    at(4.4, () => playVoice(p.reason === 'time' ? 'x_late' : 'x_stay', { close: true, gain: 1.25 }));
    at(8.5, () => whisper());
    // keep the world black under the overlay
    const keep = window.setInterval(() => {
      fx.fade = 1;
    }, 200);
    return () => {
      hs.forEach((h) => window.clearTimeout(h));
      window.clearInterval(keep);
    };
  }, [p.reason, bound]);

  return (
    <div className="noge-trapped" role="dialog" aria-label="Trapped in the dark">
      <img className="noge-trapped-girl" src="/ghost-girl.webp" alt="" aria-hidden />
      {bound && <Restraints />}
      <p className="noge-trapped-l1">{t.l1}</p>
      <p className="noge-trapped-l2">Every light in the house goes out. Somewhere in the dark, a bolt slides shut.</p>
      <h1>Trapped</h1>
      <p className="noge-trapped-tag">No one gets out.</p>
      <p className="noge-trapped-why">{t.why}</p>
      {clock.started && <p className="noge-trapped-lasted">You lasted {formatTime(Math.min(clock.elapsed, TIME_LIMIT))} · no coins</p>}
      <div className="noge-trapped-buttons">
        <button type="button" onClick={() => freshNight(true)}>
          Try again
        </button>
        <button type="button" onClick={() => freshNight(false)}>
          Back to the gate
        </button>
      </div>
    </div>
  );
};

/** The house gets worse as the clock runs down: whispers, footsteps, flickers. */
const haunt = (pressure: number) => {
  const roll = Math.random();
  if (roll < 0.3) whisper();
  else if (roll < 0.55) footstepsAbove();
  else if (roll < 0.75) creak(0.08 + pressure * 0.08);
  else {
    staticBurst(0.3, 0.04 + pressure * 0.05);
    fx.distort = Math.max(fx.distort, 0.15 + pressure * 0.3);
  }
  if (pressure > 0.6 && Math.random() < 0.4) breath(0.1);
};

/**
 * The night's clock (top of the screen) and the game-over screen. Mounted
 * inside the house; it starts the clock as you step in and advances it every frame.
 */
export const RunHud = () => {
  const [left, setLeft] = useState<number | null>(null);
  const [over, setOver] = useState<'' | TrapReason>('');
  const [strikes, setStrikes] = useState(0);
  const beat = useRef(0);
  const nextHaunt = useRef(25);

  useEffect(() => {
    loadClock();
    // the clock starts the moment you are inside the house
    if (!storyDone()) startClock();
    let raf = 0;
    let last = performance.now();
    let shown = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      tickClock(dt);
      if (clock.over) {
        setOver(clock.over);
        return;
      }
      const running = clock.started && !clock.done;
      const s = running ? Math.ceil(timeLeft()) : -1;
      if (s !== shown) {
        shown = s;
        setLeft(running ? s : null);
        setStrikes(clock.catches);
      }
      if (!running || !input.enabled) return;
      // tension rises with the clock: hauntings come more often as time runs out
      const pressure = Math.min(1, clock.elapsed / TIME_LIMIT);
      nextHaunt.current -= dt;
      if (nextHaunt.current <= 0) {
        haunt(pressure);
        nextHaunt.current = 30 - pressure * 22 + Math.random() * 8;
      }
      // the last minute: a heartbeat — yours
      if (s <= 60) {
        beat.current -= dt;
        if (beat.current <= 0) {
          heartbeat(0.35 + (60 - s) * 0.006);
          beat.current = 0.5 + s * 0.012;
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (over) return <Trapped reason={over} />;
  if (left === null) return null;
  return (
    <div className={`noge-runclock ${left <= 60 ? 'is-low' : ''}`} aria-label={`${left} seconds left`}>
      <span className="noge-runclock-time">{formatTime(left)}</span>
      <span className="noge-runclock-strikes" aria-label={`caught ${strikes} of ${MAX_CATCHES} times`}>
        {Array.from({ length: MAX_CATCHES }, (_, i) => (
          <i key={i} className={i < strikes ? 'is-used' : ''} />
        ))}
      </span>
    </div>
  );
};
