import { useMemo, type ReactNode } from 'react';
import { GeoBuilder } from '../../landing/builder';
import { M } from '../materials';
import type { B, Slot } from './builders';


type V3 = [number, number, number];

/**
 * Builds a static prop once and renders one mesh per material slot.
 * Use for everything that doesn't move.
 */
export const Static = (props: {
  build: (b: B) => void;
  position?: V3;
  rotationY?: number;
  scale?: number;
  children?: ReactNode;
}) => {
  const geos = useMemo(() => {
    const b = new GeoBuilder<Slot>();
    props.build(b);
    return b.build();
    // geometry is built once per mount; build functions are static
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <group position={props.position ?? [0, 0, 0]} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale ?? 1}>
      {[...geos.entries()].map(([slot, g]) => (
        <mesh key={slot} geometry={g} material={M[slot]()} />
      ))}
      {props.children}
    </group>
  );
};
