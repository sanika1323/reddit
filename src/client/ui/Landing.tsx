import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { resetNurserySave } from '../interior/nurseryState';
import { resetMemorySave } from '../interior/memoryState';
import { resetWordSave } from '../interior/maze';
import { nextRun } from '../interior/daily';
import { EstateScene } from '../landing/Scene';
import { onHaunt } from '../landing/haunt';
import { setVolume, startAmbience, thunder, uiTick, whisper } from '../audio/ambience';
import { Title } from './Title';
import { IntroCall } from './IntroCall';
import { fetchLeaderboard, runIsOver, TIME_LIMIT, type Leaderboard } from '../interior/run';
import { LeaderboardList } from './RunHud';
import {
  CREDITS,
  isTouch,
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
  type Settings,
} from './settings';

type Panel = 'none' | 'settings' | 'credits' | 'leaderboard';
type Stage = 'menu' | 'leaving' | 'call' | 'interior';

// the house is only downloaded when you go inside
const Interior = lazy(() => import('./Interior').then((m) => ({ default: m.Interior })));

const startInside = () => /interior|cam=/.test(window.location.hash);

const SpeakerIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
    <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
    <path d="M16 8.5c1.2 1 1.2 6 0 7M18.5 6c2.4 2.2 2.4 9.8 0 12" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
  </svg>
);
const MouseIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
    <rect x="7" y="3" width="10" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <path d="M12 3v6" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

const Slider = (props: { icon: ReactNode; label: string; value: number; onChange: (v: number) => void }) => (
  <label className="noge-slider">
    <span className="noge-slider-icon">{props.icon}</span>
    <span className="noge-slider-label">{props.label}</span>
    <input
      type="range"
      min={0}
      max={1}
      step={0.01}
      value={props.value}
      onChange={(e) => props.onChange(Number(e.target.value))}
      style={{ backgroundSize: `${props.value * 100}% 100%` }}
    />
  </label>
);

export const Landing = () => {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [panel, setPanel] = useState<Panel>('none');
  const [stage, setStage] = useState<Stage>(() => (startInside() ? 'interior' : 'menu'));
  const [active, setActive] = useState(0);
  const [flash, setFlash] = useState(false);
  const [hasSave, setHasSave] = useState(() => loadProgress() !== null && !runIsOver());
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const audioOn = useRef(false);
  // effects tier is fixed for the lifetime of the canvas
  const [lowQuality] = useState(() => settings.reduceEffects);

  const touch = isTouch();
  const items = [
    { id: 'new', label: 'New Game', enabled: true },
    { id: 'continue', label: 'Continue', enabled: hasSave },
    { id: 'leaderboard', label: 'Leaderboard', enabled: true },
    { id: 'settings', label: 'Settings', enabled: true },
    { id: 'credits', label: 'Credits', enabled: true },
  ] as const;

  const wake = useCallback(() => {
    if (audioOn.current) return;
    audioOn.current = true;
    startAmbience();
    setVolume(settings.volume);
  }, [settings.volume]);

  // persist + apply settings
  useEffect(() => {
    saveSettings(settings);
    setVolume(settings.volume);
  }, [settings]);

  // paranormal events → sound + a lightning flash across the UI
  useEffect(
    () =>
      onHaunt((e) => {
        if (e === 'lightning') {
          thunder(0.4 + Math.random() * 0.8);
          setFlash(true);
          window.setTimeout(() => setFlash(false), 260);
        }
        if (e === 'figure') whisper();
      }),
    []
  );


  const choose = (id: (typeof items)[number]['id']) => {
    wake();
    if (id === 'new' || id === 'continue') {
      if (id === 'new') {
        nextRun();
        resetNurserySave();
        resetMemorySave();
        resetWordSave();
      }
      setStage('leaving');
      window.setTimeout(() => setStage(id === 'continue' ? 'interior' : 'call'), 1400);
    } else {
      if (id === 'leaderboard') {
        setBoardLoading(true);
        void fetchLeaderboard().then((b) => {
          setBoard(b);
          setBoardLoading(false);
        });
      }
      setPanel(id);
    }
  };

  // keyboard navigation (desktop)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (stage !== 'menu' || panel !== 'none') {
        if (e.key === 'Escape') setPanel('none');
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        uiTick();
        setActive((a) => {
          let n = a;
          do n = (n + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
          while (!items[n]?.enabled);
          return n;
        });
      }
      if (e.key === 'Enter') {
        const it = items[active];
        if (it?.enabled) choose(it.id);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (stage === 'interior') {
    return (
      <Suspense fallback={<div className="noge-root" />}>
        <Interior
          settings={settings}
          onSettings={setSettings}
          onExit={() => {
            if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
            setReady(false);
            setStage('menu');
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className={`noge-root ${flash ? 'is-flash' : ''} ${stage !== 'menu' ? 'is-leaving' : ''}`} onPointerDown={wake}>
      <div className="noge-canvas">
        <EstateScene lowQuality={lowQuality} paused={stage === 'call'} onReady={() => window.setTimeout(() => setReady(true), 350)} />
      </div>

      <div className="noge-grain" aria-hidden />

      <main className="noge-ui">
        <Title />
        <nav className="noge-menu" aria-label="Main menu">
          {items.map((it, i) => (
            <button
              key={it.id}
              type="button"
              className={`noge-item ${i === active ? 'is-active' : ''}`}
              disabled={!it.enabled}
              onPointerEnter={() => {
                if (it.enabled && i !== active) {
                  setActive(i);
                  uiTick();
                }
              }}
              onFocus={() => setActive(i)}
              onClick={() => choose(it.id)}
            >
              <span className="noge-item-orn" aria-hidden />
              {it.label}
              <span className="noge-item-orn" aria-hidden />
            </button>
          ))}
        </nav>
        <div className="noge-sliders">
          <Slider icon={<SpeakerIcon />} label="Volume" value={settings.volume} onChange={(v) => setSettings((s) => ({ ...s, volume: v }))} />
          <Slider
            icon={<MouseIcon />}
            label={touch ? 'Look Sensitivity' : 'Mouse Sensitivity'}
            value={settings.sensitivity}
            onChange={(v) => setSettings((s) => ({ ...s, sensitivity: v }))}
          />
        </div>
      </main>

      {panel !== 'none' && (
        <div className="noge-panel-wrap" onClick={() => setPanel('none')}>
          <section className="noge-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal>
            {panel === 'leaderboard' ? (
              <>
                <h2>Leaderboard</h2>
                <p className="noge-note">
                  Answer her before the clock runs out. You have {Math.round(TIME_LIMIT / 60)} minutes from her first game to her telephone, and
                  if she catches you twice in the passage, you never leave.
                </p>
                <LeaderboardList board={board} loading={boardLoading} />
              </>
            ) : panel === 'settings' ? (
              <>
                <h2>Settings</h2>
                <Slider icon={<SpeakerIcon />} label="Volume" value={settings.volume} onChange={(v) => setSettings((s) => ({ ...s, volume: v }))} />
                <Slider
                  icon={<MouseIcon />}
                  label="Sensitivity"
                  value={settings.sensitivity}
                  onChange={(v) => setSettings((s) => ({ ...s, sensitivity: v }))}
                />
                <label className="noge-toggle">
                  <input
                    type="checkbox"
                    checked={settings.reduceEffects}
                    onChange={(e) => setSettings((s) => ({ ...s, reduceEffects: e.target.checked }))}
                  />
                  <span>Reduce effects (smoother on older phones)</span>
                </label>
                <p className="noge-note">Effect changes apply after reopening the post.</p>
              </>
            ) : (
              <>
                <h2>{CREDITS.title}</h2>
                <dl className="noge-credits">
                  {CREDITS.lines.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            <button type="button" className="noge-close" onClick={() => setPanel('none')}>
              Close
            </button>
          </section>
        </div>
      )}

      {/* opening fade from black */}
      <div className={`noge-veil ${ready ? 'is-gone' : ''}`} aria-hidden>
        <div className="noge-candle" />
        <p>Blackwell Estate · 00:00</p>
      </div>

      {stage === 'call' && (
        <IntroCall
          onEnter={() => {
            saveProgress(1);
            setHasSave(true);
            setStage('interior');
          }}
          onBack={() => {
            saveProgress(1);
            setHasSave(true);
            setStage('menu');
          }}
        />
      )}
    </div>
  );
};
