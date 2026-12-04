// "Remember me" — the memory puzzle in the nursery: game data and shared state.
// Memory.tsx runs the state machine; the HUD only reads `memory`.
import type { ToyId } from '../audio/toys';

/** Name of the nursery chest's lid hinge in the scene graph. */
export const NURSERY_CHEST_LID = 'nurseryChestLid';

export const TOYS: ToyId[] = ['teddy', 'doll', 'horse', 'soldier'];

/** Configurable game data. */
export const MEMORY_CONFIG = {
  rounds: [
    ['teddy', 'doll', 'horse', 'soldier'],
    ['doll', 'soldier', 'teddy', 'horse', 'doll'],
    ['horse', 'teddy', 'soldier', 'doll', 'horse', 'soldier'],
  ] as ToyId[][],
  attempts: 3,
  /** the chest opens when you come within this many metres of it */
  openRadius: 2.0,
  /** while the toys are out, an unseen force keeps you this far from the chest */
  keepAway: 2.3,
  orbit: {
    /** circle the toys fly on while they move */
    radius: 0.7,
    /** centre of the circle above the floor */
    height: 1.85,
    /** radians per second */
    speed: 0.55,
    /** stopped toys drift out to this radius so the others pass inside them */
    stoppedRadius: 0.95,
    /** height of each stopped toy relative to the circle, by the order it stopped:
     *  a staircase that winds down, so the order can be read from the formation */
    stoppedHeights: [0.9, 0.5, -0.5, -0.75],
  },
  /** seconds between two demonstrated toys */
  stepGap: 2.1,
  /** seconds a toy takes to coast to a stop */
  stopTime: 1.3,
  /** chance of a note that belongs to no toy, between two steps */
  strayNoteChance: 0.35,
  /** chance the doll slowly turns her head while another toy is lit */
  dollTurnChance: 0.35,
  /** seconds between her whispers while you are choosing */
  whisperEvery: [8, 15] as [number, number],
};

export type MemoryPhase =
  | 'IDLE'
  | 'CHEST_OPENING'
  | 'TOYS_EMERGING'
  | 'TOYS_ORBITING'
  | 'INTRODUCTION'
  | 'SHOWING_SEQUENCE'
  | 'WAITING_FOR_PLAYER'
  | 'VALIDATING_INPUT'
  | 'ROUND_COMPLETED'
  | 'FAILURE'
  | 'JUMP_SCARE'
  | 'RETRY'
  | 'GAME_COMPLETED';

/** The chest is independent of the puzzle: it only cares how close you are. */
export const chest = {
  /** has the lid been triggered */
  opened: false,
  /** lid 0 shut … 1 fully open */
  open: 0,
};

export const memory = {
  phase: 'IDLE' as MemoryPhase,
  /** seconds in the current phase */
  t: 0,
  round: 0,
  /** demonstrated steps so far this round */
  step: 0,
  /** correct clicks so far this round */
  input: 0,
  attempts: MEMORY_CONFIG.attempts,
  /** show the attempts in the HUD */
  showAttempts: false,
  done: false,
};

const KEY = 'noge:memory';

export const memoryDone = () => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export const saveMemoryDone = () => {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    /* storage unavailable */
  }
};

export const resetMemorySave = () => {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
};
