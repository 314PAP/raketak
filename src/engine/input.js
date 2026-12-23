// Unified keyboard + mouse/touch pointer input controller.
const LEFT = new Set(['ArrowLeft', 'a', 'A', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'd', 'D', 'KeyD']);
const UP = new Set(['ArrowUp', 'w', 'W', 'KeyW']);
const DOWN = new Set(['ArrowDown', 's', 'S', 'KeyS']);
const MISSILE = new Set(['e', 'E', 'KeyE', 'x', 'X', 'KeyX', 'Enter']);
const EMP = new Set(['q', 'Q', 'KeyQ', 'ShiftLeft', 'ShiftRight', 'Shift']);
const PAUSE = new Set(['p', 'P', 'KeyP', 'Escape']);
const MUTE = new Set(['m', 'M', 'KeyM']);
const WEAPON_KEYS = { '1': 'plasma', '2': 'laser', '3': 'flak', '4': 'ion' };

export function createArcadeInput() {
  const held = new Set();
  let pointerDown = false;
  let targetX = null;
  let targetY = null;
  let queuedMissile = false;
  let queuedEmp = false;
  let queuedDash = false;
  let queuedPause = false;
  let queuedMute = false;
  let queuedStart = false;
  let queuedWeapon = null;
  let queuedCycleWeapon = false;
  let queuedUpgradeIdx = null;

  function keyDir(e) {
    if (LEFT.has(e.key) || LEFT.has(e.code)) return 'L';
    if (RIGHT.has(e.key) || RIGHT.has(e.code)) return 'R';
    if (UP.has(e.key) || UP.has(e.code)) return 'U';
    if (DOWN.has(e.key) || DOWN.has(e.code)) return 'D';
    return null;
  }

  return {
    handleKeyDown(e, mode) {
      if (mode === 'levelup') {
        if (e.key === '1' || e.key === '2' || e.key === '3') {
          queuedUpgradeIdx = Number(e.key) - 1;
          return true;
        }
        return false;
      }
      const k = keyDir(e);
      if (k) { held.add(k); targetX = null; targetY = null; return true; }
      if (mode === 'title' || mode === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') { queuedStart = true; return true; }
      }
      if (PAUSE.has(e.key) || PAUSE.has(e.code)) {
        if (mode === 'playing' || mode === 'paused') { queuedPause = true; return true; }
      }
      if (MUTE.has(e.key) || MUTE.has(e.code)) { queuedMute = true; return true; }
      if (mode === 'playing') {
        if (e.key === ' ' || e.code === 'Space' || e.key === 'c' || e.key === 'C') { queuedDash = true; return true; }
        if (WEAPON_KEYS[e.key]) { queuedWeapon = WEAPON_KEYS[e.key]; return true; }
        if (e.key === 'Tab' || e.key === 'r' || e.key === 'R') { queuedCycleWeapon = true; return true; }
        if (MISSILE.has(e.key) || MISSILE.has(e.code)) { queuedMissile = true; return true; }
        if (EMP.has(e.key) || EMP.has(e.code)) { queuedEmp = true; return true; }
      }
      return false;
    },
    handleKeyUp(e) { const k = keyDir(e); if (k) held.delete(k); },
    clearKeys() { held.clear(); },
    handlePointer(type, wx, wy) {
      if (type === 'pointerdown') { pointerDown = true; targetX = wx; targetY = wy; }
      else if (type === 'pointermove') { if (pointerDown) { targetX = wx; targetY = wy; } }
      else if (type === 'pointerup' || type === 'pointercancel') { pointerDown = false; targetX = null; targetY = null; }
    },
    triggerMissile() { queuedMissile = true; },
    triggerEmp() { queuedEmp = true; },
    triggerDash() { queuedDash = true; },
    setWeapon(w) { queuedWeapon = w; },
    consumeActions() {
      const out = {
        pause: queuedPause, mute: queuedMute, start: queuedStart,
        weapon: queuedWeapon, cycleWeapon: queuedCycleWeapon, upgradeIdx: queuedUpgradeIdx,
      };
      queuedPause = false; queuedMute = false; queuedStart = false;
      queuedWeapon = null; queuedCycleWeapon = false; queuedUpgradeIdx = null;
      return out;
    },
    read() {
      const dx = (held.has('R') ? 1 : 0) - (held.has('L') ? 1 : 0);
      const dy = (held.has('D') ? 1 : 0) - (held.has('U') ? 1 : 0);
      const missile = queuedMissile; const emp = queuedEmp; const dash = queuedDash;
      queuedMissile = false; queuedEmp = false; queuedDash = false;
      return { dx, dy, targetX, targetY, fire: true, missile, emp, dash };
    },
  };
}

export function attachArcadeInput(win, canvas, toWorld, getMode, onFirstGesture, getTouchOffset = () => true) {
  const input = createArcadeInput();
  const unlock = () => { if (onFirstGesture) onFirstGesture(); };
  let activePointerId = null;
  let lastTapAt = 0;
  let lastTapX = 0;
  let lastTapY = 0;

  win.addEventListener('keydown', (e) => {
    unlock();
    if (input.handleKeyDown(e, getMode()) && e.preventDefault) e.preventDefault();
  });
  win.addEventListener('keyup', (e) => input.handleKeyUp(e));
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (getMode() === 'playing') input.triggerMissile();
  });

  const clearPointer = (e) => {
    if (activePointerId !== null && (!e || (e.pointerId ?? 'mouse') === activePointerId)) {
      activePointerId = null;
      input.handlePointer('pointercancel', 0, 0);
    }
  };
  win.addEventListener('blur', () => { clearPointer(null); input.clearKeys(); });
  win.addEventListener('pointerup', clearPointer);
  win.addEventListener('pointercancel', clearPointer);

  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    canvas.addEventListener(t, (e) => {
      const pid = e.pointerId ?? 'mouse';
      if (t === 'pointerdown') {
        unlock();
        if (e.button === 2) { if (getMode() === 'playing') input.triggerMissile(); return; }
        if (e.pointerType === 'touch' && getMode() === 'playing') {
          const now = Date.now();
          if (now - lastTapAt < 260 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 48) {
            input.triggerDash();
            lastTapAt = 0;
          } else {
            lastTapAt = now; lastTapX = e.clientX; lastTapY = e.clientY;
          }
        }
        if (activePointerId === null || e.pointerType === 'mouse') activePointerId = pid;
        if (pid !== activePointerId) return;
        if (canvas.setPointerCapture && e.pointerId !== undefined) {
          try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        }
      } else if (activePointerId === null || pid !== activePointerId) {
        return;
      }
      const p = toWorld(e.clientX, e.clientY);
      const yOff = e.pointerType === 'touch' && getTouchOffset() ? 44 : 0;
      input.handlePointer(t, p.x, p.y - yOff);
      if (t === 'pointerup' || t === 'pointercancel') activePointerId = null;
    });
  }
  return input;
}
