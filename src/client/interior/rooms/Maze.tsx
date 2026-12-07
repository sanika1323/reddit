import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { Static } from '../props/Static';
import { bx } from '../props/builders';
import { Candle, WallCandelabra } from '../props/Lights';
import { H, MAZE, PARLOR, SECRET } from '../layout';
import { player } from '../playerState';
import { fx, say, startScare } from '../fx';
import {
  cellCenter,
  cellOf,
  clearLine,
  maze,
  mazeState,
  type MazeDoor,
} from '../maze';
import {
  creak,
  doorSlam,
  footstep,
  giggle,
  musicBox,
  neckGrind,
  staticBurst,
  whisper,
} from '../../audio/ambience';
import { playVoice, undertone } from '../../audio/voice';

// The forgotten maze behind the nursery: today's corridors, five letter doors,
// misleading doors, guttering candles, a shadow that is never there when you
// look, and her voice in the dark.

const { x0, x1, z0, z1, cols, rows, cell, ceil } = MAZE;
const WALL_H = ceil - H;
const T = 0.22;
const DOOR_W = 0.88;
const DOOR_H = 2.05;
const LETTER_GLOW = '#bfe9ff';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** A glowing letter (or a scratched one) drawn on a canvas. */
const letterTexture = (ch: string, kind: 'glow' | 'scratch' | 'decoy') => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.clearRect(0, 0, 256, 256);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${kind === 'scratch' ? 'bold 170px' : 'bold 190px'} "Cinzel", "Times New Roman", serif`;
    if (kind === 'scratch') {
      // gouged into the wood: a few jittered passes of thin pale strokes
      g.lineJoin = 'round';
      for (let i = 0; i < 5; i++) {
        g.save();
        g.translate(
          128 + (Math.random() - 0.5) * 6,
          132 + (Math.random() - 0.5) * 6
        );
        g.rotate((Math.random() - 0.5) * 0.06);
        g.strokeStyle = `rgba(235,225,205,${0.35 + Math.random() * 0.3})`;
        g.lineWidth = 2 + Math.random() * 2;
        g.strokeText(ch, 0, 0);
        g.restore();
      }
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = 'rgba(220,210,190,0.25)';
        g.lineWidth = 1;
        g.beginPath();
        const sx = 40 + Math.random() * 176;
        const sy = 40 + Math.random() * 176;
        g.moveTo(sx, sy);
        g.lineTo(
          sx + (Math.random() - 0.5) * 60,
          sy + (Math.random() - 0.5) * 60
        );
        g.stroke();
      }
    } else {
      g.shadowColor =
        kind === 'decoy' ? 'rgba(255,40,30,0.9)' : 'rgba(150,220,255,0.95)';
      g.shadowBlur = 38;
      g.fillStyle = kind === 'decoy' ? '#ffb0a0' : '#f4fbff';
      g.fillText(ch, 128, 136);
      g.shadowBlur = 12;
      g.fillText(ch, 128, 136);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Smeared child handprints and scratches for the maze walls. */
const grimeTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      const hx = 40 + Math.random() * 170;
      const hy = 60 + Math.random() * 140;
      g.fillStyle = `rgba(30,12,8,${0.45 + Math.random() * 0.3})`;
      g.beginPath();
      g.ellipse(hx, hy, 13, 16, 0, 0, Math.PI * 2);
      g.fill();
      for (let f = 0; f < 5; f++) {
        const a = -2.4 + f * 0.42;
        g.beginPath();
        g.ellipse(
          hx + Math.cos(a) * 22,
          hy + Math.sin(a) * 24,
          4,
          9,
          a + Math.PI / 2,
          0,
          Math.PI * 2
        );
        g.fill();
      }
      // drag marks
      g.strokeStyle = 'rgba(30,12,8,0.25)';
      g.lineWidth = 3;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(hx - 12 + k * 7, hy + 14);
        g.lineTo(hx - 14 + k * 7, hy + 40 + Math.random() * 50);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const buildWalls = (
  b: Parameters<Parameters<typeof Static>[0]['build']>[0]
) => {
  const yMid = H + WALL_H / 2;
  // vertical walls (along z)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c <= cols; c++)
      if (maze.V[r]?.[c])
        bx(
          b,
          'mazeWall',
          [T, WALL_H, cell + T],
          [x0 + c * cell, yMid, z0 + (r + 0.5) * cell],
          [0, 0, 0],
          3.5
        );
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c < cols; c++)
      if (maze.Hz[r]?.[c])
        bx(
          b,
          'mazeWall',
          [cell + T, WALL_H, T],
          [x0 + (c + 0.5) * cell, yMid, z0 + r * cell],
          [0, 0, 0],
          3.5
        );
  // floor and a low, oppressive ceiling with rotten beams
  b.add(
    'mazeFloor',
    new THREE.PlaneGeometry(x1 - x0 + 1, z1 - z0 + 1),
    [(x0 + x1) / 2, H + 0.003, (z0 + z1) / 2],
    [-Math.PI / 2, 0, 0]
  );
  b.add(
    'ceilingDark',
    new THREE.PlaneGeometry(x1 - x0 + 1, z1 - z0 + 1),
    [(x0 + x1) / 2, ceil, (z0 + z1) / 2],
    [Math.PI / 2, 0, 0]
  );
  for (let i = 0; i <= cols * 2; i++)
    bx(
      b,
      'darkWood',
      [0.16, 0.2, z1 - z0],
      [x0 + i * (cell / 2), ceil - 0.1, (z0 + z1) / 2]
    );
  // the narrow passage from the nursery's secret panel
  const tz0 = SECRET.z - SECRET.w / 2;
  const tz1 = SECRET.z + SECRET.w / 2;
  const tx0 = x1;
  const tx1 = PARLOR.x0 - 0.01;
  b.add(
    'mazeFloor',
    new THREE.PlaneGeometry(tx1 - tx0, SECRET.w),
    [(tx0 + tx1) / 2, H + 0.004, SECRET.z],
    [-Math.PI / 2, 0, 0]
  );
  b.add(
    'ceilingDark',
    new THREE.PlaneGeometry(tx1 - tx0, SECRET.w),
    [(tx0 + tx1) / 2, H + 2.5, SECRET.z],
    [Math.PI / 2, 0, 0]
  );
  bx(
    b,
    'mazeWall',
    [tx1 - tx0, 2.5, 0.12],
    [(tx0 + tx1) / 2, H + 1.25, tz0 - 0.06]
  );
  bx(
    b,
    'mazeWall',
    [tx1 - tx0, 2.5, 0.12],
    [(tx0 + tx1) / 2, H + 1.25, tz1 + 0.06]
  );
  bx(
    b,
    'mazeWall',
    [0.12, WALL_H - 2.5, SECRET.w + 0.3],
    [tx0 + 0.02, H + 2.5 + (WALL_H - 2.5) / 2, SECRET.z]
  );
  // door frames for every door
  for (const d of maze.doors) {
    const cos = Math.cos(d.rotY);
    const sin = Math.sin(d.rotY);
    const at = (
      lx: number,
      ly: number,
      lz: number
    ): [number, number, number] => [
      d.x + lx * cos + lz * sin,
      H + ly,
      d.z - lx * sin + lz * cos,
    ];
    const rot: [number, number, number] = [0, d.rotY, 0];
    b.add(
      'darkWood',
      new THREE.BoxGeometry(0.09, DOOR_H + 0.1, 0.12),
      at(-DOOR_W / 2 - 0.05, (DOOR_H + 0.1) / 2, 0.06),
      rot
    );
    b.add(
      'darkWood',
      new THREE.BoxGeometry(0.09, DOOR_H + 0.1, 0.12),
      at(DOOR_W / 2 + 0.05, (DOOR_H + 0.1) / 2, 0.06),
      rot
    );
    b.add(
      'darkWood',
      new THREE.BoxGeometry(DOOR_W + 0.28, 0.12, 0.14),
      at(0, DOOR_H + 0.08, 0.06),
      rot
    );
    b.add(
      'blackWood',
      new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.004),
      at(0, DOOR_H / 2, 0.006),
      rot
    );
  }
};

/** Two floor candles in front of each door, a little to either side. */
const doorCandles = () =>
  maze.doors.flatMap((d) =>
    [-0.62, 0.62].map((lx) => ({
      x: d.x + lx * Math.cos(d.rotY) + 0.32 * Math.sin(d.rotY),
      z: d.z - lx * Math.sin(d.rotY) + 0.32 * Math.cos(d.rotY),
    }))
  );

type DoorRun = {
  status: 'closed' | 'opening' | 'open' | 'slammed' | 'tried';
  t: number;
  open: number;
  peek: number;
  reveal: number;
};

const DoorView = (p: { d: MazeDoor }) => {
  const d = p.d;
  const glow = useMemo(
    () =>
      d.letter
        ? letterTexture(d.letter, 'glow')
        : d.fake === 'false'
          ? letterTexture(d.decoy, 'decoy')
          : null,
    [d]
  );
  const scratch = useMemo(
    () =>
      d.letter && (d.clue === 'scratch' || d.clue === 'whisper')
        ? letterTexture(d.letter, 'scratch')
        : null,
    [d]
  );
  const glowMat = useMemo(
    () =>
      glow
        ? new THREE.MeshBasicMaterial({
            map: glow,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            toneMapped: false,
            color: d.fake ? '#ff9a8a' : LETTER_GLOW,
          })
        : null,
    [glow, d.fake]
  );
  const scratchMat = useMemo(
    () =>
      scratch
        ? new THREE.MeshBasicMaterial({
            map: scratch,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          })
        : null,
    [scratch]
  );
  const keyMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffb46a',
        transparent: true,
        opacity: 0,
        toneMapped: false,
      }),
    []
  );
  return (
    <group
      name={`mdoor-${d.id}`}
      position={[d.x, H, d.z]}
      rotation={[0, d.rotY, 0]}
    >
      {glowMat ? (
        <mesh name="letter" position={[0, 1.35, 0.022]} material={glowMat}>
          <planeGeometry args={[0.62, 0.62]} />
        </mesh>
      ) : null}
      <group name="leaf" position={[-DOOR_W / 2, 0, 0.045]}>
        <mesh position={[DOOR_W / 2, DOOR_H / 2, 0]}>
          <boxGeometry args={[DOOR_W - 0.02, DOOR_H - 0.02, 0.05]} />
          <meshStandardMaterial color="#3b2a1e" roughness={0.85} />
        </mesh>
        {/* raised panels */}
        {[0.55, 1.45].map((y) => (
          <mesh key={y} position={[DOOR_W / 2, y, 0.03]}>
            <boxGeometry args={[DOOR_W - 0.24, 0.62, 0.02]} />
            <meshStandardMaterial color="#2e2118" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[DOOR_W - 0.12, 1.0, 0.05]}>
          <sphereGeometry args={[0.03, 10, 8]} />
          <meshStandardMaterial
            color="#8a6a2e"
            metalness={0.9}
            roughness={0.35}
          />
        </mesh>
        <mesh
          name="keyhole"
          position={[DOOR_W - 0.12, 0.9, 0.036]}
          material={keyMat}
        >
          <planeGeometry args={[0.025, 0.055]} />
        </mesh>
        {scratchMat ? (
          <mesh
            name="scratch"
            position={[DOOR_W / 2, 1.42, 0.042]}
            material={scratchMat}
          >
            <planeGeometry args={[0.55, 0.55]} />
          </mesh>
        ) : null}
      </group>
    </group>
  );
};

export const Maze = () => {
  const { scene, camera } = useThree();
  const grime = useMemo(() => grimeTexture(), []);
  const lightGroup = useRef<THREE.Group>(null);
  const near = useRef<THREE.PointLight>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const shadowTex = useTexture('/doll.webp');
  const shadowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        color: '#000000',
        transparent: true,
        alphaTest: 0.3,
        opacity: 0,
        fog: false,
        depthWrite: false,
      }),
    [shadowTex]
  );
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const root = useRef<THREE.Group>(null);
  useEffect(() => {
    if (window.location.hash.includes('probe'))
      Object.assign(window, {
        __mazeRoot: root.current,
        __scene: scene,
        __mazeRun: run.current,
      });
  }, [scene]);
  const run = useRef({
    doors: maze.doors.map((): DoorRun => ({
      status: 'closed',
      t: 0,
      open: 0,
      peek: 0,
      reveal: 0,
    })),
    power: 1,
    flickerAt: 6,
    flickerSeq: [] as Array<[number, number]>,
    shadowAt: 9,
    shadowOn: false,
    shadowT: 0,
    shadowLook: 0,
    voiceAt: 14,
    whisperAt: 7,
    stepsAt: 20,
    lastVoice: '',
    scared: false,
    scareAt: -1,
    panel: 0,
    panelObj: null as THREE.Object3D | null,
    inMaze: false,
    clock: 0,
  });

  /** Lights stutter / die: a sequence of [seconds, power] steps. */
  const flicker = (seq: Array<[number, number]>) => {
    run.current.flickerSeq = seq.map(([t, v]) => [run.current.clock + t, v]);
  };

  const found = (d: MazeDoor) => {
    if (!d.letter || mazeState.foundDoors.has(d.id)) return;
    mazeState.foundDoors.add(d.id);
    mazeState.found.push(d.letter);
    musicBox(880, 0.16);
    window.setTimeout(() => musicBox(660, 0.12), 180);
    say(
      mazeState.found.length >= 5
        ? 'Five letters. Find her word.'
        : `A letter: ${d.letter}`
    );
    // her encouragement (delayed so it does not talk over a whispered letter)
    const n = mazeState.found.length;
    if (n === 1) playVoice('s_finding', { delay: 2.2 });
    if (n === 2 || n === 4) playVoice('s_more', { delay: 2.2 });
    if (n === 3) run.current.scareAt = run.current.clock + rand(6, 10);
  };

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const r = run.current;
    r.clock += dt;
    const t = r.clock;

    // --- the secret panel in the nursery wall -------------------------------
    if (!r.panelObj) r.panelObj = scene.getObjectByName('secretPanel') ?? null;
    if (mazeState.revealed && r.panel < 1) {
      if (r.panel === 0) {
        neckGrind(2.8, 0.35);
        staticBurst(1.2, 0.06);
        flicker([
          [0, 0.2],
          [0.15, 1],
          [0.5, 0.1],
          [0.7, 1],
        ]);
      }
      r.panel = Math.min(1, r.panel + dt / 3);
    }
    if (r.panelObj) {
      const k1 = smooth(r.panel / 0.25);
      const k2 = smooth((r.panel - 0.25) / 0.75);
      r.panelObj.position.x = -0.28 * k1;
      r.panelObj.position.z = -(SECRET.w + 0.25) * k2;
      r.panelObj.visible = r.panel < 0.999;
    }

    const inMaze =
      player.y > 2.2 && player.x < PARLOR.x0 - 0.2 && mazeState.revealed;
    if (inMaze !== r.inMaze) {
      r.inMaze = inMaze;
      undertone(inMaze ? 0.42 : 0, 2.5);
      if (inMaze && mazeState.found.length === 0) say('Find the five letters.');
    }

    // --- light: flicker sequences + random stutters --------------------------
    if (inMaze && t > r.flickerAt) {
      r.flickerAt = t + rand(6, 14);
      const long = Math.random() < 0.3;
      flicker(
        long
          ? [
              [0, 0.1],
              [0.08, 0.8],
              [0.18, 0],
              [rand(0.9, 1.6), 1],
            ]
          : [
              [0, 0.35],
              [0.06, 1],
              [0.14, 0.2],
              [0.22, 1],
            ]
      );
    }
    while (r.flickerSeq.length && r.flickerSeq[0]![0] <= t)
      r.power = r.flickerSeq.shift()![1];
    const candle = 0.85 + Math.sin(t * 13.1) * 0.07 + Math.sin(t * 7.3) * 0.06;

    // the nearest candles (wall sconces and the candles by every door) light the corridors
    const lamps = [
      ...maze.lamps.map((l) => ({
        x: l.x + Math.sin(l.rotY) * 0.3,
        y: H + 1.95,
        z: l.z + Math.cos(l.rotY) * 0.3,
        k: 1,
      })),
      ...doorCandles().map((c) => ({ x: c.x, y: H + 0.55, z: c.z, k: 0.8 })),
    ].sort(
      (a, b) =>
        Math.hypot(a.x - player.x, a.z - player.z) -
        Math.hypot(b.x - player.x, b.z - player.z)
    );
    (lightGroup.current?.children ?? []).forEach((obj, i) => {
      const L = obj as THREE.PointLight;
      const lp = lamps[i];
      if (!L || !lp) return;
      L.position.set(lp.x, lp.y, lp.z);
      L.intensity =
        mazeState.revealed && player.x < PARLOR.x0 + 3
          ? 18 * lp.k * candle * r.power
          : 0;
    });

    if (near.current) {
      near.current.position.set(
        camera.position.x,
        camera.position.y + 0.3,
        camera.position.z
      );
      near.current.intensity = inMaze ? 10 * Math.max(0.08, r.power) : 0;
    }

    // --- doors ---------------------------------------------------------------
    camera.getWorldDirection(fwd);
    maze.doors.forEach((d, i) => {
      const s = r.doors[i]!;
      const g = scene.getObjectByName(`mdoor-${d.id}`);
      if (!g) return;
      const dist = Math.hypot(player.x - d.x, player.z - d.z);
      const pc = cellOf(player.x, player.z);
      const here = inMaze && pc.c === d.col && pc.r === d.row;
      s.t += dt;
      const leaf = g.getObjectByName('leaf');
      const letter = g.getObjectByName('letter') as THREE.Mesh | undefined;
      const scratch = g.getObjectByName('scratch') as THREE.Mesh | undefined;
      const key = g.getObjectByName('keyhole') as THREE.Mesh | undefined;
      const letterMat = letter?.material as THREE.MeshBasicMaterial | undefined;
      const scratchMat = scratch?.material as
        THREE.MeshBasicMaterial | undefined;
      const keyMat = key?.material as THREE.MeshBasicMaterial | undefined;
      const facing = (() => {
        const dx = d.x - player.x;
        const dz = d.z - player.z;
        const l = Math.hypot(dx, dz) || 1;
        return (fwd.x * dx + fwd.z * dz) / l;
      })();

      if (s.status === 'closed' && here && dist < 1.55) {
        s.t = 0;
        if (d.fake || d.clue === 'open') {
          s.status = 'opening';
          creak(0.22);
          if (d.letter && Math.random() < 0.5)
            playVoice('z_see', { pan: (Math.random() - 0.5) * 1.2 });
        } else {
          // locked: it rattles in its frame
          s.status = 'tried';
          creak(0.12);
          footstep(false);
          if (d.clue === 'whisper') {
            flicker([
              [0.2, 0],
              [2.9, 1],
            ]);
            window.setTimeout(
              () => playVoice('z_remember', { close: true }),
              500
            );
            window.setTimeout(
              () =>
                d.letter &&
                playVoice(`l_${d.letter.toLowerCase()}`, {
                  close: true,
                  gain: 1.2,
                }),
              2300
            );
          }
          if (d.clue === 'scratch') {
            flicker([
              [0.3, 0],
              [0.55, 0.9],
              [0.9, 0],
              [1.35, 1],
              [1.7, 0],
              [2.4, 1],
            ]);
          }
        }
      }
      // door leaf
      if (s.status === 'opening') {
        s.open = Math.min(1, s.open + dt / 1.6);
        if (d.letter && s.t > 1.2) found(d);
        if (d.fake && s.t > 1.9) {
          s.status = 'slammed';
          s.t = 0;
          doorSlam();
          if (d.fake === 'false') giggle(0.14);
          else whisper();
          flicker([
            [0, 0.1],
            [0.25, 1],
          ]);
        }
        if (d.letter && s.open >= 1) s.status = 'open';
      }
      if (s.status === 'slammed') {
        s.open = Math.max(0, s.open - dt * 6);
        if (s.t > 6 && !here) s.status = 'closed';
      }
      if (leaf) leaf.rotation.y = -1.55 * smooth(s.open);
      // what each door shows
      if (letterMat) {
        if (d.letter)
          letterMat.opacity =
            s.open * (0.85 + Math.sin(t * 9 + i) * 0.1) * (0.4 + r.power * 0.6);
        else {
          // a false letter that burns away before you can be sure of it
          const burn =
            s.status === 'opening'
              ? Math.max(0, 1 - Math.max(0, s.t - 1.0) / 0.7)
              : 0;
          letterMat.opacity = s.open * burn * (Math.random() < 0.15 ? 0.3 : 1);
          letter?.scale.setScalar(1 + (1 - burn) * 0.4);
        }
      }
      if (keyMat)
        keyMat.opacity =
          d.clue === 'keyhole' && s.status === 'tried'
            ? 0.6 + Math.sin(t * 5) * 0.3
            : 0;
      if (d.clue === 'keyhole' && s.status === 'tried') {
        // bend down to the keyhole: get close and look straight at it
        const peeking = here && dist < 1.0 && facing > 0.82;
        mazeState.peek = peeking
          ? (d.letter ?? '')
          : mazeState.peek === d.letter
            ? ''
            : mazeState.peek;
        if (peeking) {
          s.peek += dt;
          if (s.peek > 0.7) found(d);
        }
      }
      if (scratchMat) {
        if (d.clue === 'scratch') {
          // the gouged letter only shows when the light dies
          scratchMat.opacity = s.status === 'tried' ? (1 - r.power) * 0.95 : 0;
          if (s.status === 'tried' && s.t > 2.4 && dist < 2.6) found(d);
        } else if (d.clue === 'whisper') {
          const k =
            s.status === 'tried'
              ? smooth((s.t - 2.2) / 0.4) * (1 - smooth((s.t - 4.8) / 0.6))
              : 0;
          scratchMat.opacity = k * (0.8 + Math.random() * 0.2);
          if (s.status === 'tried' && s.t > 2.4) found(d);
        }
      }
    });
    if (!inMaze && mazeState.peek) mazeState.peek = '';

    // --- the shadow at the end of the corridor -------------------------------
    const sh = shadow.current;
    if (sh) {
      if (inMaze && !r.shadowOn && t > r.shadowAt) {
        r.shadowAt = t + rand(10, 20);
        const pc = cellOf(player.x, player.z);
        const options: Array<{ c: number; r: number }> = [];
        for (let k = 2; k <= 5; k++)
          for (const [dc, dr] of [
            [k, 0],
            [-k, 0],
            [0, k],
            [0, -k],
          ] as const) {
            const c = pc.c + dc;
            const rr = pc.r + dr;
            if (c < 0 || c >= cols || rr < 0 || rr >= rows) continue;
            if (clearLine(pc.c, pc.r, c, rr)) options.push({ c, r: rr });
          }
        const o = options[Math.floor(Math.random() * options.length)];
        if (o) {
          const cc = cellCenter(o.c, o.r);
          sh.position.set(cc.x, H + 0.56, cc.z);
          r.shadowOn = true;
          r.shadowT = 0;
          r.shadowLook = 0;
        }
      }
      if (r.shadowOn) {
        r.shadowT += dt;
        sh.lookAt(camera.position.x, H + 0.56, camera.position.z);
        const dx = sh.position.x - player.x;
        const dz = sh.position.z - player.z;
        const dist = Math.hypot(dx, dz);
        const look = (fwd.x * dx + fwd.z * dz) / (dist || 1);
        if (look > 0.96) r.shadowLook += dt;
        const gone =
          dist < 3.2 || r.shadowT > 2.6 || r.shadowLook > 0.45 || !inMaze;
        shadowMat.opacity = gone
          ? Math.max(0, shadowMat.opacity - dt * 5)
          : Math.min(0.92, shadowMat.opacity + dt * 3);
        if (gone && shadowMat.opacity <= 0) {
          r.shadowOn = false;
          if (inMaze) {
            whisper();
            if (Math.random() < 0.5)
              flicker([
                [0, 0.15],
                [0.12, 1],
              ]);
          }
        }
        sh.visible = shadowMat.opacity > 0.01;
      } else sh.visible = false;
    }

    // --- her voice, footsteps, and one moment she is right in front of you ---
    if (inMaze) {
      if (t > r.voiceAt) {
        r.voiceAt = t + rand(15, 28);
        const pool = ['z_lost', 'z_cold', 'z_behind'].filter(
          (v) => v !== r.lastVoice
        );
        const v = pool[Math.floor(Math.random() * pool.length)] ?? 'z_lost';
        r.lastVoice = v;
        playVoice(v, {
          close: v === 'z_behind',
          pan: v === 'z_behind' ? 0 : (Math.random() - 0.5) * 1.6,
          gain: 0.8,
        });
      }
      if (t > r.whisperAt) {
        r.whisperAt = t + rand(8, 15);
        whisper();
      }
      if (t > r.stepsAt) {
        r.stepsAt = t + rand(18, 32);
        [0, 420, 840].forEach((ms) =>
          window.setTimeout(() => footstep(false), ms)
        );
      }
      if (!r.scared && r.scareAt > 0 && t > r.scareAt) {
        r.scared = true;
        flicker([
          [0, 0],
          [1.4, 1],
        ]);
        window.setTimeout(() => startScare(), 350);
        fx.blood = 0.6;
      }
    }
  });

  return (
    <group ref={root} name="mazeRoot">
      <Static build={buildWalls} />
      {/* handprints and drag marks on a few walls */}
      {maze.lamps.slice(0, 6).map((l, i) => (
        <mesh
          key={i}
          position={[
            l.x + Math.sin(l.rotY) * 0.012 + Math.cos(l.rotY) * 0.55,
            H + 1.0,
            l.z + Math.cos(l.rotY) * 0.012 - Math.sin(l.rotY) * 0.55,
          ]}
          rotation={[0, l.rotY, 0]}
        >
          <planeGeometry args={[0.9, 0.9]} />
          <meshStandardMaterial
            map={grime}
            transparent
            depthWrite={false}
            roughness={1}
          />
        </mesh>
      ))}
      {maze.lamps.map((l, i) => (
        <WallCandelabra
          key={i}
          position={[
            l.x + Math.sin(l.rotY) * 0.03,
            H + 1.75,
            l.z + Math.cos(l.rotY) * 0.03,
          ]}
          rotationY={l.rotY}
          arms={1}
        />
      ))}
      {maze.doors.map((d) => (
        <DoorView key={d.id} d={d} />
      ))}
      <pointLight
        ref={near}
        color="#93a3b0"
        distance={7.5}
        decay={1.5}
        intensity={0}
      />
      {/* a pair of candles on the floor beside every door, so the doors can be found */}
      {doorCandles().map((c, i) => (
        <Candle key={`dc${i}`} position={[c.x, H, c.z]} height={0.16 + (i % 3) * 0.07} seed={i * 1.7} halo={0.5} />
      ))}
      <group ref={lightGroup}>
        {[0, 1, 2, 3].map((i) => (
          <pointLight
            key={i}
            color="#ffa25a"
            distance={7.5}
            decay={1.7}
            intensity={0}
          />
        ))}
      </group>
      <mesh ref={shadow} material={shadowMat} visible={false}>
        <planeGeometry args={[1.15, 1.12]} />
      </mesh>
    </group>
  );
};
