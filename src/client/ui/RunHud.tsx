import { useEffect, useRef, useState } from 'react';
import { clock, fetchLeaderboard, formatTime, loadClock, MAX_CATCHES, tickClock, timeLeft, TIME_LIMIT, type Leaderboard } from '../interior/run';
import { fx } from '../interior/fx';
import { player } from '../interior/playerState';
import { input } from '../interior/input';
import { freshNight } from './night';
import { stopFlashback } from '../interior/flashback';
import { doorSlam, giggle, heartbeat, lockClunk, whisper } from '../audio/ambience';
import { playVoice, silence, stopVoices } from '../audio/voice';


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
        {board.escaped} answered her · {board.trapped} trapped in the dark
      </p>
    </div>
  );
};

/** "You answered her in 6:41.2": the time and the leaderboard on the end screen. */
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
  return (
    <div className="noge-result">
      {clock.done > 0 && (
        <p className="noge-result-time">
          You answered her in <b>{formatTime(clock.done, true)}</b>
          {board?.me && <span> · #{board.me.rank} on Reddit</span>}
        </p>
      )}
      <LeaderboardList board={board} loading={loading} />
    </div>
  );
};

/** Trapped in the dark: the game-over sequence. */
const Trapped = (p: { reason: 'caught' | 'time' }) => {
  useEffect(() => {
    stopFlashback();
    stopVoices();
    silence();
    player.locked = true;
    player.pinned = true;
    input.enabled = false;
    const hs: number[] = [];
    const at = (s: number, fn: () => void) => hs.push(window.setTimeout(fn, s * 1000));
    at(0.4, () => lockClunk());
    at(1.6, () => doorSlam());
    for (let i = 0; i < 9; i++) at(2.4 + i * (0.62 + i * 0.05), () => heartbeat(0.75 - i * 0.05));
    at(3.2, () => giggle(0.18));
    at(4.4, () => playVoice(p.reason === 'time' ? 'x_late' : 'x_stay', { close: true, gain: 1.25 }));
    at(8.5, () => whisper());
    // keep the screen black under the overlay
    const keep = window.setInterval(() => {
      fx.fade = 1;
    }, 200);
    return () => {
      hs.forEach((h) => window.clearTimeout(h));
      window.clearInterval(keep);
    };
  }, [p.reason]);

  return (
    <div className="noge-trapped" role="dialog" aria-label="Trapped in the dark">
      <p className="noge-trapped-l1">{p.reason === 'time' ? 'The clock runs out.' : 'She caught you again.'}</p>
      <p className="noge-trapped-l2">Every light in the house goes out. Somewhere in the dark, a bolt slides shut.</p>
      <h1>Trapped</h1>
      <p className="noge-trapped-tag">No one gets out.</p>
      <p className="noge-trapped-why">
        {p.reason === 'time'
          ? `You had ${Math.round(TIME_LIMIT / 60)} minutes to answer her. Now the house keeps you.`
          : `She caught you ${MAX_CATCHES} times. Now you stay in the dark with her.`}
      </p>
      {clock.started && <p className="noge-trapped-lasted">You lasted {formatTime(Math.min(clock.elapsed, TIME_LIMIT))}</p>}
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

/**
 * The night's clock (top of the screen) and the game-over screen. Mounted
 * inside the house; it also advances the clock every frame.
 */
export const RunHud = () => {
  const [left, setLeft] = useState<number | null>(null);
  const [over, setOver] = useState<'' | 'caught' | 'time'>('');
  const [strikes, setStrikes] = useState(0);
  const beat = useRef(0);

  useEffect(() => {
    loadClock();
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
      // the last minute: her heartbeat — no, yours
      if (running && input.enabled && s <= 60) {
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
    <div className={`noge-clock ${left <= 60 ? 'is-low' : ''}`} aria-label={`${left} seconds left`}>
      <span className="noge-clock-time">{formatTime(left)}</span>
      <span className="noge-clock-strikes" aria-label={`caught ${strikes} of ${MAX_CATCHES} times`}>
        {Array.from({ length: MAX_CATCHES }, (_, i) => (
          <i key={i} className={i < strikes ? 'is-used' : ''} />
        ))}
      </span>
    </div>
  );
};
