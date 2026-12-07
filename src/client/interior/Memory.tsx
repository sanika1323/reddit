import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { gates, H, PLACE, standAt } from './layout';
import { lockHook, maze, mazeState, saveWordSolved, wordSolved } from './maze';
import { player } from './playerState';
import { fx, say, startScare } from './fx';
import { chest, NURSERY_CHEST_LID as LID_NAME, memory, memoryDone, MEMORY_CONFIG as CFG, saveMemoryDone, TOYS, type MemoryPhase } from './memoryState';
import { clockwork, resolveChord, strayNote, toySound, type ToyId } from '../audio/toys';
import { creak, doorSlam, whisper } from '../audio/ambience';
import { LINES } from '../audio/lines';
import { bedroom, BEDROOM_DOOR } from './bedroomState';
import { playVoice, sayLines, stopVoices, undertone, type VoiceId } from '../audio/voice';

// "Remember me": the nursery chest opens as you come near, four toys rise
// out of it, circle above it and stop one by one in the order she wants you
// to remember. Then you click them back in that order.

/** Chest-local resting spots of the toys inside the chest. */
const INSIDE_X = [-0.45, -0.15, 0.17, 0.47];

type ToySpec = { h: number; w: number; tex: string; nrm: string };
const SPEC: Record<ToyId, ToySpec> = {
  teddy: { h: 0.46, w: 0.46 * (406 / 512), tex: '/toy-teddy.webp', nrm: '/toy-teddy-n.webp' },
  doll: { h: 0.6, w: 0.6 * (305 / 512), tex: '/toy-doll-body.webp', nrm: '/toy-doll-body-n.webp' },
  horse: { h: 0.55, w: 0.55 * (508 / 505), tex: '/toy-horse.webp', nrm: '/toy-horse-n.webp' },
  soldier: { h: 0.48, w: 0.48 * (230 / 512), tex: '/toy-soldier.webp', nrm: '/toy-soldier-n.webp' },
};
const DOLL_HEAD_H = 0.6 * (159 / 512);

type ToyRun = {
  id: ToyId;
  i: number;
  angle: number;
  omega: number;
  moving: boolean;
  stopT: number;
  order: number;
  r: number;
  y: number;
  glow: number;
  hold: number;
  scale: number;
  x: number;
  z: number;
  wy: number;
  from: { angle: number; r: number; y: number } | null;
};

const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const wrapNear = (a: number, ref: number) => ref + Math.atan2(Math.sin(a - ref), Math.cos(a - ref));

/** Photo-relief material: the toy's own photograph, lit by the room through a normal map. */
const useToyMaterial = (tex: string, nrm: string) => {
  const [map, normal] = useTexture([tex, nrm]);
  return useMemo(() => {
    if (map) map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: map ?? null,
      normalMap: normal ?? null,
      normalScale: new THREE.Vector2(1.2, 1.2),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.78,
      emissive: new THREE.Color('#cfe6ff'),
      emissiveMap: map ?? null,
      emissiveIntensity: 0,
    });
  }, [map, normal]);
};

/** Alpha of a toy's photograph at a uv, so clicks pass through its transparent parts. */
const alphaCache = new WeakMap<object, { w: number; h: number; d: Uint8ClampedArray } | null>();
const alphaAt = (mesh: THREE.Object3D, uv: THREE.Vector2 | undefined) => {
  const mat = (mesh as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
  const img = mat?.map?.image as CanvasImageSource | undefined;
  if (!img || !uv) return 1;
  let a = alphaCache.get(img);
  if (a === undefined) {
    try {
      const w = (img as HTMLImageElement).width || 256;
      const h = (img as HTMLImageElement).height || 256;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g?.drawImage(img, 0, 0);
      a = g ? { w, h, d: g.getImageData(0, 0, w, h).data } : null;
    } catch {
      a = null;
    }
    alphaCache.set(img, a);
  }
  if (!a) return 1;
  const x = Math.min(a.w - 1, Math.max(0, Math.floor(uv.x * a.w)));
  const y = Math.min(a.h - 1, Math.max(0, Math.floor((1 - uv.y) * a.h)));
  return (a.d[(y * a.w + x) * 4 + 3] ?? 255) / 255;
};

const glowTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(210,235,255,0.9)');
    r.addColorStop(0.35, 'rgba(150,200,255,0.35)');
    r.addColorStop(1, 'rgba(120,170,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
};

const Toy = (p: { id: ToyId; glowMat: THREE.MeshBasicMaterial }) => {
  const s = SPEC[p.id];
  const mat = useToyMaterial(s.tex, s.nrm);
  const headMat = useToyMaterial('/toy-doll-head.webp', '/toy-doll-head-n.webp');
  const geo = useMemo(() => new THREE.PlaneGeometry(s.w, s.h), [s]);
  const headGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(s.w, DOLL_HEAD_H);
    g.translate(0, DOLL_HEAD_H / 2, 0.004);
    return g;
  }, [s]);
  return (
    <group name={`toy-${p.id}`} visible={false}>
      <group name="face">
        <mesh name="pick" geometry={geo} material={mat} userData={{ toy: p.id }} />
        {p.id === 'doll' ? (
          <group name="dollHead" position={[0, s.h / 2 - DOLL_HEAD_H + 0.012, 0]}>
            <mesh geometry={headGeo} material={headMat} userData={{ toy: p.id }} />
          </group>
        ) : null}
        <mesh position={[0, 0, -0.03]} scale={[s.w * 2.3, s.h * 1.9, 1]} material={p.glowMat} renderOrder={2}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      </group>
    </group>
  );
};

export const Memory = () => {
  const { scene, camera, gl } = useThree();
  const root = useRef<THREE.Group>(null);
  const chestLight = useRef<THREE.PointLight>(null);
  const toyLight = useRef<THREE.PointLight>(null);
  const chestGlow = useRef<THREE.Mesh>(null);
  const lid = useRef<THREE.Object3D | null>(null);
  const click = useRef<{ x: number; y: number } | null>(null);
  const glowTex = useMemo(() => glowTexture(), []);
  const glowMats = useMemo(
    () =>
      TOYS.map(
        () =>
          new THREE.MeshBasicMaterial({
            map: glowTex,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          })
      ),
    [glowTex]
  );
  const chestGlowMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    [glowTex]
  );
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);

  const C = PLACE.chest;
  const center = useMemo(() => ({ x: C.x, z: C.z }), [C]);
  const cos = Math.cos(C.rot);
  const sin = Math.sin(C.rot);
  const local = (lx: number, lz: number) => ({ x: C.x + lx * cos + lz * sin, z: C.z - lx * sin + lz * cos });

  const run = useRef({
    toys: TOYS.map(
      (id, i): ToyRun => ({
        id,
        i,
        angle: 0,
        omega: 0,
        moving: true,
        stopT: 0,
        order: -1,
        r: 0,
        y: 0,
        glow: 0,
        hold: 0,
        scale: 0.85,
        x: 0,
        z: 0,
        wy: 0,
        from: null,
      })
    ),
    base: 0,
    stopped: 0,
    clock: 0,
    nextStep: 0,
    stray: -1,
    dollTurn: 0,
    dollTurnT: 0,
    lockUntil: 0,
    cue: 0,
    whisperAt: 0,
    lastWhisper: '' as string,
    reform: false,
    ready: false,
    rattle: 0,
    introEnd: 99,
    cueAt: 0,
    dim: false,
    spoke: false,
    hinted: false,
    wantLock: false,
  });

  // fresh state for this visit
  useEffect(() => {
    const r = run.current;
    chest.opened = false;
    chest.open = 0;
    // the chest stays locked until today's word is found in the maze
    chest.locked = !wordSolved();
    mazeState.solved = !chest.locked;
    mazeState.revealed = mazeState.solved;
    mazeState.found = [];
    mazeState.foundDoors = new Set();
    mazeState.wrong = 0;
    mazeState.lockOpen = false;
    gates.maze = mazeState.revealed;
    lockHook.submit = (word: string) => {
      if (word.toUpperCase() === maze.word) {
        saveWordSolved();
        chest.locked = false;
        mazeState.solved = true;
        mazeState.lockOpen = false;
        player.locked = false;
        sayLines(['s_yes', 's_show'], { close: true, gap: 0.5 });
        clockwork(12);
        say('The lock gives way.');
        return true;
      }
      // wrong: she does not like that
      mazeState.wrong++;
      // first a sad "That's not it...", then the supernatural "You forgot again?"
      const ghostly = mazeState.wrong % 2 === 0;
      playVoice(ghostly ? 's_again' : 's_notit', { close: true, gain: ghostly ? 1.2 : 1.0 });
      creak(0.35);
      fx.distort = ghostly ? 0.8 : 0.4;
      fx.blood = ghostly ? 0.6 : 0.25;
      player.shake = ghostly ? 0.6 : 0.3;
      if (ghostly) whisper();
      r.rattle = 1;
      if (mazeState.wrong % 3 === 0) {
        mazeState.lockOpen = false;
        player.locked = false;
        window.setTimeout(() => startScare(), 700);
      }
      return false;
    };
    memory.done = memoryDone();
    memory.phase = 'IDLE';
    memory.t = 0;
    memory.round = 0;
    memory.step = 0;
    memory.input = 0;
    memory.attempts = CFG.attempts;
    memory.showAttempts = false;
    r.ready = true;
    if (window.location.hash.includes('probe')) Object.assign(window, { __memory: { memory, chest, toys: r.toys, CFG }, __maze: { mazeState, gates, maze } });
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'e' || e.key === 'E') && !mazeState.lockOpen) r.wantLock = true;
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      lockHook.submit = null;
      r.ready = false;
      memory.showAttempts = false;
      undertone(0, 0.5);
    };
  }, []);

  useEffect(() => {
    if (window.location.hash.includes('probe')) Object.assign(window, { __cam: camera });
  }, [camera]);

  // clicks / taps on the toys (a press that barely moved, so look-drags don't count)
  useEffect(() => {
    let down: { x: number; y: number; t: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = performance.now() - down.t < 650;
      down = null;
      const el = e.target as HTMLElement | null;
      if (el?.closest('button, .noge-panel, .noge-pause, .noge-lock')) return;
      if (moved > 9 || !quick) return;
      const rect = gl.domElement.getBoundingClientRect();
      click.current = { x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: -((e.clientY - rect.top) / rect.height) * 2 + 1 };
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [gl]);

  const go = (phase: MemoryPhase) => {
    memory.phase = phase;
    memory.t = 0;
    run.current.cue = 0;
  };

  /** All toys glide back onto the circle, evenly spaced, and start moving again. */
  const reform = () => {
    const r = run.current;
    r.reform = true;
    r.stopped = 0;
    r.toys.forEach((t) => {
      t.from = { angle: t.angle, r: t.r, y: t.y };
      t.order = -1;
      t.moving = false;
      t.omega = 0;
    });
    go('TOYS_ORBITING');
  };

  const voice = (id: VoiceId, close = false) => playVoice(id, { pan: close ? 0 : rand(-0.8, 0.8), close, gain: close ? 1.1 : 0.9 });

  const startShowing = () => {
    const r = run.current;
    memory.step = 0;
    memory.input = 0;
    memory.showAttempts = false;
    r.nextStep = 1.9;
    r.stray = -1;
    go('SHOWING_SEQUENCE');
    voice('t_watch');
  };

  const fail = () => {
    if (memory.phase === 'FAILURE' || memory.phase === 'JUMP_SCARE') return;
    stopVoices();
    go('FAILURE');
    memory.showAttempts = false;
    run.current.toys.forEach((t) => {
      t.glow = 0;
      t.hold = 0;
    });
  };

  useFrame((_, rawDt) => {
    const r = run.current;
    if (!r.ready) return;
    const dt = Math.min(rawDt, 0.05);
    const o = CFG.orbit;
    memory.t += dt;
    const t = memory.t;

    // --- the chest: opens on approach, on its own, once -------------------
    if (!lid.current) lid.current = scene.getObjectByName(LID_NAME) ?? null;
    const distToChest = Math.hypot(player.x - center.x, player.z - center.z);
    const near = player.y > 2.2 && distToChest < CFG.openRadius;
    // the locked chest: her whisper, the secret panel, the letter lock
    if (chest.locked) {
      if (near && !mazeState.revealed && !r.spoke) {
        r.spoke = true;
        const spoken = sayLines(['s_look', 's_fav', 's_forgot', 's_help'], { from: [center.x, H + 1.0, center.z], gap: [0.6, 0.8, 0.5, 0.6] });
        creak(0.15);
        window.setTimeout(() => {
          mazeState.revealed = true;
          gates.maze = true;
        }, spoken * 1000);
      }
      const atLock = player.y > 2.2 && distToChest < 2.6;
      if (atLock && mazeState.revealed && !r.hinted) {
        r.hinted = true;
        say('The chest is locked: five letters. Click it (or press E) to try a word.');
      }
      if (!atLock) r.hinted = false;
      let tryLock = r.wantLock;
      r.wantLock = false;
      const c = click.current;
      if (c && atLock && !mazeState.lockOpen) {
        // a click on the chest itself opens the lock
        ndc.set(c.x, c.y);
        ray.setFromCamera(ndc, camera);
        const lidObj = scene.getObjectByName(LID_NAME);
        const chestObj = lidObj?.parent ?? null;
        if (chestObj && ray.intersectObject(chestObj, true).length) {
          tryLock = true;
          click.current = null;
        }
      }
      if (tryLock && atLock && mazeState.revealed && !mazeState.lockOpen) {
        mazeState.lockOpen = true;
        player.locked = true;
      }
    }
    if (mazeState.lockOpen && (distToChest > 3.2 || !chest.locked)) {
      mazeState.lockOpen = false;
      player.locked = false;
    }
    if (!chest.opened && near && !chest.locked) {
      chest.opened = true;
      creak(0.3);
      window.setTimeout(() => creak(0.18), 700);
      clockwork(8);
    }
    if (chest.opened && chest.open < 1) chest.open = Math.min(1, chest.open + dt / 2.2);
    const lidK = smooth(chest.open);
    r.rattle = Math.max(0, r.rattle - dt * 1.6);
    const rattle = r.rattle > 0 ? -Math.abs(Math.sin(r.clock * 38)) * 0.05 * r.rattle : 0;
    if (lid.current) lid.current.rotation.x = -1.95 * lidK + rattle + (lidK > 0.98 ? Math.sin(r.clock * 0.7) * 0.004 : 0);
    const glowIn = lidK * (0.75 + Math.sin(r.clock * 2.3) * 0.12 + Math.sin(r.clock * 7.1) * 0.05);
    if (chestLight.current) chestLight.current.intensity = glowIn * 3.2;
    chestGlowMat.opacity = glowIn * 0.55;

    // --- state machine ----------------------------------------------------
    const frozen = memory.phase === 'FAILURE' || memory.phase === 'JUMP_SCARE';
    if (!frozen) {
      r.clock += dt;
      r.base += o.speed * dt;
    }
    const seq = CFG.rounds[memory.round] ?? [];

    switch (memory.phase) {
      case 'IDLE':
        if (chest.opened) go('CHEST_OPENING');
        break;
      case 'CHEST_OPENING':
        if (chest.open > 0.55) {
          go('TOYS_EMERGING');
          r.toys.forEach((toy) => {
            toy.moving = true;
            toy.order = -1;
          });
          undertone(memory.done ? 0 : 0.35, 4);
        }
        break;
      case 'TOYS_EMERGING':
        if (t > 3.4) {
          if (memory.done) {
            r.toys.forEach((toy) => {
              toy.moving = false;
              toy.angle = r.base + toy.i * (Math.PI / 2);
            });
            go('GAME_COMPLETED');
            memory.t = 99;
          } else go('TOYS_ORBITING');
        }
        break;
      case 'TOYS_ORBITING': {
        if (r.reform) {
          const k = smooth(t / 1.8);
          r.toys.forEach((toy) => {
            if (!toy.from) return;
            const target = wrapNear(r.base + toy.i * (Math.PI / 2), toy.from.angle);
            toy.angle = THREE.MathUtils.lerp(toy.from.angle, target, k);
            toy.r = THREE.MathUtils.lerp(toy.from.r, o.radius, k);
            toy.y = THREE.MathUtils.lerp(toy.from.y, 0, k);
          });
          if (t > 1.8) {
            r.reform = false;
            r.toys.forEach((toy) => {
              toy.moving = true;
              toy.from = null;
            });
            startShowing();
          }
        } else if (t > 1.2) {
          go('INTRODUCTION');
        }
        break;
      }
      case 'INTRODUCTION': {
        // her voice from somewhere in the room, with long pauses
        if (r.cue === 0 && t > 0.4) {
          r.cue = 1;
          r.introEnd = 0.4 + sayLines(['t_look', 't_every', 't_game'], { from: [center.x, H + 1.6, center.z], gap: [0.6, 0.9, 0.6] });
        }
        if (r.cue === 1 && t > r.introEnd) startShowing();
        break;
      }
      case 'SHOWING_SEQUENCE': {
        if (memory.step < seq.length && t >= r.nextStep) {
          const id = seq[memory.step];
          const toy = r.toys.find((x) => x.id === id);
          if (toy) {
            toy.glow = 1;
            toy.hold = 1.0;
            toySound(toy.id);
            if (toy.moving) {
              toy.moving = false;
              toy.stopT = 0;
              toy.omega = o.speed;
              toy.order = r.stopped++;
              toy.from = { angle: toy.angle, r: toy.r, y: toy.y };
            }
            // sometimes the doll turns to watch while another toy is lit
            if (toy.id !== 'doll' && Math.random() < CFG.dollTurnChance) {
              r.dollTurn = (Math.random() < 0.5 ? -1 : 1) * rand(0.6, 1.0);
              r.dollTurnT = 2.2;
            }
          }
          memory.step++;
          r.nextStep = t + CFG.stepGap;
          r.stray = memory.step < seq.length && Math.random() < CFG.strayNoteChance ? t + CFG.stepGap * rand(0.4, 0.6) : -1;
          if (memory.step === seq.length) r.cue = 0;
        }
        if (r.stray > 0 && t >= r.stray) {
          r.stray = -1;
          strayNote(); // no toy lights for this one: it does not count
        }
        if (memory.step >= seq.length) {
          if (r.cue === 0 && t > r.nextStep - CFG.stepGap + 2.4) {
            r.cue = 1;
            voice('m_turn', true);
          }
          if (r.cue === 1 && t > r.nextStep - CFG.stepGap + 3.4) {
            go('WAITING_FOR_PLAYER');
            memory.showAttempts = true;
            r.whisperAt = rand(...CFG.whisperEvery);
          }
        }
        break;
      }
      case 'WAITING_FOR_PLAYER':
      case 'VALIDATING_INPUT': {
        // input lock runs on wall-clock time so a slow frame can't swallow a click
        const now = performance.now();
        if (memory.phase === 'VALIDATING_INPUT' && now >= r.lockUntil) memory.phase = 'WAITING_FOR_PLAYER';
        // her whispers while you choose, never the same one twice in a row
        if (t > r.whisperAt) {
          const pool: VoiceId[] = ['m_used', 'm_look', 'm_forget'];
          const pick = pool.filter((v) => v !== r.lastWhisper);
          const v = pick[Math.floor(Math.random() * pick.length)] ?? 'm_look';
          r.lastWhisper = v;
          voice(v);
          r.whisperAt = t + rand(...CFG.whisperEvery);
        }
        const c = click.current;
        click.current = null;
        // dev probe: pick a toy by id (same validation path as a real click)
        const probe = (window as unknown as { __pickToy?: ToyId | undefined }).__pickToy;
        if (probe && memory.phase === 'WAITING_FOR_PLAYER' && now >= r.lockUntil) {
          (window as unknown as { __pickToy?: ToyId | undefined }).__pickToy = undefined;
          r.lockUntil = now + 280;
          memory.phase = 'VALIDATING_INPUT';
          const toy = r.toys.find((x) => x.id === probe);
          if (toy) {
            toy.glow = 1;
            toy.hold = 0.35;
            toySound(probe);
          }
          if (probe === seq[memory.input]) {
            memory.input++;
            if (memory.input >= seq.length) {
              go('ROUND_COMPLETED');
              memory.showAttempts = false;
            }
          } else fail();
        }
        if (c && memory.phase === 'WAITING_FOR_PLAYER' && now >= r.lockUntil && root.current) {
          ndc.set(c.x, c.y);
          ray.setFromCamera(ndc, camera);
          const hits = ray.intersectObjects(root.current.children, true).filter((h) => h.object.userData.toy && alphaAt(h.object, h.uv) > 0.35);
          const hit = hits[0];
          if (window.location.hash.includes('probe')) Object.assign(window, { __lastPick: { at: [c.x, c.y], hits: hits.map((h) => h.object.userData.toy as string), want: seq[memory.input] } });
          if (hit) {
            const id = hit.object.userData.toy as ToyId;
            const toy = r.toys.find((x) => x.id === id);
            r.lockUntil = now + 280;
            memory.phase = 'VALIDATING_INPUT';
            if (toy) {
              toy.glow = 1;
              toy.hold = 0.35;
              toySound(id);
            }
            if (id === seq[memory.input]) {
              memory.input++;
              if (memory.input >= seq.length) {
                go('ROUND_COMPLETED');
                memory.showAttempts = false;
              }
            } else {
              fail();
            }
          }
        }
        break;
      }
      case 'ROUND_COMPLETED': {
        if (r.cue === 0 && t > 0.5) {
          r.cue = 1;
          voice('t_still', true);
          clockwork(10);
          r.toys.forEach((toy) => {
            toy.glow = 0.8;
            toy.hold = 0.6;
          });
        }
        if (t > 2.8) {
          if (memory.round >= CFG.rounds.length - 1) {
            go('GAME_COMPLETED');
          } else {
            memory.round++;
            reform();
          }
        }
        break;
      }
      case 'FAILURE': {
        // the room freezes, the music dies
        if (t > 0.45) {
          go('JUMP_SCARE');
          startScare();
        }
        break;
      }
      case 'JUMP_SCARE': {
        if (t > 0.75) fx.fade = Math.min(1, (t - 0.75) / 0.4);
        if (r.cue === 0 && t > 1.35) {
          r.cue = 1;
          playVoice('m_forgot', { close: true, gain: 1.2 });
        }
        if (t > 3.6) {
          memory.attempts--;
          if (memory.attempts <= 0) {
            memory.attempts = CFG.attempts;
            memory.round = 0;
            say('She makes you start again.');
          }
          go('RETRY');
        }
        break;
      }
      case 'RETRY': {
        fx.fade = Math.max(0, 1 - t / 1.1);
        if (r.cue === 0 && t > 1.0) {
          r.cue = 1;
          voice('m_wrong');
          undertone(0.35, 3);
        }
        if (t > 3.4) {
          fx.fade = 0;
          reform();
        }
        break;
      }
      case 'GAME_COMPLETED': {
        if (memory.t >= 99) break; // reloaded after it was solved: nothing more to say here
        if (r.cue === 0) {
          r.cue = 1;
          // solved for this playthrough: it must never ask again
          memory.done = true;
          saveMemoryDone();
          resolveChord();
          r.toys.forEach((toy) => {
            toy.glow = 1;
            toy.hold = 2.6;
          });
        }
        if (r.cue === 1 && t > 1.4) {
          r.cue = 2;
          // "You remembered all of them..." — a long pause — "But... there's something else."
          sayLines(['t_all', 't_else'], { close: true, gap: [2.6, 0] });
        }
        if (r.cue === 2 && t > 1.4 + (LINES.t_all?.dur ?? 2) + 2.6 + (LINES.t_else?.dur ?? 2) + 0.6) {
          r.cue = 3;
          r.cueAt = t;
          // the toys stop, the music box dies, the nursery goes silent
          undertone(0, 0.3);
          r.toys.forEach((toy) => {
            toy.glow = 0;
            toy.hold = 0;
          });
          r.dim = true;
        }
        if (r.cue === 3 && t > r.cueAt + 2.6) {
          r.cue = 4;
          // something downstairs: a thud, a creak, then her voice from the ground floor
          doorSlam();
          window.setTimeout(() => creak(0.12), 900);
          r.cueAt = t;
        }
        if (r.cue === 4 && t > r.cueAt + 2.2) {
          r.cue = 5;
          const total = sayLines(['t_played', 't_nomore', 't_show', 't_bedroom', 't_waiting', 't_find'], {
            from: BEDROOM_DOOR,
            muffled: true,
            gain: 1.5,
            gap: [1.4, 1.4, 1.6, 0.8, 0.8, 0],
          });
          window.setTimeout(() => {
            if (bedroom.phase === 'locked') bedroom.phase = 'calling';
            say('Her voice came from downstairs.');
          }, Math.max(4000, total * 1000 - 6000));
        }
        break;
      }
    }

    // a click only counts while she is waiting for your answer
    if (memory.phase !== 'WAITING_FOR_PLAYER' && memory.phase !== 'VALIDATING_INPUT') click.current = null;

    // --- toys ---------------------------------------------------------------
    const showToys = memory.phase !== 'IDLE' && memory.phase !== 'CHEST_OPENING';
    // an unseen force eases you back so the circle of toys stays in front of you
    if (showToys && player.y > 2.2) {
      const dx = player.x - center.x;
      const dz = player.z - center.z;
      const d = Math.hypot(dx, dz);
      if (d < CFG.keepAway && d > 0.01) {
        const push = Math.min(CFG.keepAway - d, dt * 1.6);
        const nx = player.x + (dx / d) * push;
        const nz = player.z + (dz / d) * push;
        if (standAt(nx, nz, player.y) !== null) {
          player.x = nx;
          player.z = nz;
        }
      }
    }
    let brightest: ToyRun | null = null;
    for (const toy of r.toys) {
      const g = root.current?.getObjectByName(`toy-${toy.id}`);
      if (!g) continue;
      g.visible = showToys;
      if (!showToys) continue;

      if (!frozen) {
        if (memory.phase === 'TOYS_EMERGING') {
          // rise straight out of the chest, then curl out onto the circle
          const p = THREE.MathUtils.clamp((t - toy.i * 0.25) / 2.4, 0, 1);
          const s0 = local(INSIDE_X[toy.i] ?? 0, 0);
          const startY = 0.12 + SPEC[toy.id].h / 2 - o.height;
          const riseY = 1.25 - o.height;
          toy.angle = r.base + toy.i * (Math.PI / 2);
          const ex = center.x + o.radius * Math.cos(toy.angle);
          const ez = center.z + o.radius * Math.sin(toy.angle);
          const up = smooth(p / 0.45);
          const out = smooth((p - 0.45) / 0.55);
          toy.x = THREE.MathUtils.lerp(s0.x, ex, out);
          toy.z = THREE.MathUtils.lerp(s0.z, ez, out);
          toy.y = THREE.MathUtils.lerp(THREE.MathUtils.lerp(startY, riseY, up), 0, out);
          toy.r = o.radius;
          toy.scale = 0.85 + 0.15 * p;
        } else {
          if (toy.moving) {
            toy.angle = r.base + toy.i * (Math.PI / 2);
          } else if (toy.order >= 0 && toy.from) {
            // coast to a stop where it is, then drift out and settle at its height
            toy.stopT += dt;
            toy.omega = o.speed * (1 - smooth(toy.stopT / CFG.stopTime));
            toy.angle += toy.omega * dt;
            const k = smooth((toy.stopT - 0.3) / 1.4);
            toy.r = THREE.MathUtils.lerp(toy.from.r, o.stoppedRadius, k);
            toy.y = THREE.MathUtils.lerp(toy.from.y, o.stoppedHeights[toy.order] ?? 0, k);
          }
          toy.x = center.x + toy.r * Math.cos(toy.angle);
          toy.z = center.z + toy.r * Math.sin(toy.angle);
          toy.scale = 1;
        }
      }
      const bob = toy.moving && !frozen ? Math.sin(r.clock * 1.3 + toy.i * 1.7) * 0.05 : 0;
      toy.wy = H + o.height + toy.y + bob;
      g.position.set(toy.x, toy.wy, toy.z);
      g.scale.setScalar(toy.scale);
      // face the player, with a slow independent sway while flying
      const face = g.getObjectByName('face');
      if (face) {
        const yaw = Math.atan2(camera.position.x - toy.x, camera.position.z - toy.z);
        const sway = toy.moving && !frozen ? Math.sin(r.clock * 0.8 + toy.i * 2.1) * 0.3 : 0;
        face.rotation.set(0, yaw + sway, toy.moving && !frozen ? Math.sin(r.clock * 1.1 + toy.i) * 0.06 : 0);
      }
      // illumination
      if (!frozen) {
        if (toy.hold > 0) toy.hold -= dt;
        else toy.glow = Math.max(memory.phase === 'GAME_COMPLETED' && !r.dim ? 0.25 : 0, toy.glow - dt * 0.9);
      }
      const gl2 = frozen ? 0 : toy.glow;
      const m = (g.getObjectByName('pick') as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined;
      if (m) m.emissiveIntensity = 0.22 + gl2 * 0.75;
      const head = g.getObjectByName('dollHead');
      if (head) {
        const hm = (head.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined;
        if (hm) hm.emissiveIntensity = 0.22 + gl2 * 0.75;
        if (!frozen) {
          r.dollTurnT = Math.max(0, r.dollTurnT - dt);
          const want = r.dollTurnT > 0 ? r.dollTurn : 0;
          head.rotation.y += (want - head.rotation.y) * Math.min(1, dt * 0.9);
          head.rotation.z = head.rotation.y * -0.18;
        }
      }
      const gm = glowMats[toy.i];
      if (gm) gm.opacity = gl2 * 0.5;
      if (!brightest || toy.glow > brightest.glow) brightest = toy;
    }
    if (toyLight.current) {
      const b = brightest;
      toyLight.current.intensity = !frozen && b && showToys ? b.glow * 4 : 0;
      if (b) toyLight.current.position.set(b.x, b.wy + 0.25, b.z);
    }
  });

  const top = local(0, 0);
  return (
    <group>
      <group ref={root}>
        {TOYS.map((id, i) => (
          <Toy key={id} id={id} glowMat={glowMats[i] ?? glowMats[0]!} />
        ))}
      </group>
      {/* the cold light inside the chest */}
      <pointLight ref={chestLight} position={[top.x, H + 0.75, top.z]} color="#8fc4ff" distance={4} decay={1.8} intensity={0} />
      <mesh ref={chestGlow} position={[top.x, H + 0.62, top.z]} rotation={[-Math.PI / 2, 0, -C.rot]} material={chestGlowMat}>
        <planeGeometry args={[1.5, 0.9]} />
      </mesh>
      <pointLight ref={toyLight} color="#bfe0ff" distance={3.2} decay={1.8} intensity={0} />
    </group>
  );
};
