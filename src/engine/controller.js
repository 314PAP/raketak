import { DT, VIRTUAL_H, MIN_VIRTUAL_W, MAX_VIRTUAL_W, clamp } from './constants.js';
import { createSimulation } from './simulation.js';
import { createAudio } from './audio.js';
import { createSpriteBank } from './sprites.js';
import { createBackdrop, updateBackdrop } from './backgrounds.js';
import { renderWorld } from './renderer.js';
import { attachArcadeInput } from './input.js';
import { initPwa } from './pwa.js';
import { createCareerStore } from './achievements.js';
import { createHudController } from './hud.js';
import { createFirebaseLeaderboard } from './firebase-lb.js';

export function makeQaHook(simOrGame) {
  return () => {
    const s = simOrGame.state;
    return {
      score: s.score, state: s.mode,
      speed: s.ship?.speed ?? s.speed ?? 0,
      wave: s.wave || 1, level: s.playerLevel || 1,
      weaponType: s.ship?.weaponType || 'plasma',
      hp: s.ship ? s.ship.hp : 0, shield: s.ship ? s.ship.shield : 0,
      missiles: s.ship ? s.ship.missiles : 0, emp: s.ship ? s.ship.emp : 0,
      boss: s.boss ? { name: s.boss.name, hp: s.boss.hp, maxHp: s.boss.maxHp } : null,
    };
  };
}

export function startArcade(doc = document, win = window) {
  const canvas = doc.getElementById('game');
  const ctx = canvas.getContext('2d');
  const reducedMotion = Boolean(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const storage = (() => { try { return win.localStorage; } catch { return null; } })();

  const sim = createSimulation({ seed: (Date.now() & 0xffff) || 1, storage, worldW: 560, reducedMotion });
  const audio = createAudio();
  const sprites = createSpriteBank();
  const backdrop = createBackdrop(sim.state.worldW, VIRTUAL_H, 42);
  const career = createCareerStore(storage, win);
  initPwa(doc, win);

  const el = (id) => doc.getElementById(id);
  const btnMute = el('btn-mute');
  const btnPause = el('btn-pause');
  const hangarModal = el('hangar-modal');

  function resize() {
    const w = Math.max(240, win.innerWidth);
    const h = Math.max(320, win.innerHeight);
    const dpr = Math.min(2, win.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    sim.setWorldWidth(clamp(Math.round((w / h) * VIRTUAL_H), MIN_VIRTUAL_W, MAX_VIRTUAL_W));
  }

  function toWorld(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const scale = Math.min(r.width / sim.state.worldW, r.height / VIRTUAL_H);
    const ox = (r.width - sim.state.worldW * scale) / 2;
    const oy = (r.height - VIRTUAL_H * scale) / 2;
    return { x: (cx - r.left - ox) / scale, y: (cy - r.top - oy) / scale };
  }

  const input = attachArcadeInput(
    win, canvas, toWorld, () => sim.state.mode, () => audio.unlock(), () => career.isTouchOffsetOn(),
  );
  const firebaseLb = createFirebaseLeaderboard();
  firebaseLb.ensureInit();
  const hud = createHudController({ doc, sim, audio, career, input, firebaseLb });

  function syncMuteUi(muted) {
    if (!btnMute) return;
    btnMute.classList.toggle('is-muted', muted);
    btnMute.setAttribute('aria-pressed', String(muted));
    btnMute.setAttribute('aria-label', muted ? 'Zapnout zvuk' : 'Ztlumit zvuk');
    const lbl = btnMute.querySelector('.hud-btn-label');
    if (lbl) lbl.textContent = muted ? 'Ticho' : 'Zvuk';
    else btnMute.textContent = muted ? 'Ticho' : 'Zvuk';
  }

  function openHangar() { hud.renderHangar(); hangarModal?.classList.remove('hidden'); }
  function closeHangar() { hangarModal?.classList.add('hidden'); }

  el('btn-hangar')?.addEventListener('click', openHangar);
  el('btn-hangar-pause')?.addEventListener('click', openHangar);
  el('btn-hangar-close')?.addEventListener('click', closeHangar);
  hangarModal?.addEventListener('click', (e) => { if (e.target === hangarModal) closeHangar(); });
  el('btn-toggle-haptics')?.addEventListener('click', () => { career.toggleHaptics(); career.vibrate(15); hud.renderHangar(); });
  el('btn-toggle-offset')?.addEventListener('click', () => { career.toggleTouchOffset(); hud.renderHangar(); });

  el('btn-play')?.addEventListener('click', () => { audio.unlock(); career.vibrate(15); sim.startGame(); hud.syncUi(true); });
  el('btn-continue-title')?.addEventListener('click', () => { audio.unlock(); career.vibrate(18); sim.continueFromCheckpoint(); hud.syncUi(true); });
  el('btn-resume')?.addEventListener('click', () => { sim.resume(); hud.syncUi(true); });
  el('btn-restart-pause')?.addEventListener('click', () => { sim.restart(); hud.syncUi(true); });
  el('btn-menu-pause')?.addEventListener('click', () => { sim.toTitle(); hud.renderShipButtons(); hud.syncUi(true); });
  el('btn-continue-over')?.addEventListener('click', () => { audio.unlock(); career.vibrate(18); sim.continueFromCheckpoint(); hud.syncUi(true); });
  el('btn-play-again')?.addEventListener('click', () => { audio.unlock(); sim.restart(); hud.syncUi(true); });
  el('btn-menu-over')?.addEventListener('click', () => { sim.toTitle(); hud.renderShipButtons(); hud.syncUi(true); });
  btnPause?.addEventListener('click', (e) => { if (e.detail > 0) btnPause.blur(); audio.unlock(); sim.togglePause(); hud.syncUi(true); });
  btnMute?.addEventListener('click', (e) => { if (e.detail > 0) btnMute.blur(); syncMuteUi(audio.toggleMute()); });

  win.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const iosModal = el('ios-install-modal');
    if (iosModal && !iosModal.classList.contains('hidden')) { iosModal.classList.add('hidden'); return; }
    if (hangarModal && !hangarModal.classList.contains('hidden')) closeHangar();
  }, true);
  win.addEventListener('resize', resize);
  win.addEventListener('blur', () => { if (sim.state.mode === 'playing') { sim.pause(); hud.syncUi(true); } });

  resize();
  hud.syncUi(true);

  let last = null;
  let acc = 0;
  let lastHudTick = 0;

  function stepFrame() {
    const acts = input.consumeActions();
    const iosModal = el('ios-install-modal');
    const modalOpen = Boolean((hangarModal && !hangarModal.classList.contains('hidden')) || (iosModal && !iosModal.classList.contains('hidden')));
    if (acts.mute) syncMuteUi(audio.toggleMute());
    if (acts.pause && !modalOpen) { sim.togglePause(); hud.syncUi(true); }
    if (acts.upgradeIdx !== null && sim.state.mode === 'levelup' && sim.state.pendingUpgrades) {
      const up = sim.state.pendingUpgrades[acts.upgradeIdx];
      if (up) { sim.chooseUpgrade(up.id); hud.syncUi(true); }
    }
    if (acts.weapon) { sim.setWeaponType(acts.weapon); audio.gem(5); hud.syncWeaponDock(); }
    if (acts.cycleWeapon) { sim.cycleWeapon(); audio.gem(5); hud.syncWeaponDock(); }
    if (acts.start && !modalOpen && (sim.state.mode === 'title' || sim.state.mode === 'gameover')) {
      sim.startGame(); hud.syncUi(true);
    }

    if (sim.state.mode !== 'paused' && sim.state.mode !== 'levelup') {
      sim.step(DT, input.read());
      const speedMul = sim.state.ship.overchargeTimer > 0 ? 2.6 : sim.state.boss ? 0.85 : 1 + sim.state.wave * 0.08;
      updateBackdrop(backdrop, DT, speedMul, VIRTUAL_H);
      for (const ev of sim.drainEvents()) {
        try { audio.playEvent(ev); } catch { /* ignore audio errors */ }
        if (ev.type === 'playerHit') career.vibrate(ev.shielded ? 22 : [35, 25, 45]);
        else if (ev.type === 'bossBoom') career.vibrate([40, 30, 50, 30, 80]);
        else if (ev.type === 'levelUp') career.vibrate([18, 25, 28]);
      }
      if (sim.state.mode === 'playing') {
        try { career.evaluate(sim.state, hud.showBadgeToast); } catch { /* ignore */ }
      }
    }
  }

  function loop(t) {
    try {
      if (last === null) last = t;
      acc += Math.min(0.1, Math.max(0, (t - last) / 1000));
      last = t;
      while (acc >= DT) { stepFrame(); acc -= DT; }
      renderWorld(ctx, sim, backdrop, sprites, canvas.width, canvas.height);
      if (t - lastHudTick > 75) { hud.syncUi(false); lastHudTick = t; }
    } catch (err) {
      if (typeof console !== 'undefined') console.error(err);
      acc = 0;
    } finally {
      win.requestAnimationFrame(loop);
    }
  }

  win.requestAnimationFrame(loop);
  return sim;
}
