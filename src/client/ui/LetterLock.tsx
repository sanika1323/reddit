import { useEffect, useRef, useState } from 'react';
import { lockHook, mazeState } from '../interior/maze';
import { player } from '../interior/playerState';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * The brass letter lock on the nursery chest: five dials. Scroll, click the
 * arrows or just type. Esc closes it.
 */
export const LetterLock = (p: { found: string[] }) => {
  const [dials, setDials] = useState<number[]>(() => {
    // start the dials on the letters you found, in the order you found them
    const start = p.found.map((ch) => ABC.indexOf(ch)).filter((i) => i >= 0);
    return [0, 1, 2, 3, 4].map((i) => start[i] ?? 0);
  });
  const [cursor, setCursor] = useState(0);
  const [state, setState] = useState<'idle' | 'wrong' | 'right'>('idle');
  const box = useRef<HTMLDivElement>(null);

  const close = () => {
    mazeState.lockOpen = false;
    player.locked = false;
  };
  const spin = (i: number, d: number) =>
    setDials((v) => v.map((x, k) => (k === i ? (x + d + 26) % 26 : x)));
  const submit = () => {
    const word = dials.map((i) => ABC[i]).join('');
    const ok = lockHook.submit?.(word) ?? false;
    setState(ok ? 'right' : 'wrong');
    if (!ok) {
      setCursor(0);
      window.setTimeout(() => setState('idle'), 700);
    }
  };

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') return close();
      if (e.key === 'Enter') return submit();
      if (e.key === 'ArrowLeft') return setCursor((c) => (c + 4) % 5);
      if (e.key === 'ArrowRight') return setCursor((c) => (c + 1) % 5);
      if (e.key === 'ArrowUp') return spin(cursor, -1);
      if (e.key === 'ArrowDown') return spin(cursor, 1);
      if (e.key === 'Backspace') return setCursor((c) => (c + 4) % 5);
      const ch = e.key.toUpperCase();
      if (ch.length === 1 && ABC.includes(ch)) {
        setDials((v) => v.map((x, k) => (k === cursor ? ABC.indexOf(ch) : x)));
        setCursor((c) => Math.min(4, c + 1));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return (
    <div
      className="noge-lock"
      role="dialog"
      aria-label="Letter lock"
      ref={box}
      tabIndex={-1}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <p className="noge-lock-title">Her little box</p>
      <div className={`noge-lock-dials is-${state}`}>
        {dials.map((d, i) => (
          <div
            key={i}
            className={`noge-dial ${i === cursor ? 'is-on' : ''}`}
            onClick={() => setCursor(i)}
            onWheel={(e) => spin(i, e.deltaY > 0 ? 1 : -1)}
          >
            <button aria-label="previous letter" onClick={() => spin(i, -1)}>
              ▲
            </button>
            <span className="noge-dial-prev">{ABC[(d + 25) % 26]}</span>
            <span className="noge-dial-cur">{ABC[d]}</span>
            <span className="noge-dial-next">{ABC[(d + 1) % 26]}</span>
            <button aria-label="next letter" onClick={() => spin(i, 1)}>
              ▼
            </button>
          </div>
        ))}
      </div>
      <p className="noge-lock-found">
        {p.found.length
          ? `Letters found: ${p.found.join(' · ')}`
          : 'You have not found any letters yet.'}
      </p>
      <div className="noge-lock-actions">
        <button onClick={close}>Step back</button>
        <button className="is-main" onClick={submit}>
          Open
        </button>
      </div>
    </div>
  );
};
