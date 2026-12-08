import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CORRIDOR, H, STAIRS } from './layout';
import { player } from './playerState';
import { ihaunt } from './haunt';
import { game } from './nurseryState';
import { clock } from './run';
import { input } from './input';
import { fx } from './fx';
import { NurseryDoll } from './props/NurseryDoll';
import { setDollLook } from './props/dollLook';
import { creak, doorSlam, footstep, getAudio, giggle, noiseBuffer, staticBurst, whisper } from '../audio/ambience';
import { breath, playVoice } from '../audio/voice';

// The haunt director for the staircase and the nursery passage: unpredictable
// interruptions while you move through them. The house lights die (her
// flashlight keeps working), a scream far off in the house, whispers at your
// ear, footsteps coming up behind you, a shadow at the top of the stairs, the
// girl standing where she should not be for half a second, doors slamming,
// candles guttering out, a ball rolling out of the dark towards you.
//
// Rules: never while the "Don't let her move" game is live, never during a
// cutscene or a puzzle, never twice the same in a row, and nothing blocks
// your view for more than about a second.

type Ev = 'blackout' | 'flicker' | 'scream' | 'whisper' | 'steps' | 'shadow' | 'girl' | 'slam' | 'candles' | 'ball';

const STAIR_EVENTS: Ev[] = ['blackout', 'flicker', 'scream', 'whisper', 'steps', 'shadow', 'girl', 'slam'];
const PASSAGE_EVENTS: Ev[] = ['blackout', 'flicker', 'whisper', 'steps', 'girl', 'slam', 'candles', 'ball', 'scream'];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;

/** A scream somewhere far off in the house: thin, muffled, to one side. */
const distantScream = () => {
  const A = getAudio();
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.02;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(rand(700, 900), t);
  o.frequency.exponentialRampToValueAtTime(rand(1100, 1300), t + 0.35);
  o.frequency.exponentialRampToValueAtTime(rand(500, 650), t + 1.6);
  const vib = ctx.createOscillator();
  vib.frequency.value = 6.5;
  const vg = ctx.createGain();
  vg.gain.value = 22;
  vib.connect(vg).connect(o.frequency);
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, 1.8);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1500;
  bp.Q.value = 1.4;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800; // through walls
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.12);
  g.gain.setValueAtTime(0.05, t + 1.0);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
  const pan = ctx.createStereoPanner();
  pan.pan.value = rand(-0.9, 0.9);
  o.connect(bp);
  n.connect(bp);
  bp.connect(lp).connect(g).connect(pan).connect(bus);
  o.start(t);
  vib.start(t);
  n.start(t);
  o.stop(t + 1.9);
  vib.stop(t + 1.9);
};

/** A ball rolling on old boards. */
const rollSound = () => {
  const A = getAudio();
  if (!A) return;
  const { ctx, bus } = A;
  const t = ctx.currentTime + 0.02;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, 2.6, true);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 380;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
  n.connect(lp).connect(g).connect(bus);
  n.start(t);
};

export const Haunter = () => {
  const girl = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const ball = useRef<THREE.Mesh>(null);
  // a child's silhouette (the doll cut-out, filled black)
  const shadowMat = useMemo(() => {
    const tex = new THREE.TextureLoader().load('/doll.webp');
    return new THREE.MeshBasicMaterial({ map: tex, color: '#000000', transparent: true, alphaTest: 0.3, opacity: 0, depthWrite: false, fog: false });
  }, []);
  const run = useRef({
    next: 3,
    last: '' as Ev | '',
    timers: [] as number[],
    // power: an override on the house lights while an event runs (null = leave it to the house)
    power: null as number | null,
    girl: { until: 0, x: 0, y: 0, z: 0 },
    shadow: { until: 0, x: 0, y: 0, z: 0 },
    ball: { t: -1, x: 0, z: 0, vz: 0, y: 0 },
    wasOn: '' as '' | 'stairs' | 'passage',
  });

  useEffect(() => {
    const r = run.current;
    return () => {
      r.timers.forEach((h) => window.clearTimeout(h));
      r.timers = [];
      r.power = null;
      ihaunt.power = 1;
    };
  }, []);

  const later = (ms: number, fn: () => void) => {
    run.current.timers.push(window.setTimeout(fn, ms));
  };

  /** House lights to `v` for `ms`, with a stutter on the way back. */
  const lights = (seq: Array<[number, number]>) => {
    seq.forEach(([at, v]) => later(at, () => (run.current.power = v)));
    const end = (seq[seq.length - 1]?.[0] ?? 0) + 60;
    later(end, () => (run.current.power = null));
  };

  const fire = (ev: Ev, where: 'stairs' | 'passage') => {
    const r = run.current;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const now = performance.now();
    switch (ev) {
      case 'blackout': {
        // every house light dies at once; her flashlight is all there is. Then they stutter back.
        const off = rand(600, 1100);
        staticBurst(0.2, 0.06);
        lights([
          [0, 0],
          [off, 0.6],
          [off + 90, 0.05],
          [off + 200, 1],
        ]);
        later(off * 0.5, () => (Math.random() < 0.5 ? breath(0.12) : whisper()));
        // sometimes she is standing there when the lights come back
        if (Math.random() < 0.45) later(off + 120, () => fire('girl', where));
        break;
      }
      case 'flicker':
        lights([
          [0, 0.2],
          [90, 1],
          [180, 0.1],
          [300, 0.8],
          [380, 0.05],
          [520, 0.05],
          [600, 1],
        ]);
        staticBurst(0.4, 0.04);
        break;
      case 'scream':
        distantScream();
        break;
      case 'whisper':
        if (Math.random() < 0.4) playVoice(pick(['z_behind', 'z_cold', 'g_2']), { close: true, gain: 0.6, pan: rand(-0.9, 0.9) });
        else whisper();
        break;
      case 'steps': {
        // footsteps coming up behind you, getting closer — then nothing
        const n = 5 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) later(i * rand(430, 520), () => footstep(where === 'stairs'));
        later(n * 480 + 400, () => (Math.random() < 0.5 ? breath(0.16) : giggle(0.1)));
        break;
      }
      case 'shadow': {
        // a small figure at the far end: the top of the stairs, or far down the passage
        r.shadow.until = now + rand(350, 650);
        if (where === 'stairs') {
          r.shadow.x = (STAIRS.x0 + STAIRS.x1) / 2;
          r.shadow.z = STAIRS.zTop - 1.2;
          r.shadow.y = H;
        } else {
          r.shadow.x = player.x + fwdX * 9;
          r.shadow.z = player.z + fwdZ * 9;
          r.shadow.y = H;
        }
        creak(0.06);
        break;
      }
      case 'girl': {
        // she is there for half a second: ahead of you, or right behind
        r.girl.until = now + rand(300, 600);
        const ahead = Math.random() < 0.6;
        const d = ahead ? rand(4, 6.5) : -rand(1.6, 2.4);
        let gx = player.x + fwdX * d;
        let gz = player.z + fwdZ * d;
        let gy = player.y;
        if (where === 'stairs') {
          gx = THREE.MathUtils.clamp(gx, STAIRS.x0 + 0.4, STAIRS.x1 - 0.4);
          gz = ahead ? STAIRS.zTop - 0.8 : THREE.MathUtils.clamp(gz, STAIRS.zTop, STAIRS.zBottom);
          gy = ahead ? H : player.y;
        } else {
          gx = THREE.MathUtils.clamp(gx, CORRIDOR.x0 + 0.4, CORRIDOR.x1 - 0.4);
          gz = THREE.MathUtils.clamp(gz, CORRIDOR.z0 + 0.5, CORRIDOR.z1 - 0.5);
          gy = H;
        }
        r.girl.x = gx;
        r.girl.y = gy;
        r.girl.z = gz;
        staticBurst(0.35, ahead ? 0.08 : 0.14);
        fx.distort = Math.max(fx.distort, ahead ? 0.3 : 0.55);
        if (!ahead) {
          breath(0.2);
          player.shake = Math.max(player.shake, 0.35);
        }
        break;
      }
      case 'slam':
        doorSlam();
        player.shake = Math.max(player.shake, 0.3);
        later(700, () => creak(0.1));
        break;
      case 'candles':
        // the candles gutter and go out one by one... and slowly come back
        lights([
          [0, 0.75],
          [250, 0.5],
          [520, 0.28],
          [800, 0.12],
          [2600, 0.4],
          [3000, 0.8],
          [3300, 1],
        ]);
        later(100, () => staticBurst(0.15, 0.03));
        later(2700, () => whisper());
        break;
      case 'ball': {
        // a child's ball rolls out of the dark towards you
        r.ball.t = 0;
        r.ball.x = THREE.MathUtils.clamp(player.x + rand(-0.6, 0.6), CORRIDOR.x0 + 0.3, CORRIDOR.x1 - 0.3);
        r.ball.y = H;
        const dir = fwdZ < 0 ? -1 : 1; // the way you are facing along the passage
        r.ball.z = THREE.MathUtils.clamp(player.z + dir * 8, CORRIDOR.z0 + 0.4, CORRIDOR.z1 - 0.4);
        r.ball.vz = -dir * 2.6;
        rollSound();
        later(2400, () => giggle(0.12));
        break;
      }
    }
  };

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const r = run.current;
    const now = performance.now();

    const onStairs = player.x > STAIRS.x0 - 0.3 && player.x < STAIRS.x1 + 0.3 && player.z < STAIRS.zBottom + 0.4 && player.z > STAIRS.zTop - 1.5 && player.y > 0.2 && player.y < H - 0.05;
    const inPassage = player.zone === 'corridor' || (player.y > H - 0.3 && player.z < -11 && player.z > CORRIDOR.z0 && Math.abs(player.x) < 2.2);
    const gameLive = game.phase !== 'idle' && game.phase !== 'done';
    const calm = !input.enabled || player.locked || player.pinned || Boolean(clock.over) || Boolean(player.look);
    const where: '' | 'stairs' | 'passage' = onStairs ? 'stairs' : inPassage && !gameLive ? 'passage' : '';

    if (where && !calm) {
      if (where !== r.wasOn) {
        // the first one comes quickly after you set foot there
        r.next = Math.min(r.next, rand(1.2, 3));
      }
      r.next -= dt;
      if (r.next <= 0) {
        const pool = (where === 'stairs' ? STAIR_EVENTS : PASSAGE_EVENTS).filter((e) => e !== r.last);
        const ev = pick(pool);
        r.last = ev;
        fire(ev, where);
        // irregular gaps: sometimes two close together, sometimes a long dread-filled wait
        r.next = Math.random() < 0.25 ? rand(1.5, 3) : where === 'stairs' ? rand(3.5, 8) : rand(5, 11);
      }
    }
    r.wasOn = where;

    // house lights: our override wins while an event is running
    if (r.power !== null && !gameLive) ihaunt.power = r.power;
    else if (r.power === null && ihaunt.power < 1 && where) ihaunt.power = Math.min(1, ihaunt.power + dt * 3);

    // the girl, for a moment
    const g = girl.current;
    if (g) {
      const on = now < r.girl.until && !clock.over;
      g.visible = on;
      if (on) {
        g.position.set(r.girl.x, r.girl.y, r.girl.z);
        g.rotation.y = Math.atan2(player.x - r.girl.x, player.z - r.girl.z);
        setDollLook(g, 'ghost', Math.random() < 0.15 ? 0.35 : 1);
      }
    }
    // the shadow at the far end
    const sh = shadow.current;
    if (sh) {
      const on = now < r.shadow.until;
      shadowMat.opacity += ((on ? 0.92 : 0) - shadowMat.opacity) * Math.min(1, dt * (on ? 18 : 6));
      sh.visible = shadowMat.opacity > 0.02;
      if (on) {
        sh.position.set(r.shadow.x, r.shadow.y + 0.62, r.shadow.z);
        sh.lookAt(state.camera.position.x, r.shadow.y + 0.62, state.camera.position.z);
      }
    }
    // the rolling ball
    const b = ball.current;
    if (b) {
      if (r.ball.t >= 0) {
        r.ball.t += dt;
        r.ball.vz *= 1 - dt * 0.35;
        r.ball.z += r.ball.vz * dt;
        b.visible = true;
        b.position.set(r.ball.x, r.ball.y + 0.09, r.ball.z);
        b.rotation.x -= (r.ball.vz * dt) / 0.09;
        // it stays where it stopped for a while, then it is simply gone
        if (r.ball.t > 9) {
          r.ball.t = -1;
          b.visible = false;
        }
      } else b.visible = false;
    }
  });

  return (
    <group name="haunter">
      <group ref={girl} visible={false} scale={1.14}>
        <NurseryDoll />
      </group>
      <mesh ref={shadow} visible={false} material={shadowMat}>
        <planeGeometry args={[0.55, 1.25]} />
      </mesh>
      <mesh ref={ball} visible={false}>
        <sphereGeometry args={[0.09, 16, 12]} />
        <meshStandardMaterial color="#8c2a22" roughness={0.6} />
      </mesh>
    </group>
  );
};
