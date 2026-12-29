// Mouse and keyboard input, translated into game intentions.

import { VIEW } from './config.js';

// handlers: onAim(x, y), onPress(), onRelease(), onSpin(delta),
//           onSweepKey(down), onKey(action) for
//           'restart' | 'help' | 'cancel' | 'mute'
export function attachInput(canvas, handlers) {
  const toGameCoords = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = toGameCoords(event);
    handlers.onAim(x, y);
  });
  canvas.addEventListener('mousedown', (event) => {
    const { x, y } = toGameCoords(event);
    handlers.onPress(x, y);
  });
  window.addEventListener('mouseup', () => handlers.onRelease());

  // Touch plays the same way: touch to aim and charge, drag to adjust
  // the line, lift to throw; touch again while sliding to sweep.
  const touchCoords = (event) => toGameCoords(event.changedTouches[0]);
  canvas.addEventListener(
    'touchstart',
    (event) => {
      event.preventDefault();
      const { x, y } = touchCoords(event);
      handlers.onAim(x, y);
      handlers.onPress(x, y);
    },
    { passive: false },
  );
  canvas.addEventListener(
    'touchmove',
    (event) => {
      event.preventDefault();
      const { x, y } = touchCoords(event);
      handlers.onAim(x, y);
    },
    { passive: false },
  );
  canvas.addEventListener(
    'touchend',
    (event) => {
      event.preventDefault();
      handlers.onRelease();
    },
    { passive: false },
  );
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  const sweepKeys = new Set(['KeyS', 'ShiftLeft', 'ShiftRight']);
  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (sweepKeys.has(event.code)) event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'Space':
        event.preventDefault();
        handlers.onPress(null, null);
        break;
      case 'KeyA':
      case 'ArrowLeft':
        handlers.onSpin(-1);
        break;
      case 'KeyD':
      case 'ArrowRight':
        handlers.onSpin(1);
        break;
      case 'KeyR':
        handlers.onKey('restart');
        break;
      case 'KeyH':
        handlers.onKey('help');
        break;
      case 'KeyM':
        handlers.onKey('mute');
        break;
      case 'Escape':
        handlers.onKey('cancel');
        break;
      default:
        if (sweepKeys.has(event.code)) handlers.onSweepKey(true);
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') handlers.onRelease();
    if (sweepKeys.has(event.code)) handlers.onSweepKey(false);
  });
}
