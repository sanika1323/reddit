import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { glowTexture, moonTexture } from './textures';
import { haunt } from './haunt';

import { FOG_COLOR, MOON_POS } from './constants';

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
    gl_Position.z = gl_Position.w; // keep at far plane
  }
`;

const skyFrag = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  uniform vec3 uMoonDir;
  uniform vec3 uFog;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.2, 1.0);
    vec3 zenith = vec3(0.012, 0.018, 0.04);
    vec3 horizon = vec3(0.07, 0.09, 0.15);
    vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.55, h));

    // moon glow in the sky itself
    float md = max(dot(d, uMoonDir), 0.0);
    col += vec3(0.35, 0.42, 0.6) * pow(md, 60.0) * 0.9;
    col += vec3(0.12, 0.16, 0.26) * pow(md, 8.0) * 0.6;

    // drifting storm clouds
    vec2 uv = d.xz / (max(d.y, 0.02) + 0.18);
    float t = uTime * 0.012;
    float c = fbm(uv * 1.4 + vec2(t, t * 0.4));
    float c2 = fbm(uv * 3.1 - vec2(t * 1.6, 0.0));
    float dens = smoothstep(0.42, 0.78, c * 0.75 + c2 * 0.35);
    vec3 cloudDark = vec3(0.025, 0.03, 0.05);
    vec3 cloudLit = vec3(0.32, 0.36, 0.48);
    float rim = pow(md, 10.0) * (1.0 - dens * 0.6);
    vec3 cloudCol = mix(cloudDark, cloudLit, rim + c2 * 0.08);
    col = mix(col, cloudCol, dens * smoothstep(-0.02, 0.12, d.y));

    // lightning lights the cloud bellies from inside
    col += vec3(0.55, 0.6, 0.8) * uFlash * (0.25 + dens * 1.2);

    // fade into scene fog at the horizon
    col = mix(uFog, col, smoothstep(-0.05, 0.22, d.y));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const Sky = () => {
  const moonDir = useMemo(() => MOON_POS.clone().normalize(), []);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uMoonDir: { value: moonDir },
      uFog: { value: new THREE.Color(FOG_COLOR) },
    }),
    [moonDir]
  );
  const moonLight = useRef<THREE.DirectionalLight>(null);
  const flashLight = useRef<THREE.DirectionalLight>(null);
  const moonTex = useMemo(() => moonTexture(), []);
  const glow = useMemo(() => glowTexture(), []);

  const stars = useMemo(() => {
    const n = 500;
    const arr = new Float32Array(n * 3);
    let s = 13;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const th = r() * Math.PI * 2;
      const y = 0.25 + r() * 0.75;
      const rr = Math.sqrt(1 - y * y);
      arr[i * 3] = Math.cos(th) * rr * 380;
      arr[i * 3 + 1] = y * 380;
      arr[i * 3 + 2] = Math.sin(th) * rr * 380;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);

  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uFlash.value = haunt.lightning;
    if (flashLight.current) flashLight.current.intensity = haunt.lightning * 7;
  });

  return (
    <group>
      <mesh renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[400, 32, 16]} />
        <shaderMaterial
          vertexShader={skyVert}
          fragmentShader={skyFrag}
          uniforms={uniforms}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color="#9fb2d8" size={0.9} sizeAttenuation={false} transparent opacity={0.55} fog={false} depthWrite={false} />
      </points>
      {/* full moon */}
      <group position={MOON_POS}>
        <mesh>
          <sphereGeometry args={[11, 32, 24]} />
          <meshBasicMaterial map={moonTex} color={new THREE.Color(1.35, 1.38, 1.42)} fog={false} toneMapped={false} />
        </mesh>
        <sprite scale={[70, 70, 1]}>
          <spriteMaterial map={glow} color="#9db4e8" transparent opacity={0.55} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        <sprite scale={[190, 190, 1]}>
          <spriteMaterial map={glow} color="#3d5288" transparent opacity={0.35} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>
      <hemisphereLight args={['#33456c', '#0b0907', 0.9]} />
      <directionalLight ref={moonLight} position={MOON_POS.clone().multiplyScalar(0.3)} color="#9fb4e6" intensity={0.9} />
      {/* cinematic front key: cold moonlight raking the facade from the left */}
      <directionalLight position={[-40, 45, 60]} color="#8ea4d8" intensity={2.3} />
      <directionalLight ref={flashLight} position={[30, 80, -40]} color="#c8d6ff" intensity={0} />
    </group>
  );
};
