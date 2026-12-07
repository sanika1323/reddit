import { useEffect, useRef, useState } from 'react';
import { ringPhone, staticBurst, whisper } from '../audio/ambience';
import { playVoice } from '../audio/voice';
import { LINES as VOICE_LINES } from '../audio/lines';

// The hook of the story: a call at midnight. A little girl's voice, calling you
// as if you were family. She has been calling people like this for a long time.

const SCRIPT: Array<{ id: string; gap: number; glitch?: boolean }> = [
  { id: 'i_hello', gap: 1.4 },
  { id: 'i_me', gap: 1.1 },
  { id: 'i_waiting', gap: 1.3 },
  { id: 'i_come', gap: 0.8, glitch: true },
];
let acc = 600;
const LINES = SCRIPT.map((l) => {
  const at = acc;
  acc += ((VOICE_LINES[l.id]?.dur ?? 2) + l.gap) * 1000;
  return { id: l.id, text: VOICE_LINES[l.id]?.text ?? '', at, glitch: l.glitch };
});
const CALL_END = acc + 1200;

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
        playVoice(l.id, { phone: true, gain: 1.1 });
        if (l.glitch) window.setTimeout(() => staticBurst(1.4, 0.3), (VOICE_LINES[l.id]?.dur ?? 2) * 1000 + 300);
        else if (i === 2) whisper();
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
          <p className="noge-caller">Sister</p>
          <p className="noge-sub">unknown number · incoming call</p>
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
          <p className="noge-caller">Sister</p>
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
          <p>You do not have a sister. But the voice knew your name, and the address on the screen is real: Blackwell Estate. By the time you get there, the gate is already open. As if someone was expecting you.</p>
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
