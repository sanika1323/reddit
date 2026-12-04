import * as THREE from 'three';
import { Static } from './Static';
import { bx, cyl, sph } from './builders';
import { WebSheet } from './Decor';

type V3 = [number, number, number];

const W = 1.4; // width (x)
const D = 0.78; // depth (z)
const BH = 0.62; // body height
const LR = D / 2; // lid radius
const LID_SY = 0.62; // lid dome squash

/**
 * The sanduk (ref: carved chest): carved reddish timber, domed lid, riveted iron
 * straps, scrolled relief, corner brackets and a heavy round padlock — dusty
 * from decades of standing untouched. Base on y = 0, facing +z.
 */
export const Sanduk = (props: { position: V3; rotationY?: number }) => (
  <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]}>
    <Static
      build={(b) => {
        // body + plinth + feet
        b.add('chestWood', new THREE.BoxGeometry(W, BH, D), [0, 0.06 + BH / 2, 0]);
        bx(b, 'chestWood', [W + 0.06, 0.06, D + 0.06], [0, 0.07, 0]);
        bx(b, 'chestWood', [W + 0.04, 0.05, D + 0.04], [0, BH + 0.035, 0]);
        for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) for (const z of [-D / 2 + 0.06, D / 2 - 0.06]) bx(b, 'oldIron', [0.14, 0.06, 0.14], [x, 0.03, z]);

        // domed lid: a squashed half-cylinder along x, with end caps
        const lid = new THREE.CylinderGeometry(LR, LR, W, 28, 1, false, 0, Math.PI);
        b.add('chestLid', lid, [0, BH + 0.06, 0], [0, 0, Math.PI / 2], [LID_SY, 1, 1]);
        for (const sx of [-1, 1]) {
          const cap = new THREE.CircleGeometry(LR, 28, 0, Math.PI);
          b.add('chestLid', cap, [sx * (W / 2), BH + 0.06, 0], [0, sx * (Math.PI / 2), 0], [1, LID_SY, 1]);
        }

        // iron straps: up the front, over the lid, down the back
        for (const x of [-0.42, 0.42]) {
          bx(b, 'oldIron', [0.09, BH, 0.025], [x, 0.06 + BH / 2, D / 2 + 0.012]);
          bx(b, 'oldIron', [0.09, BH, 0.025], [x, 0.06 + BH / 2, -D / 2 - 0.012]);
          b.add('oldIron', new THREE.TorusGeometry(LR + 0.012, 0.016, 4, 24, Math.PI), [x, BH + 0.06, 0], [0, Math.PI / 2, 0], [1, LID_SY, 1.0]);
          b.add('oldIron', new THREE.TorusGeometry(LR + 0.012, 0.016, 4, 24, Math.PI), [x + 0.035, BH + 0.06, 0], [0, Math.PI / 2, 0], [1, LID_SY, 1.0]);
          // rivets down the strap
          for (let i = 0; i < 6; i++) sph(b, 'steel', 0.012, [x, 0.12 + i * 0.1, D / 2 + 0.03], [1, 1, 0.6], 6);
          for (let i = 0; i < 7; i++) {
            const a = (i / 6) * Math.PI;
            sph(b, 'steel', 0.012, [x + 0.018, BH + 0.06 + Math.sin(a) * (LR + 0.03) * LID_SY, Math.cos(a) * (LR + 0.03)], [1, 1, 1], 6);
          }
        }
        // horizontal bands round the body, with rivets
        for (const y of [0.14, BH - 0.02]) {
          bx(b, 'oldIron', [W + 0.02, 0.05, 0.02], [0, y, D / 2 + 0.01]);
          bx(b, 'oldIron', [0.02, 0.05, D + 0.02], [-W / 2 - 0.01, y, 0]);
          bx(b, 'oldIron', [0.02, 0.05, D + 0.02], [W / 2 + 0.01, y, 0]);
          for (let i = 0; i < 9; i++) sph(b, 'steel', 0.01, [-W / 2 + 0.08 + i * ((W - 0.16) / 8), y, D / 2 + 0.024], [1, 1, 0.6], 6);
        }
        // corner brackets (L-shaped, with a curled end)
        for (const sx of [-1, 1]) {
          for (const y of [0.1, BH - 0.06]) {
            bx(b, 'oldIron', [0.16, 0.16, 0.02], [sx * (W / 2 - 0.08), y + 0.04, D / 2 + 0.014]);
            bx(b, 'oldIron', [0.02, 0.16, 0.16], [sx * (W / 2 + 0.012), y + 0.04, D / 2 - 0.08]);
            sph(b, 'steel', 0.014, [sx * (W / 2 - 0.08), y + 0.04, D / 2 + 0.028], [1, 1, 0.6], 6);
          }
        }
        // carved scroll relief standing proud of the front panels
        for (const sx of [-1, 1]) {
          const cx = sx * 0.2;
          b.add('chestWood', new THREE.TorusGeometry(0.09, 0.016, 5, 16, Math.PI * 1.5), [cx, 0.36, D / 2 + 0.01], [0, 0, sx > 0 ? 0 : Math.PI]);
          b.add('chestWood', new THREE.TorusGeometry(0.05, 0.013, 5, 12, Math.PI * 1.6), [cx + sx * 0.05, 0.36, D / 2 + 0.02], [0, 0, sx > 0 ? 1 : 2.2]);
          b.add('chestWood', new THREE.TorusGeometry(0.07, 0.013, 5, 14, Math.PI * 1.4), [sx * 0.6, 0.28, D / 2 + 0.01], [0, 0, sx > 0 ? 2.5 : 0.6]);
          b.add('chestWood', new THREE.TorusGeometry(0.11, 0.014, 5, 16, Math.PI), [sx * 0.62, 0.46, D / 2 + 0.01], [0, 0, sx > 0 ? -0.4 : Math.PI + 0.4]);
          // side carvings
          b.add('chestWood', new THREE.TorusGeometry(0.12, 0.015, 5, 16, Math.PI * 1.5), [sx * (W / 2 + 0.005), 0.38, 0], [0, Math.PI / 2, 0]);
        }
        // carved scrolls on the lid front
        for (const sx of [-1, 1]) b.add('chestLid', new THREE.TorusGeometry(0.08, 0.014, 5, 14, Math.PI * 1.3), [sx * 0.2, BH + 0.17, LR * 0.82], [-0.7, 0, sx > 0 ? 0.3 : Math.PI - 0.3]);

        // hasp: plate hanging from the lid over the body
        bx(b, 'oldIron', [0.12, 0.24, 0.022], [0, BH + 0.02, D / 2 + 0.02]);
        sph(b, 'steel', 0.014, [0, BH + 0.1, D / 2 + 0.034], [1, 1, 0.6], 6);
        // hinges on the back
        for (const x of [-0.42, 0.42]) cyl(b, 'oldIron', 0.025, 0.025, 0.14, [x + 0.12, BH + 0.06, -D / 2 - 0.01], [0, 0, Math.PI / 2], 8);
        // name plaque under the lock
        bx(b, 'steel', [0.22, 0.05, 0.01], [0, 0.19, D / 2 + 0.03]);

        // ── the padlock: round, heavy, engraved ──
        const ly = BH - 0.12;
        const lz = D / 2 + 0.07;
        cyl(b, 'steel', 0.115, 0.115, 0.07, [0, ly, lz], [Math.PI / 2, 0, 0], 28);
        cyl(b, 'oldIron', 0.09, 0.09, 0.075, [0, ly, lz + 0.002], [Math.PI / 2, 0, 0], 24);
        cyl(b, 'steel', 0.07, 0.075, 0.08, [0, ly, lz + 0.004], [Math.PI / 2, 0, 0], 24);
        sph(b, 'steel', 0.025, [0, ly, lz + 0.045], [1, 1, 0.5], 10);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          sph(b, 'steel', 0.008, [Math.cos(a) * 0.1, ly + Math.sin(a) * 0.1, lz + 0.036], [1, 1, 0.6], 5);
        }
        // shackle through the hasp
        b.add('steel', new THREE.TorusGeometry(0.06, 0.016, 8, 18, Math.PI), [0, ly + 0.095, lz - 0.01]);
        cyl(b, 'steel', 0.016, 0.016, 0.06, [-0.06, ly + 0.075, lz - 0.01], [0, 0, 0], 8);
        cyl(b, 'steel', 0.016, 0.016, 0.06, [0.06, ly + 0.075, lz - 0.01], [0, 0, 0], 8);
        // keyhole
        bx(b, 'oldIron', [0.012, 0.03, 0.005], [0, ly - 0.045, lz + 0.04]);
      }}
    />
    {/* dust and a web across the lid */}
    <WebSheet position={[W / 2 - 0.2, BH + 0.32, -0.05]} rotation={[0.3, Math.PI / 2, 0]} size={[0.7, 0.55]} />
  </group>
);
