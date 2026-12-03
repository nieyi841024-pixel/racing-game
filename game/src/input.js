// Sunset Grand Prix — keyboard and mouse input, kept as plain state the
// loop reads each step. Arrow keys and Space never scroll the page.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'handbrake',
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let clicked = false;

  function onKeyDown(event) {
    if (event.code in KEYMAP || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseDown() {
    clicked = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function drive() {
    return {
      throttle: keys.has('ArrowUp') || keys.has('KeyW'),
      brake: keys.has('ArrowDown') || keys.has('KeyS'),
      steer: (keys.has('ArrowLeft') || keys.has('KeyA') ? -1 : 0) + (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0),
      handbrake: keys.has('Space'),
    };
  }

  /** The keys held right now, for the play-test driver to inspect. */
  function debugKeys() {
    return [...keys];
  }

  /** One-shot actions since the last read: Enter/click confirms, P pauses, M mutes. */
  function actions() {
    const out = new Set();
    if (pressed.has('Enter') || clicked) out.add(ACTION_CONFIRM);
    if (pressed.has('KeyP')) out.add(ACTION_PAUSE);
    if (pressed.has('KeyM')) out.add(ACTION_MUTE);
    pressed.clear();
    clicked = false;
    return out;
  }

  return { drive, actions, debugKeys };
}
