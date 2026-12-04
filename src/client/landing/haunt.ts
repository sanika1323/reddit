// Shared, mutable "haunting" state read every frame by scene parts.
// Kept outside React state so per-frame updates don't trigger re-renders.

type Listener = (event: HauntEvent) => void;
export type HauntEvent = 'lightning' | 'figure' | 'blackout' | 'whisper';

export const haunt = {
  /** 0..1 lightning flash brightness */
  lightning: 0,
  /** 0..1 visibility of the figure in the centre window */
  figure: 0,
  /** index of a window whose light is currently dead (-1 none) */
  deadWindow: -1,
  /** 0..1 how much the gate lamp is dying */
  lampDying: 0,
  listeners: new Set<Listener>(),
  emit(e: HauntEvent) {
    this.listeners.forEach((l) => l(e));
  },
};

export const onHaunt = (l: Listener) => {
  haunt.listeners.add(l);
  return () => {
    haunt.listeners.delete(l);
  };
};
