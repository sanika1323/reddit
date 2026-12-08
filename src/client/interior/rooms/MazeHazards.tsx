import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Toy3D } from '../props/Toys3D';
import { TOY_HEIGHT } from '../props/toyKit';
import { H, MAZE } from '../layout';
import { player } from '../playerState';
import { fx, say, startScare } from '../fx';
import { HAZARD_RADIUS, maze, mazeState, type Hazard } from '../maze';
import { clock, trap } from '../run';
import { neckGrind, staticBurst } from '../../audio/ambience';
import { toySound } from '../../audio/toys';

// Her toys, left lying on the floor of the Forgotten Maze. They are not
// decoration: step on one and the floor gives way to her and the house keeps
// you. They twitch as you come close.

const SCALE = 0.55;
const BLOCK_COLORS = ['#7a2a22', '#2c4a6e', '#8a7a3a'];

const Blocks = () => (
  <group>
    {BLOCK_COLORS.map((c, i) => (
      <mesh key={c} position={[(i - 1) * 0.11, 0.045, (i % 2) * 0.06]} rotation={[0, i * 0.7, 0]} castShadow>
        <boxGeometry args={[0.09, 0.09, 0.09]} />
        <meshStandardMaterial color={c} roughness={0.85} />
      </mesh>
    ))}
    <mesh position={[0, 0.135, 0.02]} rotation={[0, 0.3, 0.2]}>
      <boxGeometry args={[0.09, 0.09, 0.09]} />
      <meshStandardMaterial color="#c9bfa8" roughness={0.85} />
    </mesh>
  </group>
);

const HazardToy = (p: { h: Hazard }) => {
  const { h } = p;
  return (
    <group position={[h.x, H, h.z]} rotation={[0, h.rotY, 0]}>
      {h.kind === 'blocks' ? (
        <Blocks />
      ) : (
        // lying on its side, as if dropped and forgotten
        <group position={[0, 0.07, 0]} rotation={[0, 0, Math.PI / 2]} scale={SCALE}>
          <group position={[0, -TOY_HEIGHT[h.kind] * 0.1, 0]}>
            <Toy3D kind={h.kind} />
          </group>
        </group>
      )}
    </group>
  );
};

export const MazeHazards = () => {
  const hazards = useMemo(() => [...maze.hazards], []);
  const root = useRef<THREE.Group>(null);
  const run = useRef({ warned: false, tripped: -1, t: 0 });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const r = run.current;
    const inMaze =
      player.y > 2.2 && player.x > MAZE.x0 - 0.2 && player.x < MAZE.x1 + 0.2 && player.z > MAZE.z0 - 0.2 && player.z < MAZE.z1 + 0.2;

    if (inMaze && !r.warned && mazeState.revealed) {
      r.warned = true;
      say("Her toys are everywhere. Don't step on them.");
    }

    // the trap is sprung: the toy jerks up off the floor, she is in your face, then the dark
    if (r.tripped >= 0) {
      r.t += dt;
      const g = root.current?.children[r.tripped];
      if (g) {
        g.position.y = H + Math.min(0.5, r.t * 1.4);
        g.rotation.x = Math.sin(r.t * 30) * 0.4;
      }
      player.shake = Math.max(player.shake, 0.5);
      if (r.t > 1.5 && !clock.over) trap('maze');
      return;
    }
    if (clock.over || !inMaze) return;

    hazards.forEach((h, i) => {
      const g = root.current?.children[i];
      const d = Math.hypot(player.x - h.x, player.z - h.z);
      // they twitch when you come close
      if (g && d < 1.3) g.rotation.y = h.rotY + (Math.random() < 0.04 ? (Math.random() - 0.5) * 0.5 : 0);
      if (d < HAZARD_RADIUS && r.tripped < 0) {
        r.tripped = i;
        r.t = 0;
        player.locked = true;
        toySound(h.kind === 'blocks' ? 'soldier' : h.kind, false);
        staticBurst(0.9, 0.25);
        neckGrind(0.6, 0.4);
        fx.distort = 1;
        startScare();
      }
    });
  });

  return (
    <group ref={root} name="mazeHazards">
      {hazards.map((h, i) => (
        <HazardToy key={i} h={h} />
      ))}
    </group>
  );
};
