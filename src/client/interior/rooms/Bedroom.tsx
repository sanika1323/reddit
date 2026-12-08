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
import { fx, say } from '../fx';
import { bedroom, bedroomHook, doorState, roomLight, saveStoryDone, storyDone } from '../bedroomState';
import { arrangement, canTest, phone, phoneHook, resetPhone, wrongWires } from '../phoneState';
import { memoryDone } from '../memoryState';
import { nurseryDone } from '../nurseryState';
import { clock, stopClock } from '../run';
import { playFlashback, stopFlashback } from '../flashback';
import { LINES } from '../../audio/lines';
import { playVoice, preloadVoices, sayLines, startRinger, stopVoices, undertone } from '../../audio/voice';
import {
  connectClunk,
  creak,
  dialTone,
  doorSlam,
  failBuzz,
  lineStatic,
  lockClunk,
  longCreak,
  receiverLift,
  releaseSting,
  sparkCrackle,
  staticBurst,
  whisper,
  wireClick,
} from '../../audio/ambience';
import { resolveChord } from '../../audio/toys';

// Her bedroom, on the ground floor behind the double door in the hall.
// THE LAST CONNECTION: the telephone she kept calling from was wired wrong.
// Open it, put the four wires right (three tries), and answer when it rings.

const R = BEDROOM;
/** her little chair by the window, turned to face the door */
const CHAIR_T = { x: -15.9, z: -10.2 };
const TO_DOOR = Math.atan2(R.x1 - CHAIR_T.x, HALL_DOOR.z - CHAIR_T.z);
const TABLE = { x: -15.55, z: -11.75, top: 0.62 };
/** the telephone on her table, facing into the room (+x) */
const PHONE = { x: -15.42, z: -11.82, yaw: Math.PI / 2 };
const PHONE_AT: [number, number, number] = [PHONE.x, TABLE.top + 0.12, PHONE.z];
/** where you kneel to work on it */
const VIEW = { x: -14.72, z: -11.82 };
/** where she stands when she shows herself, beside the telephone */
const GIRL = { x: -15.62, z: -10.72 };
const GIRL_HEAD: [number, number, number] = [GIRL.x, 1.05, GIRL.z];
/** the repairman's note on the nightstand by the bed */
const NOTE = { x: -16.48, y: 0.656, z: -7.9 };
const WINDOW = { x: R.x0 + 0.03, z: -10.3 };

type Hit = 'phone' | 'note';

const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** The repairman's note, scrawled in pencil (the 3D prop; the HUD shows it legibly). */
const noteTexture = () => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#d8cdb0';
    g.fillRect(0, 0, 256, 192);
    g.fillStyle = 'rgba(120,90,50,0.25)';
    for (let i = 0; i < 6; i++) g.fillRect(Math.random() * 256, Math.random() * 192, 40, 30);
    g.strokeStyle = 'rgba(40,30,25,0.8)';
    g.lineWidth = 2;
    for (let y = 30; y < 180; y += 22) {
      g.beginPath();
      g.moveTo(18, y);
      for (let x = 18; x < 230; x += 8) g.lineTo(x, y + Math.sin(x * 0.4 + y) * 3);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** A soft sparkle that says "look here". */
const glintTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,244,220,1)');
    grd.addColorStop(0.25, 'rgba(255,214,160,0.55)');
    grd.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
};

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
  const photoTex = useTexture('/photo-girl.webp');
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ map: damaskTexture(), roughness: 0.92, color: '#b9ab94' }), []);
  const photoMat = useMemo(() => {
    if (photoTex) photoTex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: photoTex ?? null, roughness: 0.6 });
  }, [photoTex]);
  const noteMat = useMemo(() => new THREE.MeshStandardMaterial({ map: noteTexture(), roughness: 0.95 }), []);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#7fb6ff', transparent: true, opacity: 0, toneMapped: false }), []);
  const lampMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a2a18', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.4 }), []);
  const phoneRef = useRef<THREE.Group>(null);
  const receiverRef = useRef<THREE.Group>(null);
  const noteRef = useRef<THREE.Group>(null);
  const girlRef = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.Group>(null);
  const doorGlowRef = useRef<THREE.PointLight>(null);
  const warmRef = useRef<THREE.PointLight>(null);
  const moonRef = useRef<THREE.PointLight>(null);
  const fillRef = useRef<THREE.PointLight>(null);
  const phoneLightRef = useRef<THREE.PointLight>(null);
  const sparksRef = useRef<THREE.Points>(null);
  const glintRefs = useRef<Array<THREE.Sprite | null>>([]);

  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const sparkGeo = useMemo(() => makeSparks(), []);
  const glintTex = useMemo(() => glintTexture(), []);
  const sparkMat = useMemo(
    () => new THREE.PointsMaterial({ color: '#ffe6b8', map: glintTex, size: 0.06, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }),
    [glintTex]
  );
  const glintMats = useMemo(
    () => [0, 1].map(() => new THREE.SpriteMaterial({ map: glintTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })),
    [glintTex]
  );

  const run = useRef({
    hover: null as Hit | null,
    tap: null as { x: number; y: number } | null,
    want: [] as Array<'use' | 'rotate'>,
    t: 0,
    cue: 0,
    cueAt: 0,
    cueAt2: 0,
<<<<<<< HEAD
    /** her memories have finished playing */
    fbDone: false,
=======
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
    ringer: null as null | (() => void),
    line: null as null | { set: (v: number) => void; stop: () => void },
    dial: null as null | (() => void),
    from: { x: 0, z: 0 },
    flickerAt: 0,
    flick: 1,
    hintAt: 0,
    hints: 0,
    testAt: -1,
    unbusyAt: -1,
    lastWires: '',
    introTimer: 0,
    ready: false,
    introSaid: false,
  });

  const go = (ph: typeof bedroom.phase) => {
    bedroom.phase = ph;
    bedroom.t = 0;
    run.current.cue = 0;
  };

  const stopLine = () => {
    const r = run.current;
    r.ringer?.();
    r.ringer = null;
    r.line?.stop();
    r.line = null;
    r.dial?.();
    r.dial = null;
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
    bedroom.reading = false;
    bedroom.failed = false;
    bedroom.banner = '';
    resetPhone();
    doorState.bedroom = finished ? 1 : 0;
    doorState.front = finished ? 1 : 0;
    gates.bedroom = finished;
    gates.bedroomShut = false;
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
      if (phone.open) return; // the wiring panel has its own keys
      if (e.key === 'e' || e.key === 'E') r.want.push('use');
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
      if (el?.closest('button, .noge-panel, .noge-pause, .noge-lock, .noge-ending, .noge-wiring, .noge-note, .noge-fail')) return;
      if (moved > 9 || !quick) return;
      const rect = gl.domElement.getBoundingClientRect();
      r.tap = { x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: -((e.clientY - rect.top) / rect.height) * 2 + 1 };
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    bedroomHook.act = (a) => r.want.push(a);

    // --- the wiring panel's buttons ---------------------------------------------
    phoneHook.click = (spark) => {
      wireClick();
      if (spark) sparkCrackle(0.1);
    };
    phoneHook.test = () => {
      if (!canTest() || bedroom.phase !== 'wiring') return;
      phone.busy = true;
      phone.version++;
      r.testAt = r.t + 1.1;
      wireClick(0.22);
      creak(0.05);
    };
    phoneHook.stepBack = () => {
      if (bedroom.phase !== 'wiring' || phone.busy || phone.result) return;
      phone.open = false;
      phone.version++;
      player.locked = false;
      player.look = null;
      r.line?.set(0.012);
      go('explore');
    };
    phoneHook.retry = () => {
      if (bedroom.phase !== 'dead' || !bedroom.failed) return;
      bedroom.failed = false;
      resetPhone(true);
      stopLine();
      player.locked = false;
      player.look = null;
      undertone(0.22, 2);
      go('explore');
      r.hintAt = 6;
    };
    if (window.location.hash.includes('probe')) Object.assign(window, { __bedroom: { bedroom, run: r, doorState, roomLight, phone, phoneHook } });
    return () => {
      window.clearTimeout(r.introTimer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      bedroomHook.act = null;
      phoneHook.test = phoneHook.stepBack = phoneHook.retry = phoneHook.click = null;
<<<<<<< HEAD
      stopFlashback();
=======
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
      r.ringer?.();
      r.ringer = null;
      r.line?.stop();
      r.line = null;
      r.dial?.();
      r.dial = null;
      r.ready = false;
      phone.open = false;
      player.eyeDrop = 0;
      player.locked = false;
      player.look = null;
      bedroom.prompt = '';
      bedroom.holding = '';
    };
  }, [gl]);

  /** What is under the crosshair (or a tap)? */
  const pick = (at: { x: number; y: number } | null): Hit | null => {
    ndc.set(at?.x ?? 0, at?.y ?? 0);
    ray.setFromCamera(ndc, camera);
    ray.far = 2.6;
    const list: THREE.Object3D[] = [];
    if (phoneRef.current) list.push(phoneRef.current);
    if (noteRef.current) list.push(noteRef.current);
    const hits = ray.intersectObjects(list, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.hit) o = o.parent;
      if (o) return o.userData.hit as Hit;
    }
    return null;
  };

  const nearPhone = () => Math.hypot(player.x - PHONE.x, player.z - PHONE.z) < 1.7;

  const openPhone = () => {
    const r = run.current;
    if (!phone.started) {
      // her door swings shut behind you: no leaving until the line is made
      phone.started = true;
      doorState.bedroom = 0;
      gates.bedroomShut = true;
      window.setTimeout(() => doorSlam(), 500);
      r.hintAt = 40;
    }
    r.from = { x: player.x, z: player.z };
    player.locked = true;
    player.look = [PHONE.x, TABLE.top + 0.1, PHONE.z];
    creak(0.06);
    if (!r.line) r.line = lineStatic(0.035);
    else r.line.set(0.035);
    go('wiring');
  };

  const use = (target: Hit | null) => {
    const r = run.current;
    const ph = bedroom.phase;
    if (bedroom.reading) {
      bedroom.reading = false;
      player.locked = false;
      creak(0.03);
      return;
    }
    if (ph === 'explore') {
      if (target === 'note') {
        bedroom.reading = true;
        phone.noteRead = true;
        phone.version++;
        player.locked = true;
        creak(0.03);
        return;
      }
      if (target === 'phone') openPhone();
      return;
    }
<<<<<<< HEAD
    if (ph === 'connected' && r.cue >= 3 && !clock.over && (target === 'phone' || nearPhone())) {
      // you answered her: the night's clock stops here
      stopClock();
=======
    if (ph === 'connected' && r.cue >= 3 && (target === 'phone' || nearPhone())) {
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
      go('answer');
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

    // --- interaction input ---------------------------------------------------
    const ph0 = bedroom.phase;
    const canPick = (ph0 === 'explore' || ph0 === 'connected') && !bedroom.reading && inRoom;
    r.hover = canPick ? pick(null) : null;
    if (canPick && !r.hover) {
      // close to the telephone (or the note) and roughly facing it is enough
      const facing = (x: number, z: number, reach: number) => {
        const dx = x - player.x;
        const dz = z - player.z;
        const l = Math.hypot(dx, dz) || 1;
        return l < reach && (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / l > 0.82;
      };
      if (facing(PHONE.x, PHONE.z, 1.7)) r.hover = 'phone';
      else if (ph0 === 'explore' && facing(NOTE.x, NOTE.z, 1.4)) r.hover = 'note';
    }
    if (r.tap) {
      const tapped = canPick ? pick(r.tap) : null;
      r.tap = null;
      if (tapped) r.hover = tapped;
      if (tapped || bedroom.reading) r.want.push('use');
    }
    while (r.want.length) {
      const a = r.want.shift();
      if (a === 'use') use(r.hover);
    }

    // --- story ---------------------------------------------------------------
    const girl = girlRef.current;
    switch (bedroom.phase) {
      case 'locked':
        break;
      case 'calling': {
        // the candles light one after another, down to her door; her telephone rings behind it
        roomLight.trail = Math.min(1, roomLight.trail + dt * 0.25);
        if (!r.ringer) r.ringer = startRinger(PHONE_AT, 6);
        if (nearDoor && r.cue === 0) {
          r.cue = 1;
          r.cueAt = t;
          playVoice('b_here', { close: true });
          preloadVoices(['c_tried', 'c_h_note', 'c_h_look', 'c_either', 'c_hello', 'c_broken', 'c_finally']);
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
        if (inRoom) go('arrive');
        break;
      case 'arrive': {
        // the telephone rings once more… crackles… and dies. She is there for a moment.
        if (r.cue === 0 && t > 2.4) {
          r.cue = 1;
          r.ringer?.();
          r.ringer = null;
          staticBurst(1.6, 0.2);
          undertone(0.18, 3);
        }
        if (r.cue === 1 && t > 4.2) {
          r.cue = 2;
          playVoice('c_tried', { from: GIRL_HEAD });
          r.cueAt = t + (LINES.c_tried?.dur ?? 3.4);
          whisper();
        }
        if (girl) {
          const a = r.cue >= 2 ? smooth((t - 4.0) / 0.8) * (1 - smooth((t - r.cueAt - 0.4) / 1.2)) : 0;
          girl.visible = a > 0.01;
          girl.position.set(GIRL.x, 0, GIRL.z);
          girl.rotation.y = Math.atan2(player.x - GIRL.x, player.z - GIRL.z);
          setDollLook(girl, 'ghost', a * (Math.random() < 0.06 ? 0.4 : 1));
        }
        if (r.cue === 2 && t > r.cueAt + 1.8) {
          go('explore');
          say('E — Inspect Telephone');
        }
        break;
      }
      case 'explore': {
        // the lamps sputter
        if (r.t > r.flickerAt) {
          r.flickerAt = r.t + 0.08 + Math.random() * (Math.random() < 0.1 ? 0.6 : 0.25);
          r.flick = Math.random() < 0.08 ? 0.6 + Math.random() * 0.2 : 0.92 + Math.random() * 0.12;
        }
        roomLight.bedroom += (r.flick - roomLight.bedroom) * Math.min(1, dt * (roomLight.bedroom < 0.5 ? 1.2 : 12));
        player.eyeDrop = Math.max(0, player.eyeDrop - dt * 0.8);
        // her hints once you have opened the telephone
        if (phone.started && inRoom && !bedroom.reading && r.hintAt > 0 && t > r.hintAt) {
          r.hintAt = t + 34;
          playVoice(phone.noteRead ? 'c_h_look' : 'c_h_note', { from: GIRL_HEAD, gain: 0.9 });
        }
        break;
      }
      case 'wiring': {
        // kneel at the table and open the back of the telephone
        const k = smooth(t / 1.0);
        player.x = THREE.MathUtils.lerp(r.from.x, VIEW.x, k);
        player.z = THREE.MathUtils.lerp(r.from.z, VIEW.z, k);
        player.eyeDrop = 0.42 * k;
        if (r.cue === 0 && t > 1.0) {
          r.cue = 1;
          phone.open = true;
          phone.version++;
          sparkCrackle(0.08);
        }
        // a test in progress
        if (r.testAt > 0 && r.t > r.testAt) {
          r.testAt = -1;
          const wrong = wrongWires();
          if (!wrong.length) {
            phone.result = 'ok';
            phone.busy = true;
            phone.version++;
            go('connected');
            break;
          }
          phone.attemptsLeft--;
          phone.lastFailed = arrangement();
          phone.wrong = wrong;
          phone.wrongUntil = performance.now() + 1700;
          phone.version++;
          failBuzz(0.6, 0.15);
          sparkCrackle(0.18);
          r.line?.set(0.16);
          window.setTimeout(() => r.line?.set(0.035), 900);
          r.flick = 0.35;
          roomLight.bedroom = 0.35;
          if (phone.attemptsLeft <= 0) {
            phone.result = 'dead';
            go('dead');
            break;
          }
          r.unbusyAt = r.t + 1.7;
          if (phone.attemptsLeft === 1) whisper();
        }
        if (r.unbusyAt > 0 && r.t > r.unbusyAt) {
          r.unbusyAt = -1;
          phone.busy = false;
          phone.version++;
        }
        roomLight.bedroom += (1 - roomLight.bedroom) * Math.min(1, dt * 3);
        break;
      }
      case 'dead': {
        // the third wrong wiring: a loud buzz, the lights die, her door locks
        if (r.cue === 0) {
          r.cue = 1;
          stopVoices();
          failBuzz(2.2, 0.36);
          staticBurst(1.8, 0.32);
          r.line?.set(0.2);
        }
        const flick = t < 1.3 ? (Math.random() < 0.5 ? 0.15 : 0.9) * (1 - t / 1.3) : 0;
        roomLight.bedroom = flick;
        if (t > 0.5 && phone.open) {
          phone.open = false;
          phone.version++;
          player.look = null;
        }
        if (r.cue === 1 && t > 1.4) {
          r.cue = 2;
          r.line?.stop();
          r.line = null;
          undertone(0.5, 1);
        }
        if (r.cue === 2 && t > 1.9) {
          r.cue = 3;
          lockClunk();
          doorState.bedroom = 0;
          gates.bedroomShut = true;
        }
        if (r.cue === 3 && t > 2.8) {
          r.cue = 4;
          playVoice('c_either', { close: true, gain: 1.2 });
        }
        if (r.cue === 4 && t > 5.6) {
          r.cue = 5;
          bedroom.failed = true;
        }
        break;
      }
      case 'connected': {
        // the line is made: a clunk, the lamp, the static melts into a dial tone… then it rings
        if (r.cue === 0) {
          r.cue = 1;
          connectClunk();
          r.line?.set(0);
        }
        roomLight.bedroom += (1.05 - roomLight.bedroom) * Math.min(1, dt * 2);
        if (r.cue === 1 && t > 1.0) {
          r.cue = 2;
          r.line?.stop();
          r.line = null;
          r.dial = dialTone();
        }
        if (r.cue === 2 && t > 4.2) {
          r.cue = 3;
          r.dial?.();
          r.dial = null;
          phone.open = false;
          phone.version++;
          player.locked = false;
          player.look = null;
          r.ringer = startRinger(PHONE_AT, 2.6, true);
          undertone(0, 2);
        }
        if (r.cue >= 3) player.eyeDrop = Math.max(0, player.eyeDrop - dt * 0.8);
        break;
      }
      case 'answer': {
        // you lift the receiver: her voice on the line — then she is there beside it
        if (r.cue === 0) {
          r.cue = 1;
          r.ringer?.();
          r.ringer = null;
          receiverLift();
          player.locked = true;
          player.look = [PHONE.x, TABLE.top + 0.25, PHONE.z];
          r.from = { x: player.x, z: player.z };
          const total = sayLines(['c_hello', 'c_broken'], { phone: true, gain: 1.35, gap: [1.7, 1.6], delay: 0.9 });
          r.cueAt = total;
        }
        const appear = smooth((t - 3.2) / 2.6);
        if (girl) {
          girl.visible = appear > 0.01;
          girl.position.set(GIRL.x, 0, GIRL.z);
          girl.rotation.y = Math.atan2(player.x - GIRL.x, player.z - GIRL.z);
<<<<<<< HEAD
          setDollLook(girl, 'peaceful', appear);
=======
          setDollLook(girl, 'peaceful', appear, dollFaceTex ?? null);
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
          const head = girl.getObjectByName('dollHead');
          if (head) head.rotation.z = 0.12 * appear; // a gentle tilt of the head
        }
        // the camera drifts towards her; cold light turns warm
        if (t > 3.0) {
          player.look = GIRL_HEAD;
          const k = smooth((t - 3.0) / 5);
          player.x = THREE.MathUtils.lerp(r.from.x, r.from.x + (GIRL.x - r.from.x) * 0.22, k);
          player.z = THREE.MathUtils.lerp(r.from.z, r.from.z + (GIRL.z - r.from.z) * 0.22, k);
          player.eyeDrop = Math.max(0, player.eyeDrop - dt * 0.3);
        }
        roomLight.bedroom += (1.25 - roomLight.bedroom) * Math.min(1, dt * 0.5);
        if (warmRef.current) warmRef.current.intensity = smooth((t - 2) / 6) * 6;
<<<<<<< HEAD
        // she asks if you want to know; then her memories play (the flashback cards)
        if (r.cue === 1 && t > r.cueAt) {
          r.cue = 2;
          playVoice('f_show', { from: GIRL_HEAD, gain: 1.1 });
          r.cueAt2 = t + (LINES.f_show?.dur ?? 2.6) + 1.2;
        }
        if (r.cue === 2 && t > r.cueAt2) {
          r.cue = 3;
          r.fbDone = false;
          playFlashback(() => {
            r.fbDone = true;
          });
        }
        // back in her room: the warm light, and the words she waited years to say
        if (r.cue === 3 && r.fbDone) {
          r.cue = 4;
          fx.flash = 0.6;
          const total = sayLines(['f_9a', 'f_9b', 'c_finally', 'f_thanks'], { from: GIRL_HEAD, gain: 1.15, gap: [1.0, 1.6, 1.4, 0.4], delay: 1.2 });
          r.cueAt2 = t + total + 1.2;
        }
        if (r.cue === 4 && t > r.cueAt2) go('release');
        break;
      }
      case 'release': {
        // she smiles, and goes: motes of light, the warm room, the front door opening
        if (r.cue === 0) {
          r.cue = 1;
          releaseSting();
          window.setTimeout(() => resolveChord(), 900);
        }
=======
        if (r.cue === 1 && t > r.cueAt) {
          r.cue = 2;
          playVoice('c_finally', { from: GIRL_HEAD, gain: 1.1 });
          r.cueAt2 = t + (LINES.c_finally?.dur ?? 2.3) + 1.6;
        }
        if (r.cue === 2 && t > r.cueAt2) go('release');
        break;
      }
      case 'release': {
        // she smiles, and goes: motes of light, the warm room, the front door opening
        if (r.cue === 0) {
          r.cue = 1;
          releaseSting();
          window.setTimeout(() => resolveChord(), 900);
        }
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
        const fade = 1 - smooth((t - 1.8) / 4);
        if (girl) {
          girl.visible = fade > 0.01;
          girl.position.set(GIRL.x, t > 1.8 ? (t - 1.8) * 0.08 : 0, GIRL.z);
<<<<<<< HEAD
          setDollLook(girl, 'peaceful', fade);
=======
          setDollLook(girl, 'peaceful', fade, dollFaceTex ?? null);
>>>>>>> 53575ef92b28cbf0d77095d9d6cf458ed41ac6d0
        }
        if (sparksRef.current) {
          sparksRef.current.position.set(GIRL.x, (t > 1.8 ? (t - 1.8) * 0.12 : 0), GIRL.z);
          sparksRef.current.rotation.y += dt * 0.4;
        }
        sparkMat.opacity = t > 1.4 ? Math.max(0, 0.9 * smooth((t - 1.4) / 1) - Math.max(0, t - 6) * 0.3) : 0;
        roomLight.bedroom += (1.35 - roomLight.bedroom) * Math.min(1, dt * 0.6);
        if (warmRef.current) warmRef.current.intensity = 6 + smooth(t / 4) * 2;
        bedroom.banner = t > 3.2 && t < 9.6 ? 'SHE WAS FINALLY HEARD.' : '';
        if (t > 10) {
          bedroom.banner = '';
          go('free');
          roomLight.trail = 0;
          doorState.front = 1;
          doorState.bedroom = 1;
          gates.bedroomShut = false;
          gates.bedroom = true;
          longCreak();
          saveStoryDone();
          player.locked = false;
          player.look = null;
          say('The front door stands open.');
        }
        break;
      }
      case 'free': {
        player.eyeDrop = Math.max(0, player.eyeDrop - dt * 0.6);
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
    const ph = bedroom.phase;
    if (girl && ph !== 'arrive' && ph !== 'answer' && ph !== 'release') girl.visible = false;

    // --- the telephone: its lamp, the receiver lifted ----------------------------
    const lit = ph === 'connected' || ph === 'answer' || ph === 'release' || ph === 'free';
    lampMat.emissiveIntensity += ((lit ? 2.2 : 0) - lampMat.emissiveIntensity) * Math.min(1, dt * 4);
    if (phoneLightRef.current) phoneLightRef.current.intensity = lampMat.emissiveIntensity * 0.6;
    if (receiverRef.current) {
      const up = ph === 'answer' || ph === 'release' ? smooth(t / 0.5) : 0;
      receiverRef.current.position.y = 0.17 + up * 0.16;
      receiverRef.current.rotation.z = up * 0.5;
      // it shivers on its cradle when it rings
      receiverRef.current.position.x = ph === 'connected' && r.cue >= 3 ? Math.sin(r.t * 60) * 0.003 : 0;
    }

    // --- what to do now: the checklist and sparkles --------------------------------
    let title = '';
    let goals: Array<{ text: string; done: boolean }> = [];
    if (ph === 'explore' && !phone.started) {
      title = 'Her telephone';
      goals = [{ text: 'Inspect the telephone on her little table by the window (E)', done: false }];
    } else if (ph === 'explore') {
      const n = phone.attemptsLeft;
      title = 'RESTORE THE CONNECTION';
      goals = [
        { text: 'Look around her room for anything about the wiring', done: phone.noteRead },
        { text: `Return to the telephone (E): ${n === 1 ? 'one attempt' : n === 2 ? 'two attempts' : 'three attempts'} left`, done: false },
      ];
    } else if (ph === 'connected' && r.cue >= 3) {
      title = 'The telephone is ringing';
      goals = [{ text: 'Answer the telephone (E)', done: false }];
    } else if (ph === 'free') {
      title = 'She is free';
      goals = [{ text: 'Walk out through the open front door in the hall', done: false }];
    }
    bedroom.goalTitle = title;
    bedroom.goals = goals;
    const spots: Array<[number, number, number, boolean]> = [
      [PHONE.x, TABLE.top + 0.42, PHONE.z, (ph === 'explore' && !bedroom.reading) || (ph === 'connected' && r.cue >= 3)],
      [NOTE.x, NOTE.y + 0.25, NOTE.z, ph === 'explore' && phone.started && !phone.noteRead],
    ];
    spots.forEach(([x, y, z, on], i) => {
      const sp = glintRefs.current[i];
      const m = glintMats[i]!;
      if (sp) sp.position.set(x, y, z);
      m.opacity = on ? 0.55 + Math.sin(r.t * 3 + i * 1.3) * 0.3 : Math.max(0, m.opacity - dt * 2);
    });

    // --- prompt for the HUD ---------------------------------------------------
    let prompt = '';
    if (bedroom.reading) prompt = 'E / click — put the note down';
    else if (ph === 'explore' && r.hover === 'phone') prompt = phone.started ? 'E — Open the telephone' : 'E — Inspect Telephone';
    else if (ph === 'explore' && r.hover === 'note') prompt = 'E — Read the note';
    else if (ph === 'connected' && r.cue >= 3 && (r.hover === 'phone' || nearPhone())) prompt = 'E — Answer Telephone';
    bedroom.prompt = prompt;
    bedroom.holding = bedroom.reading || (prompt && !phone.open) ? 'hover' : '';

    // --- lights ---------------------------------------------------------------
    if (fillRef.current) fillRef.current.intensity = inRoom || ph === 'explore' ? 9 * Math.min(1.2, roomLight.bedroom) : 0;
    if (moonRef.current) {
      const want = ph === 'dead' ? 0.8 : ph === 'answer' || ph === 'release' ? 1.4 : ph === 'free' ? 4 : 3;
      moonRef.current.intensity += (want - moonRef.current.intensity) * Math.min(1, dt * 1.5);
    }
    if (warmRef.current && ph !== 'answer' && ph !== 'release' && ph !== 'free') warmRef.current.intensity = Math.max(0, warmRef.current.intensity - dt * 4);

    // --- the guiding candles, the cold light at her door -----------------------
    if (trailRef.current) {
      const n = Math.floor(roomLight.trail * TRAIL.length * 1.05);
      trailRef.current.children.forEach((c, i) => {
        c.visible = i < n && (ph === 'calling' || ph === 'open');
      });
    }
    if (ph !== 'calling' && ph !== 'open' && roomLight.trail > 0) roomLight.trail = Math.max(0, roomLight.trail - dt * 0.5);
    if (doorGlowRef.current) doorGlowRef.current.intensity = ph === 'calling' ? 2.4 + Math.sin(r.t * 2.1) * 0.8 : 0;
    glowMat.opacity = ph === 'calling' ? 0.55 + Math.sin(r.t * 2.1) * 0.25 : 0;
    if (ph !== 'release') sparkMat.opacity = 0;
  });

  return (
    <group>
      <Room paper={paper} />
      {/* her little chair, still turned to face the door */}
      <group position={[CHAIR_T.x, 0, CHAIR_T.z]} rotation={[0, TO_DOOR, 0]}>
        <ChairGeo />
      </group>
      {/* her photograph, propped on the table */}
      <group position={[TABLE.x - 0.12, TABLE.top, TABLE.z + 0.16]} rotation={[0, Math.PI / 2 - 0.35, 0]}>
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
      {/* the telephone */}
      <group ref={phoneRef} position={[PHONE.x, TABLE.top, PHONE.z]} rotation={[0, PHONE.yaw, 0]} userData={{ hit: 'phone' }}>
        <PhoneBase intact />
        <group ref={receiverRef} position={[0, 0.17, -0.02]}>
          <Receiver />
        </group>
        {/* the line lamp */}
        <mesh position={[0.08, 0.085, 0.131]} material={lampMat}>
          <sphereGeometry args={[0.012, 10, 8]} />
        </mesh>
        {/* the wires hanging out of the open back */}
        {(['#b3261e', '#2f7a3a', '#c9a227', '#2a55a8'] as const).map((c, i) => (
          <mesh key={c} position={[-0.06 + i * 0.04, 0.03, -0.16]} rotation={[0.9 + i * 0.12, 0, 0.2 - i * 0.12]}>
            <cylinderGeometry args={[0.005, 0.005, 0.12, 6]} />
            <meshStandardMaterial color={c} roughness={0.6} />
          </mesh>
        ))}
        {/* its back panel, unscrewed, lying beside it */}
        <mesh position={[0.17, 0.006, -0.06]} rotation={[-Math.PI / 2, 0, 0.3]} material={M.chestLid()}>
          <boxGeometry args={[0.18, 0.2, 0.01]} />
        </mesh>
        {/* a bigger invisible target so it is easy to aim at */}
        <mesh position={[0, 0.12, 0]} visible={false}>
          <boxGeometry args={[0.45, 0.35, 0.45]} />
        </mesh>
      </group>
      <pointLight ref={phoneLightRef} position={[PHONE.x + 0.25, TABLE.top + 0.2, PHONE.z]} color="#ffcf7a" distance={1.8} decay={1.6} intensity={0} />
      {/* the repairman's note on the nightstand */}
      <group ref={noteRef} position={[NOTE.x, NOTE.y, NOTE.z]} rotation={[0, 0.35, 0]} userData={{ hit: 'note' }}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} material={noteMat}>
          <planeGeometry args={[0.16, 0.12]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} visible={false}>
          <boxGeometry args={[0.3, 0.16, 0.28]} />
        </mesh>
      </group>
      {/* her */}
      <group ref={girlRef} visible={false}>
        <NurseryDoll />
      </group>
      <points ref={sparksRef} geometry={sparkGeo} material={sparkMat} />
      {glintMats.map((m, i) => (
        <sprite
          key={i}
          ref={(el) => {
            glintRefs.current[i] = el;
          }}
          material={m}
          scale={[0.45, 0.45, 1]}
        />
      ))}
      {/* light: a soft overhead fill, the warmth at the end, the moon through the window */}
      <pointLight ref={fillRef} position={[-13.6, 3.7, -8.6]} color="#ffd2a0" distance={13} decay={1.1} intensity={0} />
      <pointLight ref={warmRef} position={[-14.2, 2.6, -10.2]} color="#ffbe7a" distance={9} decay={1.4} intensity={0} />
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
