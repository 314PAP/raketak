export const WORLD = { w: 360, h: 640 };
export const DT = 1 / 60;
export const START_SPEED = 120;
export const MAX_SPEED = 360;
export const START_SPAWN_RATE = 1;
export const MAX_SPAWN_RATE = 3;
export const RAMP_SECONDS = 90; // time to reach the cap
export const SHIP_SPEED = 300;
export const HIT_FACTOR = 0.85;
const SHIP_R = 14;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function speedAt(t) {
  return Math.min(MAX_SPEED, START_SPEED + ((MAX_SPEED - START_SPEED) / RAMP_SECONDS) * t);
}
export function spawnRateAt(t) {
  return Math.min(MAX_SPAWN_RATE, START_SPAWN_RATE + ((MAX_SPAWN_RATE - START_SPAWN_RATE) / RAMP_SECONDS) * t);
}

export function createGame({ seed = 1, storage = null } = {}) {
  let rng, ticks, acc, spawnAcc, prevMode;
  const readBest = () => {
    try { return Number(storage && storage.getItem('best')) || 0; } catch { return 0; }
  };
  const state = {
    mode: 'playing', score: 0, time: 0, speed: START_SPEED, spawnRate: START_SPAWN_RATE,
    ship: { x: WORLD.w / 2, y: WORLD.h - 60, r: SHIP_R }, asteroids: [], best: readBest(),
  };

  function reset() {
    rng = mulberry32(seed);
    ticks = 0; acc = 0; spawnAcc = 0;
    state.mode = 'playing'; state.score = 0; state.time = 0;
    state.speed = START_SPEED; state.spawnRate = START_SPAWN_RATE;
    state.ship.x = WORLD.w / 2; state.asteroids.length = 0;
    state.best = readBest();
  }

  function spawn() {
    const r = 14 + rng() * 22;
    const x = r + rng() * (WORLD.w - 2 * r);
    const vyMul = 0.8 + rng() * 0.4;
    state.asteroids.push({ x, y: -r, r, vy: state.speed * vyMul, seed: Math.floor(rng() * 1e9), rot: rng() * Math.PI * 2 });
  }

  function tick(input) {
    ticks++;
    state.time = ticks / 60;
    state.score = Math.floor(state.time);
    state.speed = speedAt(state.time);
    state.spawnRate = spawnRateAt(state.time);
    const s = state.ship, step = SHIP_SPEED * DT;
    if (input && typeof input.targetX === 'number') {
      const d = input.targetX - s.x;
      s.x += Math.max(-step, Math.min(step, d));
    } else if (input && input.dir) {
      s.x += Math.sign(input.dir) * step;
    }
    s.x = Math.max(s.r, Math.min(WORLD.w - s.r, s.x));

    spawnAcc += state.spawnRate * DT;
    while (spawnAcc >= 1) { spawnAcc -= 1; spawn(); }

    for (const a of state.asteroids) {
      a.y += a.vy * DT;
      a.rot += DT;
    }
    state.asteroids = state.asteroids.filter((a) => a.y - a.r <= WORLD.h);

    for (const a of state.asteroids) {
      const dx = a.x - s.x, dy = a.y - s.y, rr = a.r * HIT_FACTOR + s.r;
      if (dx * dx + dy * dy < rr * rr) {
        state.mode = 'gameover';
        if (state.score > state.best) {
          state.best = state.score;
          try { storage && storage.setItem('best', String(state.best)); } catch { /* ignore */ }
        }
        return;
      }
    }
  }

  function update(dt, input) {
    if (state.mode !== 'playing') return state;
    acc += dt;
    while (acc >= DT - 1e-9 && state.mode === 'playing') {
      acc -= DT;
      tick(input);
    }
    return state;
  }

  const game = {
    state, update,
    restart() { reset(); },
    pause() { if (state.mode === 'playing') state.mode = 'paused'; },
    resume() { if (state.mode === 'paused') state.mode = 'playing'; },
  };
  reset();
  return game;
}
