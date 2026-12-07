import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { flameTexture, glowTexture } from '../textures';
import { M } from '../materials';
import { game } from '../nurseryState';
import { roomLight } from '../bedroomState';
import { ihaunt } from '../haunt';
import { LIGHT_ANCHORS } from '../layout';
import { GeoBuilder } from '../../landing/builder';
import { Static } from './Static';
import { bx, cyl, sph } from './builders';

type V3 = [number, number, number];

// One shared, merged geometry per candle size: wax column + melted lip.
const candleGeo = new Map<string, THREE.BufferGeometry>();
const candleBody = (h: number, rad: number) => {
  const key = `${h.toFixed(3)}|${rad.toFixed(3)}`;
  const hit = candleGeo.get(key);
  if (hit) return hit;
  const b = new GeoBuilder<'wax'>();
  b.add('wax', new THREE.CylinderGeometry(rad * 0.92, rad, h, 10), [0, h / 2, 0]);
  b.add('wax', new THREE.TorusGeometry(rad * 0.85, rad * 0.18, 5, 12), [0, h, 0], [Math.PI / 2, 0, 0]);
  b.add('wax', new THREE.CylinderGeometry(0.0025, 0.0025, 0.025, 4), [0, h + 0.012, 0]);
  const g = b.build().get('wax') ?? new THREE.BufferGeometry();
  candleGeo.set(key, g);
  return g;
};

// ───────────────────────── candles ─────────────────────────

/** A single lit candle: wax, wick, flickering flame sprite and halo. Base at origin. */
export const Candle = (props: { position: V3; height?: number; radius?: number; seed?: number; halo?: number }) => {
  const h = props.height ?? 0.22;
  const rad = props.radius ?? 0.028;
  const seed = props.seed ?? 0;
  const flame = useRef<THREE.Sprite>(null);
  const halo = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => flameTexture(), []);
  const glow = useMemo(() => glowTexture(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 3.7;
    const f = 0.85 + Math.sin(t * 11) * 0.06 + Math.sin(t * 23.3) * 0.05 + Math.sin(t * 3.1) * 0.04;
    const p = ihaunt.power;
    if (flame.current) {
      flame.current.scale.set(rad * 2.1 * (0.9 + Math.sin(t * 7) * 0.1), rad * 4.6 * f * p, 1);
      flame.current.position.x = Math.sin(t * 2.3) * rad * 0.15;
    }
    if (halo.current) {
      const m = halo.current.material;
      m.opacity = (props.halo ?? 0.32) * f * p;
    }
  });
  return (
    <group position={props.position}>
      <mesh geometry={candleBody(h, rad)} material={M.wax()} />
      <sprite ref={flame} position={[0, h + rad * 2.1, 0]} scale={[rad * 2, rad * 4.5, 1]}>
        <spriteMaterial map={tex} color="#ffd8a0" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {(props.halo ?? 0.32) > 0 && !ihaunt.lowFx && (
        <sprite ref={halo} position={[0, h + rad * 2, 0]} scale={[rad * 16, rad * 16, 1]}>
          <spriteMaterial map={glow} color="#ff9a40" transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      )}
    </group>
  );
};

/** Wall candelabra (ref: hall walls): backplate, arms, N candles. Faces +z. Metal is one merged mesh. */
export const WallCandelabra = (props: { position: V3; rotationY?: number; arms?: number }) => {
  const arms = props.arms ?? 5;
  const spread = arms > 2 ? 0.62 : 0.3;
  const xs = Array.from({ length: arms }, (_, i) => (arms === 1 ? 0 : -spread + (i * spread * 2) / (arms - 1)));
  const lift = (x: number) => 0.06 * (1 - Math.abs(x) / spread);
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]}>
      <Static
        build={(b) => {
          const g = 'tarnishedGold' as const;
          bx(b, g, [0.16, 0.42, 0.04], [0, 0, 0.02]);
          sph(b, g, 0.06, [0, -0.24, 0.05]);
          cyl(b, g, 0.02, 0.02, 0.4, [0, -0.05, 0.22], [Math.PI / 2, 0, 0], 6);
          cyl(b, g, 0.014, 0.014, spread * 2, [0, -0.05, 0.42], [0, 0, Math.PI / 2], 6);
          for (const x of xs) {
            const l = lift(x);
            cyl(b, g, 0.01, 0.01, l + 0.02, [x, -0.05 + l / 2, 0.42], [0, 0, 0], 5);
            cyl(b, g, 0.045, 0.02, 0.04, [x, -0.03 + l, 0.42], [0, 0, 0], 10);
          }
        }}
      />
      {xs.map((x, i) => (
        <Candle key={i} position={[x, -0.01 + lift(x), 0.42]} height={0.14 + ((i * 37) % 5) * 0.02} seed={i + (props.position[0] ?? 0)} />
      ))}
    </group>
  );
};

/** Freestanding candelabra for tables / organ tops. */
export const TableCandelabra = (props: { position: V3; arms?: number; scale?: number }) => {
  const arms = props.arms ?? 3;
  const xs = Array.from({ length: arms }, (_, i) => (arms === 1 ? 0 : -0.16 + (i * 0.32) / (arms - 1)));
  const ys = xs.map((_, i) => 0.38 + (i === (arms - 1) / 2 ? 0.08 : 0));
  return (
    <group position={props.position} scale={props.scale ?? 1}>
      <Static
        build={(b) => {
          const g = 'tarnishedGold' as const;
          cyl(b, g, 0.07, 0.09, 0.04, [0, 0.02, 0], [0, 0, 0], 12);
          cyl(b, g, 0.014, 0.02, 0.36, [0, 0.2, 0], [0, 0, 0], 8);
          xs.forEach((x, i) => {
            cyl(b, g, 0.009, 0.009, Math.abs(x) + 0.01, [x / 2, 0.36, 0], [0, 0, Math.PI / 2], 5);
            cyl(b, g, 0.009, 0.009, (ys[i] ?? 0.38) - 0.36, [x, (0.36 + (ys[i] ?? 0.38)) / 2, 0], [0, 0, 0], 5);
            cyl(b, g, 0.035, 0.016, 0.03, [x, (ys[i] ?? 0.38) - 0.01, 0], [0, 0, 0], 10);
          });
        }}
      />
      {xs.map((x, i) => (
        <Candle key={i} position={[x, ys[i] ?? 0.38, 0]} height={0.2 - i * 0.03} seed={i * 2.1 + props.position[0]} />
      ))}
    </group>
  );
};

// ───────────────────────── chandeliers ─────────────────────────

const swayRef = (t: number) => Math.sin(t * 0.6) * 0.008 + ihaunt.sway * Math.sin(t * 2.2) * 0.06;

/** Wrought-iron candle chandelier (Grand Hall). `drop` = chain length. */
export const IronChandelier = (props: { position: V3; drop: number }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    g.current.rotation.z = swayRef(t);
    g.current.rotation.x = swayRef(t + 1.3) * 0.7;
  });
  const tiers = [
    { r: 0.95, y: 0, n: 8, cup: 0.05 },
    { r: 0.55, y: 0.42, n: 5, cup: 0.045 },
  ];
  const slots = tiers.flatMap((tier, ti) =>
    Array.from({ length: tier.n }, (_, i) => {
      const a = (i / tier.n) * Math.PI * 2 + ti * 0.3;
      return { a, x: Math.cos(a) * tier.r, z: Math.sin(a) * tier.r, tier, ti, i };
    })
  );
  return (
    <group position={props.position}>
      <group ref={g}>
        <Static
          build={(b) => {
            const m = 'iron' as const;
            cyl(b, m, 0.018, 0.018, props.drop, [0, props.drop / 2, 0], [0, 0, 0], 5);
            cyl(b, m, 0.05, 0.08, 1.1, [0, 0.15, 0], [0, 0, 0], 8);
            sph(b, m, 0.11, [0, -0.45, 0]);
            b.add(m, new THREE.ConeGeometry(0.06, 0.22, 8), [0, -0.62, 0], [Math.PI, 0, 0]);
            for (const tier of tiers) {
              b.add(m, new THREE.TorusGeometry(tier.r, 0.022, 6, 40), [0, tier.y, 0], [Math.PI / 2, 0, 0]);
              b.add(m, new THREE.TorusGeometry(tier.r * 0.75, 0.012, 5, 32), [0, tier.y - 0.12, 0], [Math.PI / 2, 0, 0]);
            }
            for (const s2 of slots) {
              cyl(b, m, 0.012, 0.012, s2.tier.r, [s2.x / 2, s2.tier.y - 0.08, s2.z / 2], [0, -s2.a, Math.PI / 2 - 0.15], 4);
              cyl(b, m, s2.tier.cup + 0.02, s2.tier.cup * 0.6, 0.05, [s2.x, s2.tier.y + 0.025, s2.z], [0, 0, 0], 10);
            }
          }}
        />
        {slots.map((s2) => (
          <Candle
            key={`${s2.ti}-${s2.i}`}
            position={[s2.x, s2.tier.y + 0.05, s2.z]}
            height={0.16 + ((s2.i * 13) % 4) * 0.03}
            radius={0.03}
            seed={s2.i + s2.ti * 10}
            halo={0}
          />
        ))}
      </group>
    </group>
  );
};

/** Crystal chandelier (Parlour): tiers of bulbs and hanging prisms. */
export const CrystalChandelier = (props: { position: V3; drop: number }) => {
  const g = useRef<THREE.Group>(null);
  const prisms = useRef<THREE.InstancedMesh>(null);
  const tiers = useMemo(
    () => [
      { r: 0.75, y: 0, n: 10 },
      { r: 0.5, y: 0.38, n: 8 },
      { r: 0.28, y: 0.7, n: 5 },
    ],
    []
  );
  const prismCount = 120;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (g.current) {
      g.current.rotation.z = swayRef(t) * 0.6;
      g.current.rotation.y = Math.sin(t * 0.1) * 0.05;
    }
    const m = M.crystal() as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 0.4 * ihaunt.power + Math.sin(t * 5) * 0.06;
  });
  const setPrisms = (mesh: THREE.InstancedMesh | null) => {
    prisms.current = mesh;
    if (!mesh) return;
    const o = new THREE.Object3D();
    let k = 0;
    for (const tier of tiers) {
      const per = Math.floor(prismCount / tiers.length);
      for (let i = 0; i < per && k < prismCount; i++, k++) {
        const a = (i / per) * Math.PI * 2;
        const rr = tier.r * (i % 2 ? 1.05 : 0.92);
        const drop = i % 2 ? 0.22 : 0.12;
        o.position.set(Math.cos(a) * rr, tier.y - drop, Math.sin(a) * rr);
        o.rotation.set(0, a, 0);
        o.scale.set(1, i % 3 === 0 ? 1.6 : 1, 1);
        o.updateMatrix();
        mesh.setMatrixAt(k, o.matrix);
      }
    }
    mesh.count = k;
    mesh.instanceMatrix.needsUpdate = true;
  };
  return (
    <group position={props.position}>
      <group ref={g}>
        <Static
          build={(b) => {
            cyl(b, 'tarnishedGold', 0.015, 0.015, props.drop, [0, props.drop / 2 + 0.6, 0], [0, 0, 0], 5);
            cyl(b, 'tarnishedGold', 0.04, 0.07, 1.1, [0, 0.3, 0], [0, 0, 0], 10);
            for (const tier of tiers) {
              b.add('tarnishedGold', new THREE.TorusGeometry(tier.r, 0.018, 6, 36), [0, tier.y, 0], [Math.PI / 2, 0, 0]);
              b.add('crystal', new THREE.TorusGeometry(tier.r * 0.98, 0.008, 4, 48), [0, tier.y - 0.09, 0], [Math.PI / 2, 0, 0]);
            }
          }}
        />
        <mesh material={M.crystal()} position={[0, -0.35, 0]}>
          <octahedronGeometry args={[0.12, 0]} />
        </mesh>
        {tiers.map((tier, ti) => (
          <group key={ti} position={[0, tier.y, 0]}>
            {Array.from({ length: tier.n }, (_, i) => {
              const a = (i / tier.n) * Math.PI * 2;
              return (
                <Candle
                  key={i}
                  position={[Math.cos(a) * tier.r, 0.01, Math.sin(a) * tier.r]}
                  height={0.12}
                  radius={0.022}
                  seed={i * 1.7 + ti}
                  halo={0}
                />
              );
            })}
          </group>
        ))}
        <instancedMesh ref={setPrisms} args={[undefined, undefined, prismCount]} material={M.crystal()}>
          <octahedronGeometry args={[0.017, 0]} />
        </instancedMesh>
      </group>
    </group>
  );
};

// ───────────────────────── lamps ─────────────────────────

/** Hanging hexagonal lantern (ref: passage). Hangs down from `position` by `drop`. */
export const HangingLantern = (props: { position: V3; drop: number; seed?: number }) => {
  const g = useRef<THREE.Group>(null);
  const glow = useMemo(() => glowTexture(), []);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime + (props.seed ?? 0);
    g.current.rotation.z = Math.sin(t * 0.8) * 0.012 + ihaunt.sway * Math.sin(t * 2.6) * 0.05;
  });
  return (
    <group position={props.position}>
      <group ref={g}>
        <Static
          build={(b) => {
            const m = 'brass' as const;
            const y0 = -props.drop - 0.35;
            cyl(b, m, 0.012, 0.012, props.drop, [0, -props.drop / 2, 0], [0, 0, 0], 4);
            b.add(m, new THREE.ConeGeometry(0.24, 0.2, 6), [0, y0 + 0.38, 0]);
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2;
              bx(b, m, [0.018, 0.58, 0.018], [Math.cos(a) * 0.18, y0, Math.sin(a) * 0.18], [0, 0, Math.sin(a) * 0.09]);
            }
            cyl(b, m, 0.16, 0.08, 0.06, [0, y0 - 0.3, 0], [0, 0, 0], 6);
            sph(b, m, 0.04, [0, y0 - 0.38, 0]);
          }}
        />
        <group position={[0, -props.drop - 0.35, 0]}>
          <mesh material={M.lanternGlass()}>
            <cylinderGeometry args={[0.2, 0.15, 0.56, 6, 1, true]} />
          </mesh>
          <sprite scale={[1.2, 1.2, 1]}>
            <spriteMaterial map={glow} color="#ff9a48" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      </group>
    </group>
  );
};

/** Floor lamp with a tasselled fabric shade (ref: portrait wall). */
export const FloorLamp = (props: { position: V3 }) => {
  const glow = useMemo(() => glowTexture(), []);
  return (
    <group position={props.position}>
      <mesh material={M.iron()} position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.2, 0.24, 0.06, 14]} />
      </mesh>
      <mesh material={M.iron()} position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.018, 0.025, 1.55, 8]} />
      </mesh>
      {[0.3, 0.75, 1.2].map((y) => (
        <mesh key={y} material={M.iron()} position={[0, y, 0]}>
          <sphereGeometry args={[0.035, 8, 6]} />
        </mesh>
      ))}
      <mesh material={M.shadeLit()} position={[0, 1.72, 0]}>
        <cylinderGeometry args={[0.17, 0.32, 0.36, 18, 1, true]} />
      </mesh>
      <sprite position={[0, 1.66, 0]} scale={[1.3, 1.3, 1]}>
        <spriteMaterial map={glow} color="#ffb070" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
};

/** Small table lamp. */
export const TableLamp = (props: { position: V3 }) => {
  const glow = useMemo(() => glowTexture(), []);
  return (
    <group position={props.position}>
      <mesh material={M.brass()} position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.1, 12]} />
      </mesh>
      <mesh material={M.brass()} position={[0, 0.2, 0]}>
        <sphereGeometry args={[0.07, 12, 10]} />
      </mesh>
      <mesh material={M.brass()} position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.2, 6]} />
      </mesh>
      <mesh material={M.shadeLit()} position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.1, 0.17, 0.2, 14, 1, true]} />
      </mesh>
      <sprite position={[0, 0.42, 0]} scale={[0.8, 0.8, 1]}>
        <spriteMaterial map={glow} color="#ffb070" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
};

/** Wall sconce with a small fabric shade. Faces +z. */
export const ShadeSconce = (props: { position: V3; rotationY?: number }) => (
  <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]}>
    <mesh material={M.brass()} position={[0, 0, 0.02]}>
      <cylinderGeometry args={[0.06, 0.06, 0.03, 12]} />
    </mesh>
    <mesh material={M.brass()} position={[0, 0.06, 0.12]} rotation={[0.9, 0, 0]}>
      <cylinderGeometry args={[0.012, 0.012, 0.25, 6]} />
    </mesh>
    <mesh material={M.shadeLit()} position={[0, 0.22, 0.2]}>
      <cylinderGeometry args={[0.07, 0.12, 0.16, 12, 1, true]} />
    </mesh>
  </group>
);

// ───────────────────────── pooled practical lights ─────────────────────────

/**
 * A fixed number of real point lights, re-assigned every frame to the light
 * anchors nearest the camera. Fades in/out on reassignment, so there is no
 * popping and the shader light count never changes.
 */
export const LightPool = (props: { count: number }) => {
  const lights = useRef<Array<THREE.PointLight | null>>([]);
  const state = useMemo(
    () => ({
      slot: Array.from({ length: props.count }, () => -1),
      level: Array.from({ length: props.count }, () => 0),
    }),
    [props.count]
  );
  const anchors = LIGHT_ANCHORS;
  const scored = useMemo(() => anchors.map((_, i) => ({ i, s: 0 })), [anchors]);

  useFrame(({ camera, clock }, dt) => {
    const t = clock.elapsedTime;
    const cp = camera.position;
    for (const e of scored) {
      const a = anchors[e.i];
      if (!a) continue;
      const dx = a.pos[0] - cp.x;
      const dy = (a.pos[1] - cp.y) * 1.6; // floors matter more than distance
      const dz = a.pos[2] - cp.z;
      e.s = (a.intensity * (a.room ? Math.min(1, roomLight[a.room]) : 1)) / (1 + dx * dx + dy * dy + dz * dz);
    }
    scored.sort((p, q) => q.s - p.s);
    const want = new Set(scored.slice(0, props.count).map((e) => e.i));
    const rate = Math.min(1, dt * 4);

    // fade out slots whose anchor is no longer wanted; free them at zero
    for (let k = 0; k < props.count; k++) {
      const a = state.slot[k] ?? -1;
      if (a >= 0 && !want.has(a)) {
        state.level[k] = Math.max(0, (state.level[k] ?? 0) - rate);
        if ((state.level[k] ?? 0) <= 0) state.slot[k] = -1;
      } else if (a >= 0) {
        state.level[k] = Math.min(1, (state.level[k] ?? 0) + rate);
      }
    }
    // assign newly wanted anchors to free slots
    for (const i of want) {
      if (state.slot.includes(i)) continue;
      const free = state.slot.indexOf(-1);
      if (free < 0) break;
      state.slot[free] = i;
      state.level[free] = 0;
    }
    for (let k = 0; k < props.count; k++) {
      const L = lights.current[k];
      if (!L) continue;
      const a = anchors[state.slot[k] ?? -1];
      if (!a) {
        L.intensity = 0;
        continue;
      }
      const ph = t * 9 + k * 13.1;
      const fl = 1 - a.flicker * (0.12 + Math.sin(ph) * 0.05 + Math.sin(ph * 2.7) * 0.05 + Math.sin(t * 1.7 + k) * 0.03);
      L.position.set(a.pos[0], a.pos[1], a.pos[2]);
      L.color.set(a.color);
      L.distance = a.distance;
      L.intensity = a.intensity * (state.level[k] ?? 0) * fl * ihaunt.power * (a.passage ? game.warm : 1) * (a.room ? roomLight[a.room] : 1);
    }
  });

  return (
    <>
      {Array.from({ length: props.count }, (_, k) => (
        <pointLight
          key={k}
          ref={(l) => {
            lights.current[k] = l;
          }}
          intensity={0}
          decay={1.7}
        />
      ))}
    </>
  );
};
