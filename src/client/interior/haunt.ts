// Interior haunting state shared between the director and props.

export const ihaunt = {
  /** 0..1 lightning through the windows */
  lightning: 0,
  /** global multiplier on practical lights (dips during events) */
  power: 1,
  /** chandelier sway impulse */
  sway: 0,
  /** set when the front door slammed (for the spawn moment) */
  slammed: false,
  /** reduced effects tier (fewer sprites) */
  lowFx: false,
};
