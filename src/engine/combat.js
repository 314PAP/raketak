import { MAX_WEAPON_LEVEL, UPGRADE_POOL, clamp } from './constants.js';
import { addShake, addFlash, addRing, addBolt, addText, spawnSparks, spawnExplosion } from './particles.js';
import { createAsteroid, createGem, createPickup, choosePickupType, hitCircle } from './entities.js';
import { damageBoss } from './bosses.js';
import { sectorIndexForWave } from './waves.js';
import { recordRun, advanceChallenge, chargeOverdrive } from './progression.js';

export function createCombatHandlers({ state, fx, getRng, emit, awardScore, bumpCombo, persist, wd }) {
  let blastDepth = 0;
  function grantXp(amount) {
    if (state.mode !== 'playing' || state.pendingUpgrades) return;
    state.xp += Math.round(amount * (state.ship?.xpMul || 1));
    if (state.xp >= state.xpNext) {
      state.xp -= state.xpNext;
      state.playerLevel++;
      state.xpNext = Math.round(state.xpNext * 1.38 + 45);
      const pool = UPGRADE_POOL.slice();
      const rng = getRng();
      const picks = [];
      for (let i = 0; i < 3 && pool.length > 0; i++) {
        const idx = Math.floor(rng() * pool.length);
        picks.push(pool.splice(idx, 1)[0]);
      }
      state.pendingUpgrades = picks;
      state.mode = 'levelup';
      emit('levelUp');
    }
  }

  function applyUpgrade(id) {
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
  const vampirHeal = () => { if (state.ship && (state.ship.xpMul || 1) > 1 && state.kills % 20 === 0 && state.ship.shield < state.ship.maxShield) { state.ship.shield++; addText(fx, state.ship.x, state.ship.y - 34, '+1 ŠTÍT', '#a8ff78', 15, 0.8); } };

  function onBossDefeated(boss) {
    const rng = getRng();
    state.bossesKilled++;
    state.kills++;
    awardScore(boss.score, boss.x, boss.y - 10, '#ffe57a');
    bumpCombo();
    for (let i = 0; i < 18 && state.gems.length < 130; i++) state.gems.push(createGem(rng, boss.x, boss.y, 75));
    state.pickups.push(createPickup(boss.x - 42, boss.y, state.ship.weaponLevel < MAX_WEAPON_LEVEL ? 'weapon' : 'overcharge'));
    state.pickups.push(createPickup(boss.x + 42, boss.y, 'missile'));
    state.pickups.push(createPickup(boss.x, boss.y - 18, state.ship.hp < state.ship.maxHp ? 'repair' : 'shield'));
    if (state.ship.shield < state.ship.maxShield) state.ship.shield++;
    grantXp(95);
    state.wave++;
    state.waveProgress = 0;
    state.bestWave = Math.max(state.bestWave, state.wave);
    state.sectorIdx = sectorIndexForWave(state.wave);
    wd.waveTimer = 0;
    persist();
  }

  const hitById = (kind, arr, id, dmg, hx, hy) => {
    const k = arr.findIndex((o) => o.id === id);
    if (k >= 0) damageTarget(kind, k, dmg, hx, hy);
  };

  function detonateVolatile(ax, ay, radius = 115, blastDmg = 85) {
    if (blastDepth >= 3) return;
    blastDepth++;
    addRing(fx, ax, ay, 8, radius, 0.42, '#ff5c99', 6);
    const eHits = state.enemies.filter((e) => Math.hypot(e.x - ax, e.y - ay) <= radius + e.r).map((e) => ({ id: e.id, x: e.x, y: e.y }));
    const aHits = state.asteroids.filter((a) => Math.hypot(a.x - ax, a.y - ay) <= radius + a.r).map((a) => ({ id: a.id, x: a.x, y: a.y }));
    for (const h of eHits) hitById('enemy', state.enemies, h.id, blastDmg, h.x, h.y);
    for (const h of aHits) hitById('asteroid', state.asteroids, h.id, blastDmg, h.x, h.y);
    if (state.boss && !state.boss.dying && Math.hypot(state.boss.x - ax, state.boss.y - ay) <= radius + state.boss.r) {
      damageTarget('boss', 0, blastDmg, ax, ay);
    }
    blastDepth--;
  }

  function damageTarget(kind, idx, dmg, hx, hy, isCrit = false) {
    const rng = getRng();
    const finalDmg = isCrit ? dmg * 2 : dmg;
    if (isCrit && state.mode === 'playing') {
      state.crits = (state.crits || 0) + 1;
      addText(fx, hx, hy - 14, `KRIT ${Math.round(finalDmg)}!`, '#ff88b0', 14, 0.45);
      emit('crit');
      advanceChallenge(state, 'crits', 1, fx, rng, emit, awardScore, grantXp);
    }
    if (kind === 'boss' && state.boss) {
      damageBoss(state.boss, finalDmg, state, fx, emit, onBossDefeated);
      spawnSparks(fx, rng, hx, hy, isCrit ? 6 : 3, isCrit ? '#ff99bb' : state.boss.accent, 170, 2.2, 0.25);
      return;
    }
    if (kind === 'asteroid') {
      const a = state.asteroids[idx];
      if (!a) return;
      a.hp -= finalDmg; a.flash = 0.08;
      spawnSparks(fx, rng, hx, hy, 3, a.kind === 'ore' ? '#ffd97a' : a.kind === 'volatile' ? '#ff78b4' : '#d6ccc2', 140, 2, 0.24);
      if (a.hp <= 0) {
        state.asteroids.splice(idx, 1);
        state.kills++; bumpCombo(); vampirHeal();
        awardScore(a.score, a.x, a.y, a.kind === 'ore' ? '#ffe07d' : a.kind === 'volatile' ? '#ff85b8' : '#f0e6dc');
        grantXp(a.kind === 'ore' ? 22 : a.kind === 'volatile' ? 18 : 10);
        chargeOverdrive(state, a.kind === 'ore' ? 10 : a.kind === 'volatile' ? 9 : 5, fx, emit);
        advanceChallenge(state, 'kills', 1, fx, rng, emit, awardScore, grantXp);
        const expCol = a.kind === 'ore' ? '#ffd452' : a.kind === 'volatile' ? '#ff5294' : '#ff9842';
        spawnExplosion(fx, rng, a.x, a.y, a.r / 24, expCol);
        addShake(fx, a.r > 26 || a.kind === 'volatile' ? 7 : 3.2, state.reducedMotion);
        emit('explode', { size: a.r / 26 });
        if (a.kind === 'volatile') detonateVolatile(a.x, a.y);
        if (a.canSplit && state.asteroids.length < 40) {
          for (let k = -1; k <= 1; k += 2) state.asteroids.push(createAsteroid(rng, a.x + k * 10, a.y, a.r * 0.56, a.vy * 1.15, 'rock', a.vx + k * 58));
        }
        const gemCount = a.kind === 'ore' ? 3 : 1;
        for (let g = 0; g < gemCount && state.gems.length < 120; g++) state.gems.push(createGem(rng, a.x, a.y, a.kind === 'ore' ? 40 : 20));
        if (state.pickups.length < 16 && ((a.kind === 'ore' && rng() < 0.42) || rng() < 0.08)) state.pickups.push(createPickup(a.x, a.y, choosePickupType(rng, state)));
      }
      return;
    }
    if (kind === 'enemy') {
      const e = state.enemies[idx];
      if (!e) return;
      e.hp -= finalDmg; e.flash = 0.09;
      spawnSparks(fx, rng, hx, hy, isCrit ? 7 : 4, isCrit ? '#ff99bb' : '#ffb566', 180, 2.2, 0.25);
      if (e.hp <= 0) {
        state.enemies.splice(idx, 1);
        state.kills++; bumpCombo(); vampirHeal();
        awardScore(e.score, e.x, e.y, '#ffcb6b');
        grantXp(e.kind === 'gunship' ? 36 : e.kind === 'interceptor' ? 24 : 18);
        chargeOverdrive(state, e.kind === 'gunship' ? 16 : 9, fx, emit);
        advanceChallenge(state, 'kills', 1, fx, rng, emit, awardScore, grantXp);
        spawnExplosion(fx, rng, e.x, e.y, e.kind === 'gunship' ? 1.55 : 1.0, e.kind === 'mine' ? '#ff5566' : e.kind === 'interceptor' ? '#c878ff' : '#ff9842');
        addShake(fx, e.kind === 'gunship' ? 10 : 5, state.reducedMotion);
        emit('explode', { size: e.kind === 'gunship' ? 1.5 : 0.95 });
        if (e.kind === 'mine' && state.enemyBullets.length < 220) {
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + e.rot;
            state.enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 165, vy: Math.sin(ang) * 165, r: 4.5, color: '#ff5c72', kind: 'orb', life: 2.2 });
          }
        }
        const gCount = e.kind === 'gunship' ? 5 : e.kind === 'interceptor' ? 3 : 2;
        for (let g = 0; g < gCount && state.gems.length < 120; g++) state.gems.push(createGem(rng, e.x, e.y, e.kind === 'gunship' ? 55 : 30));
        if (state.pickups.length < 16 && (e.kind === 'gunship' || rng() < 0.22)) state.pickups.push(createPickup(e.x, e.y, choosePickupType(rng, state)));
      }
    }
  }

  function chainLightning(originX, originY, jumps, dmg) {
    let cx = originX; let cy = originY;
    const hitSet = new Set();
    for (let j = 0; j < jumps; j++) {
      let best = null; let bestKind = ''; let bestD = 155;
      for (const e of state.enemies) {
        if (hitSet.has(e.id)) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d > 4 && d < bestD) { bestD = d; best = e; bestKind = 'enemy'; }
      }
      for (const a of state.asteroids) {
        if (hitSet.has(a.id)) continue;
        const d = Math.hypot(a.x - cx, a.y - cy);
        if (d > 4 && d < bestD) { bestD = d; best = a; bestKind = 'asteroid'; }
      }
      if (!best) break;
      hitSet.add(best.id);
      addBolt(fx, cx, cy, best.x, best.y, 0.16, '#d0a8ff');
      cx = best.x; cy = best.y;
      hitById(bestKind, bestKind === 'enemy' ? state.enemies : state.asteroids, best.id, dmg * 0.72, best.x, best.y);
    }
  }

  function hurtPlayer() {
    const s = state.ship;
    const rng = getRng();
    if (s.invuln > 0 || state.mode !== 'playing') return;
    if (s.shield > 0) {
      s.shield--; s.invuln = 1.15; s.shieldRegen = 0;
      s.shieldHitTimer = 0.42;
      s.shieldHitAngle = Math.PI * 1.5;
      addRing(fx, s.x, s.y, 14, 96, 0.42, '#5ad8ff', 6);
      addShake(fx, 9, state.reducedMotion);
      addFlash(fx, '#5ad8ff', 0.28, state.reducedMotion);
      addText(fx, s.x, s.y - 34, 'ŠTÍT!', '#7ce0ff', 20, 0.9);
      emit('playerHit', { shielded: true });
      return;
    }
    s.hp--; s.invuln = 1.65; s.shieldRegen = 0;
    state.combo = 1; state.comboTimer = 0;
    if (s.weaponLevel > 1) s.weaponLevel--;
    fx.hitStop = 0.065;
    addShake(fx, 16, state.reducedMotion);
    addFlash(fx, '#ff4055', 0.42, state.reducedMotion);
    spawnExplosion(fx, rng, s.x, s.y, 1.05, '#ff5c6c');
    emit('playerHit', { shielded: false });
    if (s.hp <= 0) {
      state.mode = 'gameover'; state.totalKills += state.kills;
      recordRun(state);
      persist();
      spawnExplosion(fx, rng, s.x, s.y, 2.0, '#ff8833');
      addText(fx, s.x, s.y - 24, 'ZNIČENA!', '#ff6e7a', 26, 1.5);
      emit('gameOver');
    }
  }

  function applyPickup(p) {
    const s = state.ship;
    emit('pickup');
    addRing(fx, p.x, p.y, 8, 52, 0.35, p.color, 3);
    addText(fx, s.x, s.y - 36, p.label, p.color, 18, 1.05);
    if (p.type === 'weapon') {
      if (s.weaponLevel < MAX_WEAPON_LEVEL) s.weaponLevel++;
      else awardScore(250, s.x, s.y - 54, '#ffe57a');
    } else if (p.type === 'missile') s.missiles = Math.min(18, s.missiles + 3);
    else if (p.type === 'shield') s.shield = Math.min(s.maxShield + 1, s.shield + 1);
    else if (p.type === 'repair') s.hp = Math.min(s.maxHp, s.hp + 1);
    else if (p.type === 'emp') s.emp = Math.min(6, s.emp + 1);
    else if (p.type === 'overcharge') s.overchargeTimer = 7.0;
  }

  function updateBullets(dt, isTitle) {
    const rng = getRng();
    const critP = (state.ship?.critChance || 0.14) + (state.ship?.overchargeTimer > 0 ? 0.2 : 0);
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      if (!b) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.y < -40 || b.x < -40 || b.x > state.worldW + 40) { state.bullets.splice(i, 1); continue; }
      let remove = false;
      if (state.boss && !state.boss.dying && (!b.hitIds || !b.hitIds.has(state.boss.id)) &&
          hitCircle(b.x, b.y, b.r, state.boss.x, state.boss.y, state.boss.r * 0.92)) {
        if (b.hitIds) b.hitIds.add(state.boss.id);
        damageTarget('boss', 0, b.dmg, b.x, b.y, !isTitle && rng() < critP);
        if (b.chain > 0) chainLightning(b.x, b.y, b.chain, b.dmg);
        if (!isTitle) emit('hit');
        if (b.pierce > 0) b.pierce--; else remove = true;
      }
      if (!remove) {
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          if (!e || (b.hitIds && b.hitIds.has(e.id))) continue;
          if (hitCircle(b.x, b.y, b.r, e.x, e.y, e.r)) {
            if (b.hitIds) b.hitIds.add(e.id);
            damageTarget('enemy', j, b.dmg, b.x, b.y, !isTitle && rng() < critP);
            if (b.chain > 0) chainLightning(b.x, b.y, b.chain, b.dmg);
            j = Math.min(j, state.enemies.length);
            if (!isTitle) emit('hit');
            if (b.pierce > 0) b.pierce--; else { remove = true; break; }
          }
        }
      }
      if (!remove) {
        for (let j = state.asteroids.length - 1; j >= 0; j--) {
          const a = state.asteroids[j];
          if (!a || (b.hitIds && b.hitIds.has(a.id))) continue;
          if (hitCircle(b.x, b.y, b.r, a.x, a.y, a.r * 0.92)) {
            if (b.hitIds) b.hitIds.add(a.id);
            damageTarget('asteroid', j, b.dmg, b.x, b.y, !isTitle && rng() < critP);
            if (b.chain > 0) chainLightning(b.x, b.y, b.chain, b.dmg);
            j = Math.min(j, state.asteroids.length);
            if (!isTitle) emit('hit');
            if (b.pierce > 0) b.pierce--; else { remove = true; break; }
          }
        }
      }
      if (remove) state.bullets.splice(i, 1);
    }
  }

  function updateHazards(dt, isTitle) {
    const s = state.ship;
    for (let i = state.asteroids.length - 1; i >= 0; i--) {
      const a = state.asteroids[i];
      if (!a) continue;
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vrot * dt;
      if (a.flash > 0) a.flash = Math.max(0, a.flash - dt);
      if (a.x < a.r || a.x > state.worldW - a.r) a.vx *= -0.8;
      if (a.y - a.r > state.worldH + 40) { state.asteroids.splice(i, 1); continue; }
      if (!isTitle && hitCircle(a.x, a.y, a.r * 0.78, s.x, s.y, s.r)) {
        hurtPlayer(); if (state.mode !== 'playing') break;
        damageTarget('asteroid', i, 999, a.x, a.y); i = Math.min(i, state.asteroids.length);
      }
    }
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (!e) continue;
      e.age = (e.age || 0) + dt;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
      if (e.kind === 'drone') {
        if (e.y < e.targetY) e.y += e.vy * dt;
        else if (e.age > e.leaveAt) e.y += e.vy * 1.45 * dt;
        else e.x += Math.sin(e.age * 2.6 + e.phase) * 95 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 20 && e.y < state.worldH - 180) {
          e.fireTimer = 1.85;
          const ang = Math.atan2(s.y - e.y, s.x - e.x);
          if (state.enemyBullets.length < 220) state.enemyBullets.push({ x: e.x, y: e.y + 12, vx: Math.cos(ang) * 235, vy: Math.sin(ang) * 235, r: 5, color: '#ff6e4a', kind: 'needle', life: 4 });
        }
      } else if (e.kind === 'mine') {
        e.rot += dt * 1.8; e.pulse += dt * 6;
        e.x += clamp(s.x - e.x, -65, 65) * dt * 0.85; e.y += e.vy * dt;
      } else if (e.kind === 'interceptor') {
        if (e.y < e.targetY) e.y += e.vy * dt;
        else if (e.age > e.leaveAt) e.y += e.vy * 1.35 * dt;
        else if (e.telegraphTimer <= 0) {
          e.x += e.vx * dt;
          if (e.x < 34 || e.x > state.worldW - 34) e.vx *= -1;
        }
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            if (state.enemyBullets.length < 220) state.enemyBullets.push({ x: e.x, y: e.y + 16, vx: Math.cos(e.aimAngle) * 395, vy: Math.sin(e.aimAngle) * 395, r: 5.5, color: '#d878ff', kind: 'needle', life: 3.4 });
            e.fireTimer = 2.3;
          }
        } else {
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 24 && e.y < state.worldH - 220) {
            e.aimAngle = Math.atan2(s.y - e.y, s.x - e.x);
            e.telegraphTimer = 0.65;
          }
        }
      } else if (e.kind === 'gunship') {
        if (e.y < e.targetY) e.y += e.vy * dt;
        else if (e.age > e.leaveAt) e.y += e.vy * 1.2 * dt;
        else { e.x += e.vx * dt; if (e.x < 46 || e.x > state.worldW - 46) e.vx *= -1; }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 25) {
          e.fireTimer = 2.0;
          for (let k = -1; k <= 1 && state.enemyBullets.length < 220; k++) {
            const ang = Math.PI / 2 + k * 0.28;
            state.enemyBullets.push({ x: e.x + k * 14, y: e.y + 20, vx: Math.cos(ang) * 215, vy: Math.sin(ang) * 215, r: 5.5, color: '#ff5268', kind: 'orb', life: 4.5 });
          }
        }
      }
      e.x = clamp(e.x, 22, state.worldW - 22);
      if (e.y > state.worldH + 70) { state.enemies.splice(i, 1); continue; }
      if (!isTitle && hitCircle(e.x, e.y, e.r * 0.82, s.x, s.y, s.r)) {
        hurtPlayer(); if (state.mode !== 'playing') break;
        damageTarget('enemy', i, 999, e.x, e.y); i = Math.min(i, state.enemies.length);
      }
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.y > state.worldH + 30 || b.y < -40 || b.x < -40 || b.x > state.worldW + 40) {
        state.enemyBullets.splice(i, 1); continue;
      }
      if (!isTitle && hitCircle(b.x, b.y, b.r * 0.82, s.x, s.y, s.r * 0.72)) { state.enemyBullets.splice(i, 1); hurtPlayer(); }
    }
    if (!isTitle && state.boss && state.boss.beam && state.boss.beam.state === 'fire') {
      const bm = state.boss.beam;
      if (s.y > state.boss.y && Math.abs(s.x - bm.x) < bm.width * 0.44 + s.r * 0.6) hurtPlayer();
    }
  }

  function updateLoot(dt, isTitle) {
    const s = state.ship;
    for (let i = state.gems.length - 1; i >= 0; i--) {
      const g = state.gems[i];
      g.age += dt;
      const dx = s.x - g.x; const dy = s.y - g.y;
      const d = Math.hypot(dx, dy);
      if (!isTitle && d < s.magnetR * (s.overchargeTimer > 0 ? 1.5 : 1)) g.magnetized = true;
      if (g.magnetized && d > 1) {
        const sp = 480 + Math.min(260, g.age * 160);
        g.vx = (dx / d) * sp; g.vy = (dy / d) * sp;
      } else { g.vx *= Math.exp(-3 * dt); g.vy = Math.min(125, g.vy + 140 * dt); }
      g.x += g.vx * dt; g.y += g.vy * dt;
      if (g.y > state.worldH + 40) { state.gems.splice(i, 1); continue; }
      if (!isTitle && d < s.r + g.r + 10) {
        state.gems.splice(i, 1);
        state.score += g.value * state.combo;
        if (state.score > state.best) state.best = state.score;
        grantXp(g.value >= 60 ? 18 : 9);
        chargeOverdrive(state, 3, fx, emit);
        advanceChallenge(state, 'gems', 1, fx, getRng(), emit, awardScore, grantXp);
        emit('gem', { combo: state.combo });
      }
    }
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const p = state.pickups[i];
      p.age += dt;
      const dx = s.x - p.x; const dy = s.y - p.y;
      const d = Math.hypot(dx, dy);
      if (!isTitle && d > 1 && d < s.magnetR * 0.85) {
        const pull = 280;
        p.x += (dx / d) * pull * dt;
        p.y += (dy / d) * pull * dt;
      } else {
        p.y += p.vy * dt;
      }
      if (p.y > state.worldH + 40) { state.pickups.splice(i, 1); continue; }
      if (!isTitle && hitCircle(p.x, p.y, p.r + 6, s.x, s.y, s.r + 4)) {
        state.pickups.splice(i, 1);
        applyPickup(p);
      }
    }
  }

  return { damageTarget, hurtPlayer, applyUpgrade, grantXp, updateBullets, updateHazards, updateLoot };
}
