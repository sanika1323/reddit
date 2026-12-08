import { useEffect, useRef, useState } from 'react';
import {
  canTest,
  complete,
  connect,
  disconnect,
  MAX_ATTEMPTS,
  phone,
  phoneHook,
  TERMINALS,
  WIRES,
  type Terminal,
  type WireColor,
} from '../interior/phoneState';

// THE LAST CONNECTION — the inside of her telephone, close up. Four wires,
// four terminals, a faded diagram glued inside the casing, three tries.

const COLOR: Record<WireColor, { base: string; dark: string; name: string }> = {
  red: { base: '#b3261e', dark: '#5e130f', name: 'Red' },
  green: { base: '#2f7a3a', dark: '#163b1c', name: 'Green' },
  yellow: { base: '#c9a227', dark: '#6b5512', name: 'Yellow' },
  blue: { base: '#2a55a8', dark: '#132a55', name: 'Blue' },
};
/** where each wire comes out of the cable, and where its loose end rests */
const ORIGIN: Record<WireColor, { x: number; y: number }> = {
  red: { x: 168, y: 470 },
  green: { x: 172, y: 486 },
  yellow: { x: 176, y: 502 },
  blue: { x: 180, y: 518 },
};
const REST: Record<WireColor, { x: number; y: number }> = {
  red: { x: 300, y: 312 },
  green: { x: 330, y: 372 },
  yellow: { x: 310, y: 432 },
  blue: { x: 340, y: 492 },
};
/** terminal screws on the block (the wire end seats just left of each) */
const TERM: Record<Terminal, { x: number; y: number }> = {
  A: { x: 742, y: 214 },
  B: { x: 742, y: 300 },
  C: { x: 742, y: 386 },
  D: { x: 742, y: 472 },
};
const SEAT = (t: Terminal) => ({ x: TERM[t].x - 34, y: TERM[t].y });

const words = (n: number) => (n === 3 ? 'Three remaining' : n === 2 ? 'Two remaining' : n === 1 ? 'One remaining' : 'None remaining');

/** The small engraved symbol beside each terminal. */
const Glyph = (p: { t: Terminal; x: number; y: number }) => {
  const { x, y } = p;
  const s = { stroke: '#c8b48a', strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round' as const };
  if (p.t === 'A')
    return (
      <g {...s}>
        <line x1={x - 8} y1={y} x2={x + 8} y2={y} />
        <line x1={x} y1={y - 8} x2={x} y2={y + 8} />
      </g>
    );
  if (p.t === 'B')
    return (
      <g {...s}>
        <line x1={x - 8} y1={y} x2={x + 8} y2={y} />
      </g>
    );
  if (p.t === 'C')
    return (
      <g {...s}>
        <path d={`M${x - 8} ${y + 6} Q${x - 7} ${y - 9} ${x} ${y - 9} Q${x + 7} ${y - 9} ${x + 8} ${y + 6} Z`} />
        <circle cx={x} cy={y + 9} r={2} />
      </g>
    );
  return (
    <g {...s}>
      <line x1={x} y1={y - 9} x2={x} y2={y} />
      <line x1={x - 9} y1={y} x2={x + 9} y2={y} />
      <line x1={x - 6} y1={y + 4} x2={x + 6} y2={y + 4} />
      <line x1={x - 3} y1={y + 8} x2={x + 3} y2={y + 8} />
    </g>
  );
};

export const NoteText = () => (
  <>
<<<<<<< HEAD
    <p className="noge-repairnote-head">Telephone repair service: work note</p>
=======
    <p className="noge-note-head">Telephone repair service: work note</p>
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
    <p>Telephone in the little girl&apos;s room. Someone has rewired it wrong. It rings, but nobody on the other end can hear her.</p>
    <p>To put it right:</p>
    <ul>
      <li>Red always goes to the bell.</li>
      <li>Green goes to earth, as always.</li>
      <li>Never put yellow on the negative line. It kills the voice.</li>
    </ul>
<<<<<<< HEAD
    <p className="noge-repairnote-sign">J. Mercer, line repairs</p>
=======
    <p className="noge-note-sign">J. Mercer, line repairs</p>
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
  </>
);

export const PhonePuzzle = () => {
  const [, setV] = useState(0);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<WireColor | null>(null);
  const [drag, setDrag] = useState<{ w: WireColor; x: number; y: number; moved: boolean } | null>(null);
  const [sparks, setSparks] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [showNote, setShowNote] = useState(false);
  const [now, setNow] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  const sparkId = useRef(0);

  // follow the shared puzzle state
  useEffect(() => {
    let raf = 0;
    let last = -1;
    let lastOpen = false;
    let flashing = false;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (phone.version !== last) {
        last = phone.version;
        setV(last);
      }
      if (phone.open !== lastOpen) {
        lastOpen = phone.open;
        setOpen(lastOpen);
        if (!lastOpen) {
          setSelected(null);
          setDrag(null);
          setShowNote(false);
        }
      }
      const f = performance.now() < phone.wrongUntil;
      if (f || flashing) {
        flashing = f;
        setNow(performance.now());
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const spark = (x: number, y: number) => {
    const id = ++sparkId.current;
    setSparks((s) => [...s, { id, x, y }]);
    window.setTimeout(() => setSparks((s) => s.filter((k) => k.id !== id)), 520);
  };

  const attach = (w: WireColor, t: Terminal) => {
    if (connect(w, t)) {
      const s = SEAT(t);
      spark(s.x + 20, s.y);
      phoneHook.click?.(Math.random() < 0.6);
    }
    setSelected(null);
  };
  const detach = (w: WireColor) => {
    if (disconnect(w)) phoneHook.click?.(false);
  };

  // keyboard: 1–4 pick a wire, A–D screw it down, X loosen it, T / Enter / E test
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const n = ['1', '2', '3', '4'].indexOf(k);
      if (n >= 0) {
        setSelected(WIRES[n] ?? null);
        e.preventDefault();
        return;
      }
      if (['a', 'b', 'c', 'd'].includes(k) && selected) {
        attach(selected, k.toUpperCase() as Terminal);
        e.preventDefault();
        return;
      }
      if ((k === 'x' || k === 'backspace') && selected) {
        detach(selected);
        e.preventDefault();
        return;
      }
      if (k === 't' || k === 'enter' || k === 'e') {
        phoneHook.test?.();
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;

  const toSvg = (cx: number, cy: number) => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return { x: 0, y: 0 };
    const p = el.createSVGPoint();
    p.x = cx;
    p.y = cy;
    const q = p.matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  };
  const nearest = (x: number, y: number): Terminal | null => {
    let best: Terminal | null = null;
    let bd = 52;
    for (const t of TERMINALS) {
      const s = SEAT(t);
      const d = Math.hypot(x - s.x - 18, y - s.y);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  };

  const locked = phone.busy || !!phone.result;
  const flashing = now < phone.wrongUntil;
  const endOf = (w: WireColor) => {
    if (drag?.w === w) return { x: drag.x, y: drag.y };
    const t = phone.wires[w];
    return t ? SEAT(t) : REST[w];
  };
  const ok = phone.result === 'ok';
  const left = phone.attemptsLeft;
  const testable = canTest();
  const sameAsFailed = complete() && !phone.busy && phone.lastFailed !== '' && phone.lastFailed === WIRES.map((w) => phone.wires[w] ?? '-').join('');

  return (
    <div className={`noge-wiring${flashing ? ' is-static' : ''}${ok ? ' is-ok' : ''}`} role="dialog" aria-label="The telephone's wiring">
      <div className="noge-wiring-head">
        <p className="noge-wiring-title">Restore the connection</p>
        <p className="noge-wiring-sub">Reconnect the telephone wires. You have three attempts.</p>
        <p className="noge-wiring-attempts" aria-label={`${left} attempts remaining`}>
          {Array.from({ length: MAX_ATTEMPTS }, (_, i) => (
            <span key={i} className={i < left ? 'is-left' : ''} />
          ))}
          <em>{words(left)}</em>
        </p>
      </div>

      <svg
        ref={svg}
        className="noge-wiring-svg"
        viewBox="0 0 1000 620"
        onPointerMove={(e) => {
          if (!drag) return;
          const p = toSvg(e.clientX, e.clientY);
          setDrag({ ...drag, x: p.x, y: p.y, moved: drag.moved || Math.hypot(p.x - endOf(drag.w).x, p.y - endOf(drag.w).y) > 4 });
        }}
        onPointerUp={(e) => {
          if (!drag) return;
          const p = toSvg(e.clientX, e.clientY);
          const w = drag.w;
          setDrag(null);
          if (!drag.moved) {
            // a click: pick this wire (click it again to let go)
            setSelected((s) => (s === w ? null : w));
            return;
          }
          const t = nearest(p.x, p.y);
          if (t) attach(w, t);
          else detach(w);
        }}
      >
        <defs>
          <radialGradient id="ph-case" cx="50%" cy="40%" r="75%">
            <stop offset="0%" stopColor="#2b1813" />
            <stop offset="100%" stopColor="#0d0706" />
          </radialGradient>
          <linearGradient id="ph-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e8c77a" />
            <stop offset="55%" stopColor="#a8803a" />
            <stop offset="100%" stopColor="#5c4318" />
          </linearGradient>
          <linearGradient id="ph-copper" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#7a3d1c" />
            <stop offset="50%" stopColor="#e0925a" />
            <stop offset="100%" stopColor="#8a4a22" />
          </linearGradient>
          <filter id="ph-fade">
            <feGaussianBlur stdDeviation="1.1" />
          </filter>
          <filter id="ph-glow">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        {/* the open casing */}
        <rect x="40" y="20" width="920" height="580" rx="46" fill="url(#ph-case)" stroke="#3b221a" strokeWidth="6" />
        <rect x="86" y="62" width="828" height="496" rx="26" fill="#0f0907" stroke="#24140f" strokeWidth="3" />
        {[
          [70, 50],
          [930, 50],
          [70, 570],
          [930, 570],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="9" fill="url(#ph-brass)" />
            <line x1={x! - 6} y1={y! - 2} x2={x! + 6} y2={y! + 2} stroke="#3a2a10" strokeWidth="2" />
          </g>
        ))}

        {/* the faded wiring diagram glued inside the casing */}
        <g transform="rotate(-2 290 170)">
          <rect x="120" y="86" width="350" height="176" fill="#c7b892" opacity="0.85" />
          <rect x="120" y="86" width="350" height="176" fill="none" stroke="#7a6a48" strokeWidth="1.5" />
          <ellipse cx="420" cy="120" rx="70" ry="40" fill="#8a7448" opacity="0.35" />
          <ellipse cx="200" cy="240" rx="90" ry="30" fill="#8a7448" opacity="0.3" />
          <text x="140" y="112" className="ph-dia-title">WIRING, TERMINAL BLOCK</text>
          {(['A', 'B', 'C', 'D'] as Terminal[]).map((t, i) => {
            const y = 140 + i * 30;
            const label = { A: 'LINE +', B: 'LINE −', C: 'BELL', D: 'EARTH' }[t];
            return (
              <g key={t}>
                <text x="140" y={y + 5} className="ph-dia-text">
                  {t}
                </text>
                <Glyph t={t} x={172} y={y} />
                <text x="192" y={y + 5} className="ph-dia-text">
                  {label}
                </text>
                <line x1="282" y1={y} x2="380" y2={y} stroke="#4a3a24" strokeWidth="1.5" strokeDasharray="3 4" />
                {t === 'B' ? (
                  <>
                    <rect x="388" y={y - 7} width="34" height="14" fill={COLOR.blue.base} opacity="0.75" />
                    <text x="428" y={y + 5} className="ph-dia-text">
                      blue
                    </text>
                  </>
                ) : (
                  // water-stained: the colour is gone
                  <rect x="384" y={y - 10} width="72" height="20" fill="#9c8a62" opacity="0.9" filter="url(#ph-fade)" />
                )}
              </g>
            );
          })}
        </g>

        {/* the bell gongs */}
        <circle cx="560" cy="150" r="44" fill="url(#ph-brass)" opacity="0.85" />
        <circle cx="560" cy="150" r="10" fill="#3a2a10" />
        <circle cx="660" cy="150" r="44" fill="url(#ph-brass)" opacity="0.75" />
        <circle cx="660" cy="150" r="10" fill="#3a2a10" />

        {/* the line lamp */}
        <g>
          {ok && <circle cx="860" cy="112" r="26" fill="#ffcf7a" opacity="0.65" filter="url(#ph-glow)" />}
          <circle cx="860" cy="112" r="14" fill={ok ? '#ffe3a6' : '#3a2a18'} stroke="url(#ph-brass)" strokeWidth="4" />
          <text x="860" y="148" textAnchor="middle" className="ph-small">
            LINE
          </text>
        </g>

        {/* the terminal block */}
        <rect x="690" y="176" width="170" height="336" rx="10" fill="#1d1210" stroke="#3b2a1c" strokeWidth="3" />
        {TERMINALS.map((t) => {
          const p = TERM[t];
          const s = SEAT(t);
          const used = WIRES.find((w) => phone.wires[w] === t) ?? null;
          const bad = flashing && used !== null && phone.wrong.includes(used);
          return (
            <g
              key={t}
              className={`ph-term${selected ? ' is-target' : ''}${bad ? ' is-wrong' : ''}`}
              onClick={() => {
                if (locked) return;
                if (selected) attach(selected, t);
                else if (used) detach(used);
              }}
            >
              <rect x={s.x - 8} y={p.y - 14} width="52" height="28" rx="4" fill="url(#ph-copper)" />
              <circle cx={p.x} cy={p.y} r="17" fill="url(#ph-brass)" stroke="#3a2a10" strokeWidth="2" />
              <line x1={p.x - 10} y1={p.y + 4} x2={p.x + 10} y2={p.y - 4} stroke="#3a2a10" strokeWidth="3" />
              <text x={p.x + 46} y={p.y + 10} className="ph-term-letter">
                {t}
              </text>
              <Glyph t={t} x={p.x + 92} y={p.y} />
              <rect x={s.x - 30} y={p.y - 34} width="170" height="68" fill="transparent" />
            </g>
          );
        })}

        {/* the cable, and the four wires */}
        <path d="M40 520 C90 520 120 500 166 494" stroke="#2a2a2a" strokeWidth="34" fill="none" strokeLinecap="round" />
        <path d="M40 520 C90 520 120 500 166 494" stroke="#3a3a3a" strokeWidth="26" fill="none" strokeLinecap="round" />
        {WIRES.map((w) => {
          const o = ORIGIN[w];
          const e = endOf(w);
          const d = `M${o.x} ${o.y} C${o.x + 150} ${o.y + 40} ${e.x - 150} ${e.y + 70} ${e.x} ${e.y}`;
          const bad = flashing && phone.wrong.includes(w);
          const on = !!phone.wires[w] && drag?.w !== w;
          return (
            <g key={w} className={`ph-wire${selected === w ? ' is-selected' : ''}${bad ? ' is-wrong' : ''}${ok ? ' is-live' : ''}`}>
              <path d={d} stroke={COLOR[w].dark} strokeWidth="13" fill="none" strokeLinecap="round" />
              <path d={d} stroke={COLOR[w].base} strokeWidth="8" fill="none" strokeLinecap="round" className="ph-wire-core" />
              {/* bare copper at the end */}
              <rect x={e.x} y={e.y - 3} width="20" height="6" rx="2" fill="url(#ph-copper)" />
              {/* the handle you grab */}
              <circle
                cx={e.x - 2}
                cy={e.y}
                r={on ? 9 : 11}
                fill={COLOR[w].base}
                stroke={selected === w ? '#ffe9b8' : '#120a08'}
                strokeWidth={selected === w ? 4 : 2}
                className="ph-grip"
                onPointerDown={(ev) => {
                  if (locked) return;
                  (ev.target as Element).setPointerCapture?.(ev.pointerId);
                  const p = toSvg(ev.clientX, ev.clientY);
                  setDrag({ w, x: p.x, y: p.y, moved: false });
                }}
              />
              <circle cx={e.x - 2} cy={e.y} r="26" fill="transparent" className="ph-grip-hit" pointerEvents={locked ? 'none' : 'all'}
                onPointerDown={(ev) => {
                  if (locked) return;
                  (ev.target as Element).setPointerCapture?.(ev.pointerId);
                  const p = toSvg(ev.clientX, ev.clientY);
                  setDrag({ w, x: p.x, y: p.y, moved: false });
                }}
              />
            </g>
          );
        })}

        {/* sparks at the contact */}
        {sparks.map((s) => (
          <g key={s.id} className="ph-spark">
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2 + s.id;
              return <line key={i} x1={s.x} y1={s.y} x2={s.x + Math.cos(a) * 18} y2={s.y + Math.sin(a) * 18} stroke="#ffe9a8" strokeWidth="2" />;
            })}
          </g>
        ))}
      </svg>

      <div className="noge-wiring-foot">
        <button
          type="button"
          className="noge-wiring-back"
          disabled={locked}
          onClick={() => phoneHook.stepBack?.()}
          title="Close the telephone and look around her room (the attempts you have left stay the same)"
        >
          Step back
        </button>
        {phone.noteRead && (
          <button type="button" className="noge-wiring-back" onClick={() => setShowNote((v) => !v)}>
            {showNote ? 'Hide the note' : "Read the repairman's note"}
          </button>
        )}
        <p className="noge-wiring-help">
          {ok
            ? 'The line is open.'
            : phone.busy
              ? 'Testing…'
              : sameAsFailed
                ? 'That arrangement already failed. Change the wiring first.'
                : !complete()
                  ? 'Drag each wire end onto a terminal (or click a wire, then a terminal). Click a terminal to loosen its wire.'
                  : 'All four wires are connected.'}
        </p>
        <button type="button" className="noge-wiring-test" disabled={!testable} onClick={() => phoneHook.test?.()}>
          Test connection
        </button>
      </div>
      {showNote && (
<<<<<<< HEAD
        <div className="noge-repairnote noge-repairnote-inline" aria-label="The repairman's note">
=======
        <div className="noge-note noge-note-inline" aria-label="The repairman's note">
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
          <NoteText />
        </div>
      )}
      <p className="noge-wiring-keys">1–4: pick a wire · A–D: connect it · X: loosen · T or E: test</p>
    </div>
  );
};
