import { useEffect, useRef, useState } from 'react';
import { game } from '../interior/nurseryState';
import { fx } from '../interior/fx';
import { memory } from '../interior/memoryState';
import { mazeState } from '../interior/maze';
import { LetterLock } from './LetterLock';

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
  const [line, setLine] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    let raf = 0;
    let lastAtt: number | null = null;
    let lastFound = '';
    let lastShowFound = false;
    let lastLock = false;
    let lastPeek = '';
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
    return () => cancelAnimationFrame(raf);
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
      {line && (
        <p key={line.id} className="noge-toast noge-game-line">
          {line.text}
        </p>
      )}
    </>
  );
};
