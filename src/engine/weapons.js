import { createBullet, createMissile } from './entities.js';
import { addShake, addFlash, addRing, addText, spawnExplosion, spawnTrail } from './particles.js';

export function firePrimary(state, emit) {
  if (state.bullets.length >= 160) return;
  const s = state.ship;
  const lv = s.weaponLevel;
  const type = s.weaponType || 'plasma';
  const over = s.overchargeTimer > 0;
  const dmgMul = (over ? 1.38 : 1) * (s.dmgMul || 1);

  if (type === 'laser') {
    const color = over ? '#fff27a' : '#4ef09c';
    const vy = over ? -1080 : -980;
    const pierce = 1 + Math.floor(lv / 2);
    const ex = { pierce, life: 1.4 };
    if (lv <= 2) {
      state.bullets.push(createBullet(s.x, s.y - 26, 0, vy, 15 * dmgMul, 4.2, color, 'laser', ex));
      if (lv === 2) {
        state.bullets.push(createBullet(s.x - 14, s.y - 16, -24, vy, 10 * dmgMul, 3.2, color, 'laser', ex));
        state.bullets.push(createBullet(s.x + 14, s.y - 16, 24, vy, 10 * dmgMul, 3.2, color, 'laser', ex));
      }
    } else if (lv <= 4) {
      state.bullets.push(createBullet(s.x - 10, s.y - 26, 0, vy, 15 * dmgMul, 4.4, color, 'laser', ex));
      state.bullets.push(createBullet(s.x + 10, s.y - 26, 0, vy, 15 * dmgMul, 4.4, color, 'laser', ex));
      if (lv === 4) {
        state.bullets.push(createBullet(s.x - 22, s.y - 12, -90, vy * 0.96, 12 * dmgMul, 3.6, '#b8ffda', 'laser', ex));
        state.bullets.push(createBullet(s.x + 22, s.y - 12, 90, vy * 0.96, 12 * dmgMul, 3.6, '#b8ffda', 'laser', ex));
      }
    } else {
      state.bullets.push(createBullet(s.x, s.y - 30, 0, vy * 1.08, 22 * dmgMul, 5.4, '#e6fff2', 'laser', { pierce: 4, life: 1.4 }));
      state.bullets.push(createBullet(s.x - 14, s.y - 22, -45, vy, 15 * dmgMul, 4.2, color, 'laser', ex));
      state.bullets.push(createBullet(s.x + 14, s.y - 22, 45, vy, 15 * dmgMul, 4.2, color, 'laser', ex));
      state.bullets.push(createBullet(s.x - 26, s.y - 10, -140, vy * 0.95, 12 * dmgMul, 3.4, '#b8ffda', 'laser', ex));
      state.bullets.push(createBullet(s.x + 26, s.y - 10, 140, vy * 0.95, 12 * dmgMul, 3.4, '#b8ffda', 'laser', ex));
    }
  } else if (type === 'flak') {
    const color = over ? '#fff27a' : '#ffb340';
    const count = 2 + lv + (over ? 1 : 0);
    const spread = 0.34 + lv * 0.08;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) - 0.5;
      const a = -Math.PI / 2 + t * spread;
      const sp = 640 + (i % 2) * 55;
      state.bullets.push(createBullet(s.x + t * 18, s.y - 18, Math.cos(a) * sp, Math.sin(a) * sp, (9 + lv * 1.4) * dmgMul, 4.6, color, 'flak', { life: 0.95 }));
    }
  } else if (type === 'ion') {
    const color = over ? '#fff27a' : '#c48eff';
    const chain = 1 + Math.floor(lv / 2);
    const vy = over ? -660 : -590;
    const ex = { chain, life: 2.2 };
    state.bullets.push(createBullet(s.x, s.y - 24, 0, vy, (14 + lv * 2.5) * dmgMul, 6.2, color, 'ion', ex));
    if (lv >= 3) {
      state.bullets.push(createBullet(s.x - 16, s.y - 14, -110, vy * 0.95, (10 + lv * 1.6) * dmgMul, 5.2, '#88d8ff', 'ion', { chain: Math.max(1, chain - 1), life: 2.2 }));
      state.bullets.push(createBullet(s.x + 16, s.y - 14, 110, vy * 0.95, (10 + lv * 1.6) * dmgMul, 5.2, '#88d8ff', 'ion', { chain: Math.max(1, chain - 1), life: 2.2 }));
    }
    if (lv >= 5) {
      state.bullets.push(createBullet(s.x - 24, s.y - 8, -210, vy * 0.9, 13 * dmgMul, 4.8, '#88d8ff', 'ion', { chain: 2, life: 2.2 }));
      state.bullets.push(createBullet(s.x + 24, s.y - 8, 210, vy * 0.9, 13 * dmgMul, 4.8, '#88d8ff', 'ion', { chain: 2, life: 2.2 }));
    }
  } else {
    // Classic high-velocity Plasma
    const color = over ? '#fff27a' : s.accent;
    const vy = over ? -840 : -760;
    if (lv === 1) {
      state.bullets.push(createBullet(s.x, s.y - 22, 0, vy, 12 * dmgMul, 4.6, color));
    } else if (lv === 2) {
      state.bullets.push(createBullet(s.x - 10, s.y - 18, 0, vy, 11 * dmgMul, 4.6, color));
      state.bullets.push(createBullet(s.x + 10, s.y - 18, 0, vy, 11 * dmgMul, 4.6, color));
    } else if (lv === 3) {
      state.bullets.push(createBullet(s.x, s.y - 24, 0, vy, 14 * dmgMul, 5.4, color, 'heavy'));
      state.bullets.push(createBullet(s.x - 14, s.y - 14, -105, vy * 0.96, 10 * dmgMul, 4.1, color));
      state.bullets.push(createBullet(s.x + 14, s.y - 14, 105, vy * 0.96, 10 * dmgMul, 4.1, color));
    } else if (lv === 4) {
      state.bullets.push(createBullet(s.x - 9, s.y - 22, -22, vy, 13 * dmgMul, 5.2, color, 'heavy'));
      state.bullets.push(createBullet(s.x + 9, s.y - 22, 22, vy, 13 * dmgMul, 5.2, color, 'heavy'));
      state.bullets.push(createBullet(s.x - 20, s.y - 10, -145, vy * 0.93, 10 * dmgMul, 4.1, '#ffd46b'));
      state.bullets.push(createBullet(s.x + 20, s.y - 10, 145, vy * 0.93, 10 * dmgMul, 4.1, '#ffd46b'));
    } else {
      state.bullets.push(createBullet(s.x, s.y - 26, 0, vy * 1.05, 16 * dmgMul, 6.2, '#ffffff', 'heavy'));
      state.bullets.push(createBullet(s.x - 12, s.y - 20, -45, vy, 13 * dmgMul, 5, color, 'heavy'));
      state.bullets.push(createBullet(s.x + 12, s.y - 20, 45, vy, 13 * dmgMul, 5, color, 'heavy'));
      state.bullets.push(createBullet(s.x - 24, s.y - 8, -190, vy * 0.92, 11 * dmgMul, 4.1, '#ffd46b'));
      state.bullets.push(createBullet(s.x + 24, s.y - 8, 190, vy * 0.92, 11 * dmgMul, 4.1, '#ffd46b'));
    }
  }

  // Orbiting wing pods fire when unlocked by upgrade OR weapon level 4+
  const podCount = Math.max(s.podLevel || 0, lv >= 4 ? 1 : 0);
  if (podCount > 0) {
    const podOffset = 38 + Math.sin(state.time * 4.5) * 4;
    const podY = s.y + 4 + Math.cos(state.time * 4.5) * 4;
    const podDmg = (7 + podCount * 3.5) * dmgMul;
    state.bullets.push(createBullet(s.x - podOffset, podY - 8, -22, -790, podDmg, 3.6, '#88f5ff'));
    state.bullets.push(createBullet(s.x + podOffset, podY - 8, 22, -790, podDmg, 3.6, '#88f5ff'));
  }

  s.muzzleFlash = 0.08;
  emit('laser', { level: lv, overcharge: over, weaponType: type });
}

export function launchMissileSalvo(state, fx, emit) {
  const s = state.ship;
  if (s.missiles <= 0 || s.missileCooldown > 0) return false;
  s.missiles--;
  s.missileCooldown = 0.38 * (s.missileCdMul || 1);
  const count = (s.weaponLevel >= 4 ? 3 : 2) + (s.missileSalvoBonus || 0);
  const dmg = (96 + s.weaponLevel * 14) * (s.missileDmgMul || 1);
  for (let i = 0; i < count; i++) {
    const side = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2;
    state.missiles.push(createMissile(s.x + side * 18, s.y - 10, side * 150, -265 - Math.abs(side) * 15, dmg));
  }
  addShake(fx, 4.5, state.reducedMotion);
  emit('missile');
  return true;
}

export function triggerEmpNova(state, fx, rng, emit, damageTarget) {
  const s = state.ship;
  if (s.emp <= 0 || s.empCooldown > 0) return false;
  s.emp--;
  s.empCooldown = Math.max(0.65, 1.2 - (s.empRank || 0) * 0.16);
  s.invuln = Math.max(s.invuln, 1.35);
  fx.slowMo = 0.45;
  addShake(fx, 16, state.reducedMotion);
  addFlash(fx, '#b488ff', 0.42, state.reducedMotion);
  addRing(fx, s.x, s.y, 16, Math.max(state.worldW, state.worldH) * 0.85, 0.72, '#c89eff', 10);
  addRing(fx, s.x, s.y, 8, Math.max(state.worldW, state.worldH) * 0.6, 0.55, '#ffffff', 4);
  addText(fx, s.x, s.y - 42, 'EMP NOVA!', '#e0c6ff', 24, 1.15);
  emit('emp');
  state.enemyBullets.length = 0;
  const aHits = state.asteroids.filter((a) => a.y > -40 && a.y < state.worldH + 40).map((a) => ({ id: a.id, x: a.x, y: a.y }));
  const eHits = state.enemies.filter((e) => e.y > -40 && e.y < state.worldH + 40).map((e) => ({ id: e.id, x: e.x, y: e.y }));
  for (const h of aHits) {
    const k = state.asteroids.findIndex((a) => a.id === h.id);
    if (k >= 0) damageTarget('asteroid', k, 190, h.x, h.y);
  }
  for (const h of eHits) {
    const k = state.enemies.findIndex((e) => e.id === h.id);
    if (k >= 0) damageTarget('enemy', k, 220, h.x, h.y);
  }
  if (state.boss && !state.boss.dying) damageTarget('boss', 0, 240, state.boss.x, state.boss.y);
  return true;
}

export function findHomingTarget(state, x, y) {
  let best = null;
  let bestScore = Infinity;
  if (state.boss && !state.boss.dying && !state.boss.entering) {
    best = state.boss;
    bestScore = Math.hypot(state.boss.x - x, state.boss.y - y) * 0.62;
  }
  for (const e of state.enemies) {
    if (e.y < -10 || e.y > state.worldH) continue;
    const d = Math.hypot(e.x - x, e.y - y) * 0.78;
    if (d < bestScore) { bestScore = d; best = e; }
  }
  for (const a of state.asteroids) {
    if (a.y < -10 || a.y > state.worldH) continue;
    const d = Math.hypot(a.x - x, a.y - y) * (a.kind === 'ore' ? 0.94 : 1.15);
    if (d < bestScore) { bestScore = d; best = a; }
  }
  return best;
}

export function updateMissiles(state, dt, fx, rng, emit, damageTarget) {
  for (let i = state.missiles.length - 1; i >= 0; i--) {
    const m = state.missiles[i];
    m.life -= dt;
    if (m.life <= 0 || m.y < -80 || m.y > state.worldH + 80 || m.x < -80 || m.x > state.worldW + 80) {
      state.missiles.splice(i, 1); continue;
    }
    const target = findHomingTarget(state, m.x, m.y);
    let angle = Math.atan2(m.vy, m.vx);
    if (target) {
      const desired = Math.atan2(target.y - m.y, target.x - m.x);
      let diff = desired - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const step = m.turnRate * dt;
      angle += Math.max(-step, Math.min(step, diff));
    }
    m.vx = Math.cos(angle) * m.speed;
    m.vy = Math.sin(angle) * m.speed;
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (!m.history) m.history = [];
    m.history.push({ x: m.x, y: m.y });
    if (m.history.length > 10) m.history.shift();

    m.trailTimer -= dt;
    if (m.trailTimer <= 0) {
      m.trailTimer = 0.02;
      spawnTrail(fx, m.x - Math.cos(angle) * 9, m.y - Math.sin(angle) * 9, '#ffae52', 5.2, 0.28);
    }

    let hit = false;
    if (state.boss && !state.boss.dying && Math.hypot(state.boss.x - m.x, state.boss.y - m.y) < state.boss.r + 12) hit = true;
    if (!hit) hit = state.enemies.some((e) => Math.hypot(e.x - m.x, e.y - m.y) < e.r + 12);
    if (!hit) hit = state.asteroids.some((a) => Math.hypot(a.x - m.x, a.y - m.y) < a.r + 10);

    if (hit) {
      const splashR = 96;
      spawnExplosion(fx, rng, m.x, m.y, 1.2, '#ff8d3b', '#6d5852');
      addShake(fx, 6, state.reducedMotion);
      emit('explode', { size: 1.1 });
      if (state.boss && !state.boss.dying && Math.hypot(state.boss.x - m.x, state.boss.y - m.y) <= splashR + state.boss.r) {
        damageTarget('boss', 0, m.dmg, m.x, m.y);
      }
      const eHits = state.enemies.filter((e) => Math.hypot(e.x - m.x, e.y - m.y) <= splashR + e.r).map((e) => ({ id: e.id, x: e.x, y: e.y }));
      const aHits = state.asteroids.filter((a) => Math.hypot(a.x - m.x, a.y - m.y) <= splashR + a.r).map((a) => ({ id: a.id, x: a.x, y: a.y }));
      for (const h of eHits) {
        const k = state.enemies.findIndex((e) => e.id === h.id);
        if (k >= 0) damageTarget('enemy', k, m.dmg, h.x, h.y);
      }
      for (const h of aHits) {
        const k = state.asteroids.findIndex((a) => a.id === h.id);
        if (k >= 0) damageTarget('asteroid', k, m.dmg, h.x, h.y);
      }
      state.missiles.splice(i, 1);
    }
  }
}

export function computeAttractInput(state) {
  const s = state.ship;
  let dangerX = 0; let dangerWeight = 0;
  for (const a of state.asteroids) {
    if (a.y < s.y + 30 && a.y > s.y - 260) {
      const dx = s.x - a.x;
      if (Math.abs(dx) < a.r + 58) {
        const w = 1 - Math.abs(s.y - a.y) / 260;
        dangerX += (dx >= 0 ? 1 : -1) * w;
        dangerWeight += w;
      }
    }
  }
  let targetX = state.worldW / 2 + Math.sin(state.time * 0.7) * (state.worldW * 0.25);
  if (dangerWeight > 0.05) targetX = s.x + Math.sign(dangerX) * 140;
  targetX = Math.max(48, Math.min(state.worldW - 48, targetX));
  return { dx: 0, dy: 0, targetX, targetY: state.worldH - 108, fire: true, missile: false, emp: false };
}
