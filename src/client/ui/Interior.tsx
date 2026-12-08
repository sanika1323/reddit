import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { InteriorScene } from '../interior/InteriorScene';
import { attachDesktopInput, input, resetInput } from '../interior/input';
import { ZONE_TITLE, type Zone } from '../interior/layout';
import { doorSlam, footstep, footstepsAbove, setVolume, staticBurst, startAmbience, thunder, whisper } from '../audio/ambience';
import { isTouch, saveSettings, type Settings } from './settings';
import { NurseryHud } from './NurseryHud';

/** Virtual joystick (left thumb) + drag-to-look (right thumb) for phones. */
const TouchControls = () => {
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const roles = useRef(new Map<number, { role: 'move' | 'look'; x: number; y: number }>());
  const R = 56;
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    const role = e.clientX < window.innerWidth * 0.45 && !stick ? 'move' : 'look';
    roles.current.set(e.pointerId, { role, x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (role === 'move') setStick({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const p = roles.current.get(e.pointerId);
    if (!p) return;
    if (p.role === 'look') {
      input.lookDX += (e.clientX - p.x) * 1.5;
      input.lookDY += (e.clientY - p.y) * 1.5;
      p.x = e.clientX;
      p.y = e.clientY;
    } else {
      let dx = e.clientX - p.x;
      let dy = e.clientY - p.y;
      const l = Math.hypot(dx, dy);
      if (l > R) {
        dx = (dx / l) * R;
        dy = (dy / l) * R;
      }
      input.strafe = dx / R;
      input.forward = -dy / R;
      // the stick pushed right to its edge: run
      input.run = Math.hypot(dx, dy) >= R * 0.97;
      setStick({ x: p.x, y: p.y, dx, dy });
    }
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const p = roles.current.get(e.pointerId);
    roles.current.delete(e.pointerId);
    if (p?.role === 'move') {
      input.strafe = 0;
      input.forward = 0;
      input.run = false;
      setStick(null);
    }
  };
  return (
    <div className="noge-touch" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      {stick && (
        <div className="noge-stick" style={{ left: stick.x - R, top: stick.y - R, width: R * 2, height: R * 2 }}>
          <div className="noge-knob" style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
        </div>
      )}
    </div>
  );
};

export const Interior = (props: {
  settings: Settings;
  onSettings: (s: Settings) => void;
  onExit: () => void;
}) => {
  const surface = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [zone, setZone] = useState<{ z: Zone; n: number }>({ z: 'hall', n: 0 });
  const [toast, setToast] = useState<string | null>(null);
  const [hint, setHint] = useState(true);
  const touch = isTouch();
  const { settings } = props;

  useEffect(() => {
    input.sensitivity = settings.sensitivity;
    setVolume(settings.volume);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    startAmbience();
    resetInput();
    input.walked = 0;
    const el = surface.current;
    const detach = el ? attachDesktopInput(el) : () => undefined;
    // the door behind you
    const t1 = window.setTimeout(() => {
      doorSlam();
      setToast('The door slams shut behind you.');
    }, 1400);
    const t2 = window.setTimeout(() => setToast(null), 5200);
    // browsers only allow sound after a gesture: resume on the first tap / key
    const unlock = () => startAmbience();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    // hide the movement hint once you've found your feet
    const iv = window.setInterval(() => {
      if (input.walked > 4) setHint(false);
    }, 500);
    return () => {
      detach();
      resetInput();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearInterval(iv);
    };
  }, []);

  // Esc toggles the pause menu
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPaused((p) => !p);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    input.enabled = !paused;
    if (paused) resetInput();
  }, [paused]);

  const onZone = useCallback((z: Zone) => setZone((p) => ({ z, n: p.n + 1 })), []);
  const onEvent = useCallback((e: 'lightning' | 'flicker' | 'footsteps' | 'whisper') => {
    if (e === 'lightning') thunder(0.3 + Math.random() * 0.6);
    if (e === 'flicker') staticBurst(0.6, 0.05);
    if (e === 'footsteps') footstepsAbove();
    if (e === 'whisper') whisper();
  }, []);

  return (
    <div className="noge-root noge-interior">
      <div className={`noge-canvas ${touch ? '' : 'is-grab'}`} ref={surface}>
        <InteriorScene
          lowQuality={settings.reduceEffects}
          paused={paused}
          onStep={footstep}
          onZone={onZone}
          onEvent={onEvent}
          onReady={() => window.setTimeout(() => setReady(true), 400)}
        />
      </div>
      {touch && !paused && <TouchControls />}
      <div className="noge-grain" aria-hidden />

      <div className="noge-hud">
        <p key={zone.n} className="noge-zone">
          <span>Night 1</span>
          {ZONE_TITLE[zone.z]}
        </p>
        <button type="button" className="noge-pause-btn" onClick={() => setPaused(true)} aria-label="Pause">
          <span />
          <span />
        </button>
        <div className="noge-crosshair" aria-hidden />
        {toast && <p className="noge-toast">{toast}</p>}
        {hint && ready && (
          <p className="noge-hint-bar">
            {touch ? (
              <>
                <b>Left thumb</b>: up/down to walk, sideways to turn (push to the edge to run) · <b>right thumb</b> to look
              </>
            ) : (
              <>
                <b>W / S</b> to walk · <b>A / D</b> or <b>drag</b> to turn · <b>Shift</b> to run
              </>
            )}
          </p>
        )}
      </div>

      {paused && (
        <div className="noge-panel-wrap">
          <section className="noge-panel" role="dialog" aria-modal>
            <h2>Paused</h2>
            <label className="noge-slider">
              <span />
              <span className="noge-slider-label">Volume</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={settings.volume}
                style={{ backgroundSize: `${settings.volume * 100}% 100%` }}
                onChange={(e) => props.onSettings({ ...settings, volume: Number(e.target.value) })}
              />
            </label>
            <label className="noge-slider">
              <span />
              <span className="noge-slider-label">Look speed</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={settings.sensitivity}
                style={{ backgroundSize: `${settings.sensitivity * 100}% 100%` }}
                onChange={(e) => props.onSettings({ ...settings, sensitivity: Number(e.target.value) })}
              />
            </label>
            <button type="button" className="noge-item is-active noge-resume" onClick={() => setPaused(false)}>
              <span className="noge-item-orn" aria-hidden />
              Resume
              <span className="noge-item-orn" aria-hidden />
            </button>
            <button type="button" className="noge-close" onClick={props.onExit}>
              Leave the house
            </button>
          </section>
        </div>
      )}

      <NurseryHud />

      <div className={`noge-veil ${ready ? 'is-gone' : ''}`} aria-hidden>
        <div className="noge-candle" />
        <p>Blackwell Estate · Inside</p>
      </div>
    </div>
  );
};
