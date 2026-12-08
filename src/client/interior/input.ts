// Shared player input, written by DOM listeners (keyboard / mouse / touch) and
// read every frame by the player controller.

export const input = {
  forward: 0, // -1..1
  strafe: 0, // -1..1
  turn: 0, // -1..1 (arrow keys left / right)
  lookDX: 0, // accumulated pixels since last frame
  lookDY: 0,
  sensitivity: 0.5,
  enabled: true,
  /** Shift held (or the touch stick pushed to its edge): run */
  run: false,
  /** distance walked — drives onboarding hints */
  walked: 0,
};

const keys = new Set<string>();

const recompute = () => {
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const t = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  input.forward = f;
  input.strafe = s;
  input.turn = t;
  input.run = keys.has('ShiftLeft') || keys.has('ShiftRight');
};

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

/** Keyboard + mouse-drag look. Returns a cleanup function. */
export const attachDesktopInput = (surface: HTMLElement) => {
  const down = (e: KeyboardEvent) => {
    if (!MOVE_KEYS.has(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    recompute();
  };
  const up = (e: KeyboardEvent) => {
    keys.delete(e.code);
    recompute();
  };
  const blur = () => {
    keys.clear();
    recompute();
  };

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const pDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    surface.setPointerCapture(e.pointerId);
  };
  const pMove = (e: PointerEvent) => {
    if (!dragging || e.pointerType !== 'mouse') return;
    if (input.enabled) {
      input.lookDX += e.clientX - lastX;
      input.lookDY += e.clientY - lastY;
    }
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const pUp = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    dragging = false;
    if (surface.hasPointerCapture(e.pointerId)) surface.releasePointerCapture(e.pointerId);
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  surface.addEventListener('pointerdown', pDown);
  surface.addEventListener('pointermove', pMove);
  surface.addEventListener('pointerup', pUp);
  surface.addEventListener('pointercancel', pUp);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
    surface.removeEventListener('pointerdown', pDown);
    surface.removeEventListener('pointermove', pMove);
    surface.removeEventListener('pointerup', pUp);
    surface.removeEventListener('pointercancel', pUp);
    keys.clear();
    recompute();
  };
};

export const resetInput = () => {
  keys.clear();
  recompute();
  input.lookDX = 0;
  input.lookDY = 0;
};
