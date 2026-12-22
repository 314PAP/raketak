import {
  DT, VIRTUAL_H, MIN_VIRTUAL_W, MAX_VIRTUAL_W, COMBO_DURATION, MAX_COMBO,
  SHIPS, SECTORS, WEAPON_TYPES, WEAPON_ORDER, mulberry32, clamp, STORAGE_KEY,
} from './constants.js';
import { createFx, resetFx, addText, updateFx } from './particles.js';
import { createWaveDirector, resetWaveDirector, updateWaveDirector, WAVE_DURATION } from './waves.js';
import { updateBoss } from './bosses.js';
import { firePrimary, launchMissileSalvo, triggerEmpNova, updateMissiles, computeAttractInput } from './weapons.js';
import { createCombatHandlers } from './combat.js';

function loadStats(storage) {
  const def = { best: 0, bestWave: 1, totalKills: 0, shipId: 'valkyra' };
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw);
    return {
      best: Number(p.best) || 0,
      bestWave: Math.max(1, Number(p.bestWave) || 1),
      totalKills: Number(p.totalKills) || 0,
      shipId: SHIPS[p.shipId] ? p.shipId : 'valkyra',
    };
  } catch { return def; }
}

function saveStats(storage, stats) {
  try { if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(stats)); } catch { /* ignore */ }
}

export function createSimulation({ seed = 1337, storage = null, worldW = 540, reducedMotion = false } = {}) {
  let rng = mulberry32(seed);
  const fx = createFx();
  const wd = createWaveDirector();
  const saved = loadStats(storage);
  const events = [];
  const emit = (type, data = {}) => { events.push({ type, ...data }); };

  const state = {
    mode: 'title', // 'title' | 'playing' | 'paused' | 'levelup' | 'gameover'
    worldW: clamp(worldW, MIN_VIRTUAL_W, MAX_VIRTUAL_W),
    worldH: VIRTUAL_H,
    reducedMotion,
    time: 0, score: 0,
    best: saved.best, bestWave: saved.bestWave, totalKills: saved.totalKills,
    kills: 0, bossesKilled: 0,
    wave: 1, sectorIdx: 0,
    xp: 0, xpNext: 85, playerLevel: 1, pendingUpgrades: null,
    combo: 1, maxCombo: 1, comboTimer: 0,
    selectedShip: saved.shipId,
    banner: null, bossWarning: 0, boss: null, ship: null,
    asteroids: [], enemies: [], bullets: [], missiles: [],
    enemyBullets: [], gems: [], pickups: [],
  };

  function makeShip(shipId) {
    const sp = SHIPS[shipId] || SHIPS.valkyra;
    return {
      id: sp.id, name: sp.name, hullTop: sp.hullTop, hullBottom: sp.hullBottom,
      accent: sp.accent, flame: sp.flame, wingSpan: sp.wingSpan,
      speed: sp.speed, fireRateMul: sp.fireRateMul, magnetR: sp.magnetR,
      dmgMul: 1, missileDmgMul: 1, empRank: 0, podLevel: 0,
      weaponType: 'plasma',
      x: state.worldW / 2, y: state.worldH - 108, r: 14, bank: 0,
      hp: sp.maxHp, maxHp: sp.maxHp, shield: sp.maxShield, maxShield: sp.maxShield,
      shieldRegen: 0, weaponLevel: 1, missiles: sp.startMissiles, emp: sp.startEmp,
      fireTimer: 0, missileCooldown: 0, empCooldown: 0, overchargeTimer: 0,
      invuln: 0, muzzleFlash: 0,
    };
  }

  function addBanner(text, color = '#ffffff', dur = 2.4) {
    state.banner = { text, color, timer: dur, maxTimer: dur };
  }

  function awardScore(base, x, y, labelColor = '#ffe999') {
    const pts = Math.round(base * state.combo);
    state.score += pts;
    if (x !== undefined && pts >= 40) addText(fx, x, y, `+${pts}`, labelColor, pts >= 400 ? 20 : 15, 0.72);
    if (state.score > state.best) state.best = state.score;
  }

  function bumpCombo() {
    state.combo = Math.min(MAX_COMBO, state.combo + 1);
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.comboTimer = COMBO_DURATION;
  }

  function persist() {
    saveStats(storage, {
      best: state.best, bestWave: state.bestWave,
      totalKills: state.totalKills, shipId: state.selectedShip,
    });
  }

  const combat = createCombatHandlers({
    state, fx, getRng: () => rng, emit, awardScore, bumpCombo, persist, wd,
  });

  function resetRun(targetMode = 'playing') {
    rng = mulberry32((seed + Math.floor(Math.random() * 100000)) >>> 0 || 1);
    resetFx(fx);
    resetWaveDirector(wd);
    state.mode = targetMode;
    state.time = 0; state.score = 0; state.kills = 0; state.bossesKilled = 0;
    state.wave = 1; state.sectorIdx = 0;
    state.xp = 0; state.xpNext = 85; state.playerLevel = 1; state.pendingUpgrades = null;
    state.combo = 1; state.maxCombo = 1; state.comboTimer = 0;
    state.bossWarning = 0; state.boss = null;
    state.banner = targetMode === 'playing'
      ? { text: `VLNA 1 · ${SECTORS[0].name}`, color: '#78c8ff', timer: 2.2, maxTimer: 2.2 }
      : null;
    state.ship = makeShip(state.selectedShip);
    state.asteroids.length = 0; state.enemies.length = 0; state.bullets.length = 0;
    state.missiles.length = 0; state.enemyBullets.length = 0;
    state.gems.length = 0; state.pickups.length = 0;
  }

  function step(rawDt, input) {
    const isTitle = state.mode === 'title';
    if (state.mode !== 'playing' && !isTitle) return;
    if (fx.hitStop > 0) { fx.hitStop -= rawDt; updateFx(fx, rawDt * 0.25, rng); return; }
    let dt = rawDt;
    if (fx.slowMo > 0) { fx.slowMo -= rawDt; dt = rawDt * 0.48; }

    state.time += dt;
    if (state.banner) {
      state.banner.timer -= rawDt;
      if (state.banner.timer <= 0) state.banner = null;
    }

    const ctl = isTitle ? computeAttractInput(state) : (input || {});
    const s = state.ship;
    const prevX = s.x;
    const moveStep = s.speed * dt;
    if (typeof ctl.targetX === 'number' && typeof ctl.targetY === 'number') {
      s.x += (ctl.targetX - s.x) * Math.min(1, dt * 15);
      s.y += (ctl.targetY - s.y) * Math.min(1, dt * 15);
    } else {
      let mx = ctl.dx || 0; let my = ctl.dy || 0;
      if (mx !== 0 && my !== 0) { mx *= 0.7071; my *= 0.7071; }
      s.x += mx * moveStep; s.y += my * moveStep;
    }
    s.x = clamp(s.x, 26, state.worldW - 26);
    s.y = clamp(s.y, 88, state.worldH - 42);
    const velX = (s.x - prevX) / Math.max(dt, 0.001);
    s.bank += (clamp(velX / s.speed, -1, 1) - s.bank) * Math.min(1, dt * 11);

    if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);
    if (s.muzzleFlash > 0) s.muzzleFlash = Math.max(0, s.muzzleFlash - rawDt);
    if (s.missileCooldown > 0) s.missileCooldown = Math.max(0, s.missileCooldown - dt);
    if (s.empCooldown > 0) s.empCooldown = Math.max(0, s.empCooldown - dt);
    if (s.overchargeTimer > 0) s.overchargeTimer = Math.max(0, s.overchargeTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    if (!isTitle && s.shield < s.maxShield) {
      s.shieldRegen += dt;
      if (s.shieldRegen >= 22) {
        s.shieldRegen = 0; s.shield++;
        addText(fx, s.x, s.y - 34, 'ŠTÍT NABIT', '#7ce0ff', 15, 0.9);
      }
    }

    s.fireTimer -= dt;
    if ((isTitle || ctl.fire !== false) && s.fireTimer <= 0) {
      const wMul = (WEAPON_TYPES[s.weaponType] || WEAPON_TYPES.plasma).rateMul;
      const rate = (s.overchargeTimer > 0 ? 11.8 : 7.6) * s.fireRateMul * wMul * (1 + (s.weaponLevel - 1) * 0.06);
      s.fireTimer = 1 / rate;
      firePrimary(state, isTitle ? () => {} : emit);
    }
    if (!isTitle && ctl.missile) launchMissileSalvo(state, fx, emit);
    if (!isTitle && ctl.emp) triggerEmpNova(state, fx, rng, emit, combat.damageTarget);

    updateWaveDirector(wd, dt, state, rng, fx, isTitle ? () => {} : emit, addBanner);
    if (state.boss) {
      const removed = updateBoss(state.boss, dt, state, fx, rng, isTitle ? () => {} : emit, () => {
        addBanner(`VLNA ${state.wave} · ${SECTORS[state.sectorIdx].name}`, '#78f0c8', 3.0);
      });
      if (removed) state.boss = null;
    }

    combat.updateBullets(dt, isTitle);
    updateMissiles(state, dt, fx, rng, isTitle ? () => {} : emit, combat.damageTarget);
    combat.updateHazards(dt, isTitle);
    combat.updateLoot(dt, isTitle);
    updateFx(fx, rawDt, rng);
  }

  resetRun('title');

  return {
    state, fx,
    setWorldWidth(w) {
      state.worldW = clamp(w, MIN_VIRTUAL_W, MAX_VIRTUAL_W);
      if (state.ship) state.ship.x = clamp(state.ship.x, 26, state.worldW - 26);
    },
    setReducedMotion(v) { state.reducedMotion = Boolean(v); },
    selectShip(id) {
      if (!SHIPS[id]) return;
      state.selectedShip = id;
      state.ship = makeShip(id);
      persist();
    },
    setWeaponType(type) {
      if (!WEAPON_TYPES[type] || !state.ship) return;
      state.ship.weaponType = type;
      addText(fx, state.ship.x, state.ship.y - 38, WEAPON_TYPES[type].name.toUpperCase(), WEAPON_TYPES[type].color, 16, 0.72);
    },
    cycleWeapon() {
      if (!state.ship) return;
      const idx = WEAPON_ORDER.indexOf(state.ship.weaponType);
      const next = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
      this.setWeaponType(next);
    },
    chooseUpgrade: combat.applyUpgrade,
    startGame() { resetRun('playing'); },
    restart() { resetRun('playing'); },
    toTitle() { resetRun('title'); },
    pause() { if (state.mode === 'playing') state.mode = 'paused'; },
    resume() { if (state.mode === 'paused') state.mode = 'playing'; },
    togglePause() {
      if (state.mode === 'playing') state.mode = 'paused';
      else if (state.mode === 'paused') state.mode = 'playing';
    },
    step(dt = DT, input = null) { step(dt, input); },
    drainEvents() { const out = events.slice(); events.length = 0; return out; },
    forceBoss() {
      if (!state.boss && state.mode === 'playing') { wd.waveTimer = WAVE_DURATION; state.bossWarning = 0.05; }
    },
    damageTarget: combat.damageTarget,
  };
}
