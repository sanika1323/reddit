// THE LAST CONNECTION — the telephone in her bedroom and its wiring puzzle.
// Shared between the bedroom (story, sound, camera) and the wiring panel (HUD).

export type WireColor = 'red' | 'green' | 'yellow' | 'blue';
export type Terminal = 'A' | 'B' | 'C' | 'D';

export const WIRES: WireColor[] = ['red', 'green', 'yellow', 'blue'];
export const TERMINALS: Terminal[] = ['A', 'B', 'C', 'D'];

/** What each terminal is for (engraved beside it, and named on the faded diagram). */
export const TERMINAL_ROLE: Record<Terminal, string> = {
  A: 'LINE +',
  B: 'LINE −',
  C: 'BELL',
  D: 'EARTH',
};

/**
 * The one right wiring (fixed, never random). It follows from the clues:
 *  - the repairman's note in her room: red rings the bell (C), green goes to
 *    earth (D), and yellow must never be on the negative line (B);
 *  - the faded diagram inside the casing: blue is drawn to LINE − (B);
 *  - so yellow is left with LINE + (A).
 */
export const SOLUTION: Record<WireColor, Terminal> = { red: 'C', green: 'D', yellow: 'A', blue: 'B' };

export const MAX_ATTEMPTS = 2;

export const phone = {
  /** the wiring panel is on screen (its input is live only while this is true) */
  open: false,
  /** the telephone has been opened at least once (her door has closed behind you) */
  started: false,
  /** which terminal each wire end is screwed to */
  wires: { red: null, green: null, yellow: null, blue: null } as Record<WireColor, Terminal | null>,
  attemptsLeft: MAX_ATTEMPTS,
  /** a test is being judged: nothing can be touched */
  busy: false,
  /** the arrangement that just failed (it cannot be tested twice) */
  lastFailed: '',
  /** wires to flash after a failed test, until this time (performance.now ms) */
  wrong: [] as WireColor[],
  wrongUntil: 0,
  /** '' while trying, 'ok' once the line is made, 'dead' after the last failure */
  result: '' as '' | 'ok' | 'dead',
  /** the repairman's note has been read */
  noteRead: false,
  /** bumped on every change, so the panel re-renders */
  version: 0,
};

export const arrangement = () => WIRES.map((w) => phone.wires[w] ?? '-').join('');
export const complete = () => WIRES.every((w) => phone.wires[w] !== null);
export const canTest = () =>
  phone.open && !phone.busy && phone.result === '' && phone.attemptsLeft > 0 && complete() && arrangement() !== phone.lastFailed;

/** Screw a wire to a terminal (whatever was on that terminal comes loose). */
export const connect = (w: WireColor, t: Terminal) => {
  if (!phone.open || phone.busy || phone.result) return false;
  for (const o of WIRES) if (o !== w && phone.wires[o] === t) phone.wires[o] = null;
  phone.wires[w] = t;
  phone.version++;
  return true;
};

export const disconnect = (w: WireColor) => {
  if (!phone.open || phone.busy || phone.result || !phone.wires[w]) return false;
  phone.wires[w] = null;
  phone.version++;
  return true;
};

/** Which wires are on the wrong terminal. */
export const wrongWires = () => WIRES.filter((w) => phone.wires[w] !== SOLUTION[w]);

/** Back to the start of the puzzle (after the line went dead, or a new game). */
export const resetPhone = (keepStarted = false) => {
  phone.open = false;
  phone.started = keepStarted;
  phone.wires = { red: null, green: null, yellow: null, blue: null };
  phone.attemptsLeft = MAX_ATTEMPTS;
  phone.busy = false;
  phone.lastFailed = '';
  phone.wrong = [];
  phone.wrongUntil = 0;
  phone.result = '';
  phone.version++;
};

/** Set by the bedroom: the panel's buttons. */
export const phoneHook: {
  test: (() => void) | null;
  stepBack: (() => void) | null;
  retry: (() => void) | null;
  /** sounds for the panel (clicks and sparks) */
  click: ((spark: boolean) => void) | null;
} = { test: null, stepBack: null, retry: null, click: null };
