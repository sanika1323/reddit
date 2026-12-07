import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { Static } from '../props/Static';
import { bx, cyl, sph, turned } from '../props/builders';
import { moulding, wainscot, wallX, wallZ } from './shell';
import { CORRIDOR, GALLERY, H, HALL, HALL_DOOR, PLACE, STAIRS } from '../layout';
import { oilPainting } from '../textures';
import { SwingDoors } from '../props/SwingDoors';
import {
  Candle,
  CrystalChandelier,
  FloorLamp,
  IronChandelier,
  TableCandelabra,
  TableLamp,
  WallCandelabra,
} from '../props/Lights';
import {
  Chesterfield,
  CoffeeTable,
  DiningSet,
  Wingback,
  Column,
  Frame,
  Organ,
  RedArmchair,
  SideTable,
  Stool,
  WritingTable,
} from '../props/Furniture';
import { PhotoDoll, RockingChair } from '../props/Doll';
import { Sanduk } from '../props/Sanduk';
import { M } from '../materials';
import { FloorMist, FogSheet } from '../props/Fog';
import { Cobweb, Debris, Drape, DustMotes, DustSheet, FloorPatch, LightShaft, MoonWindow, WebSheet } from '../props/Decor';

const RISE = H / STAIRS.risers;
const TREAD = (STAIRS.zBottom - STAIRS.zTop) / STAIRS.risers;
const STAIR_W = STAIRS.x1 - STAIRS.x0;
const STAIR_CX = (STAIRS.x0 + STAIRS.x1) / 2;
const SLOPE = Math.atan2(H, STAIRS.zBottom - STAIRS.zTop);
const RAIL_H = 0.95;

/** Room shell: floor, walls, wainscot, mouldings, ceiling, gallery and staircase. */
const HallShell = () => (
  <Static
    build={(b) => {
      const { x0, x1, z0, z1, ceil } = HALL;
      // walls (solid; windows and doors are mounted in front of them)
      // left wall, with the doorway to her bedroom
      const dz0 = HALL_DOOR.z - HALL_DOOR.width / 2;
      const dz1 = HALL_DOOR.z + HALL_DOOR.width / 2;
      wallX(b, 'tealWall', x0, z0, dz0, 0, ceil, 1);
      wallX(b, 'tealWall', x0, dz1, z1, 0, ceil, 1);
      wallX(b, 'tealWall', x0, dz0, dz1, HALL_DOOR.height, ceil, 1);
      wallX(b, 'tealWall', x1, z0, z1, 0, ceil, -1);
      // front wall, with the doorway out of the house
      wallZ(b, 'tealWall', z1, x0, -1.0, 0, ceil, -1);
      wallZ(b, 'tealWall', z1, 1.0, x1, 0, ceil, -1);
      wallZ(b, 'tealWall', z1, -1.0, 1.0, 3.2, ceil, -1);
      // back wall with the passage opening at gallery level
      wallZ(b, 'tealWall', z0, x0, x1, 0, H, 1);
      wallZ(b, 'tealWall', z0, x0, CORRIDOR.x0, H, ceil, 1);
      wallZ(b, 'tealWall', z0, CORRIDOR.x1, x1, H, ceil, 1);
      wallZ(b, 'tealWall', z0, CORRIDOR.x0, CORRIDOR.x1, H + 3.0, ceil, 1);
      // ground-floor wainscot all round
      wainscot(b, 'blackWood', { axis: 'x', at: x0, from: z0, to: HALL_DOOR.z - HALL_DOOR.width / 2 - 0.1, side: 1 }, 0, 1.3);
      wainscot(b, 'blackWood', { axis: 'x', at: x0, from: HALL_DOOR.z + HALL_DOOR.width / 2 + 0.1, to: z1, side: 1 }, 0, 1.3);
      wainscot(b, 'blackWood', { axis: 'x', at: x1, from: z0, to: z1, side: -1 }, 0, 1.3);
      wainscot(b, 'blackWood', { axis: 'z', at: z0, from: x0, to: x1, side: 1 }, 0, 1.3);
      wainscot(b, 'blackWood', { axis: 'z', at: z1, from: x0, to: -1.4, side: -1 }, 0, 1.3);
      wainscot(b, 'blackWood', { axis: 'z', at: z1, from: 1.4, to: x1, side: -1 }, 0, 1.3);
      // gallery-level wainscot (back wall and the side walls behind the gallery)
      wainscot(b, 'blackWood', { axis: 'z', at: z0, from: x0, to: CORRIDOR.x0 - 0.25, side: 1 }, H, 1.1);
      wainscot(b, 'blackWood', { axis: 'z', at: z0, from: CORRIDOR.x1 + 0.25, to: x1, side: 1 }, H, 1.1);
      wainscot(b, 'blackWood', { axis: 'x', at: x0, from: z0, to: GALLERY.z1, side: 1 }, H, 1.1);
      wainscot(b, 'blackWood', { axis: 'x', at: x1, from: z0, to: GALLERY.z1, side: -1 }, H, 1.1);
      // string course at the upper-floor line + crown at the ceiling
      for (const y of [H - 0.15, ceil - 0.3]) {
        moulding(b, 'blackWood', { axis: 'x', at: x0, from: z0, to: z1, side: 1 }, y);
        moulding(b, 'blackWood', { axis: 'x', at: x1, from: z0, to: z1, side: -1 }, y);
        moulding(b, 'blackWood', { axis: 'z', at: z1, from: x0, to: x1, side: -1 }, y);
      }
      moulding(b, 'blackWood', { axis: 'z', at: z0, from: x0, to: x1, side: 1 }, ceil - 0.3);
      // passage arch surround
      bx(b, 'blackWood', [0.22, 3.1, 0.2], [CORRIDOR.x0 - 0.11, H + 1.55, z0 + 0.08]);
      bx(b, 'blackWood', [0.22, 3.1, 0.2], [CORRIDOR.x1 + 0.11, H + 1.55, z0 + 0.08]);
      bx(b, 'blackWood', [3.7, 0.3, 0.24], [0, H + 3.12, z0 + 0.1]);
      sph(b, 'blackWood', 0.16, [0, H + 3.35, z0 + 0.12], [1.4, 1, 0.6]);

      // floor + ceiling
      b.add('hallFloor', new THREE.PlaneGeometry(x1 - x0, z1 - z0), [0, 0, (z0 + z1) / 2], [-Math.PI / 2, 0, 0]);
      b.add('ceilingDark', new THREE.PlaneGeometry(x1 - x0, z1 - z0), [0, ceil, (z0 + z1) / 2], [Math.PI / 2, 0, 0]);
      for (let z = z0 + 1.7; z < z1; z += 3.4) bx(b, 'blackWood', [x1 - x0, 0.35, 0.3], [0, ceil - 0.17, z]);
      // ceiling rose for the chandelier
      cyl(b, 'blackWood', 0.6, 0.75, 0.12, [PLACE.hallChandelier.x, ceil - 0.06, PLACE.hallChandelier.z], [0, 0, 0], 24);

      // ── gallery ──
      const gz = (GALLERY.z0 + GALLERY.z1) / 2;
      const gd = GALLERY.z1 - GALLERY.z0;
      bx(b, 'blackWood', [x1 - x0, 0.4, gd], [0, H - 0.2, gz], [0, 0, 0], 1);
      b.add('galleryFloor', new THREE.PlaneGeometry(x1 - x0, gd), [0, H + 0.004, gz], [-Math.PI / 2, 0, 0]);
      // fascia + mouldings on the gallery edge
      bx(b, 'blackWood', [x1 - x0, 0.62, 0.12], [0, H - 0.3, GALLERY.z1 + 0.05]);
      bx(b, 'blackWood', [x1 - x0, 0.08, 0.2], [0, H - 0.04, GALLERY.z1 + 0.08]);
      bx(b, 'blackWood', [x1 - x0, 0.06, 0.18], [0, H - 0.58, GALLERY.z1 + 0.07]);
      // beams under the gallery
      for (let x = x0 + 1.5; x < x1; x += 3) bx(b, 'blackWood', [0.2, 0.2, gd], [x, H - 0.5, gz]);

      // balustrade along the gallery edge (gap where the stairs arrive)
      const rail = (a: number, c: number) => {
        const len = c - a;
        const mid = (a + c) / 2;
        const z = GALLERY.z1 - 0.06;
        bx(b, 'blackWood', [len, 0.08, 0.14], [mid, H + RAIL_H, z]);
        bx(b, 'blackWood', [len, 0.05, 0.1], [mid, H + 0.09, z]);
        const n = Math.round(len / 0.17);
        for (let i = 1; i < n; i++) b.add('blackWood', turned(RAIL_H - 0.12, 0.04), [a + (i * len) / n, H + 0.11, z]);
      };
      rail(x0, STAIRS.x0);
      rail(STAIRS.x1, x1);
      for (const x of [x0 + 0.1, STAIRS.x0, STAIRS.x1, x1 - 0.1]) {
        bx(b, 'blackWood', [0.2, RAIL_H + 0.1, 0.2], [x, H + (RAIL_H + 0.1) / 2, GALLERY.z1 - 0.06]);
        sph(b, 'blackWood', 0.11, [x, H + RAIL_H + 0.2, GALLERY.z1 - 0.06]);
      }

      // ── staircase ──
      for (let i = 0; i < STAIRS.risers; i++) {
        const top = (i + 1) * RISE;
        const zf = STAIRS.zBottom - i * TREAD;
        const flare = i < 2 ? (2 - i) * 0.22 : 0; // flared bottom steps
        const w = STAIR_W + flare * 2;
        bx(b, 'darkWood', [w, top, TREAD], [STAIR_CX, top / 2, zf - TREAD / 2], [0, 0, 0], 1);
        bx(b, 'blackWood', [w + 0.04, 0.035, TREAD + 0.04], [STAIR_CX, top - 0.017, zf - TREAD / 2 + 0.02]);
        if (flare > 0) {
          for (const sx of [-1, 1]) {
            cyl(b, 'darkWood', TREAD / 2, TREAD / 2, top, [STAIR_CX + sx * (w / 2), top / 2, zf - TREAD / 2], [0, 0, 0], 12);
          }
        }
      }
      // stringers + handrails + balusters on both sides
      const L = Math.hypot(H, STAIRS.zBottom - STAIRS.zTop);
      const midZ = (STAIRS.zBottom + STAIRS.zTop) / 2;
      for (const sx of [STAIRS.x0, STAIRS.x1]) {
        bx(b, 'blackWood', [0.12, 0.38, L], [sx, H / 2 + 0.05, midZ], [SLOPE, 0, 0]);
        bx(b, 'blackWood', [0.1, 0.09, L + 0.2], [sx, H / 2 + RAIL_H, midZ], [SLOPE, 0, 0]);
        for (let i = 1; i < STAIRS.risers; i++) {
          const zc = STAIRS.zBottom - (i + 0.5) * TREAD;
          const base = (i + 1) * RISE;
          const railY = H / 2 + RAIL_H + (midZ - zc) * Math.tan(SLOPE);
          b.add('blackWood', turned(railY - base - 0.04, 0.035), [sx, base, zc]);
        }
      }
      // newel posts: big carved ones at the bottom, plain at the top
      for (const sx of [STAIRS.x0 - 0.3, STAIRS.x1 + 0.3]) {
        const z = STAIRS.zBottom - 0.2;
        bx(b, 'blackWood', [0.32, 0.4, 0.32], [sx, 0.2, z]);
        b.add('blackWood', turned(1.0, 0.13), [sx, 0.4, z]);
        bx(b, 'blackWood', [0.3, 0.12, 0.3], [sx, 1.43, z]);
        sph(b, 'blackWood', 0.15, [sx, 1.64, z]);
        cyl(b, 'blackWood', 0.03, 0.07, 0.25, [sx, 1.86, z], [0, 0, 0], 8);
        // short rail from newel into the stair handrail
        bx(b, 'blackWood', [0.32, 0.08, 0.1], [(sx + (sx < STAIR_CX ? STAIRS.x0 : STAIRS.x1)) / 2, 1.2, z], [0, 0, 0]);
      }
      for (const sx of [STAIRS.x0, STAIRS.x1]) {
        bx(b, 'blackWood', [0.2, 1.1, 0.2], [sx, H + 0.55, STAIRS.zTop + 0.05]);
        sph(b, 'blackWood', 0.11, [sx, H + 1.2, STAIRS.zTop + 0.05]);
      }
    }}
  />
);

export const Hall = () => {
  const photo = useTexture('/family-photo.webp');
  photo.colorSpace = THREE.SRGBColorSpace;
  const art = useMemo(() => [oilPainting(5), oilPainting(17)], []);
  const ch = PLACE.hallChandelier;
  return (
    <group>
      <HallShell />

      {/* fog: mist hugging the stone floor, a blue haze hanging in the air */}
      <FloorMist center={[0, 0, (HALL.z0 + HALL.z1) / 2]} size={[HALL.x1 - HALL.x0, HALL.z1 - HALL.z0]} color="#6f7f8e" opacity={0.2} />
      <FogSheet position={[0, 3.2, -10.5]} size={[HALL.x1 - HALL.x0, 6.5]} color="#5c7590" opacity={0.2} vertical scale={0.22} seed={4} />
      <FogSheet position={[0, 3.0, -4.5]} size={[HALL.x1 - HALL.x0, 6]} color="#5c7590" opacity={0.14} vertical scale={0.2} seed={5} />
      <FogSheet position={[0, H + 2.5, -12.6]} size={[HALL.x1 - HALL.x0, 4.5]} color="#5c7590" opacity={0.16} vertical scale={0.25} seed={6} />
      <FogSheet position={[5.8, 4.2, -5.4]} size={[8, 8]} color="#9fb2d2" opacity={0.14} vertical rotationY={Math.PI / 2} scale={0.25} seed={7} />

      {/* the sanduk — dusty, padlocked, waiting */}
      <Sanduk position={[PLACE.sanduk.x, 0, PLACE.sanduk.z]} rotationY={PLACE.sanduk.rot} />
      <Candle position={[PLACE.sanduk.x - 0.9, 0, PLACE.sanduk.z + 0.7]} height={0.32} radius={0.04} seed={31} />
      <Candle position={[PLACE.sanduk.x - 0.7, 0, PLACE.sanduk.z + 0.9]} height={0.18} radius={0.035} seed={32} />

      {/* sitting room (ref: Victorian parlour): sofas, coffee table, rug, warm lamps */}
      <mesh position={[PLACE.coffeeTable.x - 0.6, 0.006, PLACE.coffeeTable.z]} rotation={[-Math.PI / 2, 0, 0]} material={M.rug()}>
        <planeGeometry args={[4.2, 3.4]} />
      </mesh>
      <Chesterfield position={[PLACE.sofa2.x, 0, PLACE.sofa2.z]} rotationY={PLACE.sofa2.rot} fabric="rustTuft" />
      <CoffeeTable position={[PLACE.coffeeTable.x, 0, PLACE.coffeeTable.z]} />
      <Candle position={[PLACE.coffeeTable.x + 0.3, 0.49, PLACE.coffeeTable.z + 0.1]} height={0.1} radius={0.03} seed={34} />
      <Wingback position={[PLACE.armchair.x, 0, PLACE.armchair.z]} rotationY={PLACE.armchair.rot} />
      <SideTable position={[PLACE.sofa2.x - 1.75, 0, PLACE.sofa2.z]} />
      <TableLamp position={[PLACE.sofa2.x - 1.75, 0.745, PLACE.sofa2.z]} />
      <FloorLamp position={[PLACE.coffeeTable.x - 1.6, 0, PLACE.coffeeTable.z + 1.6]} />
      <DustSheet position={[-6.3, 0, -12.7]} rotationY={0.1} size={[2.4, 0.95, 1.0]} back={0.35} seed={11} />

      {/* the dining table, still set, under its own chandelier */}
      <DiningSet position={[PLACE.diningTable.x, 0, PLACE.diningTable.z]} />
      <TableCandelabra position={[PLACE.diningTable.x, 0.83, PLACE.diningTable.z]} arms={5} />
      <CrystalChandelier position={[PLACE.diningChandelier.x, PLACE.diningChandelier.y, PLACE.diningChandelier.z]} drop={HALL.ceil - PLACE.diningChandelier.y - 0.95} />
      <WebSheet position={[PLACE.diningTable.x + 1.2, 1.05, PLACE.diningTable.z - 0.7]} rotation={[0, 0.2, 0]} size={[1.0, 0.7]} />

      {/* dead potted shrubs at the foot of the stairs */}
      {[STAIRS.x0 - 0.75, STAIRS.x1 + 0.8].map((x) => (
        <Static
          key={x}
          position={[x, 0, STAIRS.zBottom + 0.5]}
          build={(b) => {
            cyl(b, 'iron', 0.22, 0.16, 0.45, [0, 0.22, 0], [0, 0, 0], 14);
            for (let i = 0; i < 16; i++) {
              const a = (i / 16) * Math.PI * 2;
              const lean = 0.3 + (i % 4) * 0.12;
              cyl(b, 'deadPlant', 0.005, 0.009, 0.75, [Math.cos(a) * 0.12, 0.75, Math.sin(a) * 0.12], [Math.sin(a) * lean, 0, -Math.cos(a) * lean], 4);
            }
          }}
        />
      ))}
      {/* family paintings either side of the front door */}
      <Frame position={[-5.5, 3.1, HALL.z1 - 0.05]} rotationY={Math.PI} width={1.5} height={1.9} map={art[0]!} gilt />
      <Frame position={[5.5, 3.1, HALL.z1 - 0.05]} rotationY={Math.PI} width={1.5} height={1.9} map={art[1]!} gilt />
      <Frame position={[HALL.x0 + 0.05, 3.0, -2.4]} rotationY={Math.PI / 2} width={1.5} height={1.9} map={art[1]!} gilt />
      <Frame position={[HALL.x0 + 0.05, 6.8, -6.0]} rotationY={Math.PI / 2} width={1.8} height={2.3} map={art[0]!} gilt />

      {/* front doors, sealed behind you, with a fanlight above */}
 {/* outside the front door: the night, the mist, the drive */}
      <mesh position={[0, 2.4, HALL.z1 + 3.2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[7, 6]} />
        <meshBasicMaterial color="#0d1626" fog={false} />
      </mesh>
      <mesh position={[0, 0.01, HALL.z1 + 1.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4, 3.2]} />
        <meshStandardMaterial color="#1a1c1e" roughness={1} />
      </mesh>
      <SwingDoors which="front" position={[0, 0, HALL.z1 - 0.05]} rotationY={Math.PI} width={2.0} height={3.2} />
      <MoonWindow position={[0, 3.62, HALL.z1 - 0.05]} rotationY={Math.PI} width={2.0} height={0.75} />
      {/* the only other door on this floor: far left wall, well away from the stairs */}
      <SwingDoors which="bedroom" position={[HALL.x0 + 0.05, 0, HALL_DOOR.z]} rotationY={Math.PI / 2} width={HALL_DOOR.width} height={HALL_DOOR.height} />

      {/* tall window on the right, moonlight pouring across the floor */}
      <MoonWindow position={[HALL.x1 - 0.03, 5.3, -5.1]} rotationY={-Math.PI / 2} width={3.0} height={3.9} />
      <Drape position={[HALL.x1 - 0.12, 9.55, -6.95]} rotationY={-Math.PI / 2} width={0.9} height={4.6} gather={0.5} />
      <Drape position={[HALL.x1 - 0.12, 9.55, -3.25]} rotationY={-Math.PI / 2} width={0.9} height={4.2} gather={0.2} />
      <LightShaft from={[9.6, 7.2, -5.1]} to={[4.4, 0.85, -5.6]} width={2.4} opacity={0.2} />
      <FloorPatch position={[4.6, 0.84, -5.4]} size={[2.6, 1.6]} opacity={0.22} />
      <DustMotes position={[7.0, 3.6, -5.4]} size={[5.5, 6, 3]} count={40} />
      {/* window above the gallery */}
      <MoonWindow position={[4.9, H + 1.05, HALL.z0 + 0.03]} width={2.4} height={3.3} />
      <LightShaft from={[4.9, H + 2.6, -13.8]} to={[3.6, H + 0.02, -11.6]} width={1.5} opacity={0.16} />


      {/* candelabra on the stair newel, lighting the climb */}
      <TableCandelabra position={[STAIRS.x1 + 0.3, 1.98, STAIRS.zBottom - 0.2]} arms={3} scale={0.9} />

      {/* columns under the gallery */}
      {PLACE.columns.map((x) => (
        <Column key={x} position={[x, 0, GALLERY.z1 - 0.05]} height={H - 0.4} />
      ))}

      {/* iron chandelier */}
      <IronChandelier position={[ch.x, ch.y, ch.z]} drop={HALL.ceil - ch.y - 0.15} />
      <WebSheet position={[ch.x + 0.4, ch.y + 0.5, ch.z + 0.3]} rotation={[0.2, 0.6, 0]} size={[1.2, 0.9]} />

      {/* left: chesterfield, side table, wall candelabra */}
      <Chesterfield position={[PLACE.sofa.x, 0, PLACE.sofa.z]} rotationY={PLACE.sofa.rot} />
      <SideTable position={[PLACE.sofaTable.x, 0, PLACE.sofaTable.z]} />
      <TableCandelabra position={[PLACE.sofaTable.x, 0.745, PLACE.sofaTable.z]} arms={5} />
      <WallCandelabra position={[HALL.x0 + 0.03, 2.55, 1.2]} rotationY={Math.PI / 2} arms={5} />
      <WallCandelabra position={[HALL.x0 + 0.03, H + 2.2, -12.6]} rotationY={Math.PI / 2} arms={3} />

      {/* right: organ with candelabras, writing table */}
      <Organ position={[PLACE.organ.x, 0, PLACE.organ.z]} rotationY={PLACE.organ.rot} />
      <TableCandelabra position={[PLACE.organ.x + 0.12, 2.69, PLACE.organ.z - 0.85]} arms={3} />
      <TableCandelabra position={[PLACE.organ.x + 0.12, 2.69, PLACE.organ.z + 0.85]} arms={3} />
      <DustSheet position={[7.4, 0, -1.9]} rotationY={-1.3} size={[2.2, 0.9, 0.95]} back={0.4} seed={13} />
      <WritingTable position={[PLACE.writingTable.x, 0, PLACE.writingTable.z]} rotationY={PLACE.writingTable.rot} />
      <Candle position={[PLACE.writingTable.x + 0.55, 0.805, PLACE.writingTable.z + 0.15]} height={0.09} radius={0.03} seed={9} />
      <WallCandelabra position={[HALL.x1 - 0.03, 2.55, -12.6]} rotationY={-Math.PI / 2} arms={3} />
      <WallCandelabra position={[-8.2, 2.4, HALL.z0 + 0.03]} arms={3} />
      <WallCandelabra position={[1.7, 2.4, HALL.z0 + 0.03]} arms={3} />
      <WallCandelabra position={[6.0, 2.4, HALL.z0 + 0.03]} arms={3} />

      {/* the rocking chair, and who sits in it */}
      <RockingChair position={[PLACE.rocker.x, 0, PLACE.rocker.z]} rotationY={PLACE.rocker.rot}>
        <PhotoDoll position={[0, 0.5, 0.02]} width={0.62} arc={0.9} shadow={false} />
      </RockingChair>
      <Stool position={[PLACE.rockerStool.x, 0, PLACE.rockerStool.z]} />
      <TableLamp position={[PLACE.rockerStool.x, 0.485, PLACE.rockerStool.z]} />

      {/* gallery: the family portrait, red chair, lamp, candles left burning */}
      <Frame position={[PLACE.portrait.x, PLACE.portrait.y, PLACE.portrait.z]} width={1.0} height={1.57} map={photo} />
      <RedArmchair position={[PLACE.redChair.x, H, PLACE.redChair.z]} rotationY={PLACE.redChair.rot} />
      <FloorLamp position={[PLACE.floorLamp.x, H, PLACE.floorLamp.z]} />
      <Candle position={[-5.2, H, -13.6]} height={0.3} radius={0.035} seed={21} />
      <Candle position={[-5.0, H, -13.75]} height={0.2} radius={0.03} seed={22} />
      <Candle position={[-3.6, H, -13.75]} height={0.24} radius={0.035} seed={23} />
      <Static
        position={[-9.3, H, -13.55]}
        build={(b) => {
          cyl(b, 'iron', 0.17, 0.13, 0.42, [0, 0.21, 0], [0, 0, 0], 14);
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            const lean = 0.25 + (i % 3) * 0.12;
            cyl(b, 'deadPlant', 0.004, 0.006, 0.9, [Math.cos(a) * 0.1, 0.8, Math.sin(a) * 0.1], [Math.sin(a) * lean, 0, -Math.cos(a) * lean], 4);
          }
        }}
      />

      {/* furniture nobody has uncovered in decades */}
      <DustSheet position={[8.2, H, -13.1]} rotationY={0.2} size={[1.5, 0.85, 0.7]} back={0.2} seed={5} />

      {/* rot and neglect */}
      <Cobweb position={[STAIRS.x0 - 0.3, 1.95, STAIRS.zBottom - 0.2]} rotation={[0, -0.6, 0]} size={0.9} />
      <Cobweb position={[HALL.x1 - 0.02, H - 0.42, HALL.z0 + 0.02]} rotation={[0, (-3 * Math.PI) / 4, 0]} size={1.4} />
      <Cobweb position={[STAIRS.x1, H + 1.25, STAIRS.zTop + 0.05]} rotation={[0, 0.4, 0]} size={1.0} />
      <Cobweb position={[HALL.x1 - 0.02, HALL.ceil - 0.02, HALL.z1 - 0.02]} rotation={[0, (3 * Math.PI) / 4, 0]} size={2.2} />
      <Debris area={[-9.5, 9.5, -11, 2.5]} y={0} count={150} seed={5} />
      <Debris area={[-9.5, 9.5, -13.8, -11.4]} y={H} count={40} seed={8} />
      <Cobweb position={[HALL.x0 + 0.02, HALL.ceil - 0.02, HALL.z1 - 0.02]} rotation={[0, Math.PI / 4, 0]} size={2.2} />
      <Cobweb position={[HALL.x1 - 0.02, HALL.ceil - 0.02, HALL.z0 + 0.02]} rotation={[0, (-3 * Math.PI) / 4, 0]} size={2.4} />
      <Cobweb position={[HALL.x0 + 0.02, HALL.ceil - 0.02, HALL.z0 + 0.02]} rotation={[0, -Math.PI / 4, 0]} size={2.0} />
      <Cobweb position={[HALL.x0 + 0.02, H - 0.42, HALL.z0 + 0.02]} rotation={[0, -Math.PI / 4, 0]} size={1.3} />
      <Cobweb position={[STAIRS.x1 + 0.3, 1.9, STAIRS.zBottom - 0.2]} rotation={[0, 0.3, 0]} size={0.7} />
      <WebSheet position={[PLACE.organ.x - 0.2, 3.2, PLACE.organ.z]} rotation={[0, -Math.PI / 2, 0]} size={[2.0, 1.2]} />
      <WebSheet position={[PLACE.sofa.x + 0.2, 1.05, PLACE.sofa.z - 1.05]} rotation={[0, Math.PI / 2, 0.2]} size={[1.0, 0.8]} />
    </group>
  );
};
