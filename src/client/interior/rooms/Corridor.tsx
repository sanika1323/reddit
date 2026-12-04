import { useMemo } from 'react';
import * as THREE from 'three';
import { Static } from '../props/Static';
import { bx, cyl, sph } from '../props/builders';
import { moulding, wainscot, wallX, wallZ } from './shell';
import { CORRIDOR, H, PARLOR_DOOR, PLACE } from '../layout';
import { oilPainting } from '../textures';
import { Candle, HangingLantern, ShadeSconce, TableLamp } from '../props/Lights';
import { FloorMist } from '../props/Fog';
import { Frame, PanelDoor } from '../props/Furniture';
import { Cobweb, Debris, WebSheet } from '../props/Decor';

const { x0, x1, z0, z1, ceil } = CORRIDOR;
const DOOR_TOP = H + 2.6;

const Shell = () => (
  <Static
    build={(b) => {
      const len = z1 - z0;
      const mid = (z0 + z1) / 2;
      wallX(b, 'darkPaper', x0, z0, z1, H, ceil, 1);
      wallX(b, 'darkPaper', x1, z0, z1, H, ceil, -1);
      // end wall with the parlour doorway
      wallZ(b, 'darkPaper', z0, x0, PARLOR_DOOR.x0, H, ceil, 1);
      wallZ(b, 'darkPaper', z0, PARLOR_DOOR.x1, x1, H, ceil, 1);
      wallZ(b, 'darkPaper', z0, PARLOR_DOOR.x0, PARLOR_DOOR.x1, DOOR_TOP, ceil, 1);
      // tall wood panelling (ref: the long passage)
      wainscot(b, 'warmWood', { axis: 'x', at: x0, from: z0, to: z1, side: 1 }, H, 1.45, 1.3);
      wainscot(b, 'warmWood', { axis: 'x', at: x1, from: z0, to: z1, side: -1 }, H, 1.45, 1.3);
      wainscot(b, 'warmWood', { axis: 'z', at: z0, from: x0, to: PARLOR_DOOR.x0, side: 1 }, H, 1.45, 0.7);
      wainscot(b, 'warmWood', { axis: 'z', at: z0, from: PARLOR_DOOR.x1, to: x1, side: 1 }, H, 1.45, 0.7);
      // picture rail + crown
      for (const y of [H + 2.45, ceil - 0.2]) {
        moulding(b, 'warmWood', { axis: 'x', at: x0, from: z0, to: z1, side: 1 }, y, 0.1, 0.12);
        moulding(b, 'warmWood', { axis: 'x', at: x1, from: z0, to: z1, side: -1 }, y, 0.1, 0.12);
      }
      // doorway casing into the parlour, with a carved pediment
      for (const sx of [PARLOR_DOOR.x0, PARLOR_DOOR.x1]) bx(b, 'blackWood', [0.16, 2.7, 0.14], [sx + (sx < 0 ? -0.08 : 0.08), H + 1.35, z0 + 0.07]);
      bx(b, 'blackWood', [2.3, 0.22, 0.18], [0, DOOR_TOP + 0.11, z0 + 0.09]);
      b.add('blackWood', new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20, 1, false, Math.PI / 2, Math.PI), [0, DOOR_TOP + 0.22, z0 + 0.1], [Math.PI / 2, 0, 0]);
      // floor, ceiling with beams, a plaster medallion near the gallery
      b.add('passageFloor', new THREE.PlaneGeometry(x1 - x0, len), [0, H + 0.002, mid], [-Math.PI / 2, 0, 0]);
      b.add('runner', new THREE.PlaneGeometry(1.55, len - 0.4), [0, H + 0.008, mid], [-Math.PI / 2, 0, 0]);
      b.add('ceilingDark', new THREE.PlaneGeometry(x1 - x0, len), [0, ceil, mid], [Math.PI / 2, 0, 0]);
      for (let z = z1 - 2.35; z > z0; z -= 2.35) bx(b, 'blackWood', [x1 - x0, 0.22, 0.24], [0, ceil - 0.11, z]);
      for (const x of [x0 + 0.12, x1 - 0.12]) bx(b, 'blackWood', [0.24, 0.22, len], [x, ceil - 0.11, mid]);
      cyl(b, 'tarnishedGold', 0.55, 0.62, 0.06, [0, ceil - 0.03, z1 - 1.3], [0, 0, 0], 28);
      b.add('tarnishedGold', new THREE.TorusGeometry(0.45, 0.035, 6, 28), [0, ceil - 0.07, z1 - 1.3], [Math.PI / 2, 0, 0]);
      b.add('tarnishedGold', new THREE.TorusGeometry(0.25, 0.03, 6, 20), [0, ceil - 0.07, z1 - 1.3], [Math.PI / 2, 0, 0]);
      // console tables along the walls
      for (const t of PLACE.corridorTables) {
        const x = t.side * (x1 - 0.25);
        bx(b, 'blackWood', [0.44, 0.04, 1.05], [x, H + 0.82, t.z]);
        bx(b, 'blackWood', [0.4, 0.12, 1.0], [x, H + 0.74, t.z]);
        for (const dz of [-0.45, 0.45]) {
          cyl(b, 'blackWood', 0.025, 0.018, 0.7, [x - t.side * 0.15, H + 0.35, t.z + dz], [0, 0, 0], 6);
          cyl(b, 'blackWood', 0.025, 0.018, 0.7, [x + t.side * 0.15, H + 0.35, t.z + dz], [0, 0, 0], 6);
        }
        bx(b, 'blackWood', [0.32, 0.03, 0.9], [x, H + 0.18, t.z]);
        // a small box and a stack of books on each
        bx(b, 'warmWood', [0.16, 0.1, 0.22], [x, H + 0.89, t.z + 0.3]);
        bx(b, 'redVelvet', [0.2, 0.05, 0.26], [x, H + 0.865, t.z - 0.32]);
        bx(b, 'greenTuft', [0.18, 0.05, 0.24], [x, H + 0.915, t.z - 0.32]);
        sph(b, 'brass', 0.03, [x, H + 0.96, t.z + 0.3]);
      }
    }}
  />
);

export const Corridor = () => {
  const paintings = useMemo(() => [oilPainting(3), oilPainting(11), oilPainting(19)], []);
  return (
    <group>
      <Shell />
      {PLACE.lanterns.map((z, i) => (
        <HangingLantern key={z} position={[0, CORRIDOR.ceil - 0.02, z]} drop={0.45} seed={i * 1.3} />
      ))}
      {PLACE.corridorDoors.map((d) => (
        <PanelDoor
          key={d.z}
          position={[d.side * (CORRIDOR.x1 - 0.1), H, d.z]}
          rotationY={d.side < 0 ? Math.PI / 2 : -Math.PI / 2}
          width={1.0}
          height={2.35}
        />
      ))}
      {[-19.75, -24.45].map((z) =>
        [-1, 1].map((s) => (
          <ShadeSconce key={`${z}${s}`} position={[s * (CORRIDOR.x1 - 0.01), H + 1.95, z]} rotationY={s < 0 ? Math.PI / 2 : -Math.PI / 2} />
        ))
      )}
      {PLACE.corridorTables.map((t, i) => (
        <group key={t.z}>
          <TableLamp position={[t.side * (CORRIDOR.x1 - 0.25), H + 0.84, t.z]} />
          <Frame
            position={[t.side * (CORRIDOR.x1 - 0.02), H + 1.95, t.z]}
            rotationY={t.side < 0 ? Math.PI / 2 : -Math.PI / 2}
            width={0.75}
            height={0.95}
            map={paintings[i % paintings.length] ?? paintings[0]!}
            gilt
          />
        </group>
      ))}


      {/* low mist along the boards, candles someone left burning on the floor */}
      <FloorMist center={[0, H, (CORRIDOR.z0 + CORRIDOR.z1) / 2]} size={[CORRIDOR.x1 - CORRIDOR.x0, CORRIDOR.z1 - CORRIDOR.z0]} color="#9b958e" opacity={0.3} />
      {(
        [
          [-1.3, -15.4, 0.26],
          [1.3, -15.9, 0.18],
          [-1.3, -19.9, 0.2],
          [1.32, -20.4, 0.3],
          [1.3, -24.4, 0.16],
          [-1.3, -24.7, 0.28],
          [1.3, -28.8, 0.22],
          [1.15, -29.1, 0.12],
        ] as const
      ).map(([x, z, hgt], i) => (
        <Candle key={i} position={[x, H, z]} height={hgt} radius={0.038} seed={40 + i} halo={0.45} />
      ))}
      <Debris area={[-1.4, 1.4, -29.6, -14.6]} y={H} count={40} seed={13} />
      <Cobweb position={[CORRIDOR.x0 + 0.02, CORRIDOR.ceil - 0.25, CORRIDOR.z0 + 0.02]} rotation={[0, -Math.PI / 4, 0]} size={1.1} />
      <Cobweb position={[CORRIDOR.x1 - 0.02, CORRIDOR.ceil - 0.25, CORRIDOR.z0 + 0.02]} rotation={[0, (-3 * Math.PI) / 4, 0]} size={0.9} />
      <Cobweb position={[CORRIDOR.x0 + 0.02, CORRIDOR.ceil - 0.25, CORRIDOR.z1 - 0.3]} rotation={[0, -Math.PI / 4, 0]} size={1.0} />
      <Cobweb position={[CORRIDOR.x1 - 0.02, H + 2.55, -22.6]} rotation={[0, Math.PI, 0]} size={0.7} />
      <WebSheet position={[0.0, CORRIDOR.ceil - 0.5, -26.8]} rotation={[0.1, 0.3, 0]} size={[0.9, 0.7]} />
    </group>
  );
};
