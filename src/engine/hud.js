import {
  COMBO_DURATION, SHIPS, SHIP_ORDER, DIFFICULTIES, SECTORS, WEAPON_ORDER, WEAPON_TYPES, WAVE_EVENTS,
} from './constants.js';
import { BADGE_DEFS } from './achievements.js';
import { createLeaderboardUi } from './hud-lb.js';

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
  spektra: '<svg class="ship-ico" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 25 15 36 10 37 27 27 30 23 36 17 36 13 30 3 27 4 10 15 15Z" fill="currentColor" stroke="#fff" stroke-width="1.4"/></svg>',
};

export function createHudController({ doc, sim, audio, career, input, firebaseLb = null }) {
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
  const diffRow = el('diff-row');
  const titleBest = el('title-best');
  const btnDash = el('btn-dash');
  const btnMissile = el('btn-missile');
  const btnEmp = el('btn-emp');
  const dashState = el('dash-state');
  const dashRingFg = el('dash-ring-fg');
  const missileCount = el('missile-count');
  const empCount = el('emp-count');
  const leftDock = el('left-dock');
  const weaponDock = el('weapon-dock');
  const badgeGrid = el('badge-grid');
  const careerStatsEl = el('career-stats');
  const btnHaptics = el('btn-toggle-haptics');
  const btnTouchOffset = el('btn-toggle-offset');
  const badgeToast = el('badge-toast');
  const btnContinueTitle = el('btn-continue-title');
  const btnContinueOver = el('btn-continue-over');
  const btnPlayAgain = el('btn-play-again');
  const btnModeCamp = el('btn-mode-campaign');
  const btnModeDodge = el('btn-mode-dodge');
  const lbUi = createLeaderboardUi({ doc, sim, firebaseLb });

  let lastMode = '';
  let lastPipsSig = '';
  let lastWaveSig = '';
  let badgeToastTimer = null;

  function showBadgeToast(badge) {
    if (!badgeToast) return;
    badgeToast.textContent = `Odznak odemčen: ${badge.title}`;
    badgeToast.classList.remove('hidden');
    if (badgeToastTimer) clearTimeout(badgeToastTimer);
    badgeToastTimer = setTimeout(() => badgeToast.classList.add('hidden'), 3200);
  }

  function renderShipButtons() {
    if (!shipList) return;
    shipList.innerHTML = '';
    const extraSh = (DIFFICULTIES[sim.state.difficulty] || DIFFICULTIES.arcade).extraShield || 0;
    for (const id of SHIP_ORDER) {
      const sp = SHIPS[id];
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = `ship-card${sim.state.selectedShip === id ? ' active' : ''}`;
      b.style.setProperty('--accent', sp.accent);
      b.innerHTML = `${SHIP_ICONS[id] || ''}<div class="ship-meta"><strong>${sp.name}</strong><span>${sp.role}</span><small>Trup ${sp.maxHp} · Štít ${sp.maxShield + extraSh}</small></div>`;
      b.addEventListener('click', () => {
        audio.unlock(); audio.gem(3); career.vibrate(10);
        sim.selectShip(id); renderShipButtons();
      });
      shipList.appendChild(b);
    }
  }

  function renderDiffButtons() {
    if (!diffRow) return;
    diffRow.innerHTML = '';
    for (const id of ['cadet', 'arcade', 'veteran']) {
      const d = DIFFICULTIES[id];
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = `diff-btn${sim.state.difficulty === id ? ' active' : ''}`;
      const sub = id === 'cadet' ? '+1 štít' : id === 'veteran' ? '×1.35 skóre' : 'Standard';
      b.innerHTML = `<strong>${d.name}</strong><span>${sub}</span>`;
      b.addEventListener('click', () => {
        audio.unlock(); audio.gem(2); career.vibrate(8);
        sim.setDifficulty(id); renderDiffButtons(); renderShipButtons();
      });
      diffRow.appendChild(b);
    }
  }

  function syncWeaponDock() {
    if (!weaponDock || !sim.state.ship) return;
    const cur = sim.state.ship.weaponType;
    for (const b of weaponDock.querySelectorAll('.wep-btn')) {
      b.classList.toggle('active', b.dataset.weapon === cur);
    }
  }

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
      b.innerHTML = `${WEAPON_ICONS[id] || ''}<span class="wep-meta"><strong>${wt.short}</strong><span class="key-hint">${wt.key}</span></span>`;
      b.setAttribute('aria-label', `Přepnout na ${wt.name}`);
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); audio.unlock(); audio.gem(5); career.vibrate(8);
        sim.setWeaponType(id); syncWeaponDock();
      });
      weaponDock.appendChild(b);
    }
  }

  function renderUpgradeCards(onDone) {
    if (!upgradeList || !sim.state.pendingUpgrades) return;
    upgradeList.innerHTML = '';
    sim.state.pendingUpgrades.forEach((up, idx) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'upg-card';
      b.style.setProperty('--ucol', up.color);
      b.innerHTML = `<span class="upg-idx">${idx + 1}</span><div class="upg-body"><strong>${up.title}</strong><span>${up.desc}</span></div>`;
      b.addEventListener('click', () => {
        audio.unlock(); career.vibrate(18);
        sim.chooseUpgrade(up.id);
        onDone();
      });
      upgradeList.appendChild(b);
    });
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

  function renderHpPips(sh) {
    if (!hpPips) return;
    const sig = `${sh.hp}/${sh.maxHp}:${sh.shield}/${sh.maxShield}`;
    if (sig === lastPipsSig) return;
    lastPipsSig = sig;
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
      if (st.mode === 'levelup') renderUpgradeCards(() => syncUi(true));
      if (titleBest) titleBest.textContent = `Rekord ${st.best.toLocaleString('cs-CZ')} · Nejlepší vlna ${st.bestWave}`;
      const hasCp = sim.hasCheckpoint();
      const cp = st.checkpoint;
      const cpText = cp ? `Záchytný bod · V${cp.wave} (${SECTORS[cp.sectorIdx % SECTORS.length].name})` : '';
      if (btnContinueTitle) {
        btnContinueTitle.classList.toggle('hidden', !hasCp);
        if (hasCp) btnContinueTitle.textContent = cpText;
      }
      if (btnContinueOver) {
        btnContinueOver.classList.toggle('hidden', !hasCp);
        if (hasCp) btnContinueOver.textContent = cpText;
      }
      if (btnPlayAgain) {
        btnPlayAgain.classList.toggle('primary-btn', !hasCp);
        btnPlayAgain.classList.toggle('secondary-btn', hasCp);
        btnPlayAgain.textContent = hasCp ? 'Od vlny 1' : 'Hrát znovu';
      }
      btnModeCamp?.classList.toggle('active', st.gameMode !== 'dodge');
      btnModeDodge?.classList.toggle('active', st.gameMode === 'dodge');
      if (st.mode === 'gameover') {
        if (modeChanged) career.recordGameEnd(st);
        el('ov-score').textContent = st.score.toLocaleString('cs-CZ');
        el('ov-best').textContent = st.best.toLocaleString('cs-CZ');
        el('ov-wave').textContent = `${st.wave}`;
        el('ov-kills').textContent = `${st.kills}`;
        el('ov-bosses').textContent = `${st.bossesKilled}`;
        el('ov-combo').textContent = `×${st.maxCombo}`;
        lbUi.syncOnGameOver(st);
      }
      syncWeaponDock();
    }

    if (st.mode === 'playing' || st.mode === 'paused' || st.mode === 'levelup') {
      const sh = st.ship;
      if (hudScore) hudScore.textContent = st.score.toLocaleString('cs-CZ');
      if (hudCombo) {
        hudCombo.textContent = `×${st.combo}`;
        hudCombo.classList.toggle('hot', st.combo >= 3);
        hudCombo.classList.toggle('fever', st.combo >= 6);
      }
      if (comboFill) comboFill.style.width = st.combo > 1 ? `${Math.max(0, Math.round((st.comboTimer / COMBO_DURATION) * 100))}%` : '0%';
      if (hudWave) {
        const ev = st.waveEvent || 'standard';
        const dSec = ev === 'dodge' ? (st.dodgeRemaining || 0) : 0;
        const wSig = `${st.wave}:${st.sectorIdx}:${ev}:${dSec}`;
        if (wSig !== lastWaveSig) {
          lastWaveSig = wSig;
          const evDef = WAVE_EVENTS[ev] || WAVE_EVENTS.standard;
          const sub = evDef.label || SECTORS[st.sectorIdx].name;
          const timerTxt = ev === 'dodge' ? ` · ${dSec}s` : '';
          hudWave.innerHTML = `V${st.wave}${timerTxt}<span class="wave-sector" style="${evDef.label ? `color:${evDef.color}` : ''}"> · ${sub}</span>`;
        }
      }
      if (waveFill) waveFill.style.width = `${Math.round((st.boss ? 1 : (st.waveProgress || 0)) * 100)}%`;
      if (hudBest) hudBest.textContent = `Rekord ${st.best.toLocaleString('cs-CZ')}`;
      if (hudHp) hudHp.textContent = `${sh.hp}/${sh.maxHp} · Š${sh.shield}`;
      renderHpPips(sh);
      const wt = WEAPON_TYPES[sh.weaponType] || WEAPON_TYPES.plasma;
      if (hudWeapon) {
        hudWeapon.textContent = `${wt.short} ${sh.weaponLevel}${sh.overchargeTimer > 0 ? '★' : ''}`;
        hudWeapon.style.setProperty('--wcol', sh.overchargeTimer > 0 ? '#ffe57a' : wt.color);
      }
      if (xpFill) xpFill.style.width = `${Math.min(100, Math.round((st.xp / Math.max(1, st.xpNext)) * 100))}%`;
      if (xpLabel) xpLabel.textContent = `LV ${st.playerLevel}`;
      if (odFill) {
        const odMax = 6.2 + (sh.odDurBonus || 0);
        const odPct = sh.overchargeTimer > 0 ? Math.min(100, Math.round((sh.overchargeTimer / odMax) * 100)) : Math.round(st.overdrive || 0);
        odFill.style.width = `${odPct}%`;
      }
      if (challengeLine) {
        const showCh = Boolean(st.challenge && !st.boss);
        challengeLine.textContent = showCh
          ? `${st.challenge.label} ${Math.min(st.challenge.progress, st.challenge.goal)}/${st.challenge.goal}`
          : '';
        challengeLine.classList.toggle('hidden', !showCh);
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

      // Ghost out left dock when ship flies near it; lock offensive controls in dodge waves
      if (leftDock) {
        const nearLeftDock = st.mode === 'playing' && sh.x < 78 && sh.y > st.worldH * 0.22 && sh.y < st.worldH * 0.88;
        leftDock.classList.toggle('ghosted', nearLeftDock);
        leftDock.classList.toggle('dodge-mode', st.mode === 'playing' && st.waveEvent === 'dodge');
      }
      syncWeaponDock();

      if (bossHud) {
        const showBoss = Boolean(st.boss && !st.boss.dying);
        bossHud.classList.toggle('hidden', !showBoss);
        if (showBoss) {
          if (hud && hud.offsetHeight > 0) bossHud.style.top = `${hud.offsetHeight + 4}px`;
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
  const setModeUi = (m) => {
    sim.setGameMode(m);
    btnModeCamp?.classList.toggle('active', m === 'campaign');
    btnModeDodge?.classList.toggle('active', m === 'dodge');
  };
  btnModeCamp?.addEventListener('click', () => { audio.unlock(); audio.gem(2); setModeUi('campaign'); });
  btnModeDodge?.addEventListener('click', () => { audio.unlock(); audio.gem(4); setModeUi('dodge'); });

  renderShipButtons();
  renderDiffButtons();
  buildWeaponDock();

  return { syncUi, renderShipButtons, renderDiffButtons, syncWeaponDock, renderHangar, showBadgeToast };
}
