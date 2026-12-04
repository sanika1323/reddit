import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { scare, startScare } from '../fx';

// The girl from the reference photo, thrown right up against the camera.
// Only drawn while a scare is running; it ignores walls and fog.

const W = 1.25;
const H = W * (436 / 922);
// her face sits a little left of centre and high in the cut-out
const FACE_U = 0.48;
const FACE_V = 0.37;

export const GirlScare = () => {
  const { camera } = useThree();
  const mesh = useRef<THREE.Mesh>(null);
  const tex = useTexture('/girl-scare.webp');
  const mat = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  }, [tex]);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, H);
    g.translate((0.5 - FACE_U) * W, (FACE_V - 0.5) * H * -1, 0);
    return g;
  }, []);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    if (window.location.hash.includes('probe')) Object.assign(window, { __scare: startScare });
  }, []);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    if (!scare.on) {
      m.visible = false;
      return;
    }
    scare.t += Math.min(dt, 0.05);
    const t = scare.t;
    // strobe: in your face, gone for a blink, closer still, gone
    const shown = (t < 0.34 || (t > 0.42 && t < 0.86)) && !(t > 0.6 && t < 0.63);
    m.visible = shown;
    const d = t < 0.1 ? THREE.MathUtils.lerp(0.95, 0.42, t / 0.1) : t < 0.42 ? 0.42 - (t - 0.1) * 0.08 : 0.3;
    camera.getWorldDirection(fwd);
    m.position.copy(camera.position).addScaledVector(fwd, d);
    m.quaternion.copy(camera.quaternion);
    // twitching, unnatural micro-jerks
    m.rotateZ((Math.random() - 0.5) * 0.08);
    m.position.x += (Math.random() - 0.5) * 0.012;
    m.position.y += (Math.random() - 0.5) * 0.012 - 0.02;
    const s = 1 + Math.sin(t * 40) * 0.015;
    m.scale.set(s, s, s);
    const b = 1.0 + Math.random() * 0.35;
    mat.color.setRGB(b, b * 0.93, b * 0.9);
    if (t > 0.95) {
      scare.on = false;
      m.visible = false;
    }
  });

  return <mesh ref={mesh} geometry={geo} material={mat} renderOrder={999} visible={false} frustumCulled={false} />;
};
