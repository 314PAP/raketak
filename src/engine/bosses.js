import { BOSS_ARCHETYPES, clamp } from './constants.js';
import { createEnemyBullet, createMine, createDrone, createPickup } from './entities.js';
import { spawnExplosion, addShake, addFlash, addRing, addText, spawnSmoke } from './particles.js';

export function createBoss(tier, worldW) {
  const arch = BOSS_ARCHETYPES[tier % BOSS_ARCHETYPES.length];
  const cycle = Math.floor(tier / BOSS_ARCHETYPES.length);
  const maxHp = Math.round(arch.baseHp * (1 + cycle * 0.7 + tier * 0.14));
  const wide = arch.id === 'valkyra' || arch.id === 'cryo' || arch.id === 'hydra';
  return {
    id: `boss_${tier}`,
    archId: arch.id,
    name: cycle > 0 ? `${arch.name} ${'I'.repeat(cycle + 1)}` : arch.name,
    color: arch.color,
    accent: arch.accent,
    tier,
    x: worldW / 2,
    y: -130,
    targetY: 174,
    r: arch.id === 'omega' || arch.id === 'singularity' ? 68 : arch.id === 'void' || arch.id === 'solar' || arch.id === 'hydra' ? 62 : 56,
    w: wide ? 176 : 154,
    h: 98,
    hp: maxHp,
    maxHp,
    phase: 1,
    entering: true,
    dying: false,
    deathTimer: 0,
    burstTimer: 0,
    age: 0,
    attackTimer: 1.4,
    specialTimer: 5.2,
    patternIdx: 0,
    rot: 0,
    flash: 0,
    shieldTimer: 0,
    chargeGlow: 0,
    beam: null,
    score: 2600 + tier * 1150,
  };
}

function fireFan(state, x, y, count, spread, speed, color, r = 6) {
  const base = Math.PI / 2;
  for (let i = 0; i < count && state.enemyBullets.length < 220; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) - 0.5;
    const a = base + t * spread;
    state.enemyBullets.push(createEnemyBullet(x, y, Math.cos(a) * speed, Math.sin(a) * speed, r, color, 'orb'));
  }
}

function fireAimed(state, x, y, count, spread, speed, color, r = 6) {
  const base = Math.atan2(state.ship.y - y, state.ship.x - x);
  for (let i = 0; i < count && state.enemyBullets.length < 220; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) - 0.5;
    const a = base + t * spread;
    state.enemyBullets.push(createEnemyBullet(x, y, Math.cos(a) * speed, Math.sin(a) * speed, r, color, 'needle'));
  }
}

function fireRing(state, x, y, count, speed, offsetAngle, color, r = 5.5) {
  for (let i = 0; i < count && state.enemyBullets.length < 220; i++) {
    const a = offsetAngle + (i / count) * Math.PI * 2;
    state.enemyBullets.push(createEnemyBullet(x, y, Math.cos(a) * speed, Math.sin(a) * speed, r, color, 'orb'));
  }
}

export function damageBoss(boss, dmg, state, fx, emit, onBossDefeated) {
  if (!boss || boss.dying) return false;
  boss.hp = Math.max(0, boss.hp - dmg);
  boss.flash = 0.045;
  const ratio = boss.hp / boss.maxHp;
  const newPhase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
  if (newPhase > boss.phase) {
    boss.phase = newPhase;
    boss.attackTimer = 1.05;
    boss.shieldTimer = 1.45;
    addRing(fx, boss.x, boss.y, 18, 185, 0.55, boss.accent, 6);
    addRing(fx, boss.x, boss.y, 32, 240, 0.7, '#ffffff', 3);
    addFlash(fx, boss.accent, 0.24, state.reducedMotion);
    addShake(fx, 12, state.reducedMotion);
    addText(fx, boss.x, boss.y - 46, `FÁZE ${newPhase}!`, boss.accent, 22, 1.2);
    if (state.pickups.length < 16) {
      state.pickups.push(createPickup(boss.x + (newPhase === 2 ? -30 : 30), boss.y + 30, newPhase === 2 ? 'missile' : 'shield'));
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const b = state.enemyBullets[i];
      if (Math.hypot(b.x - boss.x, b.y - boss.y) < 190) state.enemyBullets.splice(i, 1);
    }
    emit('warning');
  }
  if (boss.hp <= 0) {
    boss.dying = true;
    boss.deathTimer = 1.65;
    boss.burstTimer = 0;
    boss.beam = null;
    fx.slowMo = 1.1;
    addShake(fx, 22, state.reducedMotion);
    addFlash(fx, boss.accent, 0.5, state.reducedMotion);
    addText(fx, boss.x, boss.y - 30, 'BOSS ZNIČEN!', '#ffe57a', 26, 1.6);
    emit('bossBoom');
    state.enemyBullets.length = 0;
    if (onBossDefeated) onBossDefeated(boss);
    return true;
  }
  return false;
}

export function updateBoss(boss, dt, state, fx, rng, emit, onRemoved) {
  if (!boss) return false;
  boss.age += dt;
  boss.rot += dt * (0.48 + boss.phase * 0.25);
  if (boss.flash > 0) boss.flash = Math.max(0, boss.flash - dt);
  if (boss.shieldTimer > 0) boss.shieldTimer = Math.max(0, boss.shieldTimer - dt);
  boss.chargeGlow = boss.attackTimer <= 0.42
    ? clamp((0.42 - boss.attackTimer) / 0.42, 0, 1)
    : Math.max(0, (boss.chargeGlow || 0) - dt * 4);

  if (boss.dying) {
    boss.deathTimer -= dt;
    boss.burstTimer -= dt;
    if (boss.burstTimer <= 0) {
      boss.burstTimer = 0.13;
      const ex = boss.x + (rng() - 0.5) * boss.w * 0.92;
      const ey = boss.y + (rng() - 0.5) * boss.h * 0.92;
      spawnExplosion(fx, rng, ex, ey, 1.0 + rng() * 0.75, boss.color);
      addRing(fx, ex, ey, 6, 95, 0.35, boss.accent, 3);
      addShake(fx, 9, state.reducedMotion);
    }
    if (boss.deathTimer <= 0) {
      spawnExplosion(fx, rng, boss.x, boss.y, 2.4, boss.accent, '#3c3040');
      addRing(fx, boss.x, boss.y, 20, 310, 0.72, '#ffffff', 8);
      addFlash(fx, '#fff4cc', 0.55, state.reducedMotion);
      onRemoved(boss.x, boss.y, boss);
      return true;
    }
    return false;
  }

  if (boss.entering) {
    boss.y += (boss.targetY - boss.y) * Math.min(1, dt * 2.4);
    if (Math.abs(boss.y - boss.targetY) < 4) { boss.y = boss.targetY; boss.entering = false; }
    return false;
  }

  const pad = Math.max(96, boss.w * 0.56);
  const amp = Math.max(40, state.worldW / 2 - pad);
  const freq = boss.archId === 'valkyra' ? 0.96 : boss.archId === 'cryo' ? 0.82 : 0.6;
  const speedMul = 1 + (boss.phase - 1) * 0.28;
  const tx = state.worldW / 2 + Math.sin(boss.age * freq * speedMul) * amp;
  const ty = boss.targetY + Math.sin(boss.age * 1.4) * (boss.archId === 'valkyra' ? 14 : 10);
  boss.x += (tx - boss.x) * Math.min(1, dt * 3.8);
  boss.y += (ty - boss.y) * Math.min(1, dt * 3.2);
  boss.x = clamp(boss.x, pad * 0.78, state.worldW - pad * 0.78);

  if (boss.hp / boss.maxHp < 0.5 && rng() < dt * 8) {
    spawnSmoke(fx, rng, boss.x + (rng() - 0.5) * boss.w * 0.6, boss.y + (rng() - 0.5) * 32, 1, 35, 11, '#584f52');
  }

  if (boss.beam) {
    boss.beam.timer -= dt;
    if (boss.beam.state === 'charge') {
      boss.beam.x = boss.x;
      if (boss.beam.timer <= 0) {
        boss.beam.state = 'fire';
        boss.beam.timer = 0.95 + boss.phase * 0.22;
        boss.beam.vx = boss.phase >= 2 ? (boss.patternIdx % 2 === 0 ? 1 : -1) * (58 + boss.phase * 18) : 0;
        addShake(fx, 11, state.reducedMotion);
        emit('explode', { size: 1.45 });
      }
    } else if (boss.beam.state === 'fire') {
      if (boss.beam.vx) {
        boss.beam.x += boss.beam.vx * dt;
        if (boss.beam.x < 48 || boss.beam.x > state.worldW - 48) {
          boss.beam.vx *= -1;
          boss.beam.x = clamp(boss.beam.x, 48, state.worldW - 48);
        }
      } else {
        boss.beam.x = boss.x;
      }
      if (boss.beam.timer <= 0) boss.beam = null;
    }
  }

  boss.attackTimer -= dt;
  if (boss.attackTimer <= 0) {
    boss.patternIdx++;
    const p = boss.phase;
    const id = boss.archId;
    if (id === 'crusher') {
      if (boss.patternIdx % 2 === 0) {
        fireFan(state, boss.x - 42, boss.y + 30, 3 + p, 0.9, 210 + p * 22, '#ff9842', 6);
        fireFan(state, boss.x + 42, boss.y + 30, 3 + p, 0.9, 210 + p * 22, '#ff9842', 6);
      } else {
        fireAimed(state, boss.x, boss.y + 36, 3 + (p >= 3 ? 2 : 0), 0.42, 265 + p * 24, '#ffd36b', 6.5);
      }
      boss.attackTimer = Math.max(0.8, 1.85 - p * 0.3);
    } else if (id === 'valkyra') {
      if (boss.patternIdx % 3 === 0) {
        fireAimed(state, boss.x - 58, boss.y + 24, 2 + p, 0.55, 290, '#ff4e6a', 5.5);
        fireAimed(state, boss.x + 58, boss.y + 24, 2 + p, 0.55, 290, '#ff4e6a', 5.5);
      } else if (boss.patternIdx % 3 === 1) {
        fireFan(state, boss.x, boss.y + 30, 5 + p * 2, 1.5, 235 + p * 18, '#ff7b96', 6);
      } else {
        fireRing(state, boss.x, boss.y + 10, 10 + p * 2, 185, boss.rot, '#ffb2c0', 5.5);
      }
      boss.attackTimer = Math.max(0.68, 1.45 - p * 0.22);
    } else if (id === 'solar') {
      if (boss.patternIdx % 2 === 0) {
        fireRing(state, boss.x, boss.y, 14 + p * 2, 185 + p * 14, boss.rot * 1.1, '#ffb830', 6);
      } else {
        fireFan(state, boss.x - 48, boss.y + 22, 4 + p, 1.1, 240, '#ffe07a', 5.5);
        fireFan(state, boss.x + 48, boss.y + 22, 4 + p, 1.1, 240, '#ffe07a', 5.5);
      }
      boss.attackTimer = Math.max(0.65, 1.42 - p * 0.22);
    } else if (id === 'cryo') {
      if (boss.patternIdx % 3 === 0) {
        fireAimed(state, boss.x, boss.y + 34, 4 + p, 0.65, 295 + p * 16, '#82f2ff', 5.8);
      } else {
        fireRing(state, boss.x - 52, boss.y + 14, 8 + p, 195, boss.rot, '#58c8ff', 5);
        fireRing(state, boss.x + 52, boss.y + 14, 8 + p, 195, -boss.rot, '#e0f8ff', 5);
      }
      boss.attackTimer = Math.max(0.64, 1.38 - p * 0.22);
    } else if (id === 'omega') {
      fireRing(state, boss.x, boss.y, 14 + p * 4, 180 + p * 16, boss.rot * 1.5, '#ff4e88', 5.8);
      fireRing(state, boss.x, boss.y, 10 + p * 2, 225, -boss.rot * 1.2, '#ffe07a', 5);
      if (boss.patternIdx % 2 === 0) fireAimed(state, boss.x, boss.y + 26, 3 + p, 0.5, 310, '#62f5e6', 6);
      boss.attackTimer = Math.max(0.58, 1.22 - p * 0.2);
    } else if (id === 'hydra') {
      if (boss.patternIdx % 2 === 0) {
        fireFan(state, boss.x - 56, boss.y + 26, 3 + p, 0.85, 235 + p * 16, '#4ef09c', 5.6);
        fireFan(state, boss.x + 56, boss.y + 26, 3 + p, 0.85, 235 + p * 16, '#4ef09c', 5.6);
      } else {
        fireAimed(state, boss.x, boss.y + 32, 4 + p, 0.55, 295 + p * 18, '#a8ffda', 6);
      }
      boss.attackTimer = Math.max(0.56, 1.28 - p * 0.2);
    } else if (id === 'singularity') {
      fireRing(state, boss.x, boss.y, 16 + p * 4, 190 + p * 14, boss.rot * 1.8, '#ffce48', 5.8);
      fireRing(state, boss.x, boss.y, 12 + p * 2, 230, -boss.rot * 1.4, '#c478ff', 5.2);
      if (boss.patternIdx % 2 === 1) fireAimed(state, boss.x, boss.y + 28, 3 + p, 0.45, 325, '#ffffff', 6.2);
      boss.attackTimer = Math.max(0.54, 1.16 - p * 0.18);
    } else {
      if (boss.patternIdx % 2 === 0) {
        fireRing(state, boss.x, boss.y, 12 + p * 3, 175 + p * 18, boss.rot * 1.3, '#b88aff', 6);
      } else {
        fireRing(state, boss.x, boss.y, 10 + p * 2, 210, -boss.rot, '#62f5e6', 5);
        fireAimed(state, boss.x, boss.y + 22, 3, 0.38, 285, '#ff85d8', 6.5);
      }
      boss.attackTimer = Math.max(0.62, 1.35 - p * 0.22);
    }
  }

  boss.specialTimer -= dt;
  if (boss.specialTimer <= 0 && !boss.beam) {
    if (boss.archId === 'crusher' || boss.archId === 'void' || boss.archId === 'solar' || boss.archId === 'omega' || boss.archId === 'hydra' || boss.archId === 'singularity') {
      boss.beam = { state: 'charge', timer: 0.95, x: boss.x, width: 34 + boss.phase * 8 };
      boss.specialTimer = Math.max(4.4, 7.0 - boss.phase * 0.7);
    } else {
      if (state.enemies.length < 10) {
        state.enemies.push(createMine(rng, boss.x - 56, boss.y + 36, state.wave));
        state.enemies.push(createMine(rng, boss.x + 56, boss.y + 36, state.wave));
      }
      if (boss.phase >= 2 && state.enemies.length < 8) {
        state.enemies.push(createDrone(rng, boss.x, boss.y + 30, state.wave));
      }
      boss.specialTimer = 5.0;
    }
  }
  return false;
}
