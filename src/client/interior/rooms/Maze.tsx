import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { Static } from '../props/Static';
import { bx } from '../props/builders';
import { Candle, TableLamp, WallCandelabra } from '../props/Lights';
<<<<<<< HEAD
import { Toy3D } from '../props/Toys3D';
import { TOY_HEIGHT } from '../props/toyKit';
=======
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
import { H, MAZE, PARLOR, SECRET } from '../layout';
import { player } from '../playerState';
import { fx, say, startScare } from '../fx';
import {
  cellCenter,
  cellOf,
  clearLine,
  maze,
  mazeState,
  type MazeItem,
} from '../maze';
import {
  creak,
  footstep,
  giggle,
  musicBox,
  neckGrind,
  staticBurst,
  whisper,
} from '../../audio/ambience';
import { playVoice, undertone } from '../../audio/voice';

// The forgotten passage behind the nursery: one winding corridor, ten things
// she left in it (five of them hide a letter), guttering candles, a shadow
// that is never there when you look, and her voice in the dark.

const { x0, x1, z0, z1, cols, rows, cell, ceil } = MAZE;
const WALL_H = ceil - H;
const T = 0.22;
const LETTER_GLOW = '#bfe9ff';
/** how close you must be, and how long you must look, to search a thing */
const REACH = 1.7;
const LOOK_FOR = 0.35;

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
};

/** A floor candle beside every item, so each one can be seen down the passage. */
const itemCandles = () =>
  maze.items.map((d) => ({
    x: d.x + 0.48 * Math.cos(d.rotY) + 0.12 * Math.sin(d.rotY),
    z: d.z - 0.48 * Math.sin(d.rotY) + 0.12 * Math.cos(d.rotY),
  }));

type ItemRun = {
  status: 'idle' | 'searching' | 'done';
  look: number;
  t: number;
};

<<<<<<< HEAD
=======
const TOY_TEX: Partial<Record<MazeItem['kind'], [string, number, number]>> = {
  teddy: ['/toy-teddy.webp', 0.5, 406 / 512],
  horse: ['/toy-horse.webp', 0.6, 508 / 505],
  soldier: ['/toy-soldier.webp', 0.52, 230 / 512],
};

>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
const wood = '#3b2a1e';

/** The object itself (local space: standing on the floor, front facing +z). */
const ItemBody = (p: { d: MazeItem }) => {
<<<<<<< HEAD
  switch (p.d.kind) {
    case 'teddy':
    case 'horse':
    case 'soldier':
      // the same 3D toys as in her chest, standing on the floor
      return (
        <group position={[0, TOY_HEIGHT[p.d.kind] * 0.575, 0]} scale={1.15} rotation={[0, p.d.kind === 'horse' ? 0.9 : 0, 0]}>
          <Toy3D kind={p.d.kind} />
        </group>
      );
=======
  const spec = TOY_TEX[p.d.kind];
  const tex = useTexture(spec ? spec[0] : '/toy-teddy.webp');
  switch (p.d.kind) {
    case 'teddy':
    case 'horse':
    case 'soldier': {
      const [, h, ar] = spec!;
      return (
        <mesh position={[0, h / 2, 0]}>
          <planeGeometry args={[h * ar, h]} />
          <meshStandardMaterial map={tex} transparent alphaTest={0.4} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      );
    }
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
    case 'lamp':
      return (
        <group>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.04, 16]} />
            <meshStandardMaterial color={wood} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.03, 0.05, 0.3, 8]} />
            <meshStandardMaterial color={wood} roughness={0.8} />
          </mesh>
          <TableLamp position={[0, 0.32, 0]} />
        </group>
      );
    case 'books':
      return (
        <group>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[(i % 2) * 0.03 - 0.015, 0.035 + i * 0.07, 0]} rotation={[0, i * 0.35, 0]}>
              <boxGeometry args={[0.3, 0.065, 0.22]} />
              <meshStandardMaterial color={['#4a1f1a', '#26324a', '#3d3a22', '#2a1e2e'][i] ?? '#333'} roughness={0.85} />
            </mesh>
          ))}
        </group>
      );
    case 'ball':
      return (
        <mesh position={[0, 0.16, 0]}>
          <sphereGeometry args={[0.16, 20, 14]} />
          <meshStandardMaterial color="#8a2a22" roughness={0.6} />
        </mesh>
      );
    case 'musicbox':
      return (
        <group>
          <mesh position={[0, 0.09, 0]}>
            <boxGeometry args={[0.32, 0.18, 0.22]} />
            <meshStandardMaterial color="#5a3424" roughness={0.6} />
          </mesh>
          <mesh name="lid" position={[0, 0.19, -0.11]} rotation={[-0.5, 0, 0]}>
            <boxGeometry args={[0.32, 0.02, 0.22]} />
            <meshStandardMaterial color="#5a3424" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.06, 8]} />
            <meshStandardMaterial color="#c9b48a" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
      );
    case 'blocks':
      return (
        <group>
          {[
            [-0.12, 0.07, 0, '#7a3a2a'],
            [0.1, 0.07, 0.04, '#2f4a5a'],
            [-0.01, 0.21, 0.02, '#8a7a3a'],
          ].map(([x, y, z, c], i) => (
            <mesh key={i} position={[x as number, y as number, z as number]} rotation={[0, i * 0.5, 0]}>
              <boxGeometry args={[0.14, 0.14, 0.14]} />
              <meshStandardMaterial color={c as string} roughness={0.8} />
            </mesh>
          ))}
        </group>
      );
    case 'frame':
      return (
        <group position={[0, 0, -0.3]} rotation={[-0.18, 0, 0]}>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.6, 0.8, 0.04]} />
            <meshStandardMaterial color="#6b4e24" metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.42, 0.022]}>
            <planeGeometry args={[0.48, 0.68]} />
            <meshStandardMaterial color="#1a1512" roughness={1} />
          </mesh>
        </group>
      );
    case 'stool':
    default:
      return (
        <group>
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[0.36, 0.05, 0.36]} />
            <meshStandardMaterial color={wood} roughness={0.8} />
          </mesh>
          {[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([a, b], i) => (
            <mesh key={i} position={[a! * 0.14, 0.21, b! * 0.14]}>
              <boxGeometry args={[0.04, 0.42, 0.04]} />
              <meshStandardMaterial color={wood} roughness={0.8} />
            </mesh>
          ))}
        </group>
      );
  }
};

/** How high the letter rises above each kind of thing. */
const TOP: Record<MazeItem['kind'], number> = {
  teddy: 0.55,
  horse: 0.65,
  soldier: 0.55,
  lamp: 0.85,
  books: 0.32,
  ball: 0.34,
  musicbox: 0.24,
  blocks: 0.3,
  frame: 0.85,
  stool: 0.48,
};

const ItemView = (p: { d: MazeItem }) => {
  const d = p.d;
  const letterMat = useMemo(
    () =>
      d.letter
        ? new THREE.SpriteMaterial({
            map: letterTexture(d.letter, 'glow'),
            transparent: true,
            opacity: 0,
            depthWrite: false,
            toneMapped: false,
            fog: false,
            color: LETTER_GLOW,
          })
        : null,
    [d]
  );
  const glintMat = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: glintTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    []
  );
  return (
    <group name={`mitem-${d.id}`} position={[d.x, H, d.z]} rotation={[0, d.rotY, 0]}>
      <group name="body">
        <ItemBody d={d} />
      </group>
<<<<<<< HEAD
      <sprite name="glint" material={glintMat} position={[0, TOP[d.kind] + 0.14, 0.05]} scale={[0.3, 0.3, 1]} />
=======
      <sprite name="glint" material={glintMat} position={[0, TOP[d.kind] * 0.6, 0.1]} scale={[0.5, 0.5, 1]} />
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
      {letterMat ? (
        <sprite name="letter" material={letterMat} position={[0, TOP[d.kind] + 0.35, 0]} scale={[0.55, 0.55, 1]} />
      ) : null}
    </group>
  );
};

/** A soft sparkle that says "look here". */
let glint: THREE.Texture | null = null;
const glintTexture = () => {
  if (glint) return glint;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,240,210,1)');
    grd.addColorStop(0.25, 'rgba(255,210,150,0.5)');
    grd.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }
  glint = new THREE.CanvasTexture(c);
  return glint;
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
    items: maze.items.map((): ItemRun => ({ status: 'idle', look: 0, t: 0 })),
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

  const found = (d: MazeItem) => {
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
    playVoice(`l_${d.letter.toLowerCase()}`, { close: true, gain: 1.1 });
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
      if (inMaze && mazeState.found.length === 0)
        say('She hid five letters in her things. Look closely at each one.');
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

    // the nearest candles (wall sconces and the candle by every item) light the passage
    const lamps = [
      ...maze.lamps.map((l) => ({
        x: l.x + Math.sin(l.rotY) * 0.3,
        y: H + 1.95,
        z: l.z + Math.cos(l.rotY) * 0.3,
        k: 1,
      })),
<<<<<<< HEAD
      ...itemCandles().map((c) => ({ x: c.x, y: H + 0.55, z: c.z, k: 0.45 })),
=======
      ...itemCandles().map((c) => ({ x: c.x, y: H + 0.55, z: c.z, k: 0.8 })),
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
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

    // --- the things she left: look at one up close to search it -------------
    camera.getWorldDirection(fwd);
    maze.items.forEach((d, i) => {
      const s = r.items[i]!;
      const g = scene.getObjectByName(`mitem-${d.id}`);
      if (!g) return;
      const dx = d.x - player.x;
      const dz = d.z - player.z;
      const dist = Math.hypot(dx, dz);
      const facing = (fwd.x * dx + fwd.z * dz) / (dist || 1);
      const body = g.getObjectByName('body');
      const glintS = g.getObjectByName('glint') as THREE.Sprite | undefined;
      const letterS = g.getObjectByName('letter') as THREE.Sprite | undefined;
      s.t += dt;
      if (s.status === 'idle') {
        if (inMaze && dist < REACH && facing > 0.72) s.look += dt;
        else s.look = Math.max(0, s.look - dt * 2);
        if (s.look > LOOK_FOR) {
          s.status = 'searching';
          s.t = 0;
          creak(0.14);
        }
      }
      if (s.status === 'searching') {
        if (body) {
          const k = 1 - smooth(s.t / 1.1);
          body.rotation.z = Math.sin(s.t * 28) * 0.07 * k;
          body.position.y = Math.abs(Math.sin(s.t * 14)) * 0.03 * k;
        }
        if (s.t > 1.1) {
          s.status = 'done';
          if (body) body.rotation.z = body.position.y = 0;
          if (d.letter) found(d);
          else {
            if (Math.random() < 0.5) whisper();
            else giggle(0.1);
            say('Nothing here.');
          }
        }
      }
      // a sparkle on everything not yet searched, brighter as you come close
      if (glintS) {
        const m = glintS.material;
        const nearK = 1 - smooth((dist - 1.5) / 5);
        m.opacity =
          s.status === 'idle' && inMaze
            ? (0.25 + 0.5 * nearK) * (0.7 + Math.sin(t * 3 + i * 1.7) * 0.3) * (0.5 + r.power * 0.5)
            : Math.max(0, m.opacity - dt * 2);
      }
      // the letter rises out of it and stays
      if (letterS) {
        const k = s.status === 'done' ? smooth((s.t - 1.1) / 0.8) : 0;
        letterS.material.opacity = k * (0.85 + Math.sin(t * 6 + i) * 0.1) * (0.5 + r.power * 0.5);
        letterS.position.y = TOP[d.kind] + 0.15 + 0.25 * k + Math.sin(t * 1.6 + i) * 0.03;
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
      {maze.items.map((d) => (
        <ItemView key={d.id} d={d} />
      ))}
      <pointLight
        ref={near}
        color="#93a3b0"
        distance={7.5}
        decay={1.5}
        intensity={0}
      />
      {/* a candle on the floor beside every item, so each can be seen down the passage */}
      {itemCandles().map((c, i) => (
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
