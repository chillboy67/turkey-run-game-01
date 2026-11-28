// Keyboard and pointer input. Held keys give steering (sprint / slow) and ducking; one-shot
// presses (jump, start or restart, pause, mute) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_MUTE = 8;

const SPRINT = new Set(['ArrowRight', 'KeyD']);
const SLOW = new Set(['ArrowLeft', 'KeyA']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let sprint = false;
  let slow = false;
  let duck = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (SPRINT.has(event.code)) sprint = true;
    else if (SLOW.has(event.code)) slow = true;
    else if (DUCK.has(event.code)) duck = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (SPRINT.has(event.code)) sprint = false;
    else if (SLOW.has(event.code)) slow = false;
    else if (DUCK.has(event.code)) duck = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    sprint = false;
    slow = false;
    duck = false;
  });
  // Click / tap: jump while playing, confirm (start / restart) on the panels.
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_JUMP;
    event.preventDefault();
  });

  return {
    /** 1 while sprinting, -1 while slowing down, 0 otherwise. */
    sprint() {
      return (sprint ? 1 : 0) - (slow ? 1 : 0);
    },
    ducking() {
      return duck;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
