import { useEffect, useRef, useState } from 'react';
import { ringPhone, staticBurst, whisper } from '../audio/ambience';

// The hook of the story: a call at midnight from your brother.

const LINES: Array<{ text: string; at: number; glitch?: boolean }> = [
  { text: '…hello? Can you hear me?', at: 600 },
  { text: "It's Eli. I'm inside the Blackwell house.", at: 3200 },
  { text: "The door I came in through… it isn't there anymore.", at: 6600 },
  { text: "There's something in here with me. It hums when the lights go out.", at: 10600 },
  { text: "Please. Come and get me. And whatever you do, don't let the d—", at: 15200, glitch: true },
];
const CALL_END = 19000;

type Phase = 'ringing' | 'talking' | 'ended' | 'night';

export const IntroCall = (props: { onEnter: () => void; onBack: () => void }) => {
  const [phase, setPhase] = useState<Phase>('ringing');
  const [shown, setShown] = useState(0);
  const [secs, setSecs] = useState(0);
  const stopRing = useRef<() => void>(() => undefined);

  useEffect(() => {
    stopRing.current = ringPhone();
    return () => stopRing.current();
  }, []);

  useEffect(() => {
    if (phase !== 'talking') return;
    const timers = LINES.map((l, i) =>
      window.setTimeout(() => {
        setShown(i + 1);
        if (l.glitch) staticBurst(1.6, 0.35);
        else if (i === 3) whisper();
      }, l.at)
    );
    const clock = window.setInterval(() => setSecs((s) => s + 1), 1000);
    timers.push(window.setTimeout(() => setPhase('ended'), CALL_END));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.clearInterval(clock);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'ended') return;
    const t = window.setTimeout(() => setPhase('night'), 2600);
    return () => window.clearTimeout(t);
  }, [phase]);

  const answer = () => {
    stopRing.current();
    staticBurst(0.5, 0.25);
    setPhase('talking');
  };

  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');

  return (
    <div className="noge-call" role="dialog" aria-label="Incoming call">
      {phase === 'ringing' && (
        <div className="noge-phone is-ringing">
          <p className="noge-clock">00:00</p>
          <p className="noge-caller">Eli</p>
          <p className="noge-sub">brother · incoming call</p>
          <div className="noge-call-actions">
            <button type="button" className="noge-decline" disabled aria-label="Decline (you can't)">
              <span />
            </button>
            <button type="button" className="noge-answer" onClick={answer} aria-label="Answer">
              <span />
            </button>
          </div>
          <p className="noge-hint">Tap to answer</p>
        </div>
      )}

      {(phase === 'talking' || phase === 'ended') && (
        <div className="noge-phone is-live">
          <p className="noge-caller">Eli</p>
          <p className="noge-sub">{phase === 'ended' ? 'call ended' : `${mm}:${ss}`}</p>
          <div className="noge-wave" aria-hidden>
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} style={{ animationDelay: `${(i * 97) % 600}ms` }} />
            ))}
          </div>
          <div className="noge-subs" aria-live="polite">
            {LINES.slice(0, shown).map((l, i) => (
              <p key={i} className={`${i === shown - 1 ? 'is-new' : ''} ${l.glitch ? 'is-glitch' : ''}`}>
                {l.text}
              </p>
            ))}
          </div>
        </div>
      )}

      {phase === 'night' && (
        <div className="noge-night">
          <p className="noge-night-kicker">Night 1</p>
          <h2>The Gate Was Open</h2>
          <p>By the time you reach Blackwell Estate, the gate is already open. As if someone was expecting you.</p>
          <button type="button" className="noge-item is-active" onClick={props.onEnter}>
            <span className="noge-item-orn" aria-hidden />
            Enter the house
            <span className="noge-item-orn" aria-hidden />
          </button>
          <button type="button" className="noge-close noge-back" onClick={props.onBack}>
            Back to the gate
          </button>
        </div>
      )}
    </div>
  );
};
