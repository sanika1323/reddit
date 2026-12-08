// Blackwell Estate — interior layout.
// Single source of truth for room bounds, the walkable floor, furniture blockers,
// light anchors and zones. Geometry and collision both read from here, so what
// you see is exactly what you bump into.
//
// Axes: x → right, y → up, z → towards the front door (+z). The player starts
// just inside the front door looking down -z, into the Grand Hall.

export const H = 4.6; // height of the upper floor
export const EYE = 1.62;
export const RADIUS = 0.32;

export const HALL = { x0: -10, x1: 10, z0: -14, z1: 3, ceil: 10 } as const;
export const STAIRS = { x0: -4.6, x1: -1.0, zBottom: -4.4, zTop: -11.2, risers: 16 } as const;
export const GALLERY = { z0: -14, z1: -11.2 } as const;
export const CORRIDOR = { x0: -1.6, x1: 1.6, z0: -30, z1: -14.3, ceil: H + 3.5 } as const;
export const PARLOR = { x0: -6.5, x1: 6.5, z0: -40, z1: -30.3, ceil: H + 4.4 } as const;
export const PARLOR_DOOR = { x0: -0.9, x1: 0.9 } as const;
/** The forgotten maze, hidden behind the nursery's left wall (upper floor). */
export const MAZE = { x0: -23.3, x1: -7.3, z0: -47, z1: -31, cols: 8, rows: 8, cell: 2, ceil: H + 3.0 } as const;
/** The secret panel in the nursery's left wall that opens onto the maze. */
export const SECRET = { z: -38, w: 1.3 } as const;

export const SPAWN = { x: 0.6, z: 1.7, yaw: 0.12, pitch: 0.06 } as const;

/** The only other door on the ground floor (left wall). */
export const HALL_DOOR = { z: -8.6, width: 1.3, height: 2.8 } as const;
/** The girl's bedroom: ground floor, behind the double door in the hall's left wall. */
export const BEDROOM = { x0: -17, x1: -10, z0: -12.6, z1: -4.6, ceil: 4.2 } as const;

type Rect = { x0: number; x1: number; z0: number; z1: number };
export type Region = Rect & { height: (x: number, z: number) => number; holes?: Rect[] };

const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export const stairHeight = (z: number) => {
  const t = (STAIRS.zBottom - z) / (STAIRS.zBottom - STAIRS.zTop);
  return H * Math.min(1, Math.max(0, t));
};

export const REGIONS: Region[] = [
  // ground floor of the hall (the space under the staircase is closed off)
  {
    ...HALL,
    height: () => 0,
    holes: [{ x0: STAIRS.x0 - 0.4, x1: STAIRS.x1 + 0.4, z0: HALL.z0, z1: STAIRS.zBottom - 0.4 }],
  },
  // the staircase: a continuous ramp for walking, drawn as steps
  { x0: STAIRS.x0 + 0.05, x1: STAIRS.x1 - 0.05, z0: STAIRS.zTop - 0.05, z1: STAIRS.zBottom + 0.5, height: (_x, z) => stairHeight(z) },
  // flared bottom steps are wider than the flight
  { x0: STAIRS.x0 - 0.4, x1: STAIRS.x1 + 0.4, z0: STAIRS.zBottom - 0.85, z1: STAIRS.zBottom + 0.5, height: (_x, z) => stairHeight(z) },
  // upper gallery along the back wall
  { x0: HALL.x0, x1: HALL.x1, z0: GALLERY.z0, z1: GALLERY.z1, height: () => H },
  // passage behind the gallery
  { x0: CORRIDOR.x0, x1: CORRIDOR.x1, z0: CORRIDOR.z0, z1: GALLERY.z0 + 0.2, height: () => H },
  // doorway + parlor
  { x0: PARLOR_DOOR.x0, x1: PARLOR_DOOR.x1, z0: PARLOR.z1 - 0.2, z1: CORRIDOR.z0 + 0.2, height: () => H },
  { ...PARLOR, height: () => H },
  // the hidden passage and the maze behind the nursery (walkable once revealed; walls come from mazeHook)
  { x0: MAZE.x1 - 0.2, x1: PARLOR.x0 + 0.15, z0: SECRET.z - SECRET.w / 2, z1: SECRET.z + SECRET.w / 2, height: () => H },
  { x0: MAZE.x0, x1: MAZE.x1, z0: MAZE.z0, z1: MAZE.z1, height: () => H },
  // her bedroom and its doorway (walkable once the door opens)
  { x0: BEDROOM.x0, x1: BEDROOM.x1, z0: BEDROOM.z0, z1: BEDROOM.z1, height: () => 0 },
  { x0: BEDROOM.x1 - 0.2, x1: HALL.x0 + 0.3, z0: HALL_DOOR.z - HALL_DOOR.width / 2, z1: HALL_DOOR.z + HALL_DOOR.width / 2, height: () => 0 },
];

/** Furniture & columns. level 0 = ground floor, 1 = upper floor. */
export type Blocker = Rect & { level: 0 | 1 };

// Furniture placements (shared by the props and the blockers)
export const PLACE = {
  sofa: { x: -8.2, z: -2.4, rot: Math.PI / 2 },
  sofaTable: { x: -8.4, z: -4.6 },
  sofa2: { x: -5.0, z: 0.4, rot: Math.PI },
  coffeeTable: { x: -5.4, z: -1.7 },
  armchair: { x: -3.4, z: -2.6, rot: -1.75 },
  organ: { x: 9.45, z: -9.2, rot: -Math.PI / 2 },
  diningTable: { x: 4.4, z: -4.6 },
  writingTable: { x: 7.6, z: -11.6, rot: 0.12 },
  rocker: { x: 7.9, z: 0.6, rot: -1.15 },
  rockerStool: { x: 9.0, z: 1.6 },
  hallChandelier: { x: 0.4, z: -3.0, y: 5.6 },
  diningChandelier: { x: 4.4, z: -4.6, y: 5.4 },
  sanduk: { x: 2.4, z: -0.6, rot: -0.55 },
  columns: [-8.2, 2.6, 7.0],
  portrait: { x: -4.4, z: GALLERY.z0 + 0.04, y: H + 2.15 },
  redChair: { x: -7.9, z: -13.25, rot: 0.35 },
  floorLamp: { x: -6.1, z: -13.45 },
  lanterns: [-17.4, -22.1, -26.8],
  corridorDoors: [
    { z: -17.4, side: -1 },
    { z: -26.8, side: -1 },
    { z: -22.1, side: 1 },
  ],
  corridorTables: [
    { z: -22.1, side: -1 },
    { z: -17.4, side: 1 },
    { z: -26.8, side: 1 },
  ],
  fireplace: { x: 0, z: PARLOR.z0 },
  cabinets: [
    { x: -3.7, w: 1.1, h: 2.9 },
    { x: 3.9, w: 2.1, h: 2.4 },
  ],
  wingbacks: [
    { x: -4.2, z: -33.6, rot: 1.15, big: true },
    { x: -2.5, z: -38.5, rot: 0.25, big: false },
    { x: 3.0, z: -38.2, rot: -0.55, big: false },
  ],
  chest: { x: 4.4, z: -33.2, rot: -0.35 },
  crib: { x: -5.25, z: -31.55, rot: 0 },
  parlorChandelier: { x: 0, z: -35.2, y: H + 2.9 },
  parlorWindow: { z0: -36.6, z1: -33.0 },
} as const;

const box = (x: number, z: number, hw: number, hd: number, level: 0 | 1): Blocker => ({
  x0: x - hw,
  x1: x + hw,
  z0: z - hd,
  z1: z + hd,
  level,
});

export const BLOCKERS: Blocker[] = [
  // her bedroom: bed, nightstands, little table, vanity, dresser
  box(-15.95, -6.6, 1.02, 0.74, 0),
  box(-16.6, -8.1, 0.26, 0.26, 0),
  box(-16.6, -5.15, 0.26, 0.26, 0),
  box(-15.55, -11.75, 0.32, 0.27, 0),
  box(-12.8, -12.3, 0.62, 0.3, 0),
  box(-10.7, -5.4, 0.32, 0.62, 0),
  box(PLACE.sofa.x, PLACE.sofa.z, 0.6, 1.3, 0),
  box(PLACE.sofaTable.x, PLACE.sofaTable.z, 0.45, 0.45, 0),
  box(PLACE.organ.x, PLACE.organ.z, 0.55, 1.2, 0),
  box(PLACE.writingTable.x, PLACE.writingTable.z, 0.8, 0.5, 0),
  box(PLACE.rocker.x, PLACE.rocker.z, 0.6, 0.6, 0),
  box(PLACE.rockerStool.x, PLACE.rockerStool.z, 0.3, 0.3, 0),
  ...PLACE.columns.map((x) => box(x, GALLERY.z1 - 0.05, 0.3, 0.3, 0)),
  // carved newel posts at the foot of the stairs
  box(STAIRS.x0 - 0.3, STAIRS.zBottom - 0.2, 0.22, 0.22, 0),
  box(STAIRS.x1 + 0.3, STAIRS.zBottom - 0.2, 0.22, 0.22, 0),
  // the parlour's double doors stand open against the inside wall
  box(-0.78, PARLOR.z1 - 0.5, 0.14, 0.45, 1),
  box(0.78, PARLOR.z1 - 0.5, 0.14, 0.45, 1),
  // dust-sheeted furniture
  box(-6.3, -12.7, 1.3, 0.6, 0),
  box(7.4, -1.9, 0.6, 1.2, 0),
  box(PLACE.sofa2.x - 1.75, PLACE.sofa2.z, 0.38, 0.38, 0),
  box(PLACE.coffeeTable.x - 1.6, PLACE.coffeeTable.z + 1.6, 0.25, 0.25, 0),
  box(8.2, -13.1, 0.85, 0.5, 1),
  box(5.55, -39.15, 0.6, 0.6, 1),
  box(PLACE.sanduk.x, PLACE.sanduk.z, 0.8, 0.8, 0),
  box(PLACE.sofa2.x, PLACE.sofa2.z, 1.3, 0.6, 0),
  box(PLACE.coffeeTable.x, PLACE.coffeeTable.z, 0.65, 0.4, 0),
  box(PLACE.armchair.x, PLACE.armchair.z, 0.55, 0.55, 0),
  box(PLACE.diningTable.x, PLACE.diningTable.z, 2.25, 1.2, 0),
  box(PLACE.redChair.x, PLACE.redChair.z, 0.55, 0.55, 1),
  box(PLACE.floorLamp.x, PLACE.floorLamp.z, 0.25, 0.25, 1),
  ...PLACE.corridorTables.map((t) => box(t.side * (CORRIDOR.x1 - 0.25), t.z, 0.25, 0.55, 1)),
  box(0, PARLOR.z0 + 0.35, 1.55, 0.45, 1),
  ...PLACE.cabinets.map((c) => box(c.x, PARLOR.z0 + 0.3, c.w / 2, 0.35, 1)),
  ...PLACE.wingbacks.map((c) => box(c.x, c.z, c.big ? 0.65 : 0.55, c.big ? 0.65 : 0.55, 1)),
  box(PLACE.chest.x, PLACE.chest.z, 0.75, 0.45, 1),
  box(-5.25, -31.55, 0.75, 0.45, 1),
];

/** Where the nursery doll stands (upper floor), facing the parlour doors. */
export const DOLL_SPOT = { x: 0, z: -28.3 } as const;
/** Where the nursery game puts you back after she catches you. */
export const NURSERY_START = { x: 0, z: -15.4 } as const;

/** Run-time gates: the parlour doors (closed until the doll lets you pass) and the doll herself. */
export const gates = { parlor: false, doll: false, maze: false, bedroom: false, bedroomShut: false };

/** Maze walls (set by maze.ts once today's maze is generated). */
export const mazeHook: { solid: ((x: number, z: number) => boolean) | null } = { solid: null };

/** Floor height at (x,z) for a body currently at height y, or null if not walkable. */
export const floorAt = (x: number, z: number, y: number): number | null => {
  let best: number | null = null;
  for (const r of REGIONS) {
    if (!inRect(r, x, z)) continue;
    if (r.holes?.some((h) => inRect(h, x, z))) continue;
    const h = r.height(x, z);
    if (best === null || Math.abs(h - y) < Math.abs(best - y)) best = h;
  }
  if (best === null || Math.abs(best - y) > 0.7) return null;
  const level = best > 2.2 ? 1 : 0;
  for (const b of BLOCKERS) if (b.level === level && inRect(b, x, z)) return null;
  if (level === 0 && x < HALL.x0 + 0.05 && !gates.bedroom) return null;
  // her door has shut behind you (the telephone)
  if (level === 0 && gates.bedroomShut && x > BEDROOM.x1 - 0.35 && x < HALL.x0 + 0.3) return null;
  if (level === 1) {
    // closed double doors at the end of the passage
    if (!gates.parlor && z < CORRIDOR.z0 + 0.3 && z > PARLOR.z1 - 0.45 && x > CORRIDOR.x0 && x < CORRIDOR.x1) return null;
    if (gates.doll && Math.abs(x - DOLL_SPOT.x) < 0.42 && Math.abs(z - DOLL_SPOT.z) < 0.42) return null;
    // the secret panel and the maze behind it
    if (x < PARLOR.x0 + 0.05) {
      if (!gates.maze) return null;
      if (mazeHook.solid?.(x, z)) return null;
    }
  }
  return best;
};

const SAMPLES = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return [Math.cos(a) * RADIUS, Math.sin(a) * RADIUS] as const;
});

/** Can a body of RADIUS stand at (x,z)? Returns its floor height, or null. */
export const standAt = (x: number, z: number, y: number): number | null => {
  const centre = floorAt(x, z, y);
  if (centre === null) return null;
  for (const [dx, dz] of SAMPLES) {
    if (floorAt(x + dx, z + dz, centre) === null) return null;
  }
  return centre;
};

export type Zone = 'hall' | 'gallery' | 'corridor' | 'parlor' | 'maze' | 'bedroom';

export const zoneAt = (z: number, y: number, x = 0): Zone => {
  if (y > 2.2 && x < PARLOR.x0 - 0.2 && z < CORRIDOR.z0) return 'maze';
  if (y < 2.2 && x < HALL.x0 - 0.2) return 'bedroom';
  if (z <= PARLOR.z1 + 0.1) return 'parlor';
  if (z <= CORRIDOR.z1) return 'corridor';
  return y > 2.2 ? 'gallery' : 'hall';
};

export const ZONE_TITLE: Record<Zone, string> = {
  hall: 'The Grand Hall',
  gallery: 'The Upper Gallery',
  corridor: 'The Nursery Passage',
  parlor: 'The Nursery',
  maze: 'The Forgotten Maze',
  bedroom: 'Her Bedroom',
};

// Warm practical lights. A fixed pool of real point lights is moved to the
// anchors nearest the player each frame (constant light count = no shader recompiles).
/** Candles that light themselves, one after another, from the nursery down to her door. */
const stairY = (z: number) => (H * (z - STAIRS.zBottom)) / (STAIRS.zTop - STAIRS.zBottom);
export const TRAIL: Array<[number, number, number]> = [
  [0.95, H, -28.2],
  [-0.95, H, -25.4],
  [0.95, H, -22.4],
  [-0.95, H, -19.4],
  [0.95, H, -16.4],
  [-0.4, H, -13.0],
  [-2.6, H, -12.0],
  [-1.25, stairY(-10.2), -10.2],
  [-1.25, stairY(-8.4), -8.4],
  [-1.25, stairY(-6.6), -6.6],
  [-1.6, 0, -3.6],
  [-5.2, 0, -6.2],
  [-7.4, 0, -7.4],
  [-9.1, 0, -8.0],
  [-9.1, 0, -9.2],
];

export type LightAnchor = {
  pos: [number, number, number];
  color: string;
  intensity: number;
  distance: number;
  flicker: number; // 0 steady … 1 candle
  /** belongs to the nursery passage (dimmed while the doll's game runs) */
  passage?: boolean;
  /** scaled by roomLight[room] (her bedroom, the candle trail downstairs) */
  room?: 'bedroom' | 'trail';
};

export const LIGHT_ANCHORS: LightAnchor[] = [
  // her bedroom: two fringed lamps by the bed and one by the window
  { pos: [-16.55, 1.05, -8.1], color: '#ffb066', intensity: 14, distance: 8, flicker: 0.5, room: 'bedroom' },
  { pos: [-16.55, 1.05, -5.15], color: '#ffb066', intensity: 11, distance: 7, flicker: 0.4, room: 'bedroom' },
  { pos: [-14.3, 1.6, -12.15], color: '#ffb46c', intensity: 13, distance: 8, flicker: 0.6, room: 'bedroom' },
  // the candle trail that leads you down to her
  ...TRAIL.filter((_, i) => i % 3 === 1).map(
    (p): LightAnchor => ({ pos: [p[0], p[1] + 0.45, p[2]], color: '#ffa24c', intensity: 5, distance: 5, flicker: 1, room: 'trail' })
  ),
  // Grand Hall
  { pos: [PLACE.hallChandelier.x, PLACE.hallChandelier.y - 0.4, PLACE.hallChandelier.z], color: '#ffae5c', intensity: 45.6, distance: 15, flicker: 0.6 },
  { pos: [PLACE.sofaTable.x, 1.4, PLACE.sofaTable.z], color: '#ffa250', intensity: 14, distance: 8, flicker: 1 },
  { pos: [HALL.x0 + 0.45, 2.75, 1.2], color: '#ffa250', intensity: 12, distance: 8, flicker: 1 },
  { pos: [-8.2, 2.5, HALL.z0 + 0.5], color: '#ffa250', intensity: 8.8, distance: 7, flicker: 1 },
  { pos: [PLACE.organ.x - 0.5, 3.0, PLACE.organ.z], color: '#ffa04c', intensity: 15.2, distance: 8, flicker: 1 },
  { pos: [PLACE.rockerStool.x, 1.1, PLACE.rockerStool.z], color: '#ff9a45', intensity: 7.6, distance: 5, flicker: 1 },
  { pos: [HALL.x1 - 0.4, 2.7, -12.6], color: '#ffa250', intensity: 10.6, distance: 7, flicker: 1 },
  { pos: [1.7, 2.5, HALL.z0 + 0.5], color: '#ffa250', intensity: 8.8, distance: 7, flicker: 1 },
  { pos: [6.0, 2.5, HALL.z0 + 0.5], color: '#ffa250', intensity: 8.8, distance: 7, flicker: 1 },
  { pos: [STAIRS.x1 + 0.3, 2.5, STAIRS.zBottom - 0.2], color: '#ffa250', intensity: 10.4, distance: 7, flicker: 1 },
  { pos: [PLACE.diningChandelier.x, PLACE.diningChandelier.y - 0.4, PLACE.diningChandelier.z], color: '#ffb064', intensity: 22, distance: 10, flicker: 0.6 },
  { pos: [PLACE.coffeeTable.x - 1.6, 1.3, PLACE.coffeeTable.z + 1.6], color: '#ffc27a', intensity: 12, distance: 7, flicker: 0.1 },
  { pos: [PLACE.sanduk.x - 0.9, 0.6, PLACE.sanduk.z + 0.9], color: '#ff9a45', intensity: 6, distance: 5, flicker: 1 },
  // Gallery
  { pos: [PLACE.floorLamp.x, H + 1.75, PLACE.floorLamp.z + 0.1], color: '#ffc58a', intensity: 13.7, distance: 7, flicker: 0.15 },
  { pos: [HALL.x0 + 0.5, H + 2.4, -12.6], color: '#ffa250', intensity: 9.1, distance: 6, flicker: 1 },
  // Passage
  ...PLACE.lanterns.map(
    (z): LightAnchor => ({ pos: [0, H + 2.35, z], color: '#ffaa5a', intensity: 12.2, distance: 7, flicker: 0.35, passage: true })
  ),
  ...PLACE.corridorTables.map(
    (t): LightAnchor => ({ pos: [t.side * 1.25, H + 1.25, t.z], color: '#ffbb7a', intensity: 5.3, distance: 4, flicker: 0.1, passage: true })
  ),
  { pos: [-1.2, H + 0.4, -19.9], color: '#ff9a45', intensity: 3, distance: 3.5, flicker: 1, passage: true },
  { pos: [1.2, H + 0.4, -28.9], color: '#ff9a45', intensity: 3, distance: 3.5, flicker: 1, passage: true },
  // Parlour
  { pos: [PLACE.parlorChandelier.x, PLACE.parlorChandelier.y - 0.5, PLACE.parlorChandelier.z], color: '#ffc07a', intensity: 39.5, distance: 13, flicker: 0.35 },
  { pos: [-1.35, H + 2.55, PARLOR.z0 + 0.35], color: '#ffad5e', intensity: 9.1, distance: 6, flicker: 0.6 },
  { pos: [1.35, H + 2.55, PARLOR.z0 + 0.35], color: '#ffad5e', intensity: 9.1, distance: 6, flicker: 0.6 },
  { pos: [0, H + 0.4, PARLOR.z0 + 0.5], color: '#ff4a1c', intensity: 3.8, distance: 4, flicker: 1 },
];
