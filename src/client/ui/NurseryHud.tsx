import { useEffect, useRef, useState } from 'react';
import { game } from '../interior/nurseryState';
import { fx } from '../interior/fx';
import { memory } from '../interior/memoryState';
import { mazeState } from '../interior/maze';
import { LetterLock } from './LetterLock';
import { bedroom, bedroomHook } from '../interior/bedroomState';
import { subtitles } from '../audio/voice';
<<<<<<< HEAD
import { NoteText, PhonePuzzle } from './PhonePuzzle';
import { phoneHook } from '../interior/phoneState';
import { Flashback } from './Flashback';
import { RunHud, RunResult } from './RunHud';
import { freshNight } from './night';
=======
import { nextRun } from '../interior/daily';
import { NoteText, PhonePuzzle } from './PhonePuzzle';
import { phoneHook } from '../interior/phoneState';
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0

/**
 * Minimal overlay for the nursery game: the remaining time, one line of
 * instruction, and the black-out / flash used by the capture and the ending.
 * The game itself is read from the lights and the doll, not from this HUD.
 */
export const NurseryHud = () => {
  const black = useRef<HTMLDivElement>(null);
  const white = useRef<HTMLDivElement>(null);
  const blood = useRef<HTMLDivElement>(null);
  const [secs, setSecs] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<number | null>(null);
  const [found, setFound] = useState<string>('');
  const [showFound, setShowFound] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  const [peek, setPeek] = useState('');
  const [sub, setSub] = useState<{ id: number; text: string } | null>(null);
  const [prompt, setPrompt] = useState('');
  const [goals, setGoals] = useState<{ title: string; items: Array<{ text: string; done: boolean }> } | null>(null);
  const [holding, setHolding] = useState('');
  const [photo, setPhoto] = useState(false);
  const [ending, setEnding] = useState(false);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [banner, setBanner] = useState('');
  const [log, setLog] = useState<string[] | null>(null);
  const sepia = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    let raf = 0;
    let lastAtt: number | null = null;
    let lastFound = '';
    let lastShowFound = false;
    let lastLock = false;
    let lastPeek = '';
    let lastSub = 0;
    let subOn = false;
    let lastPrompt = '';
    let lastGoals = '';
    let lastHolding = '';
    let lastPhoto = false;
    let lastEnding = false;
    let lastReading = false;
    let lastFailed = false;
    let lastBanner = '';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'l' || e.key === 'L') setLog((v) => (v ? null : [...subtitles.log].reverse().slice(0, 14)));
    };
    window.addEventListener('keydown', onKey);
    let lastSecs: number | null = null;
    let lastMsg = fx.msgId;
    let hideAt = 0;
    let last = performance.now();
    let canvas: HTMLCanvasElement | null = null;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (black.current) black.current.style.opacity = String(fx.fade);
      if (white.current) white.current.style.opacity = String(fx.flash);
      if (blood.current) blood.current.style.opacity = String(fx.blood * 0.85);
      fx.blood = Math.max(0, fx.blood - dt * 1.4);
      // screen distortion: the picture tears, skews and bleeds for a moment
      if (!canvas || !canvas.isConnected) canvas = document.querySelector('.noge-interior canvas') ?? document.querySelector('canvas');
      if (canvas) {
        const d = fx.distort;
        if (d > 0.01) {
          const j = d * d;
          canvas.style.transform = `translate(${(Math.random() - 0.5) * 26 * j}px, ${(Math.random() - 0.5) * 18 * j}px) skewX(${(Math.random() - 0.5) * 7 * j}deg) scale(${1 + 0.05 * j})`;
          canvas.style.filter = `contrast(${1 + 0.7 * j}) saturate(${1 + 1.2 * j}) hue-rotate(${(Math.random() - 0.5) * 50 * j}deg) brightness(${1 + (Math.random() - 0.3) * 0.6 * j})`;
        } else if (canvas.style.transform) {
          canvas.style.transform = '';
          canvas.style.filter = '';
        }
      }
      fx.distort = Math.max(0, fx.distort - dt * 1.1);
      const s = game.timer ? Math.ceil(game.timeLeft) : null;
      const f = mazeState.found.join('');
      if (f !== lastFound) {
        lastFound = f;
        setFound(f);
      }
      const sf = mazeState.revealed && !mazeState.solved;
      if (sf !== lastShowFound) {
        lastShowFound = sf;
        setShowFound(sf);
      }
      if (mazeState.lockOpen !== lastLock) {
        lastLock = mazeState.lockOpen;
        setLockOpen(lastLock);
      }
      // subtitles for her voice
      const nowMs = performance.now();
      if (subtitles.id !== lastSub) {
        lastSub = subtitles.id;
        subOn = true;
        setSub({ id: subtitles.id, text: subtitles.text });
      } else if (subOn && nowMs > subtitles.until) {
        subOn = false;
        setSub(null);
      }
      if (bedroom.prompt !== lastPrompt) {
        lastPrompt = bedroom.prompt;
        setPrompt(lastPrompt);
      }
      const gk = bedroom.goalTitle + bedroom.goals.map((g) => g.text + (g.done ? '1' : '0')).join('|');
      if (gk !== lastGoals) {
        lastGoals = gk;
        setGoals(bedroom.goalTitle ? { title: bedroom.goalTitle, items: bedroom.goals.map((g) => ({ ...g })) } : null);
      }
      if (bedroom.holding !== lastHolding) {
        lastHolding = bedroom.holding;
        setHolding(lastHolding);
      }
      const ph = nowMs < bedroom.photoUntil;
      if (ph !== lastPhoto) {
        lastPhoto = ph;
        setPhoto(ph);
      }
      if (bedroom.reading !== lastReading) {
        lastReading = bedroom.reading;
        setReading(lastReading);
      }
      if (bedroom.failed !== lastFailed) {
        lastFailed = bedroom.failed;
        setFailed(lastFailed);
      }
      if (bedroom.banner !== lastBanner) {
        lastBanner = bedroom.banner;
        setBanner(lastBanner);
      }
      if (bedroom.ending !== lastEnding) {
        lastEnding = bedroom.ending;
        setEnding(lastEnding);
      }
      if (sepia.current) sepia.current.style.opacity = String(fx.memory * 0.75);
      fx.memory = Math.max(0, fx.memory - dt * 0.35);
      if (mazeState.peek !== lastPeek) {
        lastPeek = mazeState.peek;
        setPeek(lastPeek);
      }
      const att = memory.showAttempts ? memory.attempts : null;
      if (att !== lastAtt) {
        lastAtt = att;
        setAttempts(att);
      }
      if (s !== lastSecs) {
        lastSecs = s;
        setSecs(s);
      }
      if (fx.msgId !== lastMsg) {
        lastMsg = fx.msgId;
        setLine({ id: fx.msgId, text: fx.msg });
        hideAt = performance.now() + 4200;
      }
      if (hideAt && performance.now() > hideAt) {
        hideAt = 0;
        setLine(null);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <>
      <div ref={black} className="noge-blackout" aria-hidden />
      <div ref={white} className="noge-flash" aria-hidden />
      <div ref={blood} className="noge-blood" aria-hidden />
      {peek && (
        <div className="noge-keyhole" aria-label={`Through the keyhole: ${peek}`}>
          <span>{peek}</span>
        </div>
      )}
      {showFound && (
        <p className="noge-letters" aria-label="letters found">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={found[i] ? 'is-found' : ''}>
              {found[i] ?? ''}
            </span>
          ))}
        </p>
      )}
      {lockOpen && <LetterLock found={found.split('')} />}
      <div ref={sepia} className="noge-sepia" aria-hidden />
      {photo && (
        <div className="noge-photo" aria-label="An old photograph of the girl">
          <img src="/photo-girl.webp" alt="" />
        </div>
      )}
      <Flashback />
      {sub && (
        <p key={sub.id} className="noge-subtitle">
          {sub.text}
        </p>
      )}
      {prompt && <p className="noge-prompt">{prompt}</p>}
      {goals && !ending && (
        <div className="noge-goals" aria-label="What to do">
          <p className="noge-goals-title">{goals.title}</p>
          <ul>
            {goals.items.map((g) => (
              <li key={g.text} className={g.done ? 'done' : ''}>
                <span aria-hidden="true">{g.done ? '✓' : '○'}</span> {g.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      {holding && !failed && (
        <div className="noge-actions">
          <button type="button" onClick={() => bedroomHook.act?.('use')}>
            {reading ? 'Put it down' : 'Use'}
          </button>
        </div>
      )}
      <PhonePuzzle />
      {reading && (
<<<<<<< HEAD
        <div className="noge-repairnote" role="dialog" aria-label="A note on her nightstand">
=======
        <div className="noge-note" role="dialog" aria-label="A note on her nightstand">
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
          <NoteText />
        </div>
      )}
      {banner && <p className="noge-banner">{banner}</p>}
      {failed && (
        <div className="noge-fail" role="dialog" aria-label="The line went dead">
          <h1>The line went dead</h1>
          <p className="noge-ending-tag">“You couldn&apos;t hear me either...”</p>
          <div className="noge-fail-buttons">
            <button type="button" onClick={() => phoneHook.retry?.()}>
              Try the wires again
            </button>
            <button
              type="button"
<<<<<<< HEAD
              onClick={() => freshNight(false)}
=======
              onClick={() => {
                nextRun();
                window.location.hash = '';
                window.location.reload();
              }}
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
            >
              Start over
            </button>
          </div>
        </div>
      )}
      {log && (
        <div className="noge-log" aria-label="What she said">
          <p className="noge-log-title">What she said (L to close)</p>
          {log.length ? log.map((l, i) => <p key={i}>{l}</p>) : <p>Nothing yet.</p>}
        </div>
      )}
      {ending && (
        <div className="noge-ending" role="dialog" aria-label="The end">
          <h1>No One Gets Out</h1>
          <p className="noge-ending-tag">“Unless someone answers.”</p>
          <p className="noge-ending-text">
            She called every night, and nobody heard her. Tonight, someone did. The house is quiet now; the telephone will not ring again.
          </p>
          <RunResult />
          <button type="button" onClick={() => freshNight(true)}>
            Play again
          </button>
        </div>
      )}
      {attempts !== null && (
        <p className="noge-attempts" aria-label={`${attempts} attempts left`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < attempts ? 'is-left' : ''} />
          ))}
        </p>
      )}
      {secs !== null && (
        <p className={`noge-count ${secs <= 10 ? 'is-low' : ''}`} aria-live="off">
          {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
        </p>
      )}
      <RunHud />
      {line && (
        <p key={line.id} className="noge-toast noge-game-line">
          {line.text}
        </p>
      )}
    </>
  );
};
