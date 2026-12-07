// The girl's bedroom on the ground floor and the end of the story.
import { HALL, HALL_DOOR } from './layout';
import { dayKey, runId } from './daily';

export type BedroomPhase =
  /** before the toys: the door is just a door */
  | 'locked'
  /** she has called you downstairs: the way is lit, the door waits for you */
  | 'calling'
  /** the door has opened */
  | 'open'
  /** inside: inspecting her things and putting the room back the way it was */
  | 'explore'
  /** the memory plays */
  | 'memory'
  /** she sits in her chair and talks */
  | 'confess'
  /** the second chair: "Will you wait with me?" */
  | 'invite'
  /** you sit beside her */
  | 'seated'
  /** her soul is released */
  | 'release'
  /** she is gone; the front door stands open */
  | 'free'
  /** you walked out: the end */
  | 'complete';

/** Where her voice comes from when she calls you downstairs (the bedroom door). */
export const BEDROOM_DOOR: [number, number, number] = [HALL.x0, 1.4, HALL_DOOR.z];

/** Light multipliers for groups of lamps (see LightAnchor.room). */
export const roomLight = { bedroom: 1, trail: 0 };

/** Door openness 0..1, read by the animated doors. */
export const doorState = { bedroom: 0, front: 0 };

/** Actions requested by the HUD buttons (touch) — consumed by the Bedroom. */
export const bedroomHook: { act: ((a: 'use' | 'rotate') => void) | null } = { act: null };

export const bedroom = {
  phase: 'locked' as BedroomPhase,
  t: 0,
  /** what the screen prompt says right now ('' = nothing) */
  prompt: '',
  /** contextual buttons for touch / mouse while holding something */
  holding: '',
  /** the game-complete screen is up */
  ending: false,
  /** the photograph is held up to the screen until this time (performance.now ms) */
  photoUntil: 0,
};

const key = () => `noge:bedroom:${dayKey()}:${runId()}`;

/** Was the story already finished in this playthrough? */
export const storyDone = () => {
  try {
    return window.localStorage.getItem(key()) === '1';
  } catch {
    return false;
  }
};
export const saveStoryDone = () => {
  try {
    window.localStorage.setItem(key(), '1');
  } catch {
    /* storage unavailable */
  }
};
