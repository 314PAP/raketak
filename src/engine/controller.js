import {
  DT, VIRTUAL_H, MIN_VIRTUAL_W, MAX_VIRTUAL_W, COMBO_DURATION,
  SHIPS, SHIP_ORDER, SECTORS, WEAPON_ORDER, WEAPON_TYPES, clamp,
} from './constants.js';
import { createSimulation } from './simulation.js';
import { createAudio } from './audio.js';
import { createSpriteBank } from './sprites.js';
import { createBackdrop, updateBackdrop } from './backgrounds.js';
import { renderWorld } from './renderer.js';
import { attachArcadeInput } from './input.js';
import { initPwa } from './pwa.js';
import { createCareerStore, BADGE_DEFS } from './achievements.js';

const DASH_RING_LEN = 169.65;
const DASH_BOLT_SVG = '<svg class="dash-bolt" viewBox="0 0 20 20" aria-hidden="true"><path d="M11.5 1.8 4.2 11h5.1l-1 7.2L15.8 9h-5.2z" fill="currentColor"/></svg>';
const WEAPON_ICONS = {
  plasma: '<svg class="wep-ico" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="10" rx="3.4" ry="7" fill="currentColor" opacity="0.35"/><ellipse cx="10" cy="10" rx="2.1" ry="5.5" fill="currentColor"/><circle cx="10" cy="7.5" r="1.4" fill="#fff"/></svg>',
  laser: '<svg class="wep-ico" viewBox="0 0 20 20" aria-hidden="true"><rect x="8.3" y="1.8" width="3.4" height="16.4" rx="1.7" fill="currentColor"/><rect x="9.4" y="2.2" width="1.2" height="15.6" rx="0.6" fill="#fff"/><path d="M4.5 10h2.5M13 10h2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.7"/></svg>',
  flak: '<svg class="wep-ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16.5V4.2M10 16.5 4.2 6.8M10 16.5 15.8 6.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="4.2" cy="5.6" r="1.6" fill="#fff"/><circle cx="10" cy="3.6" r="1.7" fill="#fff"/><circle cx="15.8" cy="5.6" r="1.6" fill="#fff"/></svg>',
  ion: '<svg class="wep-ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M11.8 2 5.4 10.6h4.2L8.2 18l6.4-8.8h-4.2z" fill="currentColor"/><circle cx="5.4" cy="10.6" r="1.3" fill="#fff"/><circle cx="14.6" cy="9.2" r="1.3" fill="#fff"/></svg>',
};
const SHIP_ICONS = {
  valkyra: '<svg class="ship-ico" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4 26 16 36 27 27 29 24 34 20 29 16 34 13 29 4 27 14 16Z" fill="currentColor" stroke="#fff" stroke-width="1.4"/></svg>',
  titan: '<svg class="ship-ico" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5 28 14 37 23 35 33 25 30 23 35 17 35 15 30 5 33 3 23 12 14Z" fill="currentColor" stroke="#fff" stroke-width="1.4"/></svg>',
  fantom: '<svg class="ship-ico" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2 24 16 37 30 26 27 20 36 14 27 3 30 16 16Z" fill="currentColor" stroke="#fff" stroke-width="1.4"/></svg>',
};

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
  const hud = el('hud');
  const hudScore = el('hud-score');
  const hudCombo = el('hud-combo');
  const comboFill = el('combo-fill');
  const hudWave = el('hud-wave');
  const waveFill = el('wave-fill');
  const hudBest = el('hud-best');
  const hudHp = el('hud-hp');
  const hpPips = el('hp-pips');
  const hudWeapon = el('hud-weapon');
  const xpFill = el('xp-fill');
  const xpLabel = el('xp-label');
  const odFill = el('od-fill');
  const challengeLine = el('challenge-line');
  const lbList = el('lb-list');
  const bossHud = el('boss-hud');
  const bossName = el('boss-name');
  const bossFill = el('boss-fill');
  const bossPhase = el('boss-phase');
  const bannerEl = el('wave-banner');
  const titleOverlay = el('title-overlay');
  const pauseOverlay = el('pause-overlay');
  const levelupOverlay = el('levelup-overlay');
  const upgradeList = el('upgrade-list');
  const overOverlay = el('gameover-overlay');
  const shipList = el('ship-list');
  const titleBest = el('title-best');
  const btnMute = el('btn-mute');
  const btnPause = el('btn-pause');
  const btnMissile = el('btn-missile');
  const btnEmp = el('btn-emp');
  const btnDash = el('btn-dash');
  const dashState = el('dash-state');
  const dashRingFg = el('dash-ring-fg');
  const missileCount = el('missile-count');
  const empCount = el('emp-count');
  const leftDock = el('left-dock');
  const weaponDock = el('weapon-dock');
  const hangarModal = el('hangar-modal');
  const badgeGrid = el('badge-grid');
  const careerStatsEl = el('career-stats');
  const btnHaptics = el('btn-toggle-haptics');
  const btnTouchOffset = el('btn-toggle-offset');
  const badgeToast = el('badge-toast');

  function showBadgeToast(badge) {
    if (!badgeToast) return;
    badgeToast.textContent = `Odznak odemčen: ${badge.title}`;
    badgeToast.classList.remove('hidden');
    setTimeout(() => badgeToast.classList.add('hidden'), 3200);
  }

  function resize() {
    const w = Math.max(320, win.innerWidth);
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

  function renderShipButtons() {
    if (!shipList) return;
    shipList.innerHTML = '';
    for (const id of SHIP_ORDER) {
      const sp = SHIPS[id];
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = `ship-card${sim.state.selectedShip === id ? ' active' : ''}`;
      b.style.setProperty('--accent', sp.accent);
      b.innerHTML = `${SHIP_ICONS[id] || ''}<strong>${sp.name}</strong><span>${sp.role}</span><small>Trup ${sp.maxHp} · Štít ${sp.maxShield}</small>`;
      b.addEventListener('click', () => {
        audio.unlock(); audio.gem(3); career.vibrate(10);
        sim.selectShip(id); renderShipButtons();
      });
      shipList.appendChild(b);
    }
  }
  renderShipButtons();

  function buildWeaponDock() {
    if (!weaponDock) return;
    weaponDock.innerHTML = '';
    for (const id of WEAPON_ORDER) {
      const wt = WEAPON_TYPES[id];
      const b = doc.createElement('button');
      b.type = 'button';
      b.dataset.weapon = id;
      b.className = 'wep-btn';
      b.style.setProperty('--wcol', wt.color);
      b.innerHTML = `${WEAPON_ICONS[id] || ''}<span class="wep-meta"><strong>${wt.short}</strong><span>${wt.key}</span></span>`;
      b.setAttribute('aria-label', `Přepnout na ${wt.name}`);
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); audio.unlock(); audio.gem(5); career.vibrate(8);
        sim.setWeaponType(id); syncWeaponDock();
      });
      weaponDock.appendChild(b);
    }
  }
  buildWeaponDock();

  function syncWeaponDock() {
    if (!weaponDock || !sim.state.ship) return;
    const cur = sim.state.ship.weaponType;
    for (const b of weaponDock.querySelectorAll('.wep-btn')) {
      b.classList.toggle('active', b.dataset.weapon === cur);
    }
  }

  function renderHangar() {
    const cd = career.getData();
    const st = sim.state;
    if (careerStatsEl) {
      careerStatsEl.textContent = `Her: ${cd.runs} · Zničeno: ${st.totalKills} · Odznaky: ${cd.badges.length}/${BADGE_DEFS.length}`;
    }
    if (badgeGrid) {
      const have = new Set(cd.badges);
      badgeGrid.innerHTML = BADGE_DEFS.map((b) =>
        `<div class="badge-item${have.has(b.id) ? ' unlocked' : ''}"><strong>${b.title}</strong><span>${b.desc}</span></div>`
      ).join('');
    }
    if (btnHaptics) btnHaptics.textContent = `Vibrace: ${career.isHapticsOn() ? 'Zap' : 'Vyp'}`;
    if (btnTouchOffset) btnTouchOffset.textContent = `Posun nad prstem: ${career.isTouchOffsetOn() ? 'Zap' : 'Vyp'}`;
  }

  function openHangar() { renderHangar(); hangarModal?.classList.remove('hidden'); }
  function closeHangar() { hangarModal?.classList.add('hidden'); }

  el('btn-hangar')?.addEventListener('click', openHangar);
  el('btn-hangar-pause')?.addEventListener('click', openHangar);
  el('btn-hangar-close')?.addEventListener('click', closeHangar);
  hangarModal?.addEventListener('click', (e) => { if (e.target === hangarModal) closeHangar(); });
  btnHaptics?.addEventListener('click', () => { career.toggleHaptics(); career.vibrate(15); renderHangar(); });
  btnTouchOffset?.addEventListener('click', () => { career.toggleTouchOffset(); renderHangar(); });

  function renderUpgradeCards() {
    if (!upgradeList || !sim.state.pendingUpgrades) return;
    upgradeList.innerHTML = '';
    sim.state.pendingUpgrades.forEach((up, idx) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'upg-card';
      b.style.setProperty('--ucol', up.color);
      b.innerHTML = `<strong>${idx + 1}. ${up.title}</strong><span>${up.desc}</span>`;
      b.addEventListener('click', () => { audio.unlock(); career.vibrate(18); sim.chooseUpgrade(up.id); syncUi(true); });
      upgradeList.appendChild(b);
    });
  }

  el('btn-play')?.addEventListener('click', () => { audio.unlock(); career.vibrate(15); sim.startGame(); syncUi(true); });
  el('btn-resume')?.addEventListener('click', () => { sim.resume(); syncUi(true); });
  el('btn-restart-pause')?.addEventListener('click', () => { sim.restart(); syncUi(true); });
  el('btn-menu-pause')?.addEventListener('click', () => { sim.toTitle(); renderShipButtons(); syncUi(true); });
  el('btn-play-again')?.addEventListener('click', () => { audio.unlock(); sim.restart(); syncUi(true); });
  el('btn-menu-over')?.addEventListener('click', () => { sim.toTitle(); renderShipButtons(); syncUi(true); });
  btnPause?.addEventListener('click', () => { audio.unlock(); sim.togglePause(); syncUi(true); });
  btnMute?.addEventListener('click', () => {
    const m = audio.toggleMute();
    if (btnMute) btnMute.textContent = m ? 'Ztlumeno' : 'Zvuk';
    btnMute?.setAttribute('aria-pressed', String(m));
  });
  btnMissile?.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); audio.unlock();
    if (sim.state.mode === 'playing') { input.triggerMissile(); career.vibrate(16); }
  });
  btnEmp?.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); audio.unlock();
    if (sim.state.mode === 'playing') { input.triggerEmp(); career.vibrate(32); }
  });
  btnDash?.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); audio.unlock();
    if (sim.state.mode === 'playing') { input.triggerDash(); career.vibrate(12); }
  });

  win.addEventListener('resize', resize);
  win.addEventListener('blur', () => { if (sim.state.mode === 'playing') sim.pause(); });

  let lastMode = '';
  let lastHudTick = 0;

  function renderHpPips(sh) {
    if (!hpPips) return;
    let html = '';
    for (let i = 0; i < sh.maxHp; i++) {
      const cls = i < sh.hp ? (sh.hp <= 1 ? 'pip hp low' : 'pip hp on') : 'pip hp';
      html += `<span class="${cls}"></span>`;
    }
    for (let i = 0; i < sh.maxShield; i++) {
      html += `<span class="pip sh${i < sh.shield ? ' on' : ''}"></span>`;
    }
    hpPips.innerHTML = html;
  }

  function syncUi(force = false) {
    const st = sim.state;
    const modeChanged = st.mode !== lastMode;
    lastMode = st.mode;

    if (modeChanged || force) {
      titleOverlay?.classList.toggle('hidden', st.mode !== 'title');
      pauseOverlay?.classList.toggle('hidden', st.mode !== 'paused');
      levelupOverlay?.classList.toggle('hidden', st.mode !== 'levelup');
      overOverlay?.classList.toggle('hidden', st.mode !== 'gameover');
      hud?.classList.toggle('hidden', st.mode === 'title');
      leftDock?.classList.toggle('hidden', st.mode !== 'playing');
      if (st.mode === 'levelup') renderUpgradeCards();
      if (titleBest) titleBest.textContent = `Rekord ${st.best.toLocaleString('cs-CZ')} · Nejlepší vlna ${st.bestWave}`;
      if (st.mode === 'gameover') {
        if (modeChanged) career.recordGameEnd(st);
        el('ov-score').textContent = st.score.toLocaleString('cs-CZ');
        el('ov-best').textContent = st.best.toLocaleString('cs-CZ');
        el('ov-wave').textContent = `${st.wave}`;
        el('ov-kills').textContent = `${st.kills}`;
        el('ov-bosses').textContent = `${st.bossesKilled}`;
        el('ov-combo').textContent = `×${st.maxCombo}`;
        if (lbList) {
          lbList.innerHTML = (st.leaderboard || []).map((row, idx) =>
            `<div class="lb-row"><span>${idx + 1}. ${row.ship} · V${row.wave}</span><strong>${Number(row.score).toLocaleString('cs-CZ')}</strong></div>`
          ).join('');
        }
      }
      syncWeaponDock();
    }

    if (st.mode === 'playing' || st.mode === 'paused' || st.mode === 'levelup') {
      const sh = st.ship;
      if (hudScore) hudScore.textContent = st.score.toLocaleString('cs-CZ');
      if (hudCombo) { hudCombo.textContent = `×${st.combo}`; hudCombo.classList.toggle('hot', st.combo >= 3); }
      if (comboFill) comboFill.style.width = st.combo > 1 ? `${Math.max(0, Math.round((st.comboTimer / COMBO_DURATION) * 100))}%` : '0%';
      if (hudWave) hudWave.textContent = `Vlna ${st.wave} · ${SECTORS[st.sectorIdx].name}`;
      if (waveFill) waveFill.style.width = `${Math.round((st.boss ? 1 : (st.waveProgress || 0)) * 100)}%`;
      if (hudBest) hudBest.textContent = `Rekord ${st.best.toLocaleString('cs-CZ')}`;
      if (hudHp) hudHp.textContent = `Trup ${sh.hp}/${sh.maxHp} · Štít ${sh.shield}`;
      renderHpPips(sh);
      const wt = WEAPON_TYPES[sh.weaponType] || WEAPON_TYPES.plasma;
      if (hudWeapon) hudWeapon.textContent = `${wt.name} Lv ${sh.weaponLevel}${sh.overchargeTimer > 0 ? ' · Přetížení' : ''}`;
      if (xpFill) xpFill.style.width = `${Math.min(100, Math.round((st.xp / Math.max(1, st.xpNext)) * 100))}%`;
      if (xpLabel) xpLabel.textContent = `Úr. ${st.playerLevel}`;
      if (odFill) odFill.style.width = sh.overchargeTimer > 0 ? `${Math.round((sh.overchargeTimer / 6.2) * 100)}%` : `${Math.round(st.overdrive || 0)}%`;
      if (challengeLine) {
        challengeLine.textContent = st.challenge
          ? `Úkol: ${st.challenge.label} ${Math.min(st.challenge.progress, st.challenge.goal)}/${st.challenge.goal}`
          : '';
      }
      if (missileCount) missileCount.textContent = `${sh.missiles}`;
      if (empCount) empCount.textContent = `${sh.emp}`;
      if (dashState) {
        if (sh.dashCooldown <= 0) {
          if (dashState.dataset.ready !== '1') { dashState.innerHTML = DASH_BOLT_SVG; dashState.dataset.ready = '1'; }
        } else {
          dashState.textContent = sh.dashCooldown.toFixed(1);
          dashState.dataset.ready = '0';
        }
      }
      if (dashRingFg) {
        const pct = sh.dashCooldown <= 0 ? 1 : Math.max(0, Math.min(1, 1 - sh.dashCooldown / 1.6));
        dashRingFg.style.strokeDashoffset = `${(DASH_RING_LEN * (1 - pct)).toFixed(1)}`;
      }
      btnDash?.classList.toggle('empty', sh.dashCooldown > 0);
      btnMissile?.classList.toggle('empty', sh.missiles <= 0);
      btnEmp?.classList.toggle('empty', sh.emp <= 0);
      syncWeaponDock();

      if (bossHud) {
        const showBoss = Boolean(st.boss && !st.boss.dying);
        bossHud.classList.toggle('hidden', !showBoss);
        if (showBoss) {
          bossName.textContent = st.boss.name;
          bossPhase.textContent = `Fáze ${st.boss.phase}`;
          bossFill.style.width = `${Math.max(0, Math.min(100, (st.boss.hp / st.boss.maxHp) * 100))}%`;
          bossFill.style.background = `linear-gradient(90deg, ${st.boss.color}, ${st.boss.accent})`;
        }
      }
      if (bannerEl) {
        const show = Boolean(st.banner);
        bannerEl.classList.toggle('hidden', !show);
        if (show) {
          bannerEl.textContent = st.banner.text;
          bannerEl.style.color = st.banner.color;
          bannerEl.style.opacity = String(Math.min(1, st.banner.timer * 1.4));
        }
      }
    } else {
      bossHud?.classList.add('hidden');
      bannerEl?.classList.add('hidden');
    }
  }

  resize();
  syncUi(true);

  let last = null;
  let acc = 0;

  function stepFrame() {
    const acts = input.consumeActions();
    if (acts.mute) {
      const m = audio.toggleMute();
      if (btnMute) btnMute.textContent = m ? 'Ztlumeno' : 'Zvuk';
    }
    if (acts.pause) { sim.togglePause(); syncUi(true); }
    if (acts.upgradeIdx !== null && sim.state.mode === 'levelup' && sim.state.pendingUpgrades) {
      const up = sim.state.pendingUpgrades[acts.upgradeIdx];
      if (up) { sim.chooseUpgrade(up.id); syncUi(true); }
    }
    if (acts.weapon) { sim.setWeaponType(acts.weapon); audio.gem(5); syncWeaponDock(); }
    if (acts.cycleWeapon) { sim.cycleWeapon(); audio.gem(5); syncWeaponDock(); }
    if (acts.start && (sim.state.mode === 'title' || sim.state.mode === 'gameover')) {
      sim.startGame(); syncUi(true);
    }

    if (sim.state.mode !== 'paused' && sim.state.mode !== 'levelup') {
      sim.step(DT, input.read());
      const speedMul = sim.state.ship.overchargeTimer > 0 ? 2.6 : sim.state.boss ? 0.85 : 1 + sim.state.wave * 0.08;
      updateBackdrop(backdrop, DT, speedMul, VIRTUAL_H);
      for (const ev of sim.drainEvents()) {
        audio.playEvent(ev);
        if (ev.type === 'playerHit') career.vibrate(ev.shielded ? 22 : [35, 25, 45]);
        else if (ev.type === 'bossBoom') career.vibrate([40, 30, 50, 30, 80]);
        else if (ev.type === 'levelUp') career.vibrate([18, 25, 28]);
      }
      if (sim.state.mode === 'playing') career.evaluate(sim.state, showBadgeToast);
    }
  }

  function loop(t) {
    if (last === null) last = t;
    acc += Math.min(0.1, (t - last) / 1000);
    last = t;
    while (acc >= DT) { stepFrame(); acc -= DT; }
    renderWorld(ctx, sim, backdrop, sprites, canvas.width, canvas.height);
    if (t - lastHudTick > 75) { syncUi(false); lastHudTick = t; }
    win.requestAnimationFrame(loop);
  }

  win.requestAnimationFrame(loop);
  return sim;
}
