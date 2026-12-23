import { CHALLENGE_DEFS, MAX_WEAPON_LEVEL, SECTORS, SHIPS, STORAGE_KEY, WEAPON_TYPES, clamp } from './constants.js';
import { addRing, addBolt, addText, spawnSparks, addFlash, addShake } from './particles.js';

function sanitizeCheckpoint(cp) {
  if (!cp || typeof cp !== 'object') return null;
  const wave = Math.floor(Number(cp.wave) || 0);
  if (wave < 2) return null;
  return {
    wave,
    sectorIdx: Math.max(0, Math.floor(Number(cp.sectorIdx) || 0)) % SECTORS.length,
    bossTier: Math.max(0, Math.floor(Number(cp.bossTier) || (wave - 1))),
    score: Math.max(0, Math.floor(Number(cp.score) || 0)),
    playerLevel: Math.max(1, Math.floor(Number(cp.playerLevel) || 1)),
    xp: Math.max(0, Math.floor(Number(cp.xp) || 0)),
    xpNext: Math.max(85, Math.floor(Number(cp.xpNext) || 85)),
    shipId: SHIPS[cp.shipId] ? cp.shipId : 'valkyra',
    difficulty: cp.difficulty === 'cadet' || cp.difficulty === 'veteran' ? cp.difficulty : 'arcade',
    weaponType: WEAPON_TYPES[cp.weaponType] ? cp.weaponType : 'plasma',
    weaponLevel: clamp(Math.floor(Number(cp.weaponLevel) || 1), 1, MAX_WEAPON_LEVEL),
    missiles: clamp(Math.floor(Number(cp.missiles) || 4), 2, 18),
    emp: clamp(Math.floor(Number(cp.emp) || 2), 1, 6),
    stats: cp.stats && typeof cp.stats === 'object' ? cp.stats : {},
  };
}

export function loadSavedData(storage) {
  const def = { best: 0, bestWave: 1, totalKills: 0, shipId: 'valkyra', difficulty: 'arcade', playerName: '', leaderboard: [], checkpoint: null };
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw);
    return {
      best: Number(p.best) || 0,
      bestWave: Math.max(1, Number(p.bestWave) || 1),
      totalKills: Number(p.totalKills) || 0,
      shipId: SHIPS[p.shipId] ? p.shipId : 'valkyra',
      difficulty: p.difficulty === 'cadet' || p.difficulty === 'veteran' ? p.difficulty : 'arcade',
      playerName: typeof p.playerName === 'string' ? p.playerName.trim().slice(0, 16) : '',
      leaderboard: Array.isArray(p.leaderboard) ? p.leaderboard.slice(0, 5) : [],
      checkpoint: sanitizeCheckpoint(p.checkpoint),
    };
  } catch { return def; }
}

export function saveSavedData(storage, state) {
  try {
    if (!storage) return;
    storage.setItem(STORAGE_KEY, JSON.stringify({
      best: state.best,
      bestWave: state.bestWave,
      totalKills: state.totalKills,
      shipId: state.selectedShip,
      difficulty: state.difficulty || 'arcade',
      playerName: String(state.playerName || '').trim().slice(0, 16),
      leaderboard: (state.leaderboard || []).slice(0, 5),
      checkpoint: state.checkpoint || null,
    }));
  } catch { /* ignore */ }
}

export function captureCheckpoint(state, bossTier) {
  const s = state.ship;
  if (!s || state.wave < 2) return state.checkpoint || null;
  return sanitizeCheckpoint({
    wave: state.wave,
    sectorIdx: state.sectorIdx,
    bossTier,
    score: state.score,
    playerLevel: state.playerLevel,
    xp: state.xp,
    xpNext: state.xpNext,
    shipId: state.selectedShip,
    difficulty: state.difficulty,
    weaponType: s.weaponType,
    weaponLevel: s.weaponLevel,
    missiles: Math.max(s.missiles, 4),
    emp: Math.max(s.emp, 2),
    stats: {
      dmgMul: s.dmgMul, fireRateMul: s.fireRateMul, maxHp: s.maxHp, maxShield: s.maxShield,
      missileDmgMul: s.missileDmgMul, empRank: s.empRank, magnetR: s.magnetR, podLevel: s.podLevel,
      critChance: s.critChance, odGainMul: s.odGainMul, odDurBonus: s.odDurBonus, dashNova: s.dashNova,
      shieldRegenMul: s.shieldRegenMul, xpMul: s.xpMul, missileSalvoBonus: s.missileSalvoBonus, missileCdMul: s.missileCdMul,
    },
  });
}

export function restoreCheckpoint(state, wd, makeShip) {
  const cp = sanitizeCheckpoint(state.checkpoint);
  if (!cp) return false;
  state.selectedShip = cp.shipId;
  state.difficulty = cp.difficulty;
  state.wave = cp.wave;
  state.sectorIdx = cp.sectorIdx;
  state.score = cp.score;
  state.playerLevel = cp.playerLevel;
  state.xp = cp.xp;
  state.xpNext = cp.xpNext;
  wd.bossTier = cp.bossTier;
  wd.bossSpawnedForWave = cp.wave - 1;
  wd.waveTimer = 0;
  const s = makeShip(cp.shipId);
  const st = cp.stats || {};
  for (const key of [
    'dmgMul', 'fireRateMul', 'maxHp', 'maxShield', 'missileDmgMul', 'empRank', 'magnetR',
    'podLevel', 'critChance', 'odGainMul', 'odDurBonus', 'dashNova', 'shieldRegenMul', 'xpMul',
    'missileSalvoBonus', 'missileCdMul',
  ]) {
    if (typeof st[key] === 'number' && Number.isFinite(st[key])) s[key] = st[key];
  }
  s.weaponType = cp.weaponType;
  s.weaponLevel = cp.weaponLevel;
  s.missiles = Math.max(4, cp.missiles);
  s.emp = Math.max(2, cp.emp);
  s.hp = s.maxHp;
  s.shield = s.maxShield;
  s.invuln = 2.0;
  state.ship = s;
  return true;
}

export function applyUpgrade(state, fx, emit, id) {
  const s = state.ship;
  if (!s) return;
  if (id === 'dmg') s.dmgMul = +(s.dmgMul + 0.22).toFixed(2);
  else if (id === 'rate') s.fireRateMul = +(s.fireRateMul * 1.18).toFixed(2);
  else if (id === 'wlevel') s.weaponLevel = Math.min(MAX_WEAPON_LEVEL, s.weaponLevel + 1);
  else if (id === 'shield') { s.maxShield++; s.shield = s.maxShield; }
  else if (id === 'repair') { s.maxHp++; s.hp = Math.min(s.maxHp, s.hp + 2); }
  else if (id === 'missiles') { s.missiles = Math.min(18, s.missiles + 4); s.missileDmgMul += 0.25; }
  else if (id === 'emp') { s.emp = Math.min(6, s.emp + 1); s.empRank++; }
  else if (id === 'magnet') s.magnetR = Math.round(s.magnetR * 1.45);
  else if (id === 'pods') s.podLevel = (s.podLevel || 0) + 1;
  else if (id === 'crit') s.critChance = Math.min(0.65, (s.critChance || 0.14) + 0.12);
  else if (id === 'overdrive') { s.odGainMul = +((s.odGainMul || 1) + 0.35).toFixed(2); s.odDurBonus = (s.odDurBonus || 0) + 2; }
  else if (id === 'dashnova') s.dashNova = (s.dashNova || 0) + 1;
  else if (id === 'regen') { s.shieldRegenMul = +((s.shieldRegenMul || 1) + 0.45).toFixed(2); s.shield = Math.max(s.shield, s.maxShield); }
  else if (id === 'vampir') s.xpMul = +((s.xpMul || 1) + 0.25).toFixed(2);
  else if (id === 'salvo') { s.missileSalvoBonus = (s.missileSalvoBonus || 0) + 1; s.missileCdMul = +((s.missileCdMul || 1) * 0.78).toFixed(2); }
  state.pendingUpgrades = null;
  if (state.mode === 'levelup') state.mode = 'playing';
  addRing(fx, s.x, s.y, 12, 110, 0.45, '#ffe57a', 5);
  addText(fx, s.x, s.y - 42, 'VYLEPŠENO!', '#ffe57a', 20, 1.0);
  emit('pickup');
}

export function recordRun(state) {
  if (!Array.isArray(state.leaderboard)) state.leaderboard = [];
  if (state.score <= 0) return;
  const label = String(state.playerName || '').trim().slice(0, 16);
  state.leaderboard.push({
    name: label || 'Pilot',
    score: state.score,
    wave: state.wave,
    ship: (SHIPS[state.selectedShip] || SHIPS.valkyra).name,
  });
  state.leaderboard.sort((a, b) => b.score - a.score);
  state.leaderboard = state.leaderboard.slice(0, 5);
}

export function pickChallenge(rng, prevId = null) {
  const pool = CHALLENGE_DEFS.filter((c) => c.id !== prevId);
  const def = pool[Math.floor(rng() * pool.length)] || CHALLENGE_DEFS[0];
  return { id: def.id, label: def.label, goal: def.goal, progress: 0, reward: def.reward };
}

export function advanceChallenge(state, id, delta, fx, rng, emit, awardScore, grantXp) {
  if (state.mode !== 'playing' || !state.challenge || state.challenge.id !== id) return;
  const ch = state.challenge;
  if (id === 'combo') ch.progress = Math.max(ch.progress, state.combo);
  else ch.progress += delta;
  if (ch.progress >= ch.goal) {
    awardScore(ch.reward, state.ship.x, state.ship.y - 52, '#ffe57a');
    grantXp(45);
    state.ship.missiles = Math.min(18, state.ship.missiles + 1);
    addText(fx, state.worldW / 2, 138, `ÚKOL SPLNĚN! +${ch.reward * state.combo}`, '#7effc4', 20, 1.35);
    addRing(fx, state.ship.x, state.ship.y, 12, 100, 0.45, '#7effc4', 4);
    emit('challengeDone');
    state.challenge = pickChallenge(rng, ch.id);
  }
}

export function chargeOverdrive(state, amount, fx, emit) {
  if (state.mode !== 'playing') return;
  const s = state.ship;
  if (!s || s.overchargeTimer > 0) return;
  state.overdrive = Math.min(100, (state.overdrive || 0) + amount * (s.odGainMul || 1));
  if (state.overdrive >= 100) {
    state.overdrive = 0;
    s.overchargeTimer = 6.2 + (s.odDurBonus || 0);
    addShake(fx, 10, state.reducedMotion);
    addFlash(fx, '#ffe87a', 0.34, state.reducedMotion);
    addRing(fx, s.x, s.y, 10, 160, 0.55, '#ffe87a', 6);
    addText(fx, s.x, s.y - 46, 'HYPER OVERDRIVE!', '#fff27a', 24, 1.25);
    emit('overdrive');
  }
}

export function triggerDash(state, ctl, fx, emit) {
  const s = state.ship;
  if (!s || s.dashCooldown > 0 || state.mode !== 'playing') return false;
  let dirX = ctl.dx || 0;
  let dirY = ctl.dy || 0;
  if (dirX === 0 && dirY === 0) {
    if (typeof ctl.targetX === 'number' && Math.abs(ctl.targetX - s.x) > 8) dirX = Math.sign(ctl.targetX - s.x);
    else dirX = s.bank >= 0 ? 1 : -1;
  }
  const len = Math.hypot(dirX, dirY) || 1;
  dirX /= len; dirY /= len;
  s.dashTimer = 0.2;
  s.dashVx = dirX * 920;
  s.dashVy = dirY * 680;
  s.dashCooldown = 1.6;
  s.invuln = Math.max(s.invuln, 0.38);
  addRing(fx, s.x, s.y, 6, 46, 0.28, s.accent, 3);
  if ((s.dashNova || 0) > 0) {
    const novaR = 115 + s.dashNova * 25;
    addRing(fx, s.x, s.y, 10, novaR, 0.35, '#62f5e6', 5);
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const b = state.enemyBullets[i];
      if (Math.hypot(b.x - s.x, b.y - s.y) <= novaR) state.enemyBullets.splice(i, 1);
    }
  }
  emit('dash');
  return true;
}

export function checkNearMisses(state, fx, rng, emit, awardScore, grantXp, onNearMiss) {
  if (state.mode !== 'playing') return;
  const s = state.ship;
  if (s.invuln > 0.2) return;
  const pad = 25;

  for (const b of state.enemyBullets) {
    if (b.nearMissed) continue;
    const d = Math.hypot(b.x - s.x, b.y - s.y);
    if (d > b.r * 0.8 + s.r * 0.72 && d < b.r + s.r + pad) {
      b.nearMissed = true;
      rewardNearMiss(state, fx, rng, emit, awardScore, grantXp, onNearMiss, b.x, b.y, 55);
    }
  }
  for (const a of state.asteroids) {
    if (a.nearMissed) continue;
    const d = Math.hypot(a.x - s.x, a.y - s.y);
    if (d > a.r * 0.8 + s.r && d < a.r + s.r + 22) {
      a.nearMissed = true;
      rewardNearMiss(state, fx, rng, emit, awardScore, grantXp, onNearMiss, (a.x + s.x) / 2, (a.y + s.y) / 2, 75);
    }
  }
  // Update ship ghost trails during dash or Overdrive Fever
  if (!state.ghosts) state.ghosts = [];
  if (state.ghosts.length < 18 && (s.dashTimer > 0 || (s.overchargeTimer > 0 && Math.abs(s.bank) > 0.28 && Math.floor(state.time * 30) % 2 === 0))) {
    state.ghosts.push({ x: s.x, y: s.y, bank: s.bank, color: s.overchargeTimer > 0 ? '#ffe57a' : s.accent, life: 0.24, maxLife: 0.24 });
  }
  for (let i = state.ghosts.length - 1; i >= 0; i--) {
    state.ghosts[i].life -= 1 / 60;
    if (state.ghosts[i].life <= 0) state.ghosts.splice(i, 1);
  }
  s.x = clamp(s.x, 26, state.worldW - 26);
}

function rewardNearMiss(state, fx, rng, emit, awardScore, grantXp, onNearMiss, x, y, basePts) {
  const s = state.ship;
  awardScore(basePts, undefined, undefined);
  grantXp(8);
  chargeOverdrive(state, 10, fx, emit);
  s.dashCooldown = Math.max(0, s.dashCooldown - 0.3);
  spawnSparks(fx, rng, x, y, 5, '#ffe57a', 140, 2.2, 0.28);
  addBolt(fx, x, y, s.x, s.y, 0.14, '#ffe57a');
  addText(fx, s.x, s.y - 32, 'TĚSNĚ!', '#ffe57a', 15, 0.65);
  emit('nearMiss');
  if (onNearMiss) onNearMiss();
}
