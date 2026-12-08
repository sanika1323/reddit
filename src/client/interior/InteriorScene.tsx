import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import {
  Bloom,
  BrightnessContrast,
  ChromaticAberration,
  EffectComposer,
  HueSaturation,
  Noise,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { Hall } from './rooms/Hall';
import { Corridor } from './rooms/Corridor';
import { Parlor } from './rooms/Parlor';
import { Nursery } from './Nursery';
import { Memory } from './Memory';
import { Maze } from './rooms/Maze';
import { Bedroom } from './rooms/Bedroom';
import { regenerateMaze } from './maze';
import { refreshToySequence } from './memoryState';
import { GirlScare } from './props/GirlScare';
import { game } from './nurseryState';
import { Player } from './Player';
import { Heroine } from './Heroine';
import { Haunter } from './Haunter';
import { player } from './playerState';
import { LightPool } from './props/Lights';
import { ihaunt } from './haunt';
import { H, HALL, PARLOR, type Zone } from './layout';

type Mood = { fog: string; density: number; sky: string; ground: string; hemi: number };

const MOODS: Record<Zone, Mood> = {
  hall: { fog: '#1c262e', density: 0.024, sky: '#93abbd', ground: '#2a1e14', hemi: 2.05 },
  gallery: { fog: '#1a242c', density: 0.026, sky: '#8aa2b4', ground: '#241a12', hemi: 1.5 },
  corridor: { fog: '#140d09', density: 0.022, sky: '#7a5a3e', ground: '#120b07', hemi: 0.75 },
  parlor: { fog: '#140c08', density: 0.026, sky: '#7d5a3c', ground: '#160d08', hemi: 0.72 },
  maze: { fog: '#0b0d0e', density: 0.05, sky: '#5e6c76', ground: '#100c0a', hemi: 0.8 },
  bedroom: { fog: '#1a130d', density: 0.014, sky: '#a08a6a', ground: '#2a1e14', hemi: 1.9 },
};

/** Fog colour/density and ambient tint ease between rooms as you walk. */
const Atmosphere = () => {
  const { scene } = useThree();
  const fog = useMemo(() => new THREE.FogExp2(MOODS.hall.fog, MOODS.hall.density), []);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const tmp = useMemo(
    () => ({ c: new THREE.Color(), s: new THREE.Color(), g: new THREE.Color(), tg: new THREE.Color('#06200c'), tr: new THREE.Color('#2a0303'), t: new THREE.Color(), hg: new THREE.Color('#2f8a4c'), hr: new THREE.Color('#a01818'), h: new THREE.Color() }),
    []
  );
  useEffect(() => {
    scene.fog = fog;
    scene.background = fog.color;
    return () => {
      scene.fog = null;
    };
  }, [scene, fog]);
  useFrame((_, dt) => {
    const m = MOODS[player.zone];
    const k = Math.min(1, dt * 1.5);
    // the doll's game floods the passage with green / red
    const g = player.zone === 'corridor' ? Math.min(1, game.light) : 0;
    tmp.t.copy(tmp.tg).lerp(tmp.tr, Math.min(1, Math.max(0, game.red)));
    tmp.c.set(m.fog).lerp(tmp.t, g * 0.9);
    fog.color.lerp(tmp.c, g > 0 ? Math.min(1, dt * 6) : k);
    fog.density += (m.density - fog.density) * k;
    if (hemi.current) {
      tmp.h.copy(tmp.hg).lerp(tmp.hr, Math.min(1, Math.max(0, game.red)));
      tmp.s.set(m.sky).lerp(tmp.h, g * 0.85);
      hemi.current.color.lerp(tmp.s, g > 0 ? Math.min(1, dt * 6) : k);
      hemi.current.groundColor.lerp(tmp.g.set(m.ground), k);
      hemi.current.intensity += (m.hemi * (0.6 + ihaunt.power * 0.4) + ihaunt.lightning * 2 - hemi.current.intensity) * Math.min(1, dt * 6);
    }
  });
  return <hemisphereLight ref={hemi} args={[MOODS.hall.sky, MOODS.hall.ground, MOODS.hall.hemi]} />;
};

/** Cold moonlight through the two big windows (fixed spot lights). */
const Moonlight = () => {
  const hall = useRef<THREE.SpotLight>(null);
  const parlor = useRef<THREE.SpotLight>(null);
  const { scene } = useThree();
  useEffect(() => {
    const ht = new THREE.Object3D();
    ht.position.set(4.4, 0, -5.6);
    const pt = new THREE.Object3D();
    pt.position.set(1.6, H, -35.2);
    scene.add(ht, pt);
    if (hall.current) hall.current.target = ht;
    if (parlor.current) parlor.current.target = pt;
    return () => {
      scene.remove(ht, pt);
    };
  }, [scene]);
  useFrame(() => {
    if (hall.current) hall.current.intensity = 70 + ihaunt.lightning * 400;
    if (parlor.current) parlor.current.intensity = 45 + ihaunt.lightning * 300;
  });
  return (
    <>
      <spotLight ref={hall} position={[HALL.x1 + 2.5, 8.6, -5.1]} color="#7f9de0" angle={0.42} penumbra={0.75} decay={1.2} distance={30} />
      <spotLight ref={parlor} position={[PARLOR.x1 + 2.5, H + 3.0, -34.8]} color="#aab8e0" angle={0.45} penumbra={0.8} decay={1.2} distance={20} />
    </>
  );
};

/** Only draw rooms you could plausibly see. */
const Culling = (props: { hall: RefObject<THREE.Group | null>; parlor: RefObject<THREE.Group | null>; maze: RefObject<THREE.Group | null> }) => {
  useFrame(() => {
    if (props.hall.current) props.hall.current.visible = player.z > -23;
    if (props.parlor.current) props.parlor.current.visible = player.z < -19;
    if (props.maze.current) props.maze.current.visible = player.z < -26 && player.y > 2.2;
  });
  return null;
};

const Fov = () => {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    // keep roughly 95° horizontal on phones, 68° vertical on desktop
    cam.fov = aspect < 1 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(47)) / aspect)) * 0.82 : 66;
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
};

/** Paranormal events inside the house. */
const Director = (props: { onEvent: (e: 'lightning' | 'flicker' | 'footsteps' | 'whisper') => void }) => {
  useEffect(() => {
    let alive = true;
    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(() => alive && fn(), ms));
    const strike = () => {
      props.onEvent('lightning');
      ihaunt.sway = 1;
      const seq = [1, 0.2, 0.85, 0.35, 0];
      seq.forEach((v, i) => later(i * 80 + (i > 1 ? 120 : 0), () => (ihaunt.lightning = v)));
      later(1500, () => (ihaunt.lightning = 0));
      later(5000, () => (ihaunt.sway = 0));
      later(22000 + Math.random() * 18000, strike);
    };
    const flicker = () => {
      props.onEvent('flicker');
      const seq = [0.25, 1, 0.1, 0.8, 0.05, 0.05, 1];
      seq.forEach((v, i) => later(i * 110, () => (ihaunt.power = v)));
      later(seq.length * 110 + 50, () => (ihaunt.power = 1));
      later(30000 + Math.random() * 25000, flicker);
    };
    const ambient = () => {
      props.onEvent(player.zone === 'hall' ? 'footsteps' : 'whisper');
      later(18000 + Math.random() * 20000, ambient);
    };
    later(9000, strike);
    later(26000, flicker);
    later(15000, ambient);
    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
      ihaunt.lightning = 0;
      ihaunt.power = 1;
      ihaunt.sway = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
};

export type InteriorSceneProps = {
  lowQuality: boolean;
  paused: boolean;
  onStep: (onStairs: boolean) => void;
  onZone: (z: Zone) => void;
  onEvent: (e: 'lightning' | 'flicker' | 'footsteps' | 'whisper') => void;
  onReady: () => void;
};

export const InteriorScene = (props: InteriorSceneProps) => {
  const low = props.lowQuality;
  ihaunt.lowFx = low;
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, low ? 1.2 : 1.6));
  const hallRef = useRef<THREE.Group>(null);
  // a new game gets new letters, a new maze and a new toy sequence
  useState(() => {
    regenerateMaze();
    refreshToySequence();
    return 0;
  });
  const parlorRef = useRef<THREE.Group>(null);
  const mazeRef = useRef<THREE.Group>(null);
  return (
    <Canvas
      frameloop={props.paused ? 'never' : 'always'}
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 66, near: 0.05, far: 80, position: [0, 1.6, -1.5] }}
      onCreated={({ scene, gl }) => {
        // dev probe: #probe exposes renderer stats for performance checks
        if (window.location.hash.includes('probe')) Object.assign(window, { __noge: { scene, gl } });
        props.onReady();
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.7, d - 0.2))} />
      <Fov />
      <Atmosphere />
      <Moonlight />
      <LightPool count={low ? 5 : 8} />
      <Suspense fallback={null}>
        <group ref={hallRef}>
          <Hall />
          <Bedroom />
        </group>
        <Corridor />
        <Nursery />
        <Memory />
        <group ref={mazeRef}>
          <Maze />
        </group>
        <GirlScare />
        <group ref={parlorRef}>
          <Parlor reflect={!low} />
        </group>
      </Suspense>
      <Culling hall={hallRef} parlor={parlorRef} maze={mazeRef} />
      <Player onStep={props.onStep} onZone={props.onZone} />
      <Heroine />
      {props.paused ? null : <Haunter />}
      {props.paused ? null : <Director onEvent={props.onEvent} />}
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={1.25} luminanceThreshold={0.62} luminanceSmoothing={0.22} radius={0.72} />
        {low ? null : <ChromaticAberration offset={new THREE.Vector2(0.0006, 0.0004)} radialModulation modulationOffset={0.4} />}
        <HueSaturation saturation={-0.28} hue={0} />
        <BrightnessContrast brightness={0.02} contrast={0.12} />
        <Vignette offset={0.15} darkness={0.95} eskil={false} />
        <Noise opacity={0.08} blendFunction={BlendFunction.OVERLAY} premultiply={false} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
};
