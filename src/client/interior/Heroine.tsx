import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { player } from './playerState';
import { clock } from './run';

// The player: a young woman in a yellow raincoat, dark jeans and boots, with a
// short dark bob, carrying a flashlight. Seen from behind by the third-person
// camera. Built from simple shapes and animated procedurally: walk and run
// cycles, arm swing, breathing, kneeling at the telephone, flinching at a
// scare and struggling when the house takes her.

const WALK_STRIDE = 1.45; // metres per full gait cycle (walking)
const RUN_STRIDE = 2.1;

const mat = (color: string, roughness = 0.8, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

const smoothstep = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

export const Heroine = () => {
  const { scene } = useThree();
  const M = useMemo(
    () => ({
      coat: mat('#8e8632', 0.62),
      coatDark: mat('#6c6526', 0.75),
      hood: mat('#7a7a78', 0.95),
      jeans: mat('#171b24', 0.85),
      boot: mat('#0f0d0d', 0.35),
      skin: mat('#d8b39c', 0.6),
      hair: mat('#24171f', 0.45),
      torch: mat('#2a2a2c', 0.35, { metalness: 0.6 }),
      lens: new THREE.MeshBasicMaterial({ color: '#fff4d6' }),
    }),
    []
  );
  const G = useMemo(
    () => ({
      limbUpper: new THREE.CapsuleGeometry(0.06, 0.3, 4, 10),
      bootShaft: new THREE.CapsuleGeometry(0.056, 0.24, 4, 10),
      heel: new THREE.BoxGeometry(0.05, 0.07, 0.05),
      limbLower: new THREE.CapsuleGeometry(0.05, 0.32, 4, 10),
      arm: new THREE.CapsuleGeometry(0.05, 0.2, 4, 10),
      fore: new THREE.CapsuleGeometry(0.045, 0.19, 4, 10),
      torso: new THREE.CylinderGeometry(0.16, 0.15, 0.5, 18),
      skirt: new THREE.CylinderGeometry(0.155, 0.175, 0.2, 18, 1, true),
      shoulders: new THREE.SphereGeometry(0.19, 18, 12),
      head: new THREE.SphereGeometry(0.095, 20, 16),
      hair: new THREE.SphereGeometry(0.108, 24, 18, 0, Math.PI * 2, 0, 2.05),
      neck: new THREE.CylinderGeometry(0.04, 0.045, 0.08, 10),
      hand: new THREE.SphereGeometry(0.045, 10, 8),
      boot: new THREE.BoxGeometry(0.085, 0.07, 0.22),
      torch: new THREE.CylinderGeometry(0.022, 0.028, 0.2, 10),
      lens: new THREE.CircleGeometry(0.026, 12),
    }),
    []
  );

  // joints
  const root = useRef<THREE.Group>(null);
  const hips = useRef<THREE.Group>(null);
  const spine = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const thighL = useRef<THREE.Group>(null);
  const thighR = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);
  const shoulderL = useRef<THREE.Group>(null);
  const shoulderR = useRef<THREE.Group>(null);
  const elbowL = useRef<THREE.Group>(null);
  const elbowR = useRef<THREE.Group>(null);
  const beam = useRef<THREE.SpotLight>(null);
  const beamAt = useMemo(() => new THREE.Object3D(), []);
  const anim = useRef({ phase: 0, speed: 0, yaw: player.yaw, lastX: player.x, lastZ: player.z, lastY: player.y, t: 0, flinch: 0 });

  useEffect(() => {
    scene.add(beamAt);
    if (beam.current) beam.current.target = beamAt;
    return () => {
      scene.remove(beamAt);
    };
  }, [scene, beamAt]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const a = anim.current;
    a.t += dt;
    const g = root.current;
    if (!g) return;

    // how fast she is really moving (from her position, so cutscenes and teleports read right)
    const dx = player.x - a.lastX;
    const dz = player.z - a.lastZ;
    const step = Math.hypot(dx, dz);
    const teleport = step > 0.6;
    a.lastX = player.x;
    a.lastZ = player.z;
    const speedNow = teleport || dt === 0 ? 0 : step / dt;
    a.speed += (speedNow - a.speed) * Math.min(1, dt * 10);
    const running = a.speed > 3.0;

    // she always faces the way the camera looks (the camera follows her from behind);
    // walking backwards she steps back rather than turning round
    let dy = player.yaw - a.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    a.yaw += dy * (1 - Math.exp(-14 * dt));
    const backwards = step > 0.002 && !teleport && dx * -Math.sin(a.yaw) + dz * -Math.cos(a.yaw) < 0;

    // feet follow the floor smoothly (stairs)
    a.lastY += (player.y - a.lastY) * Math.min(1, dt * 14);
    if (teleport) a.lastY = player.y;
    g.position.set(player.x, a.lastY, player.z);
    g.rotation.y = a.yaw;
    // when a wall forces the camera right up behind her, she steps out of view rather than fill the screen
    // (only her body: the flashlight keeps shining)
    if (hips.current) hips.current.visible = player.camDist > 0.6;

    // gait
    const stride = running ? RUN_STRIDE : WALK_STRIDE;
    a.phase += (a.speed / stride) * Math.PI * 2 * dt;
    const gait = THREE.MathUtils.clamp(a.speed / 2.3, 0, 1);
    const amp = (running ? 0.85 : 0.5) * gait;
    const s = Math.sin(a.phase) * (backwards ? -1 : 1);
    const c = Math.cos(a.phase);
    const breathe = Math.sin(a.t * 1.6) * 0.012;

    // reactions
    a.flinch = Math.max(a.flinch - dt * 1.2, player.shake > 0.25 ? 1 : 0);
    const trapped = Boolean(clock.over);
    const kneel = smoothstep(player.eyeDrop / 0.5);

    let hipY = 0.93 + Math.abs(s) * 0.035 * gait - kneel * 0.42;
    let lean = (running ? 0.2 : 0.05) * gait;
    let twist = 0;
    let thL = s * amp;
    let thR = -s * amp;
    let knL = -Math.max(0, -c) * amp * 1.5 - 0.05;
    let knR = -Math.max(0, c) * amp * 1.5 - 0.05;
    // arms: the left swings opposite the left leg; the right holds the flashlight out ahead
    let shL = -s * amp * 0.9;
    let elL = 0.25 + (running ? 0.9 : 0.2) * gait;
    let shR = 0.55 + s * 0.05 * gait;
    let elR = 1.05;
    let side = 0;

    if (kneel > 0.01) {
      thL = THREE.MathUtils.lerp(thL, 1.5, kneel);
      thR = THREE.MathUtils.lerp(thR, 0.2, kneel);
      knL = THREE.MathUtils.lerp(knL, -1.55, kneel);
      knR = THREE.MathUtils.lerp(knR, -1.9, kneel);
      lean = THREE.MathUtils.lerp(lean, 0.25, kneel);
    }
    if (a.flinch > 0.01 && !trapped) {
      // arms come up to shield her face, she shrinks back
      const f = smoothstep(a.flinch);
      shL = THREE.MathUtils.lerp(shL, 2.3, f);
      elL = THREE.MathUtils.lerp(elL, 1.6, f);
      shR = THREE.MathUtils.lerp(shR, 2.1, f);
      elR = THREE.MathUtils.lerp(elR, 1.5, f);
      lean = THREE.MathUtils.lerp(lean, -0.2, f);
      side = (Math.random() - 0.5) * 0.06 * f;
    }
    if (trapped) {
      // held by something she cannot see: she twists and pulls against it
      const k = a.t * 9;
      twist = Math.sin(k) * 0.35;
      side = Math.sin(k * 0.7) * 0.12;
      shL = 1.6 + Math.sin(k * 1.3) * 0.6;
      shR = 1.4 + Math.cos(k * 1.1) * 0.6;
      elL = 1.2 + Math.sin(k) * 0.4;
      elR = 1.0 + Math.cos(k) * 0.4;
      thL = Math.sin(k * 0.8) * 0.3;
      thR = -Math.sin(k * 0.8) * 0.3;
      knL = -0.3;
      knR = -0.4;
      hipY = 0.9;
    }

    if (hips.current) {
      hips.current.position.y = hipY;
      hips.current.rotation.set(0, twist * 0.4 + s * 0.06 * gait, side);
    }
    if (spine.current) {
      spine.current.rotation.set(lean, twist * 0.6 - s * 0.08 * gait, 0);
      spine.current.scale.set(1 + breathe, 1, 1 + breathe);
    }
    if (neck.current) neck.current.rotation.set(-lean * 0.5 + (trapped ? Math.sin(a.t * 13) * 0.2 : 0), twist * 0.3, 0);
    if (thighL.current) thighL.current.rotation.x = thL;
    if (thighR.current) thighR.current.rotation.x = thR;
    if (kneeL.current) kneeL.current.rotation.x = knL;
    if (kneeR.current) kneeR.current.rotation.x = knR;
    if (shoulderL.current) shoulderL.current.rotation.set(shL, 0, 0.12);
    if (shoulderR.current) shoulderR.current.rotation.set(shR, 0, -0.12);
    if (elbowL.current) elbowL.current.rotation.x = elL;
    if (elbowR.current) elbowR.current.rotation.x = elR;

    // the flashlight beam: ahead along where she faces, angled at the floor
    const fx = -Math.sin(a.yaw);
    const fz = -Math.cos(a.yaw);
    beamAt.position.set(player.x + fx * 6, a.lastY + 0.1, player.z + fz * 6);
    if (beam.current) {
      beam.current.intensity = trapped ? (Math.random() < 0.5 ? 0 : 6) : 16 + (Math.random() < 0.004 ? -12 : 0);
    }
  });

  return (
    <group ref={root} name="heroine">
      <group ref={hips} position={[0, 0.93, 0]}>
        {/* legs: thigh → knee → shin → boot (she faces -z) */}
        {(
          [
            [-0.085, thighL, kneeL],
            [0.085, thighR, kneeR],
          ] as const
        ).map(([x, th, kn]) => (
          <group key={x} ref={th} position={[x, -0.02, 0]}>
            <mesh geometry={G.limbUpper} material={M.jeans} position={[0, -0.22, 0]} />
            <group ref={kn} position={[0, -0.44, 0]}>
              <mesh geometry={G.limbLower} material={M.jeans} position={[0, -0.22, 0]} />
              <mesh geometry={G.bootShaft} material={M.boot} position={[0, -0.27, 0]} />
              <mesh geometry={G.boot} material={M.boot} position={[0, -0.45, -0.045]} />
              <mesh geometry={G.heel} material={M.boot} position={[0, -0.455, 0.05]} />
            </group>
          </group>
        ))}

        <group ref={spine}>
          {/* the raincoat: body, flared skirt below the waist, hood at the back of the neck */}
          <mesh geometry={G.skirt} material={M.coat} position={[0, -0.03, 0]} />
          <mesh geometry={G.torso} material={M.coat} position={[0, 0.25, 0]} />
          <mesh geometry={G.shoulders} material={M.coat} position={[0, 0.47, 0]} scale={[0.98, 0.42, 0.66]} />
          <mesh geometry={G.shoulders} material={M.hood} position={[0, 0.54, 0.09]} scale={[0.72, 0.42, 0.5]} />
          <mesh geometry={G.shoulders} material={M.hood} position={[0, 0.5, 0.11]} scale={[0.55, 0.3, 0.35]} />
          <mesh geometry={G.neck} material={M.coat} position={[0, 0.55, 0]} scale={[2.3, 1.3, 2.1]} />
          <mesh geometry={G.torso} material={M.coatDark} position={[0, 0.02, 0]} scale={[1.02, 0.04, 1.02]} />

          <group ref={neck} position={[0, 0.56, 0]}>
            <mesh geometry={G.neck} material={M.skin} position={[0, 0.04, 0]} />
            <mesh geometry={G.head} material={M.skin} position={[0, 0.17, -0.005]} scale={[0.95, 1.12, 1]} />
            {/* a short dark bob */}
            <mesh geometry={G.hair} material={M.hair} position={[0, 0.18, 0.01]} scale={[1.06, 1.12, 1.08]} />
          </group>

          {/* arms: shoulder → elbow → hand (the right hand holds the flashlight) */}
          <group ref={shoulderL} position={[-0.185, 0.45, 0]}>
            <mesh geometry={G.arm} material={M.coat} position={[0, -0.15, 0]} />
            <group ref={elbowL} position={[0, -0.3, 0]}>
              <mesh geometry={G.fore} material={M.coat} position={[0, -0.13, 0]} />
              <mesh geometry={G.hand} material={M.skin} position={[0, -0.28, 0]} />
            </group>
          </group>
          <group ref={shoulderR} position={[0.185, 0.45, 0]}>
            <mesh geometry={G.arm} material={M.coat} position={[0, -0.15, 0]} />
            <group ref={elbowR} position={[0, -0.3, 0]}>
              <mesh geometry={G.fore} material={M.coat} position={[0, -0.13, 0]} />
              <mesh geometry={G.hand} material={M.skin} position={[0, -0.28, 0]} />
              {/* the flashlight, pointing on along her forearm */}
              <mesh geometry={G.torch} material={M.torch} position={[0, -0.36, 0]} />
              <mesh geometry={G.lens} material={M.lens} position={[0, -0.462, 0]} rotation={[Math.PI / 2, 0, 0]} />
            </group>
          </group>
        </group>
      </group>
      {/* the beam itself lives at her hand height, in front of her */}
      <spotLight ref={beam} position={[0.2, 1.2, -0.35]} angle={0.42} penumbra={0.55} distance={14} decay={1.4} intensity={16} color="#fff1d2" />
    </group>
  );
};
