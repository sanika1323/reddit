import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { haunt } from './haunt';

// Layered, drifting ground mist. Each layer is a big soft billboard with an
// animated fbm mask — cheap, and it reads as volumetric fog from this camera.

const vert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const frag = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;
  uniform float uFlash;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vWorld;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.1; a *= 0.5; }
    return v;
  }
  void main() {
    vec2 p = vec2(vUv.x * 6.0, vUv.y * 1.6) + uSeed;
    float n = fbm(p + vec2(uTime * 0.035, uTime * 0.01));
    n = n * 0.7 + fbm(p * 1.9 - vec2(uTime * 0.05, 0.0)) * 0.45;
    // dense at the bottom, wispy on top, soft at the sides
    float v = smoothstep(1.0, 0.0, vUv.y) * smoothstep(0.0, 0.15, vUv.y);
    float side = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
    float a = smoothstep(0.25, 0.85, n) * v * side * uOpacity;
    vec3 col = uColor + vec3(0.35, 0.38, 0.5) * uFlash;
    gl_FragColor = vec4(col, a);
  }
`;

type Layer = { pos: [number, number, number]; size: [number, number]; opacity: number; color: string };

const LAYERS: Layer[] = [
  { pos: [0, 4, -48], size: [120, 16], opacity: 0.55, color: '#3c4762' },
  { pos: [0, 2.6, -27], size: [60, 8], opacity: 0.85, color: '#58647f' },
  { pos: [-4, 2.2, -21], size: [44, 6], opacity: 0.7, color: '#4f5a74' },
  { pos: [6, 1.8, -12], size: [50, 5], opacity: 0.55, color: '#4b556d' },
  { pos: [0, 1.3, -3], size: [56, 4], opacity: 0.45, color: '#475169' },
  { pos: [0, 0.9, 5], size: [60, 3], opacity: 0.38, color: '#424b61' },
  { pos: [0, 0.6, 10], size: [40, 2.2], opacity: 0.22, color: '#3d455a' },
];

const MistLayer = (props: Layer & { seed: number }) => {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: props.opacity },
      uSeed: { value: props.seed * 7.31 },
      uFlash: { value: 0 },
      uColor: { value: new THREE.Color(props.color) },
    }),
    [props.opacity, props.seed, props.color]
  );
  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime + props.seed * 10;
    uniforms.uFlash.value = haunt.lightning;
  });
  return (
    <mesh position={props.pos} renderOrder={2}>
      <planeGeometry args={props.size} />
      <shaderMaterial
        vertexShader={vert}
        fragmentShader={frag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
};

export const Mist = () => (
  <group>
    {LAYERS.map((l, i) => (
      <MistLayer key={i} {...l} seed={i + 1} />
    ))}
  </group>
);
