// Canyon Run — keyboard and mouse, merged into one input state the flight
// model reads. Keys: arrows/WASD steer (up/down climb and descend, left/right
// bank and turn), SHIFT spools the throttle up, CTRL or S spools it down,
// SPACE is the airbrake, P pauses, M mutes, R restarts. Holding the mouse
// steers the plane toward the pointer.
import { VIEW } from './config.js';

const HANDLED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
]);

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    mouseDown: false,
    mouseX: VIEW.width / 2,
    mouseY: VIEW.height / 2,
    // Edge flags main.js consumes once per press.
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
  };

  function onKeyDown(event) {
    if (HANDLED.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyP') state.pausePressed = true;
    if (event.code === 'KeyM') state.mutePressed = true;
    if (event.code === 'KeyR') state.restartPressed = true;
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseDown(event) {
    state.mouseDown = true;
    trackMouse(event);
  }
  function onMouseUp() {
    state.mouseDown = false;
  }
  function onMouseMove(event) {
    trackMouse(event);
  }
  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mousemove', onMouseMove);
  return state;
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

// Merge keys and mouse into the flight model's input shape.
export function readInput(state) {
  const k = state.keys;
  let pitch = 0;
  let turn = 0;
  if (k.has('ArrowUp') || k.has('KeyW')) pitch += 1;
  if (k.has('ArrowDown')) pitch -= 1;
  if (k.has('ArrowLeft') || k.has('KeyA')) turn -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) turn += 1;
  if (state.mouseDown) {
    // Steer toward the pointer: sideways for the bank, vertical for pitch.
    turn = clamp((state.mouseX - VIEW.planeX) / 260, -1, 1);
    pitch = clamp((VIEW.groundY - 160 - state.mouseY) / 220, -1, 1);
  }
  return {
    pitch: clamp(pitch, -1, 1),
    turn: clamp(turn, -1, 1),
    throttleUp: k.has('ShiftLeft') || k.has('ShiftRight'),
    throttleDown: k.has('ControlLeft') || k.has('ControlRight') || k.has('KeyS'),
    brake: k.has('Space'),
  };
}

export function consumeEdges(state) {
  const edges = {
    pause: state.pausePressed,
    mute: state.mutePressed,
    restart: state.restartPressed,
  };
  state.pausePressed = false;
  state.mutePressed = false;
  state.restartPressed = false;
  return edges;
}
