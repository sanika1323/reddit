import { Suspense, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { Mansion } from './Mansion';
import { Gate } from './Gate';
import { Teddy } from './Teddy';
import { Trees } from './Trees';
import { Sky } from './Sky';
import { FOG_COLOR } from './constants';
import { Ground } from './Ground';
import { Mist } from './Mist';
import { haunt } from './haunt';

const LOOK = new THREE.Vector3(0, 10.2, -30);

/** Frames the estate for landscape (title on the right) or portrait (title on top). */
const CameraRig = (props: { introStart: number }) => {
  const { camera, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const look = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const aspect = size.width / size.height;
    if (aspect >= 1) {
      cam.fov = 52;
      // shift the picture left so the mansion sits beside the title block
      cam.setViewOffset(size.width, size.height, size.width * 0.1, 0, size.width, size.height);
    } else {
      // portrait: keep ~44° horizontal coverage
      const hfov = THREE.MathUtils.degToRad(46);
      cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / aspect));
      cam.clearViewOffset();
    }
    cam.updateProjectionMatrix();
  }, [size.width, size.height, cam]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const portrait = size.width < size.height;
    // slow creeping dolly in from the road, then a breathing hold
    const intro = THREE.MathUtils.clamp((t - props.introStart) / 9, 0, 1);
    const ease = 1 - Math.pow(1 - intro, 3);
    const baseZ = (portrait ? 22 : 17) - ease * 2.5 - Math.sin(t * 0.07) * 0.25;
    const baseY = portrait ? 3.4 : 2.6;
    // The camera never follows the pointer: the gate stays planted in frame.
    cam.position.set(Math.sin(t * 0.13) * 0.08, baseY, baseZ);
    look.copy(LOOK);
    look.y += portrait ? 1.2 : 0;
    cam.lookAt(look);
  });
  return null;
};

/** Schedules the paranormal events that make the estate feel occupied. */
const Director = () => {
  useEffect(() => {
    let alive = true;
    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(() => alive && fn(), ms));
    };
    const strike = () => {
      haunt.emit('lightning');
      const seq = [0.9, 0.15, 1.0, 0.4, 0.0];
      seq.forEach((v, i) => later(i * 70 + (i > 1 ? 90 : 0), () => (haunt.lightning = v)));
      later(1400, () => (haunt.lightning = 0));
      later(9000 + Math.random() * 11000, strike);
    };
    const figure = () => {
      haunt.emit('figure');
      const start = performance.now();
      const step = () => {
        if (!alive) return;
        const e = (performance.now() - start) / 1000;
        haunt.figure = e < 0.8 ? e / 0.8 : e < 3.0 ? 1 : Math.max(0, 1 - (e - 3.0) / 0.35);
        if (e < 3.4) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      later(17000 + Math.random() * 14000, figure);
    };
    const lamp = () => {
      haunt.lampDying = 0.6;
      later(1600, () => (haunt.lampDying = 0));
      later(14000 + Math.random() * 12000, lamp);
    };
    later(2600, strike);
    later(11000, figure);
    later(7000, lamp);
    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);
  return null;
};

export const EstateScene = (props: {
  onReady?: () => void;
  introStart?: number;
  lowQuality: boolean;
  paused?: boolean;
}) => {
  const low = props.lowQuality;
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, low ? 1.25 : 1.75));
  return (
    <Canvas
      frameloop={props.paused ? 'never' : 'always'}
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ position: [0, 2.6, 17], fov: 52, near: 0.1, far: 600 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        props.onReady?.();
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} />
      <color attach="background" args={[FOG_COLOR]} />
      <fogExp2 attach="fog" args={[FOG_COLOR, 0.0105]} />
      <Suspense fallback={null}>
        <Sky />
        <Mansion position={[0, 0, -34]} />
        <Gate />
        <Teddy position={[-3.9, 0, 5.2]} rotY={0.35} />
        <Trees />
        <Ground lowQuality={low} />
        <Mist />
      </Suspense>
      <CameraRig introStart={props.introStart ?? 0} />
      {props.paused ? null : <Director />}
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={1.4} luminanceThreshold={0.55} luminanceSmoothing={0.25} radius={0.78} />
        {low ? null : <ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0005)} radialModulation modulationOffset={0.35} />}
        <Vignette offset={0.22} darkness={0.82} eskil={false} />
        <Noise opacity={0.07} blendFunction={BlendFunction.OVERLAY} premultiply={false} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
};
