import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Static } from '../props/Static';
import { bx, cyl } from '../props/builders';
import { M } from '../materials';
import { H, PARLOR, PLACE, SECRET } from '../layout';
import { player } from '../playerState';
import { creak, musicBox } from '../../audio/ambience';

// Things that make the nursery a nursery: an old crib that rocks when you are
// not looking, a broken mobile, words on the wall, small hands on the plaster
// leading to the panel that should not open.

const { x0, x1 } = PARLOR;

/** The panel in the left wall: plaster and wainscot like the rest, until it moves. */
export const SecretPanel = () => (
  <group position={[x0, H, SECRET.z]}>
    <group name="secretPanel">
      <mesh position={[-0.07, 1.25, 0]} material={M.brownWall()}>
        <boxGeometry args={[0.12, 2.5, SECRET.w]} />
      </mesh>
      <mesh position={[0.0, 0.53, 0]} material={M.darkWood()}>
        <boxGeometry args={[0.04, 1.05, SECRET.w]} />
      </mesh>
      <mesh position={[0.03, 1.03, 0]} material={M.darkWood()}>
        <boxGeometry args={[0.08, 0.08, SECRET.w]} />
      </mesh>
      {/* the hairline seam you only notice once you know */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[0.005, 1.25, (s * SECRET.w) / 2]}
          material={M.iron()}
        >
          <boxGeometry args={[0.01, 2.5, 0.012]} />
        </mesh>
      ))}
    </group>
  </group>
);

const scrawlTexture = () => {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    g.clearRect(0, 0, 1024, 512);
    g.fillStyle = 'rgba(70,12,8,0.88)';
    g.font = 'bold 150px "Times New Roman", serif';
    const words = ['REMEMBER', 'ME'];
    words.forEach((w, row) => {
      let x = row ? 380 : 80;
      for (const ch of w) {
        g.save();
        g.translate(x, 190 + row * 190 + (Math.random() - 0.5) * 24);
        g.rotate((Math.random() - 0.5) * 0.22);
        g.fillText(ch, 0, 0);
        g.restore();
        // drips
        for (let k = 0; k < 2; k++) {
          const dx = x + 20 + Math.random() * 60;
          const len = 30 + Math.random() * 110;
          g.fillRect(dx, 190 + row * 190, 4 + Math.random() * 3, len);
          g.beginPath();
          g.arc(dx + 3, 190 + row * 190 + len, 5, 0, Math.PI * 2);
          g.fill();
        }
        x += 104 + Math.random() * 10;
      }
    });
    // tally marks, like someone counting days
    g.strokeStyle = 'rgba(40,10,6,0.7)';
    g.lineWidth = 5;
    for (let i = 0; i < 17; i++) {
      const tx = 70 + i * 26 + Math.floor(i / 5) * 18;
      g.beginPath();
      g.moveTo(tx, 450);
      g.lineTo(tx + (i % 5 === 4 ? -92 : 4), i % 5 === 4 ? 420 : 500);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const handTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = 'rgba(40,16,10,0.75)';
    g.beginPath();
    g.ellipse(64, 76, 20, 24, 0, 0, Math.PI * 2);
    g.fill();
    for (let f = 0; f < 5; f++) {
      const a = -2.5 + f * 0.45;
      g.beginPath();
      g.ellipse(
        64 + Math.cos(a) * 34,
        76 + Math.sin(a) * 36,
        6,
        13,
        a + Math.PI / 2,
        0,
        Math.PI * 2
      );
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const MOBILE_SHAPES = 5;

export const NurseryHorrors = () => {
  const { camera } = useThree();
  const scrawl = useMemo(() => scrawlTexture(), []);
  const hand = useMemo(() => handTexture(), []);
  const crib = useRef<THREE.Group>(null);
  const mobile = useRef<THREE.Group>(null);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const run = useRef({
    rock: 0,
    spin: 0,
    noteAt: 0,
    note: 0,
    creakAt: 0,
    clock: 0,
  });
  const C = PLACE.crib;

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const r = run.current;
    r.clock += dt;
    const near =
      player.y > 2.2 &&
      player.z < PARLOR.z1 &&
      Math.hypot(player.x - C.x, player.z - C.z) < 6;
    camera.getWorldDirection(fwd);
    const dx = C.x - camera.position.x;
    const dz = C.z - camera.position.z;
    const seen = (fwd.x * dx + fwd.z * dz) / (Math.hypot(dx, dz) || 1) > 0.55;
    // the crib rocks only while your back is turned, and stops dead when you look
    if (near && !seen) {
      r.rock += dt;
      if (r.clock > r.creakAt) {
        r.creakAt = r.clock + 1.3;
        creak(0.07);
      }
    }
    if (crib.current)
      crib.current.rotation.z = seen
        ? crib.current.rotation.z * 0.9
        : Math.sin(r.rock * 2.4) * 0.05;
    // the mobile turns on its own; a broken lullaby when you stand close
    r.spin += dt * (near ? 0.35 : 0.08);
    if (mobile.current) mobile.current.rotation.y = r.spin;
    if (
      near &&
      Math.hypot(player.x - C.x, player.z - C.z) < 2.6 &&
      r.clock > r.noteAt
    ) {
      const tune = [784, 659, 587, 659, 523, 0, 494, 523, 0, 0];
      const f = tune[r.note % tune.length] ?? 0;
      if (f) musicBox(f * 0.98, 0.1);
      r.note++;
      r.noteAt = r.clock + 0.55 + (r.note % tune.length === 0 ? 2.5 : 0);
    }
  });

  return (
    <group>
      {/* the crib: dark turned posts, bars, a stained mattress */}
      <group position={[C.x, H, C.z]} rotation={[0, C.rot, 0]}>
        <group ref={crib}>
          <Static
            build={(b) => {
              for (const sx of [-0.66, 0.66])
                for (const sz of [-0.38, 0.38]) {
                  bx(b, 'darkWood', [0.06, 1.05, 0.06], [sx, 0.52, sz]);
                  cyl(
                    b,
                    'darkWood',
                    0.04,
                    0.035,
                    0.07,
                    [sx, 1.08, sz],
                    [0, 0, 0],
                    8
                  );
                }
              for (const sz of [-0.38, 0.38]) {
                bx(b, 'darkWood', [1.32, 0.05, 0.05], [0, 0.95, sz]);
                bx(b, 'darkWood', [1.32, 0.05, 0.05], [0, 0.3, sz]);
                for (let i = 0; i < 13; i++)
                  bx(
                    b,
                    'darkWood',
                    [0.022, 0.62, 0.022],
                    [-0.6 + i * 0.1, 0.63, sz]
                  );
              }
              for (const sx of [-0.66, 0.66]) {
                bx(b, 'darkWood', [0.05, 0.05, 0.76], [sx, 0.95, 0]);
                for (let i = 0; i < 6; i++)
                  bx(
                    b,
                    'darkWood',
                    [0.022, 0.62, 0.022],
                    [sx, 0.63, -0.3 + i * 0.12]
                  );
              }
              bx(b, 'sheet', [1.24, 0.1, 0.7], [0, 0.36, 0]);
              bx(b, 'sheet', [0.3, 0.07, 0.42], [-0.42, 0.44, 0], [0, 0, 0.1]);
              // a crumpled little blanket half over the rail
              bx(
                b,
                'redVelvet',
                [0.5, 0.02, 0.8],
                [0.25, 0.43, 0.05],
                [0.12, 0.2, 0.05]
              );
              bx(
                b,
                'redVelvet',
                [0.45, 0.32, 0.02],
                [0.28, 0.62, 0.4],
                [0, 0.2, 0.08]
              );
            }}
          />
        </group>
        {/* the mobile on its crooked stand */}
        <Static
          build={(b) => {
            bx(b, 'iron', [0.03, 1.35, 0.03], [-0.66, 1.1, -0.38]);
            bx(
              b,
              'iron',
              [0.7, 0.025, 0.025],
              [-0.33, 1.77, -0.2],
              [0, -0.5, 0.06]
            );
          }}
        />
        <group ref={mobile} position={[0, 1.74, 0]}>
          {Array.from({ length: MOBILE_SHAPES }, (_, i) => {
            const a = (i / MOBILE_SHAPES) * Math.PI * 2;
            const len = 0.18 + (i % 3) * 0.08;
            return (
              <group
                key={i}
                position={[Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24]}
              >
                <mesh position={[0, -len / 2, 0]} material={M.iron()}>
                  <boxGeometry args={[0.004, len, 0.004]} />
                </mesh>
                <mesh
                  position={[0, -len - 0.04, 0]}
                  rotation={[0, a, i % 2 ? 0.6 : 0]}
                  material={i % 2 ? M.tarnishedGold() : M.wax()}
                >
                  {i % 2 ? (
                    <octahedronGeometry args={[0.045, 0]} />
                  ) : (
                    <sphereGeometry args={[0.04, 8, 6]} />
                  )}
                </mesh>
              </group>
            );
          })}
          <mesh material={M.darkWood()}>
            <torusGeometry args={[0.24, 0.008, 4, 24]} />
          </mesh>
        </group>
      </group>

      {/* words on the wall by the window */}
      <mesh
        position={[x1 - 0.02, H + 1.75, -31.9]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <planeGeometry args={[2.2, 1.1]} />
        <meshStandardMaterial
          map={scrawl}
          emissive="#5a0a06"
          emissiveMap={scrawl}
          emissiveIntensity={0.7}
          transparent
          depthWrite={false}
          roughness={1}
        />
      </mesh>
      {/* small handprints, lower and lower, leading to the panel */}
      {(
        [
          [-33.4, 1.25, 0.2],
          [-34.3, 1.05, -0.3],
          [-36.5, 0.95, 0.4],
          [-37.05, 0.75, -0.2],
          [-37.2, 1.45, 0.9],
        ] as Array<[number, number, number]>
      ).map(([z, y, rot], i) => (
        <mesh
          key={i}
          position={[x0 + 0.075, H + y, z]}
          rotation={[0, Math.PI / 2, rot]}
        >
          <planeGeometry args={[0.2, 0.22]} />
          <meshStandardMaterial
            map={hand}
            transparent
            depthWrite={false}
            roughness={1}
          />
        </mesh>
      ))}
    </group>
  );
};
