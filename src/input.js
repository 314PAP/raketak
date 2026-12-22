const LEFT = new Set(['ArrowLeft', 'a', 'A', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'd', 'D', 'KeyD']);
const RESTART = new Set(['Enter', ' ', 'Space', 'Spacebar']);

export function createInput() {
  const held = new Set();
  let targetX = null;
  let pointerDown = false;
  let restart = false;

  function keyId(e) {
    return LEFT.has(e.key) || LEFT.has(e.code) ? 'L' : RIGHT.has(e.key) || RIGHT.has(e.code) ? 'R' : null;
  }
  return {
    // mode: current game mode; Enter/Space request restart only on 'gameover'
    handleKeyDown(e, mode) {
      const k = keyId(e);
      if (k) { held.add(k); targetX = null; return true; }
      if (RESTART.has(e.key) || RESTART.has(e.code)) {
        if (mode === 'gameover') { restart = true; return true; }
      }
      return false;
    },
    handleKeyUp(e) {
      const k = keyId(e);
      if (k) held.delete(k);
    },
    handlePointer(type, worldX) {
      if (type === 'pointerdown') { pointerDown = true; targetX = worldX; }
      else if (type === 'pointermove') { if (pointerDown) targetX = worldX; }
      else if (type === 'pointerup' || type === 'pointercancel') { pointerDown = false; targetX = null; }
    },
    consumeRestart() { const r = restart; restart = false; return r; },
    read() {
      const dir = (held.has('R') ? 1 : 0) - (held.has('L') ? 1 : 0);
      return { dir, targetX };
    },
  };
}

// Only DOM-touching function. getMode() returns the current game mode.
export function attach(target, canvas, toWorldX, getMode = () => 'playing') {
  const input = createInput();
  const wx = (e) => toWorldX(e.clientX);
  target.addEventListener('keydown', (e) => {
    if (input.handleKeyDown(e, getMode()) && e.preventDefault) e.preventDefault();
  });
  target.addEventListener('keyup', (e) => input.handleKeyUp(e));
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    canvas.addEventListener(t, (e) => {
      if (t === 'pointerdown' && canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      input.handlePointer(t, wx(e));
    });
  }
  return input;
}
