import { CHALLENGE_DEFS, SHIPS, STORAGE_KEY, clamp } from './constants.js';
import { addRing, addText, spawnSparks, addFlash, addShake } from './particles.js';

export function loadSavedData(storage) {
  const def = { best: 0, bestWave: 1, totalKills: 0, shipId: 'valkyra', difficulty: 'arcade', leaderboard: [] };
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
      leaderboard: Array.isArray(p.leaderboard) ? p.leaderboard.slice(0, 5) : [],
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
      leaderboard: (state.leaderboard || []).slice(0, 5),
    }));
  } catch { /* ignore */ }
}

export function recordRun(state) {
  if (!Array.isArray(state.leaderboard)) state.leaderboard = [];
  if (state.score <= 0) return;
  state.leaderboard.push({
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
  if (s.dashTimer > 0 || (s.overchargeTimer > 0 && Math.abs(s.bank) > 0.28 && Math.floor(state.time * 30) % 2 === 0)) {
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
  fx.bolts.push({ x1: x, y1: y, x2: s.x, y2: s.y, life: 0.14, maxLife: 0.14, color: '#ffe57a' });
  addText(fx, s.x, s.y - 32, 'TĚSNĚ!', '#ffe57a', 15, 0.65);
  emit('nearMiss');
  if (onNearMiss) onNearMiss();
}
