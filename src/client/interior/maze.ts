// "The Forgotten Maze": today's single winding passage, the things left in
// it (five of which hide a letter) and the puzzle state. Everything is generated from the shared daily seed (daily.ts).
import { MAZE, mazeHook } from './layout';
import { dailyRng, dailyWord, dayKey, runId } from './daily';

export type Side = 'N' | 'S' | 'E' | 'W';

export type ItemKind =
  | 'teddy'
  | 'horse'
  | 'soldier'
  | 'lamp'
  | 'books'
  | 'ball'
  | 'musicbox'
  | 'blocks'
  | 'frame'
  | 'stool';

/** Something left in the passage. Five of them hide a letter. */
export type MazeItem = {
  id: number;
  kind: ItemKind;
  col: number;
  row: number;
  /** standing spot (in front of a wall) and its facing, into the passage */
  x: number;
  z: number;
  rotY: number;
  /** one of the word's letters, or null when there is nothing inside */
  letter: string | null;
};

export type Lamp = { x: number; z: number; rotY: number };

/** Her toys left lying on the floor of the passage: step on one and the house takes you. */
export type HazardKind = 'soldier' | 'doll' | 'teddy' | 'blocks';
export type Hazard = { kind: HazardKind; x: number; z: number; rotY: number };
/** How close (metres, player centre to toy) counts as stepping on it. */
export const HAZARD_RADIUS = 0.3;

const { x0, z0, cols, rows, cell } = MAZE;
/** entrance cell: the east edge, level with the nursery's secret panel */
export const ENTRY = { col: cols - 1, row: 4 };
const HALF_T = 0.11;
/** cells in the one winding passage */
const PATH_LEN = 18;
const KINDS: ItemKind[] = [
  'teddy',
  'horse',
  'soldier',
  'lamp',
  'books',
  'ball',
  'musicbox',
  'blocks',
  'frame',
  'stool',
];

export const cellCenter = (c: number, r: number) => ({
  x: x0 + (c + 0.5) * cell,
  z: z0 + (r + 0.5) * cell,
});
export const cellOf = (x: number, z: number) => ({
  c: Math.min(cols - 1, Math.max(0, Math.floor((x - x0) / cell))),
  r: Math.min(rows - 1, Math.max(0, Math.floor((z - z0) / cell))),
});

/** A spot against the given wall of a cell, facing back into the cell. */
const againstWall = (c: number, r: number, s: Side, inset: number) => {
  const cc = cellCenter(c, r);
  const off = cell / 2 - HALF_T - inset;
  return s === 'N'
    ? { x: cc.x, z: cc.z - off, rotY: 0 }
    : s === 'S'
      ? { x: cc.x, z: cc.z + off, rotY: Math.PI }
      : s === 'W'
        ? { x: cc.x - off, z: cc.z, rotY: Math.PI / 2 }
        : { x: cc.x + off, z: cc.z, rotY: -Math.PI / 2 };
};

const generate = () => {
  const rnd = dailyRng('maze');
  const shuffle = <T>(a: T[]) => {
    const b = [...a];
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [b[i], b[j]] = [b[j]!, b[i]!];
    }
    return b;
  };
  // vertical walls V[r][c] at x = x0 + c*cell, horizontal walls Hz[r][c] at z = z0 + r*cell
  const V = Array.from({ length: rows }, () =>
    Array.from({ length: cols + 1 }, () => true)
  );
  const Hz = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols }, () => true)
  );

  // one winding passage with no forks: a random self-avoiding walk from the
  // entrance. A step may not touch an earlier cell of the walk (other than the
  // one it came from), so the passage never runs alongside itself.
  const steps: Array<[number, number]> = [
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, 0],
  ];
  const inside = (c: number, r: number) =>
    c >= 0 && c < cols && r >= 0 && r < rows;
  const path: Array<{ c: number; r: number }> = [{ c: ENTRY.col, r: ENTRY.row }];
  const onPath = (c: number, r: number) =>
    path.some((p) => p.c === c && p.r === r);
  let budget = 20000;
  const walk = (): boolean => {
    if (path.length >= PATH_LEN) return true;
    if (--budget < 0) return false;
    const cur = path[path.length - 1]!;
    // prefer heading west (deeper into the house) early on
    const order = shuffle(steps).sort(
      (a, b) => (path.length < 4 ? a[0] - b[0] : 0)
    );
    for (const [dc, dr] of order) {
      const c = cur.c + dc;
      const r = cur.r + dr;
      if (!inside(c, r) || onPath(c, r)) continue;
      const touches = steps.some(
        ([ec, er]) =>
          !(c + ec === cur.c && r + er === cur.r) && onPath(c + ec, r + er)
      );
      if (touches) continue;
      path.push({ c, r });
      if (walk()) return true;
      path.pop();
    }
    return false;
  };
  if (!walk()) {
    // fallback (never expected): a straight run west then a turn
    path.length = 1;
    for (let c = ENTRY.col - 1; c >= 0; c--) path.push({ c, r: ENTRY.row });
  }
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    if (a.r === b.r) V[a.r]![Math.max(a.c, b.c)] = false;
    else Hz[Math.max(a.r, b.r)]![a.c] = false;
  }
  V[ENTRY.row]![cols] = false; // the way in from the nursery

  const walls = (c: number, r: number) => {
    const s: Side[] = [];
    if (V[r]![c]) s.push('W');
    if (V[r]![c + 1]) s.push('E');
    if (Hz[r]![c]) s.push('N');
    if (Hz[r + 1]![c]) s.push('S');
    return s;
  };

  // ten things left along the passage; five of them hide today's letters
  const word = dailyWord();
  const N = 10;
  const slots = Array.from({ length: N }, (_, k) =>
    Math.round(1 + (k * (path.length - 2)) / (N - 1))
  );
  const hiding = new Set(shuffle(slots.map((_, k) => k)).slice(0, 5));
  const letters = shuffle(word.split(''));
  const kinds = shuffle(KINDS);
  let li = 0;
  const items: MazeItem[] = slots.map((pi, k) => {
    const p = path[pi]!;
    const w = walls(p.c, p.r);
    const side = w[k % Math.max(1, w.length)] ?? 'N';
    return {
      id: k,
      kind: kinds[k % kinds.length]!,
      col: p.c,
      row: p.r,
      ...againstWall(p.c, p.r, side, 0.38),
      letter: hiding.has(k) ? (letters[li++] ?? null) : null,
    };
  });

  // a candle sconce every other cell so the whole passage is lit
  const lamps: Lamp[] = [];
  path.forEach((p, i) => {
    if (i % 2 === 1) return;
    const w = walls(p.c, p.r).filter(
      (s) =>
        !items.some(
          (it) =>
            it.col === p.c &&
            it.row === p.r &&
            againstWall(p.c, p.r, s, 0.38).rotY === it.rotY
        )
    );
    const s = w[i % Math.max(1, w.length)];
    if (s) lamps.push(againstWall(p.c, p.r, s, 0.02));
  });
  // toys strewn on the floor: on straight stretches with nothing else in them,
  // pushed to one side so there is always a clear way past along the other
  const hazards: Hazard[] = [];
  const HK: HazardKind[] = ['soldier', 'doll', 'teddy', 'blocks'];
  const free = path
    .map((p, i) => ({ p, i }))
    .filter(({ p, i }) => {
      if (i < 2 || i > path.length - 2) return false;
      if (items.some((it) => it.col === p.c && it.row === p.r)) return false;
      const a = path[i - 1]!;
      const b = path[i + 1]!;
      return a.r === b.r || a.c === b.c; // straight through: no corner
    });
  shuffle(free)
    .slice(0, 7)
    .forEach(({ p, i }, k) => {
      const a = path[i - 1]!;
      const alongX = a.r === p.r;
      const cc = cellCenter(p.c, p.r);
      const side = (rnd() < 0.5 ? -1 : 1) * (0.42 + rnd() * 0.12);
      const along = (rnd() - 0.5) * 0.7;
      hazards.push({
        kind: HK[k % HK.length]!,
        x: cc.x + (alongX ? along : side),
        z: cc.z + (alongX ? side : along),
        rotY: rnd() * Math.PI * 2,
      });
    });
  return { V, Hz, items, lamps, word, path, hazards };
};

export type MazeData = ReturnType<typeof generate>;
/** This playthrough's maze (regenerated for every new game). */
export const maze: MazeData = generate();
export const regenerateMaze = () => {
  Object.assign(maze, generate());
};

/** Is (x, z) inside a maze wall? (Collision; the player's own radius is sampled by standAt.) */
const solid = (x: number, z: number) => {
  if (x < x0 - 0.3 || x > MAZE.x1 + 0.3 || z < z0 - 0.3 || z > MAZE.z1 + 0.3)
    return false;
  const gc = Math.round((x - x0) / cell);
  const gr = Math.round((z - z0) / cell);
  const dx = Math.abs(x - (x0 + gc * cell));
  const dz = Math.abs(z - (z0 + gr * cell));
  const { r, c } = cellOf(x, z);
  if (dx < HALF_T && gc >= 0 && gc <= cols && maze.V[r]?.[gc]) return true;
  if (dz < HALF_T && gr >= 0 && gr <= rows && maze.Hz[gr]?.[c]) return true;
  // corner posts wherever a wall meets the corner
  if (dx < HALF_T && dz < HALF_T) {
    if (
      maze.V[gr - 1]?.[gc] ||
      maze.V[gr]?.[gc] ||
      maze.Hz[gr]?.[gc - 1] ||
      maze.Hz[gr]?.[gc]
    )
      return true;
  }
  return false;
};
mazeHook.solid = solid;

/** Is the straight line between two cell centres (same row or column) free of walls? */
export const clearLine = (c0: number, r0: number, c1: number, r1: number) => {
  if (r0 === r1) {
    for (let c = Math.min(c0, c1) + 1; c <= Math.max(c0, c1); c++)
      if (maze.V[r0]?.[c]) return false;
    return true;
  }
  if (c0 === c1) {
    for (let r = Math.min(r0, r1) + 1; r <= Math.max(r0, r1); r++)
      if (maze.Hz[r]?.[c0]) return false;
    return true;
  }
  return false;
};

// --- puzzle state -----------------------------------------------------------

const KEY = () => `noge:word:${dayKey()}:${runId()}`;

export const mazeState = {
  /** the girl has spoken and the secret panel is open */
  revealed: false,
  /** letters found so far, in the order they were found */
  found: [] as string[],
  /** ids of the items already searched */
  foundDoors: new Set<number>(),
  /** today's word has been entered into the chest's lock */
  solved: false,
  wrong: 0,
  /** the letter lock is on screen */
  lockOpen: false,
  /** a letter seen through a keyhole (HUD overlay), '' when not peeking */
  peek: '',
};

export const wordSolved = () => {
  try {
    return window.localStorage.getItem(KEY()) === '1';
  } catch {
    return false;
  }
};

export const saveWordSolved = () => {
  try {
    window.localStorage.setItem(KEY(), '1');
  } catch {
    /* storage unavailable */
  }
};

export const resetWordSave = () => {
  try {
    window.localStorage.removeItem(KEY());
  } catch {
    /* storage unavailable */
  }
};

/** Callback the lock UI uses to submit a word (set by the Memory component). */
export const lockHook: { submit: ((word: string) => boolean) | null } = {
  submit: null,
};
