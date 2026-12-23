import { SECTORS, DIFFICULTIES } from './constants.js';
import { createAsteroid, createDrone, createMine, createGunship, createInterceptor, createPickup, createGem } from './entities.js';
import { createBoss } from './bosses.js';

export const WAVE_DURATION = 24; // seconds before boss arrives each wave
export const DODGE_DURATION = 20; // seconds for non-shooting asteroid dodge waves

export function pickWaveEvent(wave, gameMode = 'campaign') {
  if (gameMode === 'dodge') return 'dodge';
  if (wave < 2) return 'standard';
  const m = wave % 4;
  if (m === 3) return 'dodge';
  if (m === 0) return 'ionstorm';
  if (m === 1) return 'elitesquad';
  return wave % 8 === 2 ? 'convoy' : 'meteorstorm';
}

export function createWaveDirector() {
  return {
    timer: 0,
    waveTimer: 0,
    asteroidAcc: 0,
    enemyAcc: 0,
    eventTimer: 5.5,
    bossSpawnedForWave: 0,
    bossTier: 0,
  };
}

export function resetWaveDirector(wd) {
  wd.timer = 0;
  wd.waveTimer = 0;
  wd.asteroidAcc = 0;
  wd.enemyAcc = 0;
  wd.eventTimer = 5.0;
  wd.bossSpawnedForWave = 0;
  wd.bossTier = 0;
}

export function sectorIndexForWave(wave) {
  return Math.floor((wave - 1) % SECTORS.length);
}

export function updateWaveDirector(wd, dt, state, rng, fx, emit, addBanner) {
  wd.timer += dt;
  const enemyMul = (DIFFICULTIES[state.difficulty] || DIFFICULTIES.arcade).enemyMul;
  const ev = state.waveEvent || 'standard';
  const pushEnemy = (e, w, forceElite = false) => {
    e.hp = Math.max(1, Math.round(e.hp * enemyMul));
    if (forceElite || (w >= 5 && rng() < 0.18)) { e.elite = true; e.hp = Math.round(e.hp * 1.45); e.score = Math.round(e.score * 1.6); }
    e.maxHp = e.hp;
    state.enemies.push(e);
  };

  // During boss fight, keep light asteroid pressure so action stays lively
  if (state.boss) {
    state.waveProgress = 1;
    wd.asteroidAcc += dt * 0.45;
    if (wd.asteroidAcc >= 1) {
      wd.asteroidAcc -= 1;
      const r = 15 + rng() * 14;
      const x = r + rng() * (state.worldW - 2 * r);
      const kind = rng() < 0.22 ? 'ore' : rng() < 0.34 ? 'volatile' : 'rock';
      state.asteroids.push(createAsteroid(rng, x, -r - 10, r, 115 + rng() * 55, kind, (rng() - 0.5) * 28));
    }
    return null;
  }

  wd.waveTimer += dt;
  const w = state.wave;
  const widthFactor = Math.max(1, state.worldW / 540);

  // Non-shooting asteroid dodge wave: timed corridor slalom, no shooters or boss
  if (ev === 'dodge') {
    state.waveProgress = Math.min(1, wd.waveTimer / DODGE_DURATION);
    if (wd.waveTimer >= DODGE_DURATION) return 'dodgeCleared';

    wd.asteroidAcc += dt * (2.25 + w * 0.28) * widthFactor;
    while (wd.asteroidAcc >= 1 && state.asteroids.length < 38) {
      wd.asteroidAcc -= 1;
      const r = 16 + rng() * 19;
      const x = r + rng() * (state.worldW - 2 * r);
      const vy = (165 + w * 20) * (0.85 + rng() * 0.42);
      const vx = (rng() - 0.5) * (46 + w * 6);
      const kind = rng() < 0.22 ? 'ore' : 'rock';
      state.asteroids.push(createAsteroid(rng, x, -r - 12, r, vy, kind, vx));
    }

    wd.eventTimer -= dt;
    if (wd.eventTimer <= 0) {
      wd.eventTimer = Math.max(1.5, 2.75 - w * 0.1);
      const cols = Math.max(5, Math.floor(state.worldW / 76));
      const safeCol = 1 + Math.floor(rng() * Math.max(1, cols - 2));
      for (let i = 0; i < cols; i++) {
        const x = ((i + 0.5) / cols) * state.worldW;
        if (i === safeCol || i === safeCol - 1) {
          if (state.gems.length < 110) {
            const g = createGem(rng, x, -28, 60);
            g.vx = 0; g.vy = 115;
            state.gems.push(g);
          }
          continue;
        }
        state.asteroids.push(createAsteroid(rng, x, -28 - (i % 2) * 14, 18 + rng() * 8, 175 + w * 18, 'rock', 0));
      }
    }
    return null;
  }

  state.waveProgress = Math.min(1, wd.waveTimer / WAVE_DURATION);

  if (wd.waveTimer >= WAVE_DURATION - 3.2 && wd.bossSpawnedForWave < w && state.bossWarning <= 0) {
    state.bossWarning = 3.2;
    addBanner('POZOR: BOSS SE BLÍŽÍ!', '#ff6070', 3.0);
    emit('warning');
  }

  if (state.bossWarning > 0) {
    state.bossWarning -= dt;
    if (state.bossWarning <= 0) {
      wd.bossSpawnedForWave = w;
      const b = createBoss(wd.bossTier, state.worldW);
      b.hp = Math.round(b.hp * enemyMul);
      b.maxHp = b.hp;
      state.boss = b;
      wd.bossTier++;
      return null;
    }
  }

  const astMul = ev === 'meteorstorm' ? 1.55 : ev === 'convoy' ? 1.18 : 1.0;
  const astRate = (0.95 + w * 0.22) * widthFactor * astMul;
  wd.asteroidAcc += dt * astRate;
  while (wd.asteroidAcc >= 1 && state.asteroids.length < 34) {
    wd.asteroidAcc -= 1;
    const r = 15 + rng() * (22 + Math.min(10, w * 1.4));
    const x = r + rng() * (state.worldW - 2 * r);
    const kRoll = rng();
    const kind = ev === 'convoy'
      ? (kRoll < 0.52 ? 'ore' : kRoll < 0.65 ? 'volatile' : 'rock')
      : ev === 'meteorstorm'
        ? (kRoll < 0.34 ? 'volatile' : kRoll < 0.48 ? 'ore' : 'rock')
        : (kRoll < 0.17 ? 'ore' : (kRoll < 0.29 && w >= 1) ? 'volatile' : 'rock');
    const speedBoost = ev === 'meteorstorm' ? 1.32 : 1.0;
    const vy = (108 + w * 16) * (0.8 + rng() * 0.48) * speedBoost;
    const vx = ev === 'meteorstorm'
      ? (rng() < 0.5 ? -1 : 1) * (58 + w * 7)
      : (rng() - 0.5) * (24 + w * 5);
    state.asteroids.push(createAsteroid(rng, x, -r - 12, r, vy, kind, vx));
  }

  if (wd.waveTimer > 2.2) {
    const enemyRate = (0.3 + w * 0.11) * Math.min(1.45, widthFactor) * (ev === 'elitesquad' ? 1.25 : ev === 'meteorstorm' ? 0.65 : 1.0);
    wd.enemyAcc += dt * enemyRate;
    if (wd.enemyAcc >= 1 && state.enemies.length < 8 + w) {
      wd.enemyAcc -= 1;
      const roll = rng();
      const pad = 44;
      const x = pad + rng() * (state.worldW - pad * 2);
      if (ev === 'ionstorm') {
        pushEnemy(roll < 0.5 ? createInterceptor(rng, x, -38, w) : createMine(rng, x, -28, w), w);
      } else if (ev === 'elitesquad') {
        pushEnemy(roll < 0.55 ? createDrone(rng, x, -32, w) : createInterceptor(rng, x, -38, w), w, true);
      } else if (roll < 0.36) pushEnemy(createDrone(rng, x, -32, w), w);
      else if (roll < 0.63) pushEnemy(createMine(rng, x, -28, w), w);
      else if (roll < 0.84 && w >= 2) pushEnemy(createInterceptor(rng, x, -38, w), w);
      else pushEnemy(createGunship(rng, x, -48, w), w);
    }
  }

  wd.eventTimer -= dt;
  if (wd.eventTimer <= 0 && state.bossWarning <= 0) {
    wd.eventTimer = Math.max(4.8, 8.6 - w * 0.35);
    if (ev === 'convoy') {
      const dir = rng() < 0.5 ? 1 : -1;
      const startX = dir > 0 ? 75 : state.worldW - 75;
      for (let i = 0; i < 4; i++) {
        state.asteroids.push(createAsteroid(rng, startX + dir * i * 28, -32 - i * 38, 22, 130 + w * 10, 'ore', dir * 24));
      }
      if (state.pickups.length < 16) state.pickups.push(createPickup(state.worldW / 2, -26, rng() < 0.5 ? 'overcharge' : 'weapon'));
      return;
    }
    if (ev === 'ionstorm' && state.pickups.length < 16) {
      state.pickups.push(createPickup(60 + rng() * (state.worldW - 120), -26, rng() < 0.55 ? 'emp' : 'overcharge'));
    }
    if (ev === 'elitesquad') {
      const cx = state.worldW / 2;
      for (let i = -2; i <= 2; i++) {
        const d = createDrone(rng, cx + i * 54, -36 - Math.abs(i) * 28, w);
        d.targetY = 115 + Math.abs(i) * 26;
        pushEnemy(d, w, true);
      }
      if (state.pickups.length < 16) state.pickups.push(createPickup(cx, -40, 'missile'));
      return;
    }
    const fRoll = rng();
    if (fRoll < 0.35) {
      const cx = 110 + rng() * Math.max(60, state.worldW - 220);
      const count = Math.min(5, 3 + Math.floor(w / 2));
      for (let i = 0; i < count; i++) {
        const offset = i - Math.floor(count / 2);
        const d = createDrone(rng, cx + offset * 48, -32 - Math.abs(offset) * 34, w);
        d.targetY = 120 + Math.abs(offset) * 28;
        pushEnemy(d, w);
      }
    } else if (fRoll < 0.62) {
      const cx = 90 + rng() * Math.max(80, state.worldW - 180);
      for (let i = 0; i < 3; i++) {
        const x = Math.max(30, Math.min(state.worldW - 30, cx + (i - 1) * 58));
        state.asteroids.push(createAsteroid(rng, x, -36 - i * 24, 24 + rng() * 10, 125 + w * 14, i === 1 ? 'volatile' : 'ore', (i - 1) * 18));
      }
    } else if (fRoll < 0.82 && w >= 3) {
      for (const side of [-1, 1]) pushEnemy(createInterceptor(rng, state.worldW / 2 + side * (state.worldW * 0.32), -36, w), w);
    } else {
      const gap = 1 + Math.floor(rng() * 4);
      const cols = Math.max(5, Math.floor(state.worldW / 95));
      for (let i = 0; i < cols; i++) {
        if (i === gap || i === gap + 1) continue;
        pushEnemy(createMine(rng, ((i + 0.5) / cols) * state.worldW, -26 - (i % 2) * 18, w), w);
      }
    }
  }
}
