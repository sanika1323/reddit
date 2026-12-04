import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { Static } from './Static';
import { bx, cyl, sph } from './builders';
import { M } from '../materials';
import { ihaunt } from '../haunt';
import {
  cobwebTexture,
  glowTexture,
  nightGlass,
  shaftTexture,
  webSheet,
  windowPatch,
} from '../textures';

type V3 = [number, number, number];

/** Mullioned window with moonlit glass. Faces +z; base of the opening at y = 0. */
export const MoonWindow = (props: { position: V3; rotationY?: number; width: number; height: number; arched?: boolean }) => {
  const glassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: nightGlass(),
        emissiveMap: nightGlass(),
        emissive: '#ffffff',
        emissiveIntensity: 0.9,
        color: '#000000',
        roughness: 0.15,
      }),
    []
  );
  useFrame(() => {
    glassMat.emissiveIntensity = 0.9 + ihaunt.lightning * 6;
  });
  const { width: w, height: h } = props;
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]}>
      <mesh material={glassMat} position={[0, h / 2, -0.02]}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <Static
        build={(b) => {
          const f = 'blackWood' as const;
          bx(b, f, [w + 0.3, 0.16, 0.25], [0, -0.08, 0.05]);
          bx(b, f, [w + 0.4, 0.1, 0.32], [0, -0.17, 0.08]);
          bx(b, f, [w + 0.3, 0.16, 0.2], [0, h + 0.08, 0.02]);
          bx(b, f, [0.15, h + 0.3, 0.2], [-w / 2 - 0.075, h / 2, 0.02]);
          bx(b, f, [0.15, h + 0.3, 0.2], [w / 2 + 0.075, h / 2, 0.02]);
          const cols = w > 1.5 ? 3 : 2;
          for (let i = 1; i < cols; i++) bx(b, f, [0.06, h, 0.06], [-w / 2 + (i * w) / cols, h / 2, 0.0]);
          const rows = Math.round(h / 0.7);
          for (let i = 1; i < rows; i++) bx(b, f, [w, 0.05, 0.05], [0, (i * h) / rows, 0.0]);
        }}
      />
    </group>
  );
};

/** Heavy velvet drape with folds. Hangs from the top at origin, faces +z. */
export const Drape = (props: { position: V3; rotationY?: number; width: number; height: number; gather?: number }) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(props.width, props.height, 28, 12);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const t = (props.height / 2 - y) / props.height; // 0 top → 1 bottom
      const folds = Math.sin((x / props.width) * Math.PI * 9) * 0.07;
      // gathered towards a tie-back two-thirds down
      const tie = props.gather ?? 0;
      const pinch = tie * Math.exp(-Math.pow((t - 0.62) * 4, 2));
      pos.setX(i, x * (1 - pinch * 0.55));
      pos.setZ(i, folds * (1 + t * 0.6) + pinch * 0.08);
      pos.setY(i, y - props.height / 2);
    }
    g.computeVertexNormals();
    return g;
  }, [props.width, props.height, props.gather]);
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]}>
      <mesh geometry={geo} material={M.drape()} />
      <mesh material={M.tarnishedGold()} position={[0, 0.06, 0.06]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, props.width + 0.3, 8]} />
      </mesh>
    </group>
  );
};

/** Corner cobweb. The web radiates from the origin, spanning local +x / -y. */
export const Cobweb = (props: { position: V3; rotation?: V3; size?: number }) => {
  const map = useMemo(() => cobwebTexture(), []);
  const s = props.size ?? 1;
  return (
    <group position={props.position} rotation={props.rotation ?? [0, 0, 0]}>
      {/* texture origin is the plane's top-left corner → shift so it sits at the group origin */}
      <mesh position={[s / 2, -s / 2, 0]}>
        <planeGeometry args={[s, s]} />
        <meshStandardMaterial map={map} transparent opacity={0.7} depthWrite={false} side={THREE.DoubleSide} roughness={1} color="#b8b8b2" emissive="#151515" />
      </mesh>
    </group>
  );
};

/** Sheet of web draped over furniture / between chair arms. */
export const WebSheet = (props: { position: V3; rotation?: V3; size: [number, number] }) => {
  const map = useMemo(() => webSheet(), []);
  return (
    <mesh position={props.position} rotation={props.rotation ?? [0, 0, 0]}>
      <planeGeometry args={props.size} />
      <meshStandardMaterial map={map} transparent opacity={0.4} depthWrite={false} side={THREE.DoubleSide} color="#8e8e88" roughness={1} />
    </mesh>
  );
};

/** A volumetric-looking beam of moonlight from `from` to `to`. */
export const LightShaft = (props: { from: V3; to: V3; width: number; color?: string; opacity?: number }) => {
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  const { geo, mid, quat } = useMemo(() => {
    const a = new THREE.Vector3(...props.from);
    const b = new THREE.Vector3(...props.to);
    const len = a.distanceTo(b);
    const g = new THREE.PlaneGeometry(props.width, len, 1, 1);
    // flare: wider at the floor than at the window
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0) pos.setX(i, pos.getX(i) * 1.5);
    }
    const dir = b.clone().sub(a).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    return { geo: g, mid: a.clone().add(b).multiplyScalar(0.5), quat: q };
  }, [props.from, props.to, props.width]);
  const tex = useMemo(() => shaftTexture(), []);
  const base = props.opacity ?? 0.14;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const o = base * (0.85 + Math.sin(t * 0.4) * 0.15) + ihaunt.lightning * 0.4;
    mats.current.forEach((m) => {
      m.opacity = o;
    });
  });
  // three crossed planes read as a volume from any angle
  return (
    <group position={mid} quaternion={quat}>
      {[0, Math.PI / 3, (2 * Math.PI) / 3].map((r, i) => (
        <mesh key={r} geometry={geo} rotation={[0, r, 0]} renderOrder={5}>
          <meshBasicMaterial
            ref={(m) => {
              if (m) mats.current[i] = m;
            }}
            map={tex}
            color={props.color ?? '#9fb8ff'}
            transparent
            opacity={base}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </mesh>
      ))}
    </group>
  );
};

/** Moonlight pooled on the floor through the window panes. */
export const FloorPatch = (props: { position: V3; size: [number, number]; rotationY?: number; color?: string; opacity?: number }) => {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const tex = useMemo(() => windowPatch(), []);
  useFrame(() => {
    if (mat.current) mat.current.opacity = (props.opacity ?? 0.3) + ihaunt.lightning * 0.6;
  });
  return (
    <mesh position={props.position} rotation={[-Math.PI / 2, 0, props.rotationY ?? 0]} renderOrder={4}>
      <planeGeometry args={props.size} />
      <meshBasicMaterial
        ref={mat}
        map={tex}
        color={props.color ?? '#7f9fe0'}
        transparent
        opacity={props.opacity ?? 0.3}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </mesh>
  );
};

/** Dust motes drifting through a volume (box centred at position). */
export const DustMotes = (props: { position: V3; size: V3; count?: number; color?: string }) => {
  const n = props.count ?? 220;
  const ref = useRef<THREE.Points>(null);
  const { geo, seeds } = useMemo(() => {
    const arr = new Float32Array(n * 3);
    const sd = new Float32Array(n);
    let s = 3;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (r() - 0.5) * props.size[0];
      arr[i * 3 + 1] = (r() - 0.5) * props.size[1];
      arr[i * 3 + 2] = (r() - 0.5) * props.size[2];
      sd[i] = r() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return { geo: g, seeds: sd };
  }, [n, props.size]);
  const glow = useMemo(() => glowTexture(), []);
  useFrame(({ clock }, dt) => {
    const pos = geo.getAttribute('position');
    const t = clock.elapsedTime;
    const [sx, sy, sz] = props.size;
    for (let i = 0; i < n; i++) {
      const s = seeds[i] ?? 0;
      let x = pos.getX(i) + Math.sin(t * 0.3 + s) * dt * 0.05;
      let y = pos.getY(i) - dt * (0.015 + (s % 1) * 0.03);
      let z = pos.getZ(i) + Math.cos(t * 0.27 + s) * dt * 0.04;
      if (y < -sy / 2) y += sy;
      if (x < -sx / 2) x += sx;
      else if (x > sx / 2) x -= sx;
      if (z < -sz / 2) z += sz;
      else if (z > sz / 2) z -= sz;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo} position={props.position} renderOrder={6}>
      <pointsMaterial
        map={glow}
        color={props.color ?? '#c8d4ff'}
        size={0.028}
        transparent
        opacity={0.38}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
};

/** Plaster dust, fallen debris and scraps of paper on a floor area. */
export const Debris = (props: { area: [number, number, number, number]; y: number; count?: number; seed?: number }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const paper = useRef<THREE.InstancedMesh>(null);
  const n = props.count ?? 80;
  useLayoutEffect(() => {
    const [x0, x1, z0, z1] = props.area;
    let s = props.seed ?? 21;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const o = new THREE.Object3D();
    const m = ref.current;
    if (m) {
      for (let i = 0; i < n; i++) {
        o.position.set(x0 + r() * (x1 - x0), props.y + 0.01, z0 + r() * (z1 - z0));
        o.rotation.set(r() * 3, r() * 3, r() * 3);
        const sc = 0.02 + r() * r() * 0.09;
        o.scale.set(sc, sc * 0.6, sc);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    const p = paper.current;
    if (p) {
      for (let i = 0; i < 14; i++) {
        o.position.set(x0 + r() * (x1 - x0), props.y + 0.006, z0 + r() * (z1 - z0));
        o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.2, 0, r() * 6);
        o.scale.set(0.2 + r() * 0.1, 0.27 + r() * 0.1, 1);
        o.updateMatrix();
        p.setMatrixAt(i, o.matrix);
      }
      p.instanceMatrix.needsUpdate = true;
    }
  }, [n, props.area, props.y, props.seed]);
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, n]} material={M.plaster()}>
        <dodecahedronGeometry args={[1, 0]} />
      </instancedMesh>
      <instancedMesh ref={paper} args={[undefined, undefined, 14]} material={M.creamLace()}>
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
    </group>
  );
};

/** Marble fireplace with overmantel mirror and dying embers. Faces +z, back against the wall at z = 0. */
export const Fireplace = (props: { position: V3; reflect: boolean }) => {
  const ember = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useMemo(() => glowTexture(), []);
  useFrame(({ clock }) => {
    if (ember.current) ember.current.emissiveIntensity = 1.4 + Math.sin(clock.elapsedTime * 1.3) * 0.4 + Math.sin(clock.elapsedTime * 4.1) * 0.2;
  });
  const mirrorShape = useMemo(() => {
    const s = new THREE.Shape();
    const w = 0.62;
    const h = 1.55;
    s.moveTo(-w, 0);
    s.lineTo(w, 0);
    s.lineTo(w, h - w);
    s.absarc(0, h - w, w, 0, Math.PI, false);
    s.lineTo(-w, 0);
    return new THREE.ShapeGeometry(s, 24);
  }, []);
  return (
    <group position={props.position}>
      <Static
        build={(b) => {
          const m = 'marble' as const;
          bx(b, m, [3.0, 0.08, 0.95], [0, 0.04, 0.47]);
          for (const sx of [-1, 1]) {
            bx(b, m, [0.5, 1.32, 0.42], [sx * 1.08, 0.74, 0.21]);
            bx(b, m, [0.58, 0.14, 0.5], [sx * 1.08, 0.15, 0.23]);
            bx(b, m, [0.6, 0.14, 0.5], [sx * 1.08, 1.35, 0.23]);
            // scroll corbels
            cyl(b, m, 0.12, 0.12, 0.42, [sx * 1.08, 1.26, 0.3], [0, 0, Math.PI / 2], 12);
          }
          bx(b, m, [2.7, 0.32, 0.44], [0, 1.43, 0.22]);
          bx(b, m, [3.1, 0.09, 0.6], [0, 1.64, 0.27]);
          bx(b, m, [3.0, 0.05, 0.55], [0, 1.71, 0.26]);
          // firebox
          bx(b, 'iron', [1.66, 1.12, 0.04], [0, 0.66, 0.02]);
          bx(b, 'iron', [0.04, 1.12, 0.4], [-0.83, 0.66, 0.2]);
          bx(b, 'iron', [0.04, 1.12, 0.4], [0.83, 0.66, 0.2]);
          // grate + charred logs
          bx(b, 'iron', [1.0, 0.04, 0.3], [0, 0.18, 0.24]);
          for (const x of [-0.4, -0.13, 0.13, 0.4]) bx(b, 'iron', [0.03, 0.18, 0.03], [x, 0.26, 0.38]);
          cyl(b, 'blackWood', 0.07, 0.07, 0.85, [0, 0.27, 0.22], [0, 0.2, Math.PI / 2], 8);
          cyl(b, 'blackWood', 0.06, 0.06, 0.7, [0.05, 0.38, 0.27], [0.4, -0.3, Math.PI / 2], 8);
          // mantel clutter: candlesticks, clock, vases
          cyl(b, 'brass', 0.06, 0.06, 0.02, [-1.1, 1.72, 0.3]);
          cyl(b, 'brass', 0.02, 0.03, 0.3, [-1.1, 1.87, 0.3]);
          cyl(b, 'brass', 0.06, 0.06, 0.02, [1.1, 1.72, 0.3]);
          cyl(b, 'brass', 0.02, 0.03, 0.3, [1.1, 1.87, 0.3]);
          bx(b, 'blackWood', [0.32, 0.36, 0.16], [0.55, 1.9, 0.3]);
          cyl(b, 'porcelain', 0.08, 0.08, 0.02, [0.55, 1.92, 0.385], [Math.PI / 2, 0, 0], 16);
          sph(b, 'porcelain', 0.09, [-0.6, 1.83, 0.3], [1, 1.4, 1]);
          // overmantel mirror frame (gilt)
          const g = 'tarnishedGold' as const;
          bx(b, g, [0.12, 1.0, 0.08], [-0.68, 2.27, 0.05]);
          bx(b, g, [0.12, 1.0, 0.08], [0.68, 2.27, 0.05]);
          bx(b, g, [1.5, 0.12, 0.09], [0, 1.78, 0.05]);
          b.add(g, new THREE.TorusGeometry(0.68, 0.06, 6, 24, Math.PI), [0, 2.77, 0.05]);
          sph(b, g, 0.1, [0, 3.5, 0.06], [1.6, 1.2, 0.6]);
          sph(b, g, 0.07, [-0.75, 1.8, 0.07], [1, 1, 0.6]);
          sph(b, g, 0.07, [0.75, 1.8, 0.07], [1, 1, 0.6]);
        }}
      />
      {/* the mirror itself */}
      <mesh geometry={mirrorShape} position={[0, 1.84, 0.03]}>
        {props.reflect ? (
          <MeshReflectorMaterial
            resolution={384}
            mirror={1}
            mixStrength={1.2}
            mixBlur={0.25}
            blur={[60, 30]}
            color="#5f5a52"
            metalness={0.6}
            roughness={0.4}
          />
        ) : (
          <meshStandardMaterial color="#1a1a1c" metalness={0.95} roughness={0.12} />
        )}
      </mesh>
      {/* embers */}
      <mesh position={[0, 0.22, 0.25]} scale={[0.8, 0.05, 0.2]}>
        <sphereGeometry args={[0.5, 10, 6]} />
        <meshStandardMaterial ref={ember} color="#000" emissive="#ff3a10" emissiveIntensity={1.5} toneMapped={false} />
      </mesh>
      <sprite position={[0, 0.35, 0.35]} scale={[1.4, 0.7, 1]}>
        <spriteMaterial map={glow} color="#ff3c10" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
};

/**
 * Furniture shrouded under a dust sheet — the classic sign of a house nobody
 * has lived in for years. Base on y = 0, facing +z (the taller end is the back).
 */
export const DustSheet = (props: { position: V3; rotationY?: number; size: V3; back?: number; seed?: number }) => {
  const geo = useMemo(() => {
    const [w, h, d] = props.size;
    const g = new THREE.BoxGeometry(w, h, d, 14, 10, 14);
    const pos = g.getAttribute('position');
    const sd = props.seed ?? 1;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
      const yn = (v.y + h / 2) / h; // 0 floor → 1 top
      // soften into a rounded lump
      const len = Math.hypot(v.x / w, (v.y - h * 0.1) / h, v.z / d) || 1;
      v.x = THREE.MathUtils.lerp(v.x, (v.x / len) * 0.5, 0.35 * yn);
      v.z = THREE.MathUtils.lerp(v.z, (v.z / len) * 0.5, 0.35 * yn);
      // back rises higher (chair back / mirror under the cloth)
      if (v.z < 0) v.y += (props.back ?? 0.4) * h * Math.pow(yn, 2) * (-v.z / (d / 2));
      // cloth flares out and pools at the floor
      const flare = 1 + Math.pow(1 - yn, 3) * 0.22;
      v.x *= flare;
      v.z *= flare;
      // hanging folds, strongest near the bottom
      const fold = Math.sin(v.x * 11 + sd) * 0.025 + Math.sin(v.z * 13 + sd * 2) * 0.025;
      const k = (1 - yn) * 0.9 + 0.1;
      v.x += fold * k * Math.sign(v.x);
      v.z += fold * k * Math.sign(v.z);
      pos.setXYZ(i, v.x, v.y + h / 2, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, [props.size, props.back, props.seed]);
  return <mesh geometry={geo} position={props.position} rotation={[0, props.rotationY ?? 0, 0]} material={M.sheet()} />;
};
