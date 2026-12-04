// "Red light, green light" in the nursery passage — shared state.
// The R3F component (Nursery.tsx) runs the state machine; the HUD only reads it.

export type NurseryPhase = 'idle' | 'intro' | 'green' | 'turn' | 'red' | 'back' | 'caught' | 'await' | 'won' | 'done';

export const ROUND_TIME = 42;

export const game = {
  phase: 'idle' as NurseryPhase,
  /** seconds in the current phase */
  t: 0,
  /** planned length of the current green / red phase */
  dur: 0,
  timeLeft: ROUND_TIME,
  /** timer visible in the HUD */
  timer: false,
  /** doll head yaw: 0 = facing away, π = facing you */
  head: 0,
  tilt: 0,
  /** game light level 0..1 and its colour mix (0 green … 1 red) */
  light: 0,
  red: 0,
  /** passage candles/lanterns multiplier */
  warm: 1,
  /** parlour doors 0 closed … 1 open */
  door: 0,
  dollVisible: true,
  /** capture lunge 0..1 and win levitation (metres) */
  lunge: 0,
  lift: 0,
  /** body yaw (π = facing the parlour doors, 0 = facing you) */
  body: Math.PI,
  catches: 0,
};

const KEY = 'noge:nursery';

export const nurseryDone = () => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export const saveNurseryDone = () => {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    /* storage unavailable */
  }
};

export const resetNurserySave = () => {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
};

export { say } from './fx';
