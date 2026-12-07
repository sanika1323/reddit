// "The Forgotten Maze": today's maze, its five letter doors and the puzzle
// state. Everything is generated from the shared daily seed (daily.ts).
import { MAZE, mazeHook } from './layout';
import { dailyRng, dailyWord, dayKey, runId } from './daily';

export type Clue = 'open' | 'keyhole' | 'whisper' | 'scratch';
export type Side = 'N' | 'S' | 'E' | 'W';

export type MazeDoor = {
  id: number;
  col: number;
  row: number;
  side: Side;
  /** door centre on the wall face, and its facing (into the cell) */
  x: number;
  z: number;
  rotY: number;
  /** one of the word's letters, or null for a misleading door */
  letter: string | null;
  clue: Clue | null;
  /** what a misleading door does */
  fake: 'empty' | 'false' | null;
  /** a wrong letter shown (and burned away) by a 'false' door */
  decoy: string;
};

export type Lamp = { x: number; z: number; rotY: number };

const { x0, z0, cols, rows, cell } = MAZE;
/** entrance cell: the east edge, level with the nursery's secret panel */
export const ENTRY = { col: cols - 1, row: 4 };
const HALF_T = 0.11;

export const cellCenter = (c: number, r: number) => ({
  x: x0 + (c + 0.5) * cell,
  z: z0 + (r + 0.5) * cell,
});
export const cellOf = (x: number, z: number) => ({
  c: Math.min(cols - 1, Math.max(0, Math.floor((x - x0) / cell))),
  r: Math.min(rows - 1, Math.max(0, Math.floor((z - z0) / cell))),
});

const generate = () => {
  const rnd = dailyRng('maze');
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)] as T;
  // vertical walls V[r][c] at x = x0 + c*cell, horizontal walls Hz[r][c] at z = z0 + r*cell
  const V = Array.from({ length: rows }, () =>
    Array.from({ length: cols + 1 }, () => true)
  );
  const Hz = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols }, () => true)
  );
  const seen = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false)
  );
  // carve a perfect maze (iterative depth-first search) from the entrance
  const stack: Array<[number, number]> = [[ENTRY.col, ENTRY.row]];
  seen[ENTRY.row]![ENTRY.col] = true;
  while (stack.length) {
    const [c, r] = stack[stack.length - 1]!;
    const nb: Array<[number, number, Side]> = [];
    if (c > 0 && !seen[r]![c - 1]) nb.push([c - 1, r, 'W']);
    if (c < cols - 1 && !seen[r]![c + 1]) nb.push([c + 1, r, 'E']);
    if (r > 0 && !seen[r - 1]![c]) nb.push([c, r - 1, 'N']);
    if (r < rows - 1 && !seen[r + 1]![c]) nb.push([c, r + 1, 'S']);
    if (!nb.length) {
      stack.pop();
      continue;
    }
    const [nc, nr, side] = pick(nb);
    if (side === 'W') V[r]![c] = false;
    if (side === 'E') V[r]![c + 1] = false;
    if (side === 'N') Hz[r]![c] = false;
    if (side === 'S') Hz[r + 1]![c] = false;
    seen[nr]![nc] = true;
    stack.push([nc, nr]);
  }
  V[ENTRY.row]![cols] = false; // the way in from the nursery

  const openSides = (c: number, r: number) => {
    const s: Side[] = [];
    if (!V[r]![c]) s.push('W');
    if (!V[r]![c + 1]) s.push('E');
    if (!Hz[r]![c]) s.push('N');
    if (!Hz[r + 1]![c]) s.push('S');
    return s;
  };
  const deadEnds: Array<{ c: number; r: number }> = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (!(c === ENTRY.col && r === ENTRY.row) && openSides(c, r).length === 1)
        deadEnds.push({ c, r });
  const isDead = (c: number, r: number) =>
    deadEnds.some((d) => d.c === c && d.r === r);

  // knock through a few extra walls so the corridors loop back and confuse
  for (let k = 0; k < 10; k++) {
    const vertical = rnd() < 0.5;
    const c = 1 + Math.floor(rnd() * (cols - 1));
    const r = 1 + Math.floor(rnd() * (rows - 1));
    if (vertical) {
      const rr = r - 1;
      if (V[rr]![c] && !isDead(c - 1, rr) && !isDead(c, rr)) V[rr]![c] = false;
    } else {
      const cc = c - 1;
      if (Hz[r]![cc] && !isDead(cc, r - 1) && !isDead(cc, r))
        Hz[r]![cc] = false;
    }
  }

  // five letter doors at dead ends spread across the maze, the rest are misleading
  const shuffled = [...deadEnds].sort(() => rnd() - 0.5);
  const special: typeof deadEnds = [];
  for (const d of shuffled) {
    if (special.length >= 5) break;
    if (special.every((s) => Math.abs(s.c - d.c) + Math.abs(s.r - d.r) >= 3))
      special.push(d);
  }
  for (const d of shuffled)
    if (special.length < 5 && !special.includes(d)) special.push(d);
  const others = shuffled.filter((d) => !special.includes(d)).slice(0, 4);

  const word = dailyWord();
  const letters = word.split('').sort(() => rnd() - 0.5);
  const clues: Clue[] = (
    [
      'open',
      'keyhole',
      'whisper',
      'scratch',
      rnd() < 0.5 ? 'open' : 'keyhole',
    ] as Clue[]
  ).sort(() => rnd() - 0.5);
  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    .split('')
    .filter((ch) => !word.includes(ch));

  const doorFor = (d: { c: number; r: number }, id: number): MazeDoor => {
    // the door sits in the wall facing the only way in
    const open = openSides(d.c, d.r)[0] ?? 'E';
    const side: Side =
      open === 'W' ? 'E' : open === 'E' ? 'W' : open === 'N' ? 'S' : 'N';
    const cc = cellCenter(d.c, d.r);
    const off = cell / 2 - HALF_T - 0.01;
    const pos =
      side === 'N'
        ? { x: cc.x, z: cc.z - off, rotY: 0 }
        : side === 'S'
          ? { x: cc.x, z: cc.z + off, rotY: Math.PI }
          : side === 'W'
            ? { x: cc.x - off, z: cc.z, rotY: Math.PI / 2 }
            : { x: cc.x + off, z: cc.z, rotY: -Math.PI / 2 };
    return {
      id,
      col: d.c,
      row: d.r,
      side,
      ...pos,
      letter: null,
      clue: null,
      fake: null,
      decoy: pick(ALPHA),
    };
  };
  const doors: MazeDoor[] = [
    ...special.map((d, i) => ({
      ...doorFor(d, i),
      letter: letters[i] ?? null,
      clue: clues[i] ?? 'open',
    })),
    ...others.map((d, i) => ({
      ...doorFor(d, 5 + i),
      fake: (rnd() < 0.5 ? 'empty' : 'false') as 'empty' | 'false',
    })),
  ];

  // a few guttering candles on the walls
  const lamps: Lamp[] = [];
  for (let k = 0; k < 60 && lamps.length < 10; k++) {
    const c = Math.floor(rnd() * cols);
    const r = Math.floor(rnd() * rows);
    if (lamps.some((l) => cellOf(l.x, l.z).c === c && cellOf(l.x, l.z).r === r))
      continue;
    if (doors.some((d) => d.col === c && d.row === r)) continue;
    const walls: Side[] = [];
    if (V[r]![c]) walls.push('W');
    if (V[r]![c + 1]) walls.push('E');
    if (Hz[r]![c]) walls.push('N');
    if (Hz[r + 1]![c]) walls.push('S');
    if (!walls.length) continue;
    const s = pick(walls);
    const cc = cellCenter(c, r);
    const off = cell / 2 - HALF_T - 0.02;
    lamps.push(
      s === 'N'
        ? { x: cc.x, z: cc.z - off, rotY: 0 }
        : s === 'S'
          ? { x: cc.x, z: cc.z + off, rotY: Math.PI }
          : s === 'W'
            ? { x: cc.x - off, z: cc.z, rotY: Math.PI / 2 }
            : { x: cc.x + off, z: cc.z, rotY: -Math.PI / 2 }
    );
  }
  return { V, Hz, doors, lamps, word };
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
