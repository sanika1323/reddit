import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CORRIDOR, DOLL_SPOT, H, NURSERY_START, PARLOR_DOOR, gates } from './layout';
import { player } from './playerState';
import { game, nurseryDone, saveNurseryDone, say, ROUND_TIME } from './nurseryState';
import { fx, startScare } from './fx';
import { addCatch, clock, MAX_CATCHES, startClock, trap } from './run';
import { NurseryDoll, HEAD_CY, NECK_Y } from './props/NurseryDoll';
import { PanelDoor } from './props/Furniture';
import { M } from './materials';
import { heartbeat, longCreak, musicBox, neckGrind, redSting, releaseSting, staticBurst, whisper } from '../audio/ambience';
import { breath, playVoice, preloadVoices, sayLines, silence, stopVoices, undertone, type VoiceId } from '../audio/voice';

// "Don't let her move": red light / green light with the girl at the end of
// the nursery passage. Lighting, her head, her voice and the sound design are
// all driven from this one state machine so they stay in sync.

const GREEN = new THREE.Color('#29ff62');
const RED = new THREE.Color('#ff1414');
const WARM = new THREE.Color('#ffd8b0');
/** she is a little taller than a real doll: a child */
const GIRL_SCALE = 1.14;
const HEAD_WORLD: [number, number, number] = [DOLL_SPOT.x, H + (NECK_Y + HEAD_CY) * GIRL_SCALE, DOLL_SPOT.z];
const WIN_DIST = 1.35;
/** a slow, wrong-sounding music box tune that plays only while she looks away */
const TUNE = [659.3, 622.3, 659.3, 493.9, 587.3, 523.3, 440.0, 0, 523.3, 659.3, 440.0, 493.9, 0, 0];
const GREEN_LINES: VoiceId[] = ['g_1', 'g_2', 'g_3'];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** A turn that hesitates, catches and jerks — not a smooth servo. */
const jerky = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  const s = smooth(t);
  return THREE.MathUtils.clamp(s + Math.sin(t * Math.PI * 5) * 0.045 * (1 - t), 0, 1);
};

const greenLength = () => (Math.random() < 0.22 ? rand(1.2, 2.0) : rand(2.2, 3.8));
const redLength = () => (Math.random() < 0.25 ? rand(3.8, 5.2) : rand(2.0, 3.4));

/** Puts every piece back to "she is waiting at the end of the passage". */
const resetGirl = () => {
  game.head = 0;
  game.tilt = 0;
  game.lunge = 0;
  game.lift = 0;
  game.red = 0;
  game.body = Math.PI;
  game.dollVisible = true;
};

export const Nursery = () => {
  const { scene } = useThree();
  const doll = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group | null>(null);
  const leftDoor = useRef<THREE.Group>(null);
  const rightDoor = useRef<THREE.Group>(null);
  const lampA = useRef<THREE.PointLight>(null);
  const lampB = useRef<THREE.PointLight>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const face = useRef<THREE.PointLight>(null);
  const run = useRef({
    snapX: 0,
    snapZ: 0,
    cue: 0,
    beat: 0,
    note: 0,
    noteAt: 0,
    breathAt: 0,
    lastLine: '' as string,
    redCount: 0,
    atStart: 0,
    waitFor: 2,
    warned: false,
    introDone: false,
    introEnd: 99,
    retry: false,
    reason: '' as 'move' | 'time' | '',
    /** this catch was her last chance: she keeps you */
    final: false,
    ready: false,
  });
  const col = useMemo(() => new THREE.Color(), []);

  // initial state: solved already (saved), or waiting for you
  useEffect(() => {
    const done = nurseryDone();
    const rs = run.current;
    rs.ready = true;
    player.locked = false;
    player.pinned = false;
    player.look = null;
    game.phase = done ? 'done' : 'idle';
    game.door = done ? 1 : 0;
    game.light = 0;
    game.warm = 1;
    game.timer = false;
    game.catches = 0;
    game.timeLeft = ROUND_TIME;
    fx.fade = 0;
    fx.flash = 0;
    resetGirl();
    game.dollVisible = !done;
    gates.parlor = done;
    gates.doll = !done;
    // dev: #ng=green|red|won freezes the game in a state for screenshots
    const dbg = /ng=(green|red|won)/.exec(window.location.hash)?.[1];
    if (dbg && !done) {
      game.phase = dbg as typeof game.phase;
      game.t = dbg === 'won' ? 3.6 : 0;
      game.dur = 999;
      game.light = 1;
      game.red = dbg === 'green' ? 0 : 1;
      game.head = dbg === 'red' ? Math.PI : 0;
      game.timer = true;
      game.timeLeft = 999;
      rs.cue = 9;
      rs.introDone = true;
    }
    if (window.location.hash.includes('probe')) Object.assign(window, { __nursery: { game, player, gates, fx } });
    const target = new THREE.Object3D();
    target.position.set(DOLL_SPOT.x, H + 1.0, DOLL_SPOT.z);
    scene.add(target);
    if (spot.current) spot.current.target = target;
    return () => {
      scene.remove(target);
      rs.ready = false;
      stopVoices();
      undertone(0, 0.3);
      player.locked = false;
      player.pinned = false;
      player.look = null;
      fx.fade = 0;
      game.timer = false;
    };
  }, [scene]);

  const go = (phase: typeof game.phase, dur = 0) => {
    game.phase = phase;
    game.t = 0;
    game.dur = dur;
    run.current.cue = 0;
  };

  /** Put the player at the start of the passage and hold them there (they can still look around). */
  const pinAtStart = () => {
    player.x = NURSERY_START.x;
    player.z = NURSERY_START.z;
    player.y = H;
    player.yaw = 0;
    player.pitch = 0.02;
    player.snap = true;
    player.look = null;
    player.locked = false;
    player.pinned = true;
  };

  /** A fresh, unpredictable run of the game, from the start of the passage. */
  const freshRun = () => {
    const r = run.current;
    player.pinned = false;
    if (r.retry) {
      r.retry = false;
      playVoice('p_again', { from: HEAD_WORLD });
    }
    game.timeLeft = ROUND_TIME;
    game.timer = true;
    // the night's clock starts with her first game
    startClock();
    r.redCount = 0;
    r.beat = 0;
    undertone(0.32, 2);
    go('green', greenLength());
    r.noteAt = 0.2;
  };

  const catchPlayer = (reason: 'move' | 'time') => {
    if (game.phase === 'caught') return; // one scare per capture
    const r = run.current;
    r.reason = reason;
    game.catches++;
    r.final = addCatch();
    stopVoices();
    silence();
    player.locked = true;
    game.timer = false;
    go('caught');
  };

  /** Her voice. `close` = right beside you; otherwise from the end of the passage. */
  const voice = (id: VoiceId, close = false) => playVoice(id, { close, gain: close ? 1.15 : 0.85, pan: close ? rand(-0.25, 0.25) : 0 });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const r = run.current;
    if (!r.ready) return;
    if (clock.over && game.phase !== 'caught') {
      // trapped in the dark: nothing moves in the passage any more
      game.timer = false;
      return;
    }
    game.t += dt;
    const t = game.t;
    const inPassage = player.y > 2.2 && player.z < CORRIDOR.z1 && player.z > CORRIDOR.z0 - 0.5;
    const live = game.phase === 'green' || game.phase === 'turn' || game.phase === 'red' || game.phase === 'back';

    switch (game.phase) {
      case 'idle': {
        game.light += (0 - game.light) * Math.min(1, dt * 2);
        game.warm += (1 - game.warm) * Math.min(1, dt * 2);
        if (inPassage && player.z < NURSERY_START.z + 0.35) {
          preloadVoices(['p_game', 'p_rule1', 'p_rule2', 'p_ready', 'p_saw', 'p_again', 'g_1', 'g_2', 'g_3', 'r_see', 'r_move', 'w_found']);
          resetGirl();
          if (r.introDone) {
            // you have heard her before: straight to the start of the game
            r.atStart = 0;
            r.waitFor = rand(1.2, 2.4);
            pinAtStart();
            go('await');
          } else {
            go('intro');
            player.locked = true;
            player.look = HEAD_WORLD;
            staticBurst(0.5, 0.05);
          }
        }
        break;
      }
      case 'intro': {
        // the passage lights die; she talks to you from the dark
        game.warm = Math.max(0.14, 1 - t * 1.2);
        if (r.cue === 0 && t > 0.4) {
          r.cue = 1;
          undertone(0.3, 4);
        }
        if (r.cue === 1 && t > 1.0) {
          r.cue = 2;
          // she explains her game, playful, from the end of the passage
          r.introEnd = 1.0 + sayLines(['p_game', 'p_rule1', 'p_rule2', 'p_ready'], { from: HEAD_WORLD, gap: [0.7, 0.5, 0.9, 0.2] });
        }
        game.light = r.cue >= 2 ? smooth((t - (r.introEnd - 0.8)) / 0.8) : 0;
        if (r.cue >= 2 && t > r.introEnd + 0.2) {
          r.introDone = true;
          player.locked = false;
          player.look = null;
          say('Move only while she looks away.');
          freshRun();
        }
        break;
      }
      case 'green': {
        game.light += (1 - game.light) * Math.min(1, dt * 6);
        game.red += (0 - game.red) * Math.min(1, dt * 8);
        game.head += (0 - game.head) * Math.min(1, dt * 5);
        game.tilt += (0 - game.tilt) * Math.min(1, dt * 3);
        // the music box plays while she looks away
        if (t >= r.noteAt) {
          const f = TUNE[r.note % TUNE.length] ?? 0;
          if (f) musicBox(f * (game.dur < 2.3 ? 1.06 : 1), 0.17);
          r.note++;
          r.noteAt = t + (game.dur < 2.3 ? 0.27 : 0.42);
        }
        // sometimes she talks to you (never the same line twice in a row)
        if (r.cue === 0 && t > 0.35) {
          r.cue = 1;
          if (Math.random() < 0.55 && game.dur > 2.6) {
            const pool = GREEN_LINES.filter((v) => v !== r.lastLine);
            const v = pool[Math.floor(Math.random() * pool.length)] ?? 'g_3';
            r.lastLine = v;
            voice(v);
          }
        }
        if (t >= game.dur) {
          // silence, then she turns
          stopVoices();
          silence();
          redSting();
          neckGrind(0.5, 0.42);
          r.redCount++;
          go('turn', 0.5);
        }
        break;
      }
      case 'turn': {
        const k = t / game.dur;
        game.head = jerky(k) * Math.PI;
        game.tilt = Math.sin(k * Math.PI) * 0.18;
        const strobe = Math.sin(t * 70) > 0.2 ? 1 : 0.25;
        game.red = smooth(k * 1.4);
        game.light = k < 0.75 ? strobe : 1;
        if (t >= game.dur) {
          go('red', redLength());
          r.snapX = player.x;
          r.snapZ = player.z;
          // what she says when she sees you: sometimes everything, sometimes only silence
          const roll = Math.random();
          if (r.redCount === 1 || roll < 0.3) {
            voice('r_see', true);
            r.cue = game.dur > 3.3 ? 1 : 9;
          } else if (roll < 0.7) {
            voice('r_move', true);
            r.cue = 9;
          } else r.cue = 9;
        }
        break;
      }
      case 'red': {
        game.red = 1;
        game.light = 1 + Math.sin(t * 2.2) * 0.06;
        game.head = Math.PI + Math.sin(t * 1.3) * 0.03 + (Math.random() < 0.02 ? (Math.random() - 0.5) * 0.12 : 0);
        game.tilt += ((Math.sin(t * 0.7) > 0 ? 0.22 : -0.08) - game.tilt) * Math.min(1, dt * 2);
        if (r.cue === 1 && t > 2.0) {
          r.cue = 9;
          voice('r_move', true);
        }
        // the first instant is forgiving (you just saw her turn); after that any displacement counts
        if (t < 0.12) {
          r.snapX = player.x;
          r.snapZ = player.z;
        } else if (Math.hypot(player.x - r.snapX, player.z - r.snapZ) > 0.03) {
          catchPlayer('move');
          break;
        }
        if (t >= game.dur) {
          neckGrind(0.7, 0.22);
          go('back', 0.75);
        }
        break;
      }
      case 'back': {
        const k = t / game.dur;
        game.head = (1 - smooth(k)) * Math.PI;
        game.red = 1 - smooth(k * 1.2);
        game.tilt *= 1 - Math.min(1, dt * 4);
        if (t >= game.dur) {
          undertone(0.32, 1.5);
          go('green', greenLength());
          r.noteAt = 0.15;
        }
        break;
      }
      case 'caught': {
        // 1) head and upper body snap round to you
        const snap = smooth(t / 0.16);
        game.body = Math.PI * (1 - snap);
        game.head = 2 * Math.PI - game.body;
        game.red = 1;
        game.light = Math.sin(t * 50) > 0 ? 1.4 : 0.3;
        game.tilt = Math.sin(t * 31) * 0.25;
        // 2) she is in your face
        game.lunge = smooth((t - 0.14) / 0.14);
        if (t < 1.3) player.look = [player.x, H + 1.35, player.z - 0.6];
        if (r.cue === 0 && t > 0.2) {
          r.cue = 1;
          startScare();
          neckGrind(0.25, 0.6);
        }
        // 3) every light dies: 2-3 seconds of darkness, her voice right at your ear,
        //    one stutter of light that shows her standing far too close
        if (t > 0.95 && t < 3.9) {
          const flash = t > 2.55 && t < 2.68;
          fx.fade = flash ? 0.35 : Math.min(0.96, (t - 0.95) / 0.12);
          game.light = flash ? 0.6 : 0;
          game.warm = flash ? 0.2 : 0;
          game.lunge = flash ? 0.82 : 0;
          game.dollVisible = flash;
        }
        if (r.cue === 1 && t > 1.45) {
          r.cue = 2;
          playVoice('p_saw', { close: true, gain: 1.2 });
          r.retry = true;
        }
        if (r.cue === 2 && t > 2.5) {
          r.cue = 3;
          breath(0.14);
        }
        if (t > 3.9) fx.fade = 1;
        // 4) back to the start of the passage, still dark, nothing restarts yet
        if (r.cue === 3 && t > 4.2) {
          r.cue = 4;
          if (r.final) {
            // her last chance is gone: the dark keeps you
            fx.fade = 1;
            game.light = 0;
            game.warm = 0;
            game.dollVisible = false;
            trap('caught');
            go('done');
            break;
          }
          pinAtStart();
          resetGirl();
          game.light = 0;
          game.warm = 0.3;
          r.atStart = 0;
          r.waitFor = rand(1.6, 3.2);
          r.warned = false;
          const left = MAX_CATCHES - clock.catches;
          say(
            `${r.reason === 'time' ? 'Too slow. She found you.' : 'She saw you move.'} ` +
              (left === 1 ? 'Once more, and you will never leave this house.' : `${left} chances left.`)
          );
          go('await');
        }
        break;
      }
      case 'await': {
        // you are held at the start of the passage until a fresh run begins
        fx.fade = Math.max(0, fx.fade - dt / 1.0);
        game.warm += (0.3 - game.warm) * Math.min(1, dt * 2);
        game.light += (0 - game.light) * Math.min(1, dt * 3);
        player.pinned = true;
        if (Math.hypot(player.x - NURSERY_START.x, player.z - NURSERY_START.z) > 0.05) pinAtStart();
        if (fx.fade < 0.05) r.atStart += dt;
        if (r.atStart > r.waitFor) {
          fx.fade = 0;
          freshRun();
        }
        break;
      }
      case 'won': {
        if (t < 3.0) {
          game.head = smooth(Math.max(0, t - 0.2) / 2.8) * Math.PI;
          game.tilt = Math.sin(Math.min(1, t / 3) * Math.PI) * 0.3;
          game.red = smooth(t / 3) * 0.85;
          game.light = 0.7 + Math.sin(t * 3) * 0.1;
        }
        if (r.cue === 0 && t > 0.25) {
          r.cue = 1;
          neckGrind(2.6, 0.22);
          heartbeat(0.8);
        }
        if (r.cue === 1 && t > 1.6) {
          r.cue = 2;
          heartbeat(0.9);
        }
        if (r.cue === 2 && t > 3.1) {
          r.cue = 3;
          playVoice('w_found', { close: true, gain: 1.0 });
          whisper();
        }
        if (t >= 3.0 && t < 4.7) {
          const k = (t - 3.0) / 1.7;
          game.lift = smooth(k) * 0.4;
          game.tilt = 0.3 + Math.sin(t * 23) * 0.08 * k;
          game.light = Math.sin(t * (20 + k * 40)) > 0 ? 1.3 : 0.15;
          game.red = Math.sin(t * 9) > 0 ? 1 : 0;
        }
        if (r.cue === 3 && t > 4.7) {
          r.cue = 4;
          fx.flash = 1;
          game.dollVisible = false;
          gates.doll = false;
          releaseSting();
          undertone(0, 2);
          player.shake = 0.5;
        }
        if (t > 4.7) {
          fx.flash = Math.max(0, 1 - (t - 4.7) / 0.9);
          game.light = Math.max(0, game.light - dt * 2);
          game.warm = Math.min(1, game.warm + dt * 0.7);
        }
        if (r.cue === 4 && t > 5.5) {
          r.cue = 5;
          longCreak();
          player.look = [0, H + 1.4, CORRIDOR.z0 - 1];
        }
        if (t > 5.5) game.door = smooth((t - 5.5) / 2.8);
        if (t > 8.3) {
          game.door = 1;
          gates.parlor = true;
          player.look = null;
          player.locked = false;
          saveNurseryDone();
          say('The nursery doors stand open.');
          go('done');
        }
        break;
      }
      case 'done': {
        game.light = Math.max(0, game.light - dt);
        game.warm = Math.min(1, game.warm + dt * 0.7);
        break;
      }
    }

    // live-game rules shared by green / turn / red / back
    if (live && (game.phase === 'green' || game.phase === 'turn' || game.phase === 'red' || game.phase === 'back')) {
      game.timeLeft -= dt;
      if (game.timeLeft < 8 && game.timeLeft > 0) {
        r.beat -= dt;
        if (r.beat <= 0) {
          heartbeat(0.5 + (8 - game.timeLeft) * 0.06);
          r.beat = 0.55 + game.timeLeft * 0.06;
        }
      }
      // breathing somewhere close, now and then
      r.breathAt -= dt;
      if (r.breathAt <= 0) {
        if (game.phase !== 'red') breath(0.07);
        r.breathAt = rand(7, 12);
      }
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        catchPlayer('time');
      } else if (game.phase === 'green' && Math.hypot(player.x - DOLL_SPOT.x, player.z - DOLL_SPOT.z) < WIN_DIST) {
        stopVoices();
        player.locked = true;
        player.look = HEAD_WORLD;
        game.timer = false;
        go('won');
      } else if (player.z > CORRIDOR.z1 - 0.1 || player.y < 2.2) {
        // walked back out to the gallery: she waits for you to come back
        stopVoices();
        undertone(0, 1);
        game.timer = false;
        resetGirl();
        go('idle');
      }
    } else if (game.phase === 'await' && !inPassage && player.z > CORRIDOR.z1 - 0.1) {
      undertone(0, 1);
      go('idle');
    }

    // --- apply to the scene ------------------------------------------------
    const g = doll.current;
    if (g) {
      g.visible = game.dollVisible;
      const lx = THREE.MathUtils.lerp(DOLL_SPOT.x, player.x, game.lunge);
      const lz = THREE.MathUtils.lerp(DOLL_SPOT.z, player.z - 0.62, game.lunge);
      g.position.set(lx, H + game.lift + game.lunge * 0.06, lz);
      g.rotation.set(game.lunge * 0.35, game.body, game.lift > 0 ? Math.sin(t * 2.1) * 0.03 : 0, 'YXZ');
    }
    if (!head.current && g) head.current = (g.getObjectByName('dollHead') as THREE.Group | undefined) ?? null;
    if (head.current) head.current.rotation.set(0, game.head, game.tilt, 'YXZ');
    if (leftDoor.current) leftDoor.current.rotation.y = 1.35 * game.door;
    if (rightDoor.current) rightDoor.current.rotation.y = -1.35 * game.door;

    col.copy(GREEN).lerp(RED, THREE.MathUtils.clamp(game.red, 0, 1));
    const L = Math.max(0, game.light);
    const caught = game.phase === 'caught';
    if (lampA.current) {
      lampA.current.color.copy(col);
      lampA.current.intensity = L * 16;
    }
    if (lampB.current) {
      lampB.current.color.copy(col);
      lampB.current.intensity = L * 13;
    }
    // her key light never goes fully out: she must always be readable
    const keyMix = Math.min(1, L);
    if (spot.current) {
      spot.current.color.copy(WARM).lerp(col, keyMix);
      spot.current.intensity = game.dollVisible ? 6 * (1 - keyMix) + L * (11 + game.red * 8) : 0;
    }
    if (face.current) {
      face.current.color.copy(WARM).lerp(col, keyMix);
      face.current.intensity = caught ? L * 1.6 : 0.5 * (1 - keyMix) + L * (0.3 + game.red * 0.8);
      face.current.position.set(g ? g.position.x : 0, H + 1.55, (g ? g.position.z : DOLL_SPOT.z) + (caught ? 0.5 : 1.0));
    }
    const glass = M.lanternGlass() as THREE.MeshStandardMaterial;
    glass.emissiveIntensity = 1.25 * game.warm;
  });

  return (
    <group>
      <group ref={doll} position={[DOLL_SPOT.x, H, DOLL_SPOT.z]} rotation={[0, Math.PI, 0]} scale={GIRL_SCALE}>
        <NurseryDoll />
      </group>
      {/* the game's own lamps: green / red, always mounted so shaders never recompile */}
      <pointLight ref={lampA} position={[0, H + 2.7, -18.2]} distance={10} decay={1.6} intensity={0} />
      <pointLight ref={lampB} position={[0, H + 2.7, -24.2]} distance={10} decay={1.6} intensity={0} />
      <pointLight ref={face} position={[0, H + 1.55, DOLL_SPOT.z + 1.0]} distance={2.8} decay={2} intensity={0} />
      <spotLight ref={spot} position={[0, H + 3.3, DOLL_SPOT.z + 2.3]} angle={0.42} penumbra={0.55} distance={9} decay={1.4} intensity={0} />

      {/* the nursery's double doors: shut until she lets you pass */}
      <group ref={leftDoor} position={[PARLOR_DOOR.x0, H, CORRIDOR.z0 - 0.3]}>
        <PanelDoor position={[0.45, 0, 0]} width={0.88} height={2.55} />
      </group>
      <group ref={rightDoor} position={[PARLOR_DOOR.x1, H, CORRIDOR.z0 - 0.3]}>
        <PanelDoor position={[-0.45, 0, 0]} width={0.88} height={2.55} />
      </group>
    </group>
  );
};
