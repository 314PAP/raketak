import {
  DT, VIRTUAL_H, MIN_VIRTUAL_W, MAX_VIRTUAL_W, COMBO_DURATION, MAX_COMBO,
  SHIPS, DIFFICULTIES, SECTORS, WEAPON_TYPES, WEAPON_ORDER, WAVE_EVENTS, mulberry32, clamp,
} from './constants.js';
import { createFx, resetFx, addText, addRing, updateFx } from './particles.js';
import { createWaveDirector, resetWaveDirector, updateWaveDirector, WAVE_DURATION, DODGE_DURATION, pickWaveEvent, sectorIndexForWave } from './waves.js';
import { updateBoss } from './bosses.js';
import { firePrimary, launchMissileSalvo, triggerEmpNova, updateMissiles, computeAttractInput } from './weapons.js';
import { createCombatHandlers } from './combat.js';
import {
  loadSavedData, saveSavedData, pickChallenge, advanceChallenge,
  triggerDash, checkNearMisses, captureCheckpoint, restoreCheckpoint,
} from './progression.js';

export function createSimulation({ seed = 1337, storage = null, worldW = 540, reducedMotion = false } = {}) {
  let rng = mulberry32(seed);
  const fx = createFx();
  const wd = createWaveDirector();
  const saved = loadSavedData(storage);
  const events = [];
  const emit = (type, data = {}) => { events.push({ type, ...data }); };

  const state = {
    mode: 'title',
    worldW: clamp(worldW, MIN_VIRTUAL_W, MAX_VIRTUAL_W),
    worldH: VIRTUAL_H,
    reducedMotion,
    time: 0, score: 0,
    best: saved.best, bestWave: saved.bestWave, totalKills: saved.totalKills,
    leaderboard: saved.leaderboard,
    kills: 0, bossesKilled: 0, nearMisses: 0, crits: 0,
    wave: 1, sectorIdx: 0, waveEvent: 'standard', gameMode: 'campaign',
    dodgeTime: 0, dodgeRemaining: 0, playerName: saved.playerName || '',
    checkpoint: saved.checkpoint || null,
    xp: 0, xpNext: 85, playerLevel: 1, pendingUpgrades: null,
    overdrive: 0, challenge: null,
    combo: 1, maxCombo: 1, comboTimer: 0,
    selectedShip: saved.shipId,
    difficulty: saved.difficulty || 'arcade',
    banner: null, bossWarning: 0, boss: null, ship: null,
    asteroids: [], enemies: [], bullets: [], missiles: [],
    enemyBullets: [], gems: [], pickups: [], ghosts: [],
  };
  let dodgeScoreAcc = 0;

  function makeShip(shipId) {
    const sp = SHIPS[shipId] || SHIPS.valkyra;
    const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.arcade;
    const maxShield = sp.maxShield + (diff.extraShield || 0);
    return {
      id: sp.id, name: sp.name, hullTop: sp.hullTop, hullBottom: sp.hullBottom,
      accent: sp.accent, flame: sp.flame, wingSpan: sp.wingSpan,
      speed: sp.speed, fireRateMul: sp.fireRateMul, magnetR: sp.magnetR,
      dmgMul: 1, missileDmgMul: 1, empRank: 0, podLevel: 0, critChance: 0.14,
      odGainMul: 1, odDurBonus: 0, dashNova: 0, shieldRegenMul: 1, xpMul: 1,
      missileSalvoBonus: 0, missileCdMul: 1,
      weaponType: sp.startWeapon || 'plasma',
      x: state.worldW / 2, y: state.worldH - 108, r: 14, bank: 0,
      hp: sp.maxHp, maxHp: sp.maxHp, shield: maxShield, maxShield,
      shieldRegen: 0, weaponLevel: 1, missiles: sp.startMissiles, emp: sp.startEmp,
      fireTimer: 0, missileCooldown: 0, empCooldown: 0, overchargeTimer: 0,
      dashTimer: 0, dashCooldown: 0, dashVx: 0, dashVy: 0,
      invuln: 0, muzzleFlash: 0,
    };
  }

  function addBanner(text, color = '#ffffff', dur = 2.4) {
    state.banner = { text, color, timer: dur, maxTimer: dur };
  }

  function awardScore(base, x, y, labelColor = '#ffe999') {
    const diffMul = (DIFFICULTIES[state.difficulty] || DIFFICULTIES.arcade).scoreMul;
    const pts = Math.round(base * state.combo * diffMul);
    state.score += pts;
    if (x !== undefined && pts >= 40) addText(fx, x, y, `+${pts}`, labelColor, pts >= 400 ? 20 : 15, 0.72);
    if (state.score > state.best) state.best = state.score;
  }

  function bumpCombo() {
    const prev = state.combo;
    state.combo = Math.min(MAX_COMBO, state.combo + 1);
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.comboTimer = COMBO_DURATION;
    if (state.mode === 'playing') {
      if (prev < 4 && state.combo === 4) addText(fx, state.ship.x, state.ship.y - 54, 'NEZASTAVITELNÝ!', '#ffbe55', 18, 0.95);
      else if (prev < 6 && state.combo === 6) addText(fx, state.ship.x, state.ship.y - 54, 'MASAKR ×6!', '#ff6e9c', 20, 1.05);
      else if (prev < 8 && state.combo === 8) addText(fx, state.ship.x, state.ship.y - 54, 'LEGENDÁRNÍ ×8!', '#ffe57a', 22, 1.15);
      advanceChallenge(state, 'combo', state.combo, fx, rng, emit, awardScore, combat.grantXp);
    }
  }

  function persist() { saveSavedData(storage, state); }

  const combat = createCombatHandlers({
    state, fx, getRng: () => rng, emit, awardScore, bumpCombo, persist, wd,
  });

  function resetRun(targetMode = 'playing') {
    rng = mulberry32((seed + Math.floor(Math.random() * 100000)) >>> 0 || 1);
    resetFx(fx);
    resetWaveDirector(wd);
    state.mode = targetMode;
    state.time = 0; state.score = 0; state.kills = 0; state.bossesKilled = 0;
    state.nearMisses = 0; state.crits = 0;
    state.wave = 1; state.sectorIdx = 0;
    state.waveEvent = targetMode === 'playing' && state.gameMode === 'dodge' ? 'dodge' : 'standard';
    state.dodgeTime = 0; state.dodgeRemaining = state.waveEvent === 'dodge' ? DODGE_DURATION : 0;
    dodgeScoreAcc = 0;
    state.xp = 0; state.xpNext = 85; state.playerLevel = 1; state.pendingUpgrades = null;
    state.overdrive = 0;
    state.challenge = targetMode === 'playing' && state.gameMode !== 'dodge' ? pickChallenge(rng) : null;
    state.combo = 1; state.maxCombo = 1; state.comboTimer = 0;
    state.bossWarning = 0; state.boss = null;
    state.banner = targetMode === 'playing'
      ? (state.gameMode === 'dodge'
        ? { text: 'ÚHYBOVÁ VÝZVA · JEN ÚHYB!', color: '#42f5cc', timer: 2.6, maxTimer: 2.6 }
        : { text: `VLNA 1 · ${SECTORS[0].name}`, color: '#78c8ff', timer: 2.2, maxTimer: 2.2 })
      : null;
    state.ship = makeShip(state.selectedShip);
    state.asteroids.length = 0; state.enemies.length = 0; state.bullets.length = 0;
    state.missiles.length = 0; state.enemyBullets.length = 0;
    state.gems.length = 0; state.pickups.length = 0; state.ghosts.length = 0;
  }

  function step(rawDt, input) {
    const isTitle = state.mode === 'title';
    if (state.mode !== 'playing' && !isTitle) return;
    if (fx.hitStop > 0) { fx.hitStop -= rawDt; updateFx(fx, rawDt * 0.25, rng); return; }
    let dt = rawDt;
    if (fx.slowMo > 0) { fx.slowMo -= rawDt; dt = rawDt * 0.48; }

    state.time += dt;
    if (state.banner) { state.banner.timer -= rawDt; if (state.banner.timer <= 0) state.banner = null; }

    const ctl = isTitle ? computeAttractInput(state) : (input || {});
    const s = state.ship;
    const prevX = s.x;

    if (!isTitle && ctl.dash) triggerDash(state, ctl, fx, emit);
    if (s.dashCooldown > 0) s.dashCooldown = Math.max(0, s.dashCooldown - dt);

    if (s.dashTimer > 0) {
      s.dashTimer = Math.max(0, s.dashTimer - dt);
      s.x += s.dashVx * dt;
      s.y += s.dashVy * dt;
    } else if (typeof ctl.targetX === 'number' && typeof ctl.targetY === 'number') {
      s.x += (ctl.targetX - s.x) * Math.min(1, dt * 15);
      s.y += (ctl.targetY - s.y) * Math.min(1, dt * 15);
    } else {
      let mx = ctl.dx || 0; let my = ctl.dy || 0;
      if (mx !== 0 && my !== 0) { mx *= 0.7071; my *= 0.7071; }
      s.x += mx * s.speed * dt; s.y += my * s.speed * dt;
    }
    s.x = clamp(s.x, 26, state.worldW - 26);
    s.y = clamp(s.y, 88, state.worldH - 42);
    const velX = (s.x - prevX) / Math.max(dt, 0.001);
    s.bank += (clamp(velX / s.speed, -1, 1) - s.bank) * Math.min(1, dt * 11);

    if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);
    if (s.shieldHitTimer > 0) s.shieldHitTimer = Math.max(0, s.shieldHitTimer - rawDt);
    if (s.muzzleFlash > 0) s.muzzleFlash = Math.max(0, s.muzzleFlash - rawDt);
    if (!isTitle && s.hp <= 1 && fx.particles.length < 360 && rng() < dt * 10) {
      fx.particles.push({ kind: 'smoke', x: s.x + (rng() - 0.5) * 14, y: s.y + 8, vx: (rng() - 0.5) * 24, vy: 55, size: 7, life: 0.45, maxLife: 0.45, color: '#6b6f7a', drag: 1.5 });
      if (rng() < 0.35) fx.particles.push({ kind: 'spark', x: s.x + (rng() - 0.5) * 16, y: s.y + 2, vx: (rng() - 0.5) * 90, vy: 40 + rng() * 60, size: 2, life: 0.25, maxLife: 0.25, color: '#ffae44', drag: 1 });
    }
    if (s.missileCooldown > 0) s.missileCooldown = Math.max(0, s.missileCooldown - dt);
    if (s.empCooldown > 0) s.empCooldown = Math.max(0, s.empCooldown - dt);
    if (s.overchargeTimer > 0) s.overchargeTimer = Math.max(0, s.overchargeTimer - dt);
    if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 1; }

    if (!isTitle && s.shield < s.maxShield) {
      s.shieldRegen += dt;
      if (s.shieldRegen >= 22 / (s.shieldRegenMul || 1)) { s.shieldRegen = 0; s.shield++; addText(fx, s.x, s.y - 34, 'ŠTÍT NABIT', '#7ce0ff', 15, 0.9); }
    }

    const isDodge = !isTitle && state.waveEvent === 'dodge';
    if (isDodge) {
      state.dodgeTime += dt;
      state.dodgeRemaining = Math.max(0, Math.ceil(DODGE_DURATION - wd.waveTimer));
      dodgeScoreAcc += dt;
      if (dodgeScoreAcc >= 0.25) {
        dodgeScoreAcc -= 0.25;
        awardScore(14 + state.wave * 4, undefined, undefined);
      }
    } else {
      state.dodgeRemaining = 0;
    }

    s.fireTimer -= dt;
    if (!isDodge && (isTitle || ctl.fire !== false) && s.fireTimer <= 0) {
      const wMul = (WEAPON_TYPES[s.weaponType] || WEAPON_TYPES.plasma).rateMul;
      const rate = (s.overchargeTimer > 0 ? 12.2 : 7.6) * s.fireRateMul * wMul * (1 + (s.weaponLevel - 1) * 0.06);
      s.fireTimer = 1 / rate;
      firePrimary(state, isTitle ? () => {} : emit);
    }
    if (!isTitle && !isDodge && ctl.missile) launchMissileSalvo(state, fx, emit);
    if (!isTitle && !isDodge && ctl.emp) triggerEmpNova(state, fx, rng, emit, combat.damageTarget);

    const waveRes = updateWaveDirector(wd, dt, state, rng, fx, isTitle ? () => {} : emit, addBanner);
    if (waveRes === 'dodgeCleared') {
      const bonus = 550 + state.wave * 220;
      awardScore(bonus, s.x, s.y - 44, '#42f5cc');
      combat.grantXp(75);
      if (s.shield < s.maxShield) s.shield++;
      for (const a of state.asteroids) addRing(fx, a.x, a.y, 4, a.r + 18, 0.3, '#42f5cc', 2);
      state.asteroids.length = 0;
      state.wave++;
      state.waveProgress = 0;
      state.bestWave = Math.max(state.bestWave, state.wave);
      state.sectorIdx = sectorIndexForWave(state.wave);
      wd.waveTimer = 0;
      state.waveEvent = pickWaveEvent(state.wave, state.gameMode);
      if (state.gameMode === 'campaign' && state.mode !== 'title' && state.mode !== 'gameover') {
        state.checkpoint = captureCheckpoint(state, wd.bossTier);
      }
      persist();
      const evDef = WAVE_EVENTS[state.waveEvent] || WAVE_EVENTS.standard;
      addBanner(evDef.banner || `VLNA ${state.wave} · ${SECTORS[state.sectorIdx].name}`, evDef.color || '#78f0c8', 3.0);
    }
    if (state.boss) {
      const removed = updateBoss(state.boss, dt, state, fx, rng, isTitle ? () => {} : emit, () => {
        state.waveEvent = pickWaveEvent(state.wave, state.gameMode);
        const evDef = WAVE_EVENTS[state.waveEvent] || WAVE_EVENTS.standard;
        const msg = evDef.banner || `VLNA ${state.wave} · ${SECTORS[state.sectorIdx].name}`;
        addBanner(msg, evDef.color || '#78f0c8', 3.2);
      });
      if (removed) state.boss = null;
    }

    combat.updateBullets(dt, isTitle);
    updateMissiles(state, dt, fx, rng, isTitle ? () => {} : emit, combat.damageTarget);
    combat.updateHazards(dt, isTitle);
    combat.updateLoot(dt, isTitle);
    if (!isTitle) {
      checkNearMisses(state, fx, rng, emit, awardScore, combat.grantXp, () => {
        state.nearMisses++;
        advanceChallenge(state, 'nearMiss', 1, fx, rng, emit, awardScore, combat.grantXp);
      });
    }
    updateFx(fx, rawDt, rng);
  }

  resetRun('title');

  return {
    state, fx,
    setWorldWidth(w) { state.worldW = clamp(w, MIN_VIRTUAL_W, MAX_VIRTUAL_W); if (state.ship) state.ship.x = clamp(state.ship.x, 26, state.worldW - 26); },
    setReducedMotion(v) { state.reducedMotion = Boolean(v); },
    selectShip(id) { if (!SHIPS[id]) return; state.selectedShip = id; state.ship = makeShip(id); persist(); },
    setDifficulty(id) { if (!DIFFICULTIES[id]) return; state.difficulty = id; state.ship = makeShip(state.selectedShip); persist(); },
    setGameMode(mode) { state.gameMode = mode === 'dodge' ? 'dodge' : 'campaign'; },
    setPlayerName(name) { state.playerName = String(name || '').trim().slice(0, 16); persist(); },
    setWeaponType(type) {
      if (!WEAPON_TYPES[type] || !state.ship) return;
      state.ship.weaponType = type;
      addText(fx, state.ship.x, state.ship.y - 38, WEAPON_TYPES[type].name.toUpperCase(), WEAPON_TYPES[type].color, 16, 0.72);
    },
    cycleWeapon() {
      if (!state.ship) return;
      const idx = WEAPON_ORDER.indexOf(state.ship.weaponType);
      this.setWeaponType(WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length]);
    },
    chooseUpgrade: combat.applyUpgrade,
    hasCheckpoint() { return Boolean(state.checkpoint && state.checkpoint.wave >= 2); },
    continueFromCheckpoint() {
      if (!this.hasCheckpoint()) { resetRun('playing'); return false; }
      state.gameMode = 'campaign';
      resetRun('playing');
      if (!restoreCheckpoint(state, wd, makeShip)) return false;
      state.waveEvent = pickWaveEvent(state.wave, 'campaign');
      const evDef = WAVE_EVENTS[state.waveEvent] || WAVE_EVENTS.standard;
      const suffix = evDef.label ? ` · ${evDef.label}` : ` · ${SECTORS[state.sectorIdx].name}`;
      addBanner(`ZÁCHYTNÝ BOD · VLNA ${state.wave}${suffix}`, '#ffe57a', 3.0);
      return true;
    },
    startGame() { resetRun('playing'); },
    restart() { resetRun('playing'); },
    toTitle() { resetRun('title'); },
    pause() { if (state.mode === 'playing') state.mode = 'paused'; },
    resume() { if (state.mode === 'paused') state.mode = 'playing'; },
    togglePause() { if (state.mode === 'playing') state.mode = 'paused'; else if (state.mode === 'paused') state.mode = 'playing'; },
    step(dt = DT, input = null) { step(dt, input); },
    drainEvents() { const out = events.slice(); events.length = 0; return out; },
    forceBoss() { if (!state.boss && state.mode === 'playing') { wd.waveTimer = WAVE_DURATION; state.bossWarning = 0.05; } },
    damageTarget: combat.damageTarget,
  };
}
