// Responsive keyboard and mouse input handler mapped cleanly to logical 1280x720 view.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export function createInputHandler(canvas, callbacks) {
  const keys = new Set();
  const state = {
    mouseX: VIEW_WIDTH * 0.62,
    mouseY: VIEW_HEIGHT * 0.45,
    mouseDown: false,
    keys,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW_WIDTH / (rect.width || VIEW_WIDTH);
    const scaleY = VIEW_HEIGHT / (rect.height || VIEW_HEIGHT);
    state.mouseX = Math.max(0, Math.min(VIEW_WIDTH, (event.clientX - rect.left) * scaleX));
    state.mouseY = Math.max(0, Math.min(VIEW_HEIGHT, (event.clientY - rect.top) * scaleY));
  }

  function onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    const repeat = keys.has(code);
    keys.add(code);
    if (!repeat && callbacks.onKeyPress) {
      callbacks.onKeyPress(code);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onMouseMove(e) {
    toLogical(e);
  }

  function onMouseDown(e) {
    toLogical(e);
    if (e.button === 0) {
      state.mouseDown = true;
      if (callbacks.onPrimaryDown) callbacks.onPrimaryDown(state.mouseX, state.mouseY);
    } else if (e.button === 2) {
      if (callbacks.onSecondaryDown) callbacks.onSecondaryDown(state.mouseX, state.mouseY);
    }
  }

  function onMouseUp(e) {
    if (e.button === 0) state.mouseDown = false;
  }

  function onWheel(e) {
    if (callbacks.onWheel) callbacks.onWheel(Math.sign(e.deltaY));
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('wheel', onWheel, { passive: true });
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    state,
    getMoveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      return {
        x,
        y,
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      };
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
