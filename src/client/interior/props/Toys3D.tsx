import { useMemo } from 'react';
import * as THREE from 'three';
import { built, makeToyMats, type ToyKind, type ToySlot } from './toyKit';

const NONE = {};

/**
 * One of her toys in 3D (see toyKit). `mats` lets the caller keep the materials
 * (to make it glow); every mesh carries `userData` (for picking). A doll's head
 * is a group named 'dollHead' so it can turn.
 */
export const Toy3D = (p: { kind: ToyKind; mats?: Record<ToySlot, THREE.MeshStandardMaterial>; userData?: Record<string, unknown> }) => {
  const b = built(p.kind);
  const own = useMemo(() => (p.mats ? null : makeToyMats(p.kind)), [p.mats, p.kind]);
  const mats = p.mats ?? own!;
  const ud = p.userData ?? NONE;
  return (
    <group>
      {[...b.geo.entries()].map(([slot, g]) => (
        <mesh key={slot} geometry={g} material={mats[slot]} userData={ud} />
      ))}
      {b.head ? (
        <group name="dollHead" position={b.headAt ?? [0, 0, 0]}>
          {[...b.head.entries()].map(([slot, g]) => (
            <mesh key={slot} geometry={g} material={mats[slot]} userData={ud} />
          ))}
        </group>
      ) : null}
    </group>
  );
};
