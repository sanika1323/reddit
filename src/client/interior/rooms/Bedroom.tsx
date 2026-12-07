import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { Static } from '../props/Static';
import { bx, cyl, sph } from '../props/builders';
import { wainscot } from './shell';
import { Candle, FloorLamp, TableLamp } from '../props/Lights';
import { Cobweb, Drape, DustMotes, LightShaft, MoonWindow } from '../props/Decor';
import { NurseryDoll } from '../props/NurseryDoll';
import { setDollLook } from '../props/dollLook';
import { M } from '../materials';
import { BEDROOM, gates, HALL, HALL_DOOR, TRAIL } from '../layout';
import { player } from '../playerState';
import { input } from '../input';
import { fx, say } from '../fx';
import { bedroom, bedroomHook, doorState, roomLight, saveStoryDone, storyDone } from '../bedroomState';
import { memoryDone } from '../memoryState';
import { nurseryDone } from '../nurseryState';
import { LINES } from '../../audio/lines';
import { playVoice, sayLines, startRinger, stopVoices, undertone } from '../../audio/voice';
import { creak, footstep, longCreak, musicBox, releaseSting, staticBurst, whisper } from '../../audio/ambience';
import { resolveChord } from '../../audio/toys';

// Her bedroom, on the ground floor behind the double door in the hall.
// The last part of the story: put the room back the way it was on the night
// she waited, watch the memory, sit with her, and let her go.

const R = BEDROOM;
const CHAIR_T = { x: -15.9, z: -10.2 };
/** the chair faces the bedroom door */
const TO_DOOR = Math.atan2(R.x1 - CHAIR_T.x, HALL_DOOR.z - CHAIR_T.z);
const TABLE = { x: -15.55, z: -11.75, top: 0.62 };
const RECEIVER_T = { x: CHAIR_T.x - Math.cos(TO_DOOR) * 0.5, z: CHAIR_T.z + Math.sin(TO_DOOR) * 0.5 };
const CHAIR2 = { x: CHAIR_T.x + Math.cos(TO_DOOR) * 0.85, z: CHAIR_T.z - Math.sin(TO_DOOR) * 0.85 };
const DOOR_IN = { x: R.x1 - 0.85, z: HALL_DOOR.z };
const PHONE = { x: -12.5, z: -7.6, yaw: 0.6 };
const WINDOW = { x: R.x0 + 0.03, z: -10.3 };

type ObjId = 'chair' | 'photo' | 'receiver';
type Hit = ObjId | 'phone' | 'window' | 'chair2';
type Obj = { id: ObjId; x: number; y: number; z: number; yaw: number; held: boolean; glow: number; onTable: boolean };

const NAMES: Record<Hit, string> = {
  chair: 'the little chair',
  photo: 'the photograph',
  receiver: 'the telephone receiver',
  phone: 'the telephone',
  window: 'the window',
  chair2: 'the empty chair',
};

const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const angDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const clampRoom = (x: number, z: number) => ({
  x: THREE.MathUtils.clamp(x, R.x0 + 0.4, R.x1 - 0.4),
  z: THREE.MathUtils.clamp(z, R.z0 + 0.4, R.z1 - 0.4),
});

/** Old damask wallpaper, faded and stained. */
const damaskTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#3b3322';
    g.fillRect(0, 0, 256, 256);
    const motif = (cx: number, cy: number, s: number) => {
      g.save();
      g.translate(cx, cy);
      g.scale(s, s);
      g.fillStyle = 'rgba(150,118,70,0.55)';
      for (const m of [1, -1]) {
        g.beginPath();
        g.moveTo(0, -46);
        g.bezierCurveTo(m * 30, -40, m * 34, -8, m * 10, 4);
        g.bezierCurveTo(m * 34, 10, m * 30, 40, 0, 48);
        g.bezierCurveTo(m * 12, 30, m * 14, 14, 0, 8);
        g.bezierCurveTo(m * 14, -6, m * 12, -26, 0, -46);
        g.fill();
        g.beginPath();
        g.ellipse(m * 22, -20, 6, 12, m * 0.6, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(120,40,30,0.45)';
      g.beginPath();
      g.ellipse(0, 0, 5, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    motif(64, 64, 1);
    motif(192, 192, 1);
    motif(192, 64, 0.55);
    motif(64, 192, 0.55);
    // damp stains and age
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(20,14,8,${0.05 + Math.random() * 0.1})`;
      g.beginPath();
      g.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 40, 10 + Math.random() * 60, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** A child's wooden chair (seat height ~0.4); `big` is the grown-up chair. */
const ChairGeo = (p: { big?: boolean }) => {
  const k = p.big ? 1.18 : 1;
  return (
    <Static
      build={(b) => {
        const s = 0.38 * k;
        const h = 0.4 * k;
        bx(b, 'warmWood', [s, 0.04, s], [0, h, 0]);
        for (const x of [-s / 2 + 0.03, s / 2 - 0.03])
          for (const z of [-s / 2 + 0.03, s / 2 - 0.03]) bx(b, 'warmWood', [0.035, h, 0.035], [x, h / 2, z]);
        // back (at -z: she faces +z)
        for (const x of [-s / 2 + 0.03, s / 2 - 0.03]) bx(b, 'warmWood', [0.04, 0.42 * k, 0.04], [x, h + 0.21 * k, -s / 2 + 0.03]);
        bx(b, 'warmWood', [s, 0.07, 0.03], [0, h + 0.4 * k, -s / 2 + 0.03]);
        for (let i = 0; i < 3; i++) bx(b, 'warmWood', [0.025, 0.3 * k, 0.02], [-0.08 + i * 0.08, h + 0.2 * k, -s / 2 + 0.03]);
        bx(b, 'warmWood', [s - 0.06, 0.025, 0.025], [0, h * 0.35, s / 2 - 0.03]);
      }}
    />
  );
};

/** The old telephone: base, dial and the receiver. `broken`: cracked and dead. */
const PhoneBase = (p: { intact?: boolean }) => (
  <group>
    <mesh position={[0, 0.06, 0]} material={p.intact ? M.redVelvet() : M.chestLid()}>
      <boxGeometry args={[0.22, 0.12, 0.26]} />
    </mesh>
    <mesh position={[0, 0.125, 0.03]} rotation={[-0.35, 0, 0]} material={M.steel()}>
      <cylinderGeometry args={[0.075, 0.075, 0.015, 20]} />
    </mesh>
    {p.intact ? null : (
      // a crack and a missing finger plate
      <mesh position={[0.02, 0.135, 0.04]} rotation={[-0.35, 0, 0.5]} material={M.blackWood()}>
        <boxGeometry args={[0.1, 0.004, 0.01]} />
      </mesh>
    )}
    {[-0.08, 0.08].map((x) => (
      <mesh key={x} position={[x, 0.14, -0.08]} material={M.blackWood()}>
        <boxGeometry args={[0.03, 0.05, 0.03]} />
      </mesh>
    ))}
  </group>
);

const Receiver = () => (
  <group>
    <mesh rotation={[0, 0, Math.PI / 2]} material={M.chestLid()}>
      <capsuleGeometry args={[0.022, 0.16, 4, 10]} />
    </mesh>
    {[-0.1, 0.1].map((x) => (
      <mesh key={x} position={[x, -0.02, 0]} material={M.chestLid()}>
        <cylinderGeometry args={[0.038, 0.03, 0.04, 14]} />
      </mesh>
    ))}
  </group>
);

const Room = (p: { paper: THREE.MeshStandardMaterial }) => {
  const W = R.x1 - R.x0;
  const D = R.z1 - R.z0;
  const dz0 = HALL_DOOR.z - HALL_DOOR.width / 2;
  const dz1 = HALL_DOOR.z + HALL_DOOR.width / 2;
  const wall = (len: number, h: number, pos: [number, number, number], rotY: number, key: string) => {
    const mat = p.paper.clone();
    mat.map = p.paper.map?.clone() ?? null;
    if (mat.map) {
      mat.map.repeat.set(len / 1.2, h / 1.2);
      mat.map.needsUpdate = true;
    }
    return (
      <mesh key={key} position={pos} rotation={[0, rotY, 0]} material={mat}>
        <planeGeometry args={[len, h]} />
      </mesh>
    );
  };
  return (
    <group>
      {wall(W, R.ceil, [(R.x0 + R.x1) / 2, R.ceil / 2, R.z0], 0, 'n')}
      {wall(W, R.ceil, [(R.x0 + R.x1) / 2, R.ceil / 2, R.z1], Math.PI, 's')}
      {wall(D, R.ceil, [R.x0, R.ceil / 2, (R.z0 + R.z1) / 2], Math.PI / 2, 'w')}
      {wall(dz0 - R.z0, R.ceil, [R.x1, R.ceil / 2, (R.z0 + dz0) / 2], -Math.PI / 2, 'e1')}
      {wall(R.z1 - dz1, R.ceil, [R.x1, R.ceil / 2, (dz1 + R.z1) / 2], -Math.PI / 2, 'e2')}
      {wall(dz1 - dz0, R.ceil - HALL_DOOR.height, [R.x1, (R.ceil + HALL_DOOR.height) / 2, HALL_DOOR.z], -Math.PI / 2, 'e3')}
      <Static
        build={(b) => {
          b.add('parlorFloor', new THREE.PlaneGeometry(W, D), [(R.x0 + R.x1) / 2, 0.002, (R.z0 + R.z1) / 2], [-Math.PI / 2, 0, 0]);
          b.add('ceilingDark', new THREE.PlaneGeometry(W, D), [(R.x0 + R.x1) / 2, R.ceil, (R.z0 + R.z1) / 2], [Math.PI / 2, 0, 0]);
          // dark wainscot round the room (with the doorway left open)
          wainscot(b, 'blackWood', { axis: 'z', at: R.z0, from: R.x0, to: R.x1, side: 1 }, 0, 1.15);
          wainscot(b, 'blackWood', { axis: 'z', at: R.z1, from: R.x0, to: R.x1, side: -1 }, 0, 1.15);
          wainscot(b, 'blackWood', { axis: 'x', at: R.x0, from: R.z0, to: R.z1, side: 1 }, 0, 1.15);
          wainscot(b, 'blackWood', { axis: 'x', at: R.x1, from: R.z0, to: dz0 - 0.08, side: -1 }, 0, 1.15);
          wainscot(b, 'blackWood', { axis: 'x', at: R.x1, from: dz1 + 0.08, to: R.z1, side: -1 }, 0, 1.15);
          bx(b, 'blackWood', [W, 0.14, 0.12], [(R.x0 + R.x1) / 2, R.ceil - 0.07, R.z0 + 0.06]);
          bx(b, 'blackWood', [W, 0.14, 0.12], [(R.x0 + R.x1) / 2, R.ceil - 0.07, R.z1 - 0.06]);
          // the bed: dark turned posts, a carved footboard, a heavy blanket
          const bxc = -15.95;
          const bzc = -6.6;
          for (const dx of [-0.98, 0.98])
            for (const dz of [-0.7, 0.7]) cyl(b, 'darkWood', 0.045, 0.05, dx < 0 ? 1.35 : 0.95, [bxc + dx, dx < 0 ? 0.675 : 0.475, bzc + dz], [0, 0, 0], 10);
          bx(b, 'darkWood', [0.06, 0.75, 1.4], [bxc - 0.98, 0.95, bzc]);
          bx(b, 'darkWood', [0.06, 0.45, 1.4], [bxc + 0.98, 0.62, bzc]);
          bx(b, 'darkWood', [1.96, 0.18, 1.42], [bxc, 0.32, bzc]);
          bx(b, 'sheet', [1.9, 0.18, 1.34], [bxc, 0.5, bzc]);
          bx(b, 'redVelvet', [1.3, 0.06, 1.42], [bxc + 0.28, 0.6, bzc], [0, 0, -0.02]);
          bx(b, 'redVelvet', [0.5, 0.42, 0.04], [bxc + 0.6, 0.38, bzc + 0.72], [0, 0, 0.1]);
          sph(b, 'sheet', 0.22, [bxc - 0.7, 0.66, bzc - 0.3], [1, 0.45, 1.3]);
          sph(b, 'sheet', 0.2, [bxc - 0.72, 0.65, bzc + 0.32], [1, 0.42, 1.25]);
          // nightstands
          for (const z of [-8.1, -5.15]) {
            bx(b, 'darkWood', [0.46, 0.62, 0.46], [-16.6, 0.31, z]);
            bx(b, 'warmWood', [0.5, 0.03, 0.5], [-16.6, 0.635, z]);
          }
          // her little table by the window
          bx(b, 'warmWood', [0.62, 0.035, 0.5], [TABLE.x, TABLE.top - 0.02, TABLE.z]);
          for (const dx of [-0.26, 0.26]) for (const dz of [-0.2, 0.2]) bx(b, 'warmWood', [0.04, TABLE.top - 0.04, 0.04], [TABLE.x + dx, (TABLE.top - 0.04) / 2, TABLE.z + dz]);
          // vanity with an oval mirror
          bx(b, 'darkWood', [1.2, 0.78, 0.5], [-12.8, 0.39, -12.32]);
          bx(b, 'warmWood', [1.26, 0.04, 0.54], [-12.8, 0.8, -12.32]);
          b.add('tarnishedGold', new THREE.TorusGeometry(0.42, 0.04, 8, 32), [-12.8, 1.62, -12.55], [0, 0, 0], [0.8, 1.1, 1]);
          // dresser by the door
          bx(b, 'darkWood', [0.6, 1.0, 1.2], [-10.7, 0.5, -5.4]);
          for (let i = 0; i < 3; i++) bx(b, 'warmWood', [0.02, 0.24, 1.0], [-11.01, 0.22 + i * 0.3, -5.4]);
          bx(b, 'chestWood', [0.4, 0.22, 0.3], [-10.75, 1.11, -5.6], [0, 0.3, 0]);
          // scattered childhood things: blocks, a ball, picture books
          bx(b, 'redVelvet', [0.09, 0.09, 0.09], [-14.2, 0.045, -7.6], [0, 0.4, 0]);
          bx(b, 'warmWood', [0.09, 0.09, 0.09], [-14.05, 0.045, -7.75], [0, 1.1, 0]);
          bx(b, 'creamLace', [0.09, 0.09, 0.09], [-14.12, 0.135, -7.66], [0, 0.7, 0]);
          sph(b, 'rustTuft', 0.08, [-13.1, 0.08, -5.4]);
          bx(b, 'chestLid', [0.24, 0.03, 0.18], [-11.6, 0.015, -7.1], [0, 0.5, 0]);
          bx(b, 'darkWood', [0.22, 0.03, 0.17], [-11.55, 0.045, -7.05], [0, 0.2, 0]);
        }}
      />
      {/* the mirror glass, black and still */}
      <mesh position={[-12.8, 1.62, -12.565]} scale={[0.8, 1.1, 1]}>
        <circleGeometry args={[0.4, 32]} />
        <meshStandardMaterial color="#0b0d10" metalness={0.9} roughness={0.15} />
      </mesh>
      {/* rug */}
      <mesh position={[-13.6, 0.006, -8.4]} rotation={[-Math.PI / 2, 0, 0]} material={M.rug()}>
        <planeGeometry args={[3.0, 2.0]} />
      </mesh>
      <TableLamp position={[-16.6, 0.65, -8.1]} />
      <TableLamp position={[-16.6, 0.65, -5.15]} />
      <FloorLamp position={[-14.3, 0, -12.15]} />
      <MoonWindow position={[WINDOW.x, 1.75, WINDOW.z]} rotationY={Math.PI / 2} width={1.3} height={1.6} />
      <Drape position={[R.x0 + 0.1, 3.3, WINDOW.z - 0.95]} rotationY={Math.PI / 2} width={0.6} height={3.1} gather={0.5} />
      <Drape position={[R.x0 + 0.1, 3.3, WINDOW.z + 0.95]} rotationY={Math.PI / 2} width={0.6} height={3.1} gather={0.2} />
      <Cobweb position={[R.x0 + 0.06, 2.5, WINDOW.z - 0.62]} rotation={[0, Math.PI / 2, 0]} size={0.9} />
      <Cobweb position={[R.x0 + 0.06, 1.2, WINDOW.z + 0.6]} rotation={[0, Math.PI / 2, Math.PI]} size={0.7} />
      <Cobweb position={[R.x1 - 0.06, R.ceil - 0.05, R.z0 + 0.05]} rotation={[0, -Math.PI / 2, 0]} size={1.1} />
      <LightShaft from={[R.x0 + 0.2, 2.4, WINDOW.z]} to={[-14.6, 0.02, -9.6]} width={1.2} opacity={0.14} />
      <DustMotes position={[-14.6, 1.6, -9.4]} size={[3.5, 3, 3]} count={50} />
    </group>
  );
};

/** Motes of light she leaves behind. */
const makeSparks = () => {
  const g = new THREE.BufferGeometry();
  const n = 160;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 0.7;
    pos[i * 3 + 1] = Math.random() * 1.5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return g;
};

export const Bedroom = () => {
  const { camera, gl } = useThree();
  const [photoTex, dollFaceTex] = useTexture(['/photo-girl.webp', '/doll-face.webp']);
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ map: damaskTexture(), roughness: 0.92, color: '#b9ab94' }), []);
  const photoMat = useMemo(() => {
    if (photoTex) photoTex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: photoTex ?? null, roughness: 0.6, emissive: '#ffd9a0', emissiveIntensity: 0 });
  }, [photoTex]);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#7fb6ff', transparent: true, opacity: 0, toneMapped: false }), []);
  const chairRef = useRef<THREE.Group>(null);
  const photoRef = useRef<THREE.Group>(null);
  const receiverRef = useRef<THREE.Group>(null);
  const phoneRef = useRef<THREE.Group>(null);
  const phoneIntactRef = useRef<THREE.Group>(null);
  const windowRef = useRef<THREE.Mesh>(null);
  const chair2Ref = useRef<THREE.Group>(null);
  const seatedRef = useRef<THREE.Group>(null);
  const standingRef = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.Group>(null);
  const doorGlowRef = useRef<THREE.PointLight>(null);
  const warmRef = useRef<THREE.PointLight>(null);
  const moonRef = useRef<THREE.PointLight>(null);
  const carRef = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Points>(null);

  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const sparkGeo = useMemo(() => makeSparks(), []);

  const sparkMat = useMemo(() => new THREE.PointsMaterial({ color: '#ffe6b8', size: 0.035, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), []);

  const run = useRef({
    objs: {
      chair: { id: 'chair', x: -12.9, y: 0, z: -10.4, yaw: Math.PI, held: false, glow: 0, onTable: false },
      photo: { id: 'photo', x: -11.5, y: 0, z: -6.7, yaw: 2.0, held: false, glow: 0, onTable: false },
      receiver: { id: 'receiver', x: -14.0, y: 0.03, z: -11.7, yaw: 0.8, held: false, glow: 0, onTable: false },
    } as Record<ObjId, Obj>,
    held: null as ObjId | null,
    relYaw: 0,
    hover: null as Hit | null,
    inspected: new Set<Hit>(),
    ok: { chair: false, facing: false, photo: false, receiver: false },
    hintAt: 30,
    lastHint: '',
    tap: null as { x: number; y: number } | null,
    want: [] as Array<'use' | 'rotate'>,
    t: 0,
    cue: 0,
    cueAt: 0,
    ringer: null as null | (() => void),
    seatFrom: { x: 0, z: 0, yaw: 0 },
    girlPos: { x: CHAIR_T.x, z: CHAIR_T.z, yaw: TO_DOOR },
    flickerAt: 0,
    carAt: -99,
    introTimer: 0,
    flick: 1,
    ready: false,
    introSaid: false,
  });

  const go = (phase: typeof bedroom.phase) => {
    bedroom.phase = phase;
    bedroom.t = 0;
    run.current.cue = 0;
  };

  // initial state from progress; inputs
  useEffect(() => {
    const r = run.current;
    r.ready = true;
    const finished = storyDone();
    bedroom.phase = finished ? 'free' : memoryDone() ? 'calling' : 'locked';
    bedroom.t = 0;
    bedroom.ending = false;
    bedroom.prompt = '';
    bedroom.holding = '';
    doorState.bedroom = finished ? 1 : 0;
    doorState.front = finished ? 1 : 0;
    gates.bedroom = finished;
    roomLight.trail = 0;
    roomLight.bedroom = 1;
    player.eyeDrop = 0;
    // her greeting when you first step inside the house
    if (!nurseryDone() && !finished) {
      const h = window.setTimeout(() => {
        if (!r.introSaid) {
          r.introSaid = true;
          sayLines(['i_here', 'i_thought'], { gap: 0.9 });
        }
      }, 3200);
      r.introTimer = h;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'e' || e.key === 'E') r.want.push('use');
      if (e.key === 'r' || e.key === 'R') r.want.push('rotate');
    };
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
      if (el?.closest('button, .noge-panel, .noge-pause, .noge-lock, .noge-ending')) return;
      if (moved > 9 || !quick) return;
      const rect = gl.domElement.getBoundingClientRect();
      r.tap = { x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: -((e.clientY - rect.top) / rect.height) * 2 + 1 };
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    bedroomHook.act = (a) => r.want.push(a);
    if (window.location.hash.includes('probe')) Object.assign(window, { __bedroom: { bedroom, run: r, doorState, roomLight } });
    return () => {
      window.clearTimeout(r.introTimer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      bedroomHook.act = null;
      r.ringer?.();
      r.ringer = null;
      r.ready = false;
      player.eyeDrop = 0;
      bedroom.prompt = '';
      bedroom.holding = '';
    };
  }, [gl]);

  /** What is under the crosshair (or a tap)? */
  const pick = (at: { x: number; y: number } | null): Hit | null => {
    ndc.set(at?.x ?? 0, at?.y ?? 0);
    ray.setFromCamera(ndc, camera);
    ray.far = 2.9;
    const list: THREE.Object3D[] = [];
    const r = run.current;
    for (const k of ['chair', 'photo', 'receiver', 'phone', 'window'] as const) {
      const o = ({ chair: chairRef, photo: photoRef, receiver: receiverRef, phone: phoneRef, window: windowRef } as const)[k].current;
      if (o && !(r.held === k)) list.push(o);
    }
    if (bedroom.phase === 'invite' && chair2Ref.current) list.push(chair2Ref.current);
    const hits = ray.intersectObjects(list, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.hit) o = o.parent;
      if (o) return o.userData.hit as Hit;
    }
    return null;
  };

  const inspect = (h: Hit) => {
    const r = run.current;
    r.inspected.add(h);
    fx.memory = 1;
    musicBox(523.3, 0.12);
    window.setTimeout(() => musicBox(659.3, 0.1), 300);
    if (h === 'photo') {
      bedroom.photoUntil = performance.now() + ((LINES.b_photo?.dur ?? 3) + 1.6) * 1000;
      sayLines(['b_photo']);
    } else if (h === 'phone') {
      staticBurst(0.6, 0.12);
      sayLines(['b_call1', 'b_call2'], { gap: 1.3 });
    } else if (h === 'chair') {
      sayLines(['b_chair']);
    } else if (h === 'window') {
      sayLines(['b_window']);
      r.carAt = r.t; // lights sweep past outside
    }
  };

  const tryPlace = () => {
    const r = run.current;
    const id = r.held;
    if (!id) return;
    const o = r.objs[id];
    o.held = false;
    r.held = null;
    o.onTable = false;
    if (id === 'chair') {
      const p = clampRoom(o.x, o.z);
      o.x = p.x;
      o.z = p.z;
      o.y = 0;
      if (Math.hypot(o.x - CHAIR_T.x, o.z - CHAIR_T.z) < 0.9) {
        o.x = CHAIR_T.x;
        o.z = CHAIR_T.z;
      }
      if (angDiff(o.yaw, TO_DOOR) < 0.6) o.yaw = TO_DOOR;
    } else {
      // set it down on the floor in front of you (or on the table / beside the chair)
      const fx2 = player.x - Math.sin(player.yaw) * 0.85;
      const fz2 = player.z - Math.cos(player.yaw) * 0.85;
      const p = clampRoom(fx2, fz2);
      o.x = p.x;
      o.z = p.z;
      o.y = id === 'receiver' ? 0.03 : 0;
      if (id === 'photo' && Math.hypot(p.x - TABLE.x, p.z - TABLE.z) < 0.95) {
        o.x = TABLE.x + 0.05;
        o.z = TABLE.z + 0.02;
        o.y = TABLE.top;
        o.yaw = TO_DOOR;
        o.onTable = true;
      }
      if (id === 'receiver' && Math.hypot(p.x - RECEIVER_T.x, p.z - RECEIVER_T.z) < 0.9) {
        o.x = RECEIVER_T.x;
        o.z = RECEIVER_T.z;
        o.yaw = TO_DOOR + Math.PI / 2;
      }
    }
    creak(0.05);
  };

  const use = (target: Hit | null) => {
    const r = run.current;
    const ph = bedroom.phase;
    if (ph === 'seated' || ph === 'release') return;
    if (ph === 'free' && player.eyeDrop > 0.05) {
      // stand up
      r.cue = 99;
      return;
    }
    if (ph === 'invite') {
      if (target === 'chair2') {
        go('seated');
        r.seatFrom = { x: player.x, z: player.z, yaw: player.yaw };
        player.pinned = true;
        creak(0.12);
      }
      return;
    }
    if (ph !== 'explore') return;
    if (r.held) {
      tryPlace();
      return;
    }
    if (!target) return;
    if (!r.inspected.has(target)) {
      inspect(target);
      return;
    }
    if (target === 'chair' || target === 'photo' || target === 'receiver') {
      const o = r.objs[target];
      o.held = true;
      r.held = target;
      r.relYaw = o.yaw - player.yaw;
      creak(0.04);
    }
  };

  const rotate = (target: Hit | null) => {
    const r = run.current;
    if (bedroom.phase !== 'explore') return;
    if (r.held) {
      r.relYaw += Math.PI / 4;
      return;
    }
    if (target === 'chair') {
      const o = r.objs.chair;
      o.yaw += Math.PI / 4;
      if (Math.hypot(o.x - CHAIR_T.x, o.z - CHAIR_T.z) < 0.15 && angDiff(o.yaw, TO_DOOR) < 0.45) o.yaw = TO_DOOR;
      creak(0.04);
    }
  };

  useFrame((_, rawDt) => {
    const r = run.current;
    if (!r.ready) return;
    const dt = Math.min(rawDt, 0.05);
    r.t += dt;
    bedroom.t += dt;
    const t = bedroom.t;
    const inRoom = player.y < 1.5 && player.x < R.x1 - 0.5;
    const nearDoor = player.y < 1.5 && Math.hypot(player.x - HALL.x0, player.z - HALL_DOOR.z) < 2.8;
    const O = r.objs;

    // --- interaction input ---------------------------------------------------
    const hover = bedroom.phase === 'explore' || bedroom.phase === 'invite' ? pick(null) : null;
    r.hover = hover;
    if (r.tap) {
      const tapped = pick(r.tap);
      r.tap = null;
      if (tapped || r.held) r.want.push('use');
      if (tapped) r.hover = tapped;
    }
    while (r.want.length) {
      const a = r.want.shift();
      if (a === 'use') use(r.hover);
      else rotate(r.hover);
    }

    // --- story ---------------------------------------------------------------
    switch (bedroom.phase) {
      case 'locked':
        break;
      case 'calling': {
        // the candles light one after another, down to her door; the phone rings behind it
        roomLight.trail = Math.min(1, roomLight.trail + dt * 0.25);
        if (!r.ringer) r.ringer = startRinger([-12.6, 0.9, -8.6], 6);
        if (nearDoor && r.cue === 0) {
          r.cue = 1;
          r.cueAt = t;
          playVoice('b_here', { close: true });
        }
        if (r.cue === 1 && t > r.cueAt + 1.6) {
          r.cue = 2;
          longCreak();
          doorState.bedroom = 1;
          gates.bedroom = true;
          go('open');
        }
        break;
      }
      case 'open':
        if (inRoom) {
          go('explore');
          undertone(0.22, 3);
          sayLines(['b_wait', 'b_thought', 'b_nobody'], { gap: [1.4, 1.5, 0.5], delay: 0.6 });
          say('Look around her room. E or click: look / pick up / put down. R: turn.');
        }
        break;
      case 'explore': {
        // the lamps sputter; hints when you are stuck
        if (r.t > r.flickerAt) {
          r.flickerAt = r.t + 0.08 + Math.random() * (Math.random() < 0.1 ? 0.6 : 0.25);
          r.flick = Math.random() < 0.12 ? 0.25 + Math.random() * 0.3 : 0.8 + Math.random() * 0.25;
        }
        roomLight.bedroom += (r.flick - roomLight.bedroom) * Math.min(1, dt * 12);
        if (inRoom && t > r.hintAt) {
          r.hintAt = t + 26 + Math.random() * 10;
          const options: string[] = [];
          if (!r.ok.chair) options.push('b_h_window');
          else if (!r.ok.facing) options.push('b_h_door');
          if (!r.ok.photo) options.push('b_h_photo');
          if (!r.ok.receiver) options.push(r.ok.chair ? 'b_h_phone' : 'b_h_sit');
          const pickH = options.find((h) => h !== r.lastHint) ?? options[0];
          if (pickH && r.inspected.size >= 2) {
            r.lastHint = pickH;
            playVoice(pickH, { from: [CHAIR_T.x, 1.2, CHAIR_T.z] });
          }
        }
        const all = r.ok.chair && r.ok.facing && r.ok.photo && r.ok.receiver;
        if (all && r.inspected.size >= 4 && !r.held) {
          go('memory');
          player.pinned = true;
          stopVoices();
          undertone(0, 1.5);
        }
        break;
      }
      case 'memory': {
        // the room as it was that night
        roomLight.bedroom += (1.3 - roomLight.bedroom) * Math.min(1, dt * 1.5);
        const warmK = smooth(t / 2) * (1 - smooth((t - 11) / 2));
        if (warmRef.current) warmRef.current.intensity = warmK * 9;
        if (phoneIntactRef.current) phoneIntactRef.current.visible = t > 1 && t < 5.5;
        if (phoneRef.current) phoneRef.current.visible = !(t > 1 && t < 5.5);
        const sil = seatedRef.current;
        if (sil) {
          const a = smooth((t - 1.6) / 1.4) * (1 - smooth((t - 10.6) / 1.6));
          setDollLook(sil, 'silhouette', a);
          const head = sil.getObjectByName('dollHead');
          // head bowed; then she looks up at the door when the footsteps come
          if (head) head.rotation.x = t < 6.4 ? 0.38 : THREE.MathUtils.lerp(0.38, -0.12, smooth((t - 6.4) / 0.8));
        }
        if (r.cue === 0 && t > 4.4) {
          r.cue = 1;
          // footsteps in the hall, coming closer… and stopping at the door
          [0, 620, 1220, 1800, 2360, 2900, 3420].forEach((ms, i) =>
            window.setTimeout(() => {
              footstep(false);
              if (i > 3) footstep(false);
            }, ms)
          );
        }
        if (r.cue === 1 && t > 9.0) {
          r.cue = 2; // nobody comes in
        }
        if (t > 12.4) {
          go('confess');
          r.girlPos = { x: CHAIR_T.x, z: CHAIR_T.z, yaw: TO_DOOR };
        }
        break;
      }
      case 'confess': {
        roomLight.bedroom += (0.85 - roomLight.bedroom) * Math.min(1, dt * 2);
        const g = seatedRef.current;
        if (g) {
          setDollLook(g, 'ghost', smooth(t / 1.6));
          const head = g.getObjectByName('dollHead');
          if (head) head.rotation.x = 0.25;
        }
        if (r.cue === 0 && t > 1.4) {
          r.cue = 1;
          const total = sayLines(['b_long', 'b_home', 'b_nobodycame'], { from: [CHAIR_T.x, 1.0, CHAIR_T.z], gap: [1.8, 1.8, 1.6] });
          r.cueAt = t + total;
        }
        if (r.cue === 1 && t > r.cueAt) {
          r.cue = 2;
          creak(0.15);
          whisper();
          r.cueAt = t;
        }
        if (r.cue === 2) {
          if (chair2Ref.current) chair2Ref.current.scale.y = smooth((t - r.cueAt) / 1.2);
          // she looks up at you
          const head = g?.getObjectByName('dollHead');
          if (head) {
            const yawTo = Math.atan2(player.x - CHAIR_T.x, player.z - CHAIR_T.z) - TO_DOOR;
            head.rotation.y += (THREE.MathUtils.clamp(Math.atan2(Math.sin(yawTo), Math.cos(yawTo)), -1.2, 1.2) - head.rotation.y) * Math.min(1, dt * 2);
            head.rotation.x += (-0.05 - head.rotation.x) * Math.min(1, dt * 2);
          }
          if (t > r.cueAt + 1.6) {
            playVoice('b_withme', { from: [CHAIR_T.x, 1.0, CHAIR_T.z] });
            go('invite');
          }
        }
        break;
      }
      case 'invite':
        break;
      case 'seated': {
        // sit down beside her
        const k = smooth(t / 1.3);
        const seatYaw = TO_DOOR + Math.PI;
        player.x = THREE.MathUtils.lerp(r.seatFrom.x, CHAIR2.x, k);
        player.z = THREE.MathUtils.lerp(r.seatFrom.z, CHAIR2.z, k);
        player.eyeDrop = 0.6 * k;
        if (t < 1.4) player.pitch += (-0.04 - player.pitch) * Math.min(1, dt * 3);
        if (t < 1.3) {
          let d = seatYaw + 0.35 - player.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          player.yaw += d * Math.min(1, dt * 3);
        }
        if (r.cue === 0 && t > 2.2) {
          r.cue = 1;
          const total = sayLines(['e_hear', 'e_staying', 'e_answered'], { from: [CHAIR_T.x, 1.0, CHAIR_T.z], gap: [1.9, 1.9, 1.4] });
          r.cueAt = t + total;
        }
        if (r.cue === 1 && t > r.cueAt) go('release');
        break;
      }
      case 'release': {
        // she is free: the room brightens, the phone goes quiet, she stands and goes
        roomLight.bedroom += (1.9 - roomLight.bedroom) * Math.min(1, dt * 0.6);
        if (warmRef.current) warmRef.current.intensity = smooth(t / 4) * 14;
        if (r.cue === 0) {
          r.cue = 1;
          r.ringer?.();
          r.ringer = null;
          releaseSting();
        }
        const seated = seatedRef.current;
        const standing = standingRef.current;
        // peaceful
        if (seated) setDollLook(seated, 'peaceful', 1 - smooth((t - 2.6) / 0.9), dollFaceTex ?? null);
        if (standing) {
          const a = t < 2.6 ? 0 : t < 13 ? smooth((t - 2.6) / 0.9) : 1 - smooth((t - r.cueAt) / 3.2);
          setDollLook(standing, 'peaceful', a, dollFaceTex ?? null);
          // walk to the doorway…
          const w = smooth((t - 3.6) / 4.4);
          const x = THREE.MathUtils.lerp(CHAIR_T.x + Math.sin(TO_DOOR) * 0.25, DOOR_IN.x, w);
          const z = THREE.MathUtils.lerp(CHAIR_T.z + Math.cos(TO_DOOR) * 0.25, DOOR_IN.z, w);
          standing.position.set(x, Math.sin(t * 3) * 0.015 + (t > r.cueAt && r.cueAt > 0 ? (t - r.cueAt) * 0.12 : 0), z);
          // …and turn round one last time
          const faceYou = Math.atan2(player.x - x, player.z - z);
          const yaw = t < 8.2 ? TO_DOOR : THREE.MathUtils.lerp(TO_DOOR, faceYou, smooth((t - 8.2) / 1.1));
          standing.rotation.y = yaw;
          if (sparksRef.current) {
            sparksRef.current.position.set(x, 0, z);
            sparksRef.current.rotation.y += dt * 0.4;
          }
        }
        if (r.cue === 1 && t > 9.5) {
          r.cue = 2;
          const total = sayLines(['e_nomore', 'e_thanks'], { from: [DOOR_IN.x, 1.1, DOOR_IN.z], gap: [1.6, 0.8] });
          r.cueAt = t + total;
        }
        if (r.cue === 2 && t > r.cueAt) {
          r.cue = 3;
          resolveChord();
        }
        sparkMat.opacity = r.cue >= 2 && r.cueAt > 0 && t > r.cueAt ? Math.max(0, 0.9 - (t - r.cueAt) * 0.25) : 0;
        if (r.cue === 3 && t > r.cueAt + 4) {
          go('free');
          roomLight.trail = 0;
          doorState.front = 1;
          longCreak();
          saveStoryDone();
          say('She is gone. The front door stands open. (E: stand up)');
        }
        break;
      }
      case 'free': {
        // stand up whenever you like, then walk out of the house
        if (Math.abs(input.forward) + Math.abs(input.strafe) > 0.2 && player.eyeDrop > 0.05) r.cue = 99;
        if (r.cue === 99 || player.eyeDrop <= 0.001) {
          player.eyeDrop = Math.max(0, player.eyeDrop - dt * 0.6);
          if (player.eyeDrop <= 0.001) player.pinned = false;
        }
        if (player.y < 1.5 && player.z > HALL.z1 - 0.65 && Math.abs(player.x) < 1.1 && doorState.front > 0.5) {
          go('complete');
          player.pinned = true;
        }
        break;
      }
      case 'complete': {
        fx.fade = Math.min(1, t / 2.4);
        if (t > 2.6 && !bedroom.ending) {
          bedroom.ending = true;
          undertone(0, 1);
        }
        break;
      }
    }

    // --- objects ---------------------------------------------------------------
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    for (const id of ['chair', 'photo', 'receiver'] as const) {
      const o = O[id];
      const g = ({ chair: chairRef, photo: photoRef, receiver: receiverRef } as const)[id].current;
      if (o.held) {
        if (id === 'chair') {
          const p = clampRoom(player.x + fwdX * 1.05, player.z + fwdZ * 1.05);
          o.x = p.x;
          o.z = p.z;
          o.y = 0.06;
        } else {
          o.x = camera.position.x + fwdX * 0.6;
          o.z = camera.position.z + fwdZ * 0.6;
          o.y = camera.position.y - 0.32;
        }
        o.yaw = player.yaw + r.relYaw;
      }
      if (g) {
        g.position.set(o.x, o.y, o.z);
        g.rotation.y = o.yaw;
      }
      o.glow = Math.max(0, o.glow - dt * 0.8);
    }
    photoMat.emissiveIntensity = O.photo.glow * 0.6;

    // the four right states, with a soft confirmation when one comes true
    const chairOk = !O.chair.held && Math.hypot(O.chair.x - CHAIR_T.x, O.chair.z - CHAIR_T.z) < 0.15;
    const facingOk = chairOk && angDiff(O.chair.yaw, TO_DOOR) < 0.6;
    const photoOk = !O.photo.held && O.photo.onTable;
    const receiverOk = !O.receiver.held && chairOk && Math.hypot(O.receiver.x - RECEIVER_T.x, O.receiver.z - RECEIVER_T.z) < 0.15;
    const confirm = (was: boolean, now: boolean, id: ObjId, note: number) => {
      if (!was && now && bedroom.phase === 'explore') {
        O[id].glow = 1;
        fx.memory = Math.max(fx.memory, 0.45);
        musicBox(note, 0.13);
      }
    };
    confirm(r.ok.chair, chairOk, 'chair', 523.3);
    confirm(r.ok.facing, facingOk, 'chair', 659.3);
    confirm(r.ok.photo, photoOk, 'photo', 784);
    confirm(r.ok.receiver, receiverOk, 'receiver', 587.3);
    r.ok = { chair: chairOk, facing: facingOk, photo: photoOk, receiver: receiverOk };

    // --- prompt for the HUD ---------------------------------------------------
    const ph = bedroom.phase;
    let prompt = '';
    if (ph === 'explore') {
      if (r.held) prompt = `E / click — put down ${NAMES[r.held]}   ·   R — turn it`;
      else if (r.hover) {
        const h = r.hover;
        if (!r.inspected.has(h)) prompt = `E / click — look at ${NAMES[h]}`;
        else if (h === 'chair') prompt = 'E / click — pick up the chair   ·   R — turn it';
        else if (h === 'photo' || h === 'receiver') prompt = `E / click — pick up ${NAMES[h]}`;
      }
    } else if (ph === 'invite' && r.hover === 'chair2') prompt = 'Press E to sit';
    else if (ph === 'free' && player.eyeDrop > 0.05) prompt = 'Press E to stand up';
    bedroom.prompt = prompt;
    bedroom.holding = ph === 'explore' && r.held ? r.held : ph === 'invite' && r.hover === 'chair2' ? 'sit' : ph === 'free' && player.eyeDrop > 0.05 ? 'stand' : r.hover && ph === 'explore' ? 'hover' : '';

    // --- the guiding candles, the cold light at her door -----------------------
    if (trailRef.current) {
      const lit = Math.floor(roomLight.trail * TRAIL.length * 1.05);
      trailRef.current.children.forEach((c, i) => {
        c.visible = i < lit && (ph === 'calling' || ph === 'open');
      });
    }
    if (ph !== 'calling' && ph !== 'open' && roomLight.trail > 0) roomLight.trail = Math.max(0, roomLight.trail - dt * 0.5);
    if (doorGlowRef.current) doorGlowRef.current.intensity = ph === 'calling' ? 2.4 + Math.sin(r.t * 2.1) * 0.8 : 0;
    glowMat.opacity = ph === 'calling' ? 0.55 + Math.sin(r.t * 2.1) * 0.25 : 0;

    // headlights sweeping past the window (when you look outside)
    if (carRef.current) {
      const k = (r.t - r.carAt) / 2.6;
      const on = r.inspected.has('window') && k > 0 && k < 1;
      carRef.current.visible = on;
      if (on) carRef.current.position.z = WINDOW.z - 1.2 + k * 2.4;
    }
    if (moonRef.current) moonRef.current.intensity = ph === 'release' || ph === 'free' ? 6 : 3;

    // the girl: seated (memory, confession, the end) and standing (leaving)
    const seated = seatedRef.current;
    if (seated && ph !== 'memory' && ph !== 'confess' && ph !== 'invite' && ph !== 'seated' && ph !== 'release') seated.visible = false;
    const standing = standingRef.current;
    if (standing && ph !== 'release') standing.visible = false;
    if (seated && (ph === 'invite' || ph === 'seated')) setDollLook(seated, 'ghost', 1);
    if (chair2Ref.current) chair2Ref.current.visible = ph === 'confess' ? chair2Ref.current.scale.y > 0.01 : ph === 'invite' || ph === 'seated' || ph === 'release' || ph === 'free';
  });

  return (
    <group>
      <Room paper={paper} />
      {/* her things */}
      <group ref={chairRef} userData={{ hit: 'chair' }}>
        <ChairGeo />
      </group>
      <group ref={photoRef} userData={{ hit: 'photo' }}>
        <mesh position={[0, 0.14, 0]} rotation={[-0.18, 0, 0]} material={M.darkWood()}>
          <boxGeometry args={[0.24, 0.29, 0.025]} />
        </mesh>
        <mesh position={[0, 0.142, 0.014]} rotation={[-0.18, 0, 0]} material={photoMat}>
          <planeGeometry args={[0.19, 0.24]} />
        </mesh>
        <mesh position={[0, 0.07, -0.07]} rotation={[0.5, 0, 0]} material={M.darkWood()}>
          <boxGeometry args={[0.03, 0.15, 0.01]} />
        </mesh>
      </group>
      <group ref={receiverRef} userData={{ hit: 'receiver' }}>
        <Receiver />
      </group>
      <group ref={phoneRef} position={[PHONE.x, 0, PHONE.z]} rotation={[0, PHONE.yaw, 0]} userData={{ hit: 'phone' }}>
        <PhoneBase />
      </group>
      <group ref={phoneIntactRef} position={[PHONE.x, 0, PHONE.z]} rotation={[0, PHONE.yaw, 0]} visible={false}>
        <PhoneBase intact />
        <group position={[0, 0.17, -0.02]}>
          <Receiver />
        </group>
      </group>
      {/* an invisible target over the window glass, so it can be looked at */}
      <mesh ref={windowRef} position={[WINDOW.x + 0.08, 1.75, WINDOW.z]} rotation={[0, Math.PI / 2, 0]} userData={{ hit: 'window' }} visible={false}>
        <planeGeometry args={[1.3, 1.6]} />
      </mesh>
      {/* the lights outside that never stopped for her */}
      <mesh ref={carRef} position={[WINDOW.x - 0.2, 1.4, WINDOW.z]} rotation={[0, Math.PI / 2, 0]} visible={false}>
        <planeGeometry args={[0.6, 0.35]} />
        <meshBasicMaterial color="#fff2c8" transparent opacity={0.85} toneMapped={false} />
      </mesh>
      {/* the second chair, beside hers */}
      <group ref={chair2Ref} position={[CHAIR2.x, 0, CHAIR2.z]} rotation={[0, TO_DOOR, 0]} userData={{ hit: 'chair2' }} visible={false} scale={[1, 0, 1]}>
        <ChairGeo big />
      </group>
      {/* her */}
      <group ref={seatedRef} position={[CHAIR_T.x, 0.02, CHAIR_T.z]} rotation={[0, TO_DOOR, 0]} visible={false}>
        <NurseryDoll seated />
      </group>
      <group ref={standingRef} visible={false}>
        <NurseryDoll />
      </group>
      <points ref={sparksRef} geometry={sparkGeo} material={sparkMat} />
      {/* lights for the memory and the release, the moon through the window */}
      <pointLight ref={warmRef} position={[-14.6, 2.2, -9.6]} color="#ffbe7a" distance={9} decay={1.4} intensity={0} />
      <pointLight ref={moonRef} position={[R.x0 + 0.6, 2.2, WINDOW.z]} color="#8fb0d8" distance={7} decay={1.4} intensity={3} />
      {/* the trail of candles that leads you down to her door */}
      <group ref={trailRef}>
        {TRAIL.map((p, i) => (
          <Candle key={i} position={p} height={0.14 + (i % 3) * 0.06} seed={i * 2.3} halo={0.6} />
        ))}
      </group>
      {/* cold light leaking under her door */}
      <pointLight ref={doorGlowRef} position={[HALL.x0 + 0.45, 0.35, HALL_DOOR.z]} color="#7fb6ff" distance={4} decay={1.6} intensity={0} />
      <mesh position={[HALL.x0 + 0.07, 0.025, HALL_DOOR.z]} rotation={[0, Math.PI / 2, 0]} material={glowMat}>
        <planeGeometry args={[HALL_DOOR.width - 0.1, 0.04]} />
      </mesh>
    </group>
  );
};
