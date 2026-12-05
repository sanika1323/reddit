import { useMemo } from 'react';
import * as THREE from 'three';
import { Static } from '../props/Static';
import { bx, cyl } from '../props/builders';
import { moulding, wainscot, wallX, wallZ } from './shell';
import { H, PARLOR, PARLOR_DOOR, PLACE, SECRET } from '../layout';
import { NurseryHorrors, SecretPanel } from './NurseryHorrors';
import { oilPainting } from '../textures';
import { CrystalChandelier, WallCandelabra } from '../props/Lights';
import { NURSERY_CHEST_LID } from '../memoryState';
import { Chest, Frame, GlassCabinet, PanelDoor, Wingback } from '../props/Furniture';
import { FloorMist } from '../props/Fog';
import { Cobweb, Drape, DustMotes, DustSheet, Fireplace, FloorPatch, LightShaft, MoonWindow, WebSheet } from '../props/Decor';

const { x0, x1, z0, z1, ceil } = PARLOR;
const DOOR_TOP = H + 2.6;

const Shell = () => (
  <Static
    build={(b) => {
      const w = x1 - x0;
      const d = z1 - z0;
      const cz = (z0 + z1) / 2;
      // left wall, with the secret opening onto the maze
      wallX(b, 'brownWall', x0, z0, SECRET.z - SECRET.w / 2, H, ceil, 1);
      wallX(b, 'brownWall', x0, SECRET.z + SECRET.w / 2, z1, H, ceil, 1);
      wallX(b, 'brownWall', x0, SECRET.z - SECRET.w / 2, SECRET.z + SECRET.w / 2, H + 2.5, ceil, 1);
      wallX(b, 'brownWall', x1, z0, z1, H, ceil, -1);
      wallZ(b, 'brownWall', z0, x0, x1, H, ceil, 1);
      wallZ(b, 'brownWall', z1, x0, PARLOR_DOOR.x0, H, ceil, -1);
      wallZ(b, 'brownWall', z1, PARLOR_DOOR.x1, x1, H, ceil, -1);
      wallZ(b, 'brownWall', z1, PARLOR_DOOR.x0, PARLOR_DOOR.x1, DOOR_TOP, ceil, -1);
      // dark wainscot all round
      wainscot(b, 'darkWood', { axis: 'x', at: x0, from: z0, to: SECRET.z - SECRET.w / 2, side: 1 }, H, 1.05, 1.2);
      wainscot(b, 'darkWood', { axis: 'x', at: x0, from: SECRET.z + SECRET.w / 2, to: z1, side: 1 }, H, 1.05, 1.2);
      wainscot(b, 'darkWood', { axis: 'x', at: x1, from: z0, to: z1, side: -1 }, H, 1.05, 1.2);
      wainscot(b, 'darkWood', { axis: 'z', at: z0, from: x0, to: -1.95, side: 1 }, H, 1.05, 1.1);
      wainscot(b, 'darkWood', { axis: 'z', at: z0, from: 1.95, to: x1, side: 1 }, H, 1.05, 1.1);
      wainscot(b, 'darkWood', { axis: 'z', at: z1, from: x0, to: PARLOR_DOOR.x0 - 0.2, side: -1 }, H, 1.05, 1.1);
      wainscot(b, 'darkWood', { axis: 'z', at: z1, from: PARLOR_DOOR.x1 + 0.2, to: x1, side: -1 }, H, 1.05, 1.1);
      // wood-panelled chimney breast behind the fireplace
      bx(b, 'warmWood', [3.9, ceil - H, 0.1], [0, (H + ceil) / 2, z0 + 0.05], [0, 0, 0], 1.2);
      for (let i = 0; i < 9; i++) bx(b, 'darkWood', [0.03, ceil - H - 0.4, 0.04], [-1.8 + i * 0.45, (H + ceil) / 2, z0 + 0.12]);
      for (const sx of [-1, 1]) bx(b, 'darkWood', [0.25, ceil - H, 0.18], [sx * 2.0, (H + ceil) / 2, z0 + 0.09]);
      // corner pilasters
      for (const [x, z] of [
        [x0, z0],
        [x1, z0],
        [x0, z1],
        [x1, z1],
      ] as const) {
        bx(b, 'darkWood', [0.3, ceil - H, 0.3], [x + (x < 0 ? 0.15 : -0.15), (H + ceil) / 2, z + (z < -35 ? 0.15 : -0.15)]);
      }
      // picture rail + deep crown
      const runs = [
        { axis: 'x', at: x0, from: z0, to: z1, side: 1 },
        { axis: 'x', at: x1, from: z0, to: z1, side: -1 },
        { axis: 'z', at: z0, from: x0, to: x1, side: 1 },
        { axis: 'z', at: z1, from: x0, to: x1, side: -1 },
      ] as const;
      for (const r of runs) {
        moulding(b, 'darkWood', r, H + 3.05, 0.08, 0.08);
        moulding(b, 'darkWood', r, ceil - 0.22, 0.24, 0.34);
      }
      // door casing
      for (const sx of [PARLOR_DOOR.x0, PARLOR_DOOR.x1]) bx(b, 'darkWood', [0.16, 2.7, 0.14], [sx + (sx < 0 ? -0.08 : 0.08), H + 1.35, z1 - 0.07]);
      bx(b, 'darkWood', [2.2, 0.2, 0.16], [0, DOOR_TOP + 0.1, z1 - 0.08]);

      // floor + coffered ceiling
      b.add('parlorFloor', new THREE.PlaneGeometry(w, d), [0, H + 0.002, cz], [-Math.PI / 2, 0, 0]);
      b.add('ceilingDark', new THREE.PlaneGeometry(w, d), [0, ceil, cz], [Math.PI / 2, 0, 0]);
      const cols = 6;
      const rows = 4;
      for (let i = 0; i <= cols; i++) bx(b, 'darkWood', [0.24, 0.32, d], [x0 + (i * w) / cols, ceil - 0.16, cz]);
      for (let j = 0; j <= rows; j++) bx(b, 'darkWood', [w, 0.32, 0.24], [0, ceil - 0.16, z0 + (j * d) / rows]);
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const cx = x0 + ((i + 0.5) * w) / cols;
          const czz = z0 + ((j + 0.5) * d) / rows;
          const pw = w / cols - 0.5;
          const pd = d / rows - 0.5;
          // inner moulding frame of each coffer
          bx(b, 'warmWood', [pw, 0.06, 0.06], [cx, ceil - 0.06, czz - pd / 2]);
          bx(b, 'warmWood', [pw, 0.06, 0.06], [cx, ceil - 0.06, czz + pd / 2]);
          bx(b, 'warmWood', [0.06, 0.06, pd], [cx - pw / 2, ceil - 0.06, czz]);
          bx(b, 'warmWood', [0.06, 0.06, pd], [cx + pw / 2, ceil - 0.06, czz]);
        }
      cyl(b, 'tarnishedGold', 0.45, 0.55, 0.1, [PLACE.parlorChandelier.x, ceil - 0.36, PLACE.parlorChandelier.z], [0, 0, 0], 24);
    }}
  />
);

export const Parlor = (props: { reflect: boolean }) => {
  const painting = useMemo(() => oilPainting(31), []);
  const ch = PLACE.parlorChandelier;
  const win = PLACE.parlorWindow;
  const winZ = (win.z0 + win.z1) / 2;
  const winW = win.z1 - win.z0;
  return (
    <group>
      <Shell />
      <Fireplace position={[0, H, z0 + 0.1]} reflect={props.reflect} />
      <WallCandelabra position={[-1.4, H + 2.45, z0 + 0.12]} arms={2} />
      <WallCandelabra position={[1.4, H + 2.45, z0 + 0.12]} arms={2} />
      {PLACE.cabinets.map((c) => (
        <GlassCabinet key={c.x} position={[c.x, H, z0 + 0.3]} width={c.w} height={c.h} />
      ))}
      {PLACE.wingbacks.map((c) => (
        <Wingback key={c.x} position={[c.x, H, c.z]} rotationY={c.rot} scale={c.big ? 1.06 : 0.95} />
      ))}
      <Chest position={[PLACE.chest.x, H, PLACE.chest.z]} rotationY={PLACE.chest.rot} lidName={NURSERY_CHEST_LID} />
      <CrystalChandelier position={[ch.x, ch.y, ch.z]} drop={ceil - ch.y - 0.95} />

      {/* the window: moonlight across the boards */}
      <MoonWindow position={[x1 - 0.03, H + 0.85, winZ]} rotationY={-Math.PI / 2} width={winW - 0.4} height={2.95} />
      <Drape position={[x1 - 0.12, H + 4.0, win.z0 - 0.35]} rotationY={-Math.PI / 2} width={1.25} height={3.9} gather={0.65} />
      <Drape position={[x1 - 0.12, H + 4.0, win.z1 + 0.35]} rotationY={-Math.PI / 2} width={1.25} height={3.9} gather={0.65} />
      <Static
        build={(b) => {
          // pelmet over the drapes
          bx(b, 'drape', [0.2, 0.45, winW + 1.6], [x1 - 0.12, H + 4.12, winZ]);
          bx(b, 'tarnishedGold', [0.22, 0.05, winW + 1.65], [x1 - 0.12, H + 3.88, winZ]);
        }}
      />
      <LightShaft from={[x1 - 0.3, H + 2.4, winZ]} to={[1.6, H + 0.02, winZ - 0.5]} width={2.4} color="#c9d4f0" opacity={0.11} />
      <FloorPatch position={[2.1, H + 0.012, winZ - 0.4]} size={[3.4, 2.8]} color="#b9c6e6" opacity={0.3} />
      <DustMotes position={[3.4, H + 1.6, winZ]} size={[5.5, 3.2, 3]} count={45} color="#e6ddc8" />

      <PanelDoor position={[x0 + 0.1, H, -35.6]} rotationY={Math.PI / 2} width={1.0} height={2.45} />
      <Frame position={[x0 + 0.03, H + 2.05, -32.6]} rotationY={Math.PI / 2} width={1.1} height={1.35} map={painting} gilt />

      <SecretPanel />
      <NurseryHorrors />
      <FloorMist center={[0, H, (z0 + z1) / 2]} size={[x1 - x0, z1 - z0]} color="#a8988a" opacity={0.22} />
      <DustSheet position={[5.55, H, -39.15]} rotationY={-0.6} size={[0.95, 1.1, 0.9]} back={0.6} seed={9} />

      {/* cobwebs: corners, chairs, cabinet tops, the chandelier */}
      <Cobweb position={[x0 + 0.02, ceil - 0.3, z0 + 0.02]} rotation={[0, -Math.PI / 4, 0]} size={1.6} />
      <Cobweb position={[x1 - 0.02, ceil - 0.3, z0 + 0.02]} rotation={[0, (-3 * Math.PI) / 4, 0]} size={1.4} />
      <Cobweb position={[x0 + 0.02, H + 2.8, z1 - 0.02]} rotation={[0, Math.PI / 4, 0]} size={1.0} />
      <WebSheet position={[-4.0, H + 0.95, -33.85]} rotation={[0, 1.15, 0]} size={[1.3, 1.0]} />
      <WebSheet position={[-3.4, H + 2.45, z0 + 0.6]} rotation={[0, 0, 0]} size={[1.1, 0.8]} />
      <WebSheet position={[3.9, H + 2.2, z0 + 0.62]} rotation={[0.1, 0, 0]} size={[2.0, 0.7]} />
      <WebSheet position={[2.9, H + 0.85, -37.9]} rotation={[0, -0.55, 0]} size={[0.9, 0.8]} />
      <WebSheet position={[ch.x + 0.3, ch.y + 0.9, ch.z]} rotation={[0, 0.8, 0]} size={[1.0, 0.8]} />
      <WebSheet position={[x1 - 0.4, H + 2.9, win.z1 + 0.45]} rotation={[0, -Math.PI / 2, 0]} size={[0.9, 1.2]} />
    </group>
  );
};
