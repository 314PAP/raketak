import { SECTORS } from './constants.js';
import { createAsteroid, createDrone, createMine, createGunship, createInterceptor } from './entities.js';
import { createBoss } from './bosses.js';

export const WAVE_DURATION = 26; // seconds before boss arrives each wave

export function createWaveDirector() {
  return {
    timer: 0,
    waveTimer: 0,
    asteroidAcc: 0,
    enemyAcc: 0,
    eventTimer: 6,
    bossSpawnedForWave: 0,
    bossTier: 0,
  };
}

export function resetWaveDirector(wd) {
  wd.timer = 0;
  wd.waveTimer = 0;
  wd.asteroidAcc = 0;
  wd.enemyAcc = 0;
  wd.eventTimer = 5.5;
  wd.bossSpawnedForWave = 0;
  wd.bossTier = 0;
}

export function sectorIndexForWave(wave) {
  return Math.floor((wave - 1) % SECTORS.length);
}

export function updateWaveDirector(wd, dt, state, rng, fx, emit, addBanner) {
  wd.timer += dt;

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
    return;
  }

  wd.waveTimer += dt;
  state.waveProgress = Math.min(1, wd.waveTimer / WAVE_DURATION);
  const w = state.wave;
  const widthFactor = Math.max(1, state.worldW / 540);

  // Trigger boss warning near end of wave
  if (wd.waveTimer >= WAVE_DURATION - 3.2 && wd.bossSpawnedForWave < w && state.bossWarning <= 0) {
    state.bossWarning = 3.2;
    addBanner('POZOR: BOSS SE BLÍŽÍ!', '#ff6070', 3.0);
    emit('warning');
  }

  if (state.bossWarning > 0) {
    state.bossWarning -= dt;
    if (state.bossWarning <= 0) {
      wd.bossSpawnedForWave = w;
      state.boss = createBoss(wd.bossTier, state.worldW);
      wd.bossTier++;
      return;
    }
  }

  // Regular asteroids (including ore & volatile plasma cores)
  const astRate = (0.95 + w * 0.24) * widthFactor;
  wd.asteroidAcc += dt * astRate;
  while (wd.asteroidAcc >= 1) {
    wd.asteroidAcc -= 1;
    const r = 15 + rng() * (22 + Math.min(10, w * 1.5));
    const x = r + rng() * (state.worldW - 2 * r);
    const kRoll = rng();
    const kind = kRoll < 0.17 ? 'ore' : (kRoll < 0.28 && w >= 1) ? 'volatile' : 'rock';
    const vy = (108 + w * 18) * (0.8 + rng() * 0.48);
    const vx = (rng() - 0.5) * (24 + w * 6);
    state.asteroids.push(createAsteroid(rng, x, -r - 12, r, vy, kind, vx));
  }

  // Enemy ships (drones, mines, interceptors, gunships)
  if (wd.waveTimer > 2.5) {
    const enemyRate = (0.28 + w * 0.11) * Math.min(1.45, widthFactor);
    wd.enemyAcc += dt * enemyRate;
    if (wd.enemyAcc >= 1 && state.enemies.length < 8 + w) {
      wd.enemyAcc -= 1;
      const roll = rng();
      const pad = 44;
      const x = pad + rng() * (state.worldW - pad * 2);
      if (roll < 0.38) {
        state.enemies.push(createDrone(rng, x, -32, w));
      } else if (roll < 0.65) {
        state.enemies.push(createMine(rng, x, -28, w));
      } else if (roll < 0.84 && w >= 2) {
        state.enemies.push(createInterceptor(rng, x, -38, w));
      } else {
        state.enemies.push(createGunship(rng, x, -48, w));
      }
    }
  }

  // Mini formations every ~7s for memorable arcade pacing
  wd.eventTimer -= dt;
  if (wd.eventTimer <= 0 && state.bossWarning <= 0) {
    wd.eventTimer = Math.max(5.5, 9.2 - w * 0.4);
    const fRoll = rng();
    if (fRoll < 0.42) {
      const cx = 110 + rng() * Math.max(60, state.worldW - 220);
      const count = Math.min(5, 3 + Math.floor(w / 2));
      for (let i = 0; i < count; i++) {
        const offset = i - Math.floor(count / 2);
        const d = createDrone(rng, cx + offset * 48, -32 - Math.abs(offset) * 34, w);
        d.targetY = 120 + Math.abs(offset) * 28;
        state.enemies.push(d);
      }
    } else if (fRoll < 0.75) {
      const cx = 90 + rng() * Math.max(80, state.worldW - 180);
      for (let i = 0; i < 3; i++) {
        const x = Math.max(30, Math.min(state.worldW - 30, cx + (i - 1) * 58));
        const kind = i === 1 ? 'volatile' : 'ore';
        state.asteroids.push(createAsteroid(rng, x, -36 - i * 24, 24 + rng() * 10, 125 + w * 14, kind, (i - 1) * 18));
      }
    } else {
      const gap = 1 + Math.floor(rng() * 4);
      const cols = Math.max(5, Math.floor(state.worldW / 95));
      for (let i = 0; i < cols; i++) {
        if (i === gap || i === gap + 1) continue;
        const x = ((i + 0.5) / cols) * state.worldW;
        state.enemies.push(createMine(rng, x, -26 - (i % 2) * 18, w));
      }
    }
  }
}
