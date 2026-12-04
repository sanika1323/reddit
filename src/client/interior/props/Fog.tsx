import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ihaunt } from '../haunt';

// Room fog (ref: misty corridor, blue-hazed hall). Animated fbm masks on large
// soft planes — low mist hugging the floor and a faint haze hanging in the air.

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
  uniform float uScale;
  uniform float uFlash;
  uniform float uVertical;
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
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
    return v;
  }
  void main() {
    // sample in world space so neighbouring planes line up and nothing tiles visibly
    vec2 p = (uVertical > 0.5 ? vWorld.xy + vec2(vWorld.z * 0.6, 0.0) : vWorld.xz) * uScale;
    float n = fbm(p + vec2(uTime * 0.05, uTime * 0.018));
    n = n * 0.65 + fbm(p * 2.1 - vec2(uTime * 0.07, -uTime * 0.03)) * 0.45;
    float a = smoothstep(0.32, 0.9, n);
    // soft edges so the plane never shows a border
    float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x)
               * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
    if (uVertical > 0.5) edge *= smoothstep(1.0, 0.25, vUv.y); // haze thins with height
    vec3 col = uColor + vec3(0.35, 0.4, 0.55) * uFlash;
    gl_FragColor = vec4(col, a * edge * uOpacity);
  }
`;

type FogProps = {
  position: [number, number, number];
  size: [number, number];
  color: string;
  opacity: number;
  scale?: number;
  vertical?: boolean;
  rotationY?: number;
  seed?: number;
};

export const FogSheet = (props: FogProps) => {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: props.opacity },
      uScale: { value: props.scale ?? 0.35 },
      uFlash: { value: 0 },
      uVertical: { value: props.vertical ? 1 : 0 },
      uColor: { value: new THREE.Color(props.color) },
    }),
    [props.opacity, props.scale, props.vertical, props.color]
  );
  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime + (props.seed ?? 0) * 13;
    uniforms.uFlash.value = ihaunt.lightning * 0.6;
  });
  return (
    <mesh
      position={props.position}
      rotation={props.vertical ? [0, props.rotationY ?? 0, 0] : [-Math.PI / 2, 0, 0]}
      renderOrder={3}
    >
      <planeGeometry args={props.size} />
      <shaderMaterial
        vertexShader={vert}
        fragmentShader={frag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        fog={false}
      />
    </mesh>
  );
};

/** Three stacked layers of mist drifting just above a floor area. */
export const FloorMist = (props: {
  center: [number, number, number];
  size: [number, number];
  color: string;
  opacity?: number;
}) => {
  const [x, y, z] = props.center;
  const o = props.opacity ?? 0.35;
  return (
    <group>
      <FogSheet position={[x, y + 0.08, z]} size={props.size} color={props.color} opacity={o} scale={0.45} seed={1} />
      <FogSheet position={[x, y + 0.32, z]} size={props.size} color={props.color} opacity={o * 0.7} scale={0.3} seed={2} />
      <FogSheet position={[x, y + 0.65, z]} size={props.size} color={props.color} opacity={o * 0.4} scale={0.22} seed={3} />
    </group>
  );
};
