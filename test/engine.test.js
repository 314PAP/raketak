import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSimulation } from '../src/engine/simulation.js';
import { createArcadeInput } from '../src/engine/input.js';
import { renderWorld } from '../src/engine/renderer.js';
import { createBackdrop } from '../src/engine/backgrounds.js';
import { createSpriteBank } from '../src/engine/sprites.js';
import { createBoss } from '../src/engine/bosses.js';
import { DT, SECTORS } from '../src/engine/constants.js';

const stubCtx = () => {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get: (_, k) => {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      return () => {};
    },
    set: () => true,
  });
};

test('every source file stays strictly <= 420 lines', () => {
  const files = ['index.html', 'server.js'];
  for (const d of ['src', 'src/engine']) {
    for (const f of readdirSync(d)) {
      if (f.endsWith('.js')) files.push(join(d, f));
    }
  }
  for (const f of files) {
    const lines = readFileSync(f, 'utf8').split('\n').length;
    assert.ok(lines <= 420, `${f} has ${lines} lines (limit 420)`);
  }
});

test('ship selection changes stats, difficulties apply, and startGame resets cleanly', () => {
  const sim = createSimulation({ seed: 7 });
  assert.equal(sim.state.mode, 'title');
  sim.selectShip('titan');
  assert.equal(sim.state.ship.maxHp, 6);
  assert.equal(sim.state.ship.maxShield, 2);
  sim.selectShip('fantom');
  assert.equal(sim.state.ship.maxHp, 3);
  sim.selectShip('spektra');
  assert.equal(sim.state.ship.weaponType, 'ion');
  sim.setDifficulty('cadet');
  assert.equal(sim.state.ship.maxShield, 3);
  sim.setDifficulty('arcade');
  sim.startGame();
  assert.equal(sim.state.mode, 'playing');
  assert.equal(sim.state.score, 0);
  assert.equal(sim.state.wave, 1);
});

test('primary weapons fire, homing missiles launch, EMP clears enemy bullets', () => {
  const sim = createSimulation({ seed: 9 });
  sim.startGame();
  for (let i = 0; i < 20; i++) sim.step(DT, { dx: 0, dy: 0, fire: true, missile: false, emp: false });
  assert.ok(sim.state.bullets.length > 0);

  const m0 = sim.state.ship.missiles;
  sim.step(DT, { dx: 0, dy: 0, fire: true, missile: true, emp: false });
  assert.equal(sim.state.ship.missiles, m0 - 1);
  assert.ok(sim.state.missiles.length >= 2);

  sim.state.enemyBullets.push({ x: 200, y: 200, vx: 0, vy: 50, r: 5, color: '#f00', kind: 'orb', life: 3 });
  const e0 = sim.state.ship.emp;
  sim.step(DT, { dx: 0, dy: 0, fire: true, missile: false, emp: true });
  assert.equal(sim.state.ship.emp, e0 - 1);
  assert.equal(sim.state.enemyBullets.length, 0);
});

test('boss transitions through phases and advances wave on defeat', () => {
  const sim = createSimulation({ seed: 3 });
  sim.startGame();
  const boss = createBoss(0, sim.state.worldW);
  boss.entering = false;
  boss.y = 120;
  sim.state.boss = boss;

  sim.damageTarget('boss', 0, boss.maxHp * 0.4, boss.x, boss.y);
  assert.equal(boss.phase, 2);
  sim.damageTarget('boss', 0, boss.maxHp * 0.35, boss.x, boss.y);
  assert.equal(boss.phase, 3);
  sim.damageTarget('boss', 0, boss.maxHp, boss.x, boss.y);
  assert.equal(boss.dying, true);
  assert.equal(sim.state.bossesKilled, 1);
  assert.equal(sim.state.wave, 2);
});

test('attract mode runs live combat and renderer handles all states', () => {
  const sim = createSimulation({ seed: 5, worldW: 640 });
  const bd = createBackdrop(640, 720, 42);
  const sp = createSpriteBank();
  for (let i = 0; i < 60; i++) sim.step(DT);
  assert.doesNotThrow(() => renderWorld(stubCtx(), sim, bd, sp, 1280, 720));

  sim.startGame();
  sim.state.boss = createBoss(2, 640);
  sim.state.boss.entering = false;
  sim.state.boss.beam = { state: 'fire', timer: 0.5, x: 320, width: 40 };
  sim.step(DT, { dx: 1, dy: 0, fire: true, missile: true, emp: false });
  assert.doesNotThrow(() => renderWorld(stubCtx(), sim, bd, sp, 1280, 720));

  sim.state.mode = 'gameover';
  assert.doesNotThrow(() => renderWorld(stubCtx(), sim, bd, sp, 390, 844));
});

test('input controller queues missile, emp, pause, mute, and pointer drag', () => {
  const inp = createArcadeInput();
  inp.handleKeyDown({ key: 'ArrowLeft' }, 'playing');
  inp.handleKeyDown({ key: 'e' }, 'playing');
  inp.handleKeyDown({ key: 'q' }, 'playing');
  const r = inp.read();
  assert.equal(r.dx, -1);
  assert.equal(r.missile, true);
  assert.equal(r.emp, true);
  assert.equal(inp.read().missile, false);

  inp.handleKeyDown({ key: 'p' }, 'playing');
  inp.handleKeyDown({ key: 'm' }, 'playing');
  const a = inp.consumeActions();
  assert.equal(a.pause, true);
  assert.equal(a.mute, true);

  inp.handlePointer('pointerdown', 210, 420);
  assert.equal(inp.read().targetX, 210);
  inp.handlePointer('pointerup', 210, 420);
  assert.equal(inp.read().targetX, null);
});

test('all 4 weapon types fire distinct projectiles and cycle cleanly', () => {
  const sim = createSimulation({ seed: 11 });
  sim.startGame();
  const seen = new Set();
  for (const w of ['plasma', 'laser', 'flak', 'ion']) {
    sim.setWeaponType(w);
    sim.state.bullets.length = 0;
    sim.state.ship.fireTimer = 0;
    sim.step(DT, { dx: 0, dy: 0, fire: true });
    assert.ok(sim.state.bullets.length > 0, `no bullets for ${w}`);
    seen.add(sim.state.bullets[0].kind);
  }
  assert.equal(seen.size, 4);
  sim.setWeaponType('ion');
  sim.cycleWeapon();
  assert.equal(sim.state.ship.weaponType, 'plasma');
});

test('all 8 boss archetypes and 16 sectors create and render without error', () => {
  assert.equal(SECTORS.length, 16);
  const sim = createSimulation({ seed: 12, worldW: 640 });
  const bd = createBackdrop(640, 720, 42);
  const sp = createSpriteBank();
  sim.startGame();
  for (let tier = 0; tier < 8; tier++) {
    sim.state.sectorIdx = (tier * 2) % SECTORS.length;
    const b = createBoss(tier, 640);
    b.entering = false;
    b.phase = 2;
    sim.state.boss = b;
    assert.doesNotThrow(() => renderWorld(stubCtx(), sim, bd, sp, 1280, 720));
  }
});

test('progressive level-up upgrades apply cleanly and resume play', () => {
  const sim = createSimulation({ seed: 13 });
  sim.startGame();
  sim.state.xp = sim.state.xpNext - 1;
  sim.state.asteroids.push({
    id: 9999, kind: 'ore', x: 200, y: 200, vx: 0, vy: 0, r: 20, hp: 1, maxHp: 20,
    rot: 0, vrot: 0, pts: [], craters: [], flash: 0, score: 100, canSplit: false,
  });
  sim.damageTarget('asteroid', 0, 50, 200, 200);
  assert.equal(sim.state.mode, 'levelup');
  assert.equal(sim.state.pendingUpgrades.length, 3);
  sim.chooseUpgrade(sim.state.pendingUpgrades[0].id);
  assert.equal(sim.state.mode, 'playing');
  assert.equal(sim.state.playerLevel, 2);
});

test('dash grants brief invulnerability, near-miss rewards score, and overdrive activates at 100', () => {
  const sim = createSimulation({ seed: 17 });
  sim.startGame();
  const s = sim.state.ship;
  const x0 = s.x;
  sim.step(DT, { dx: 1, dy: 0, fire: false, dash: true });
  assert.ok(s.x > x0);
  assert.ok(s.invuln > 0);
  assert.ok(s.dashCooldown > 0);

  s.invuln = 0;
  sim.state.score = 0;
  sim.state.enemyBullets.push({ x: s.x + 30, y: s.y, vx: 0, vy: 50, r: 5, color: '#f00', kind: 'orb', life: 2 });
  sim.step(DT, { dx: 0, dy: 0, fire: false });
  assert.ok(sim.state.nearMisses >= 1);
  assert.ok(sim.state.score > 0);

  sim.state.overdrive = 95;
  sim.state.asteroids.push({
    id: 8888, kind: 'ore', x: 100, y: 100, vx: 0, vy: 0, r: 20, hp: 1, maxHp: 20,
    rot: 0, vrot: 0, pts: [], craters: [], flash: 0, score: 50, canSplit: false,
  });
  sim.damageTarget('asteroid', 0, 50, 100, 100, true);
  assert.ok(sim.state.ship.overchargeTimer > 0);
  assert.ok(sim.state.crits >= 1);
});

test('volatile asteroid triggers chain blast and interceptor telegraphs before firing', () => {
  const sim = createSimulation({ seed: 21 });
  sim.startGame();
  sim.state.asteroids.push({
    id: 7001, kind: 'volatile', x: 200, y: 200, vx: 0, vy: 0, r: 22, hp: 1, maxHp: 30,
    rot: 0, vrot: 0, pts: [], craters: [], flash: 0, score: 85, canSplit: false,
  });
  sim.state.asteroids.push({
    id: 7002, kind: 'rock', x: 245, y: 205, vx: 0, vy: 0, r: 18, hp: 10, maxHp: 10,
    rot: 0, vrot: 0, pts: [], craters: [], flash: 0, score: 35, canSplit: false,
  });
  sim.damageTarget('asteroid', 0, 10, 200, 200);
  assert.equal(sim.state.asteroids.length, 0);

  sim.state.enemies.push({
    id: 7003, kind: 'interceptor', x: 220, y: 120, vx: 40, vy: 100, r: 19, hp: 50, maxHp: 50,
    targetY: 120, fireTimer: 0.02, telegraphTimer: 0, aimAngle: Math.PI / 2, age: 0, leaveAt: 10, flash: 0, score: 210,
  });
  sim.step(DT, { dx: 0, dy: 0, fire: false });
  sim.step(DT, { dx: 0, dy: 0, fire: false });
  assert.ok(sim.state.enemies[0].telegraphTimer > 0);
  for (let i = 0; i < 45; i++) sim.step(DT, { dx: 0, dy: 0, fire: false });
  assert.ok(sim.state.enemyBullets.length > 0);
});

test('PWA manifest, service worker, and icons exist and are valid', () => {
  const mf = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
  assert.ok(mf.id === '/' || mf.id === './');
  assert.equal(mf.display, 'standalone');
  assert.ok(mf.short_name.length <= 12);
  assert.ok(mf.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(mf.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(mf.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  const sw = readFileSync('sw.js', 'utf8');
  assert.ok(sw.includes('SKIP_WAITING'));
  assert.ok(sw.includes('STATIC_VERSION'));
});

test('new upgrades dashnova, salvo, overdrive, regen, vampir apply cleanly', () => {
  const sim = createSimulation({ seed: 31 });
  sim.startGame();
  sim.chooseUpgrade('dashnova');
  sim.chooseUpgrade('salvo');
  sim.chooseUpgrade('overdrive');
  sim.chooseUpgrade('regen');
  sim.chooseUpgrade('vampir');
  sim.state.enemyBullets.push({ x: sim.state.ship.x + 20, y: sim.state.ship.y, vx: 0, vy: 50, r: 5, color: '#f00', kind: 'orb', life: 2 });
  sim.step(DT, { dx: 1, dy: 0, fire: false, dash: true, missile: true });
  assert.equal(sim.state.enemyBullets.length, 0);
  assert.equal(sim.state.missiles.length, 3);
});

test('chaos stress: volatile chains, piercing laser, ion lightning, missiles, EMP, and boss do not freeze or overflow', () => {
  const sim = createSimulation({ seed: 42, worldW: 400 });
  const bd = createBackdrop(400, 720, 42);
  const sp = createSpriteBank();
  sim.startGame();
  const s = sim.state.ship;
  s.weaponLevel = 5;
  s.overchargeTimer = 8;
  s.missiles = 18;
  s.emp = 6;
  s.invuln = 5;
  sim.state.wave = 10;
  sim.state.boss = createBoss(2, 400);
  sim.state.boss.entering = false;
  sim.state.boss.y = 174;
  sim.state.boss.hp = 120;

  for (let i = 0; i < 15; i++) {
    sim.state.asteroids.push({
      id: 9000 + i, kind: 'volatile', x: 100 + (i % 5) * 45, y: 150 + Math.floor(i / 5) * 40,
      vx: 0, vy: 20, r: 22, hp: 5, maxHp: 30, rot: 0, vrot: 1, pts: [], craters: [], flash: 0, score: 85, canSplit: true,
    });
    sim.state.enemies.push({
      id: 9500 + i, kind: i % 3 === 0 ? 'mine' : 'drone', x: 90 + (i % 5) * 50, y: 140 + Math.floor(i / 5) * 45,
      vx: 40, vy: 30, r: 18, hp: 8, maxHp: 20, targetY: 200, fireTimer: 0.1, age: 0, leaveAt: 10, phase: i, rot: 0, pulse: 0, flash: 0, score: 150,
    });
  }

  for (let tick = 0; tick < 300; tick++) {
    if (tick % 40 === 0) sim.setWeaponType(tick % 80 === 0 ? 'laser' : 'ion');
    if (tick === 20) sim.state.ship.emp = 6;
    sim.step(DT, { dx: Math.sin(tick * 0.2), dy: 0, fire: true, missile: tick % 35 === 0, emp: tick === 25 });
    if (sim.state.mode === 'levelup' && sim.state.pendingUpgrades) {
      sim.chooseUpgrade(sim.state.pendingUpgrades[0].id);
    }
    if (tick % 10 === 0) {
      assert.doesNotThrow(() => renderWorld(stubCtx(), sim, bd, sp, 412, 915));
    }
    assert.ok(sim.fx.particles.length <= 380);
    assert.ok(sim.fx.rings.length <= 32);
    assert.ok(sim.fx.bolts.length <= 28);
    assert.ok(sim.fx.texts.length <= 32);
    assert.ok(Number.isFinite(sim.state.ship.x) && Number.isFinite(sim.state.ship.y));
    assert.ok(Number.isFinite(sim.state.score));
  }
});

test('CSS hover rules keep primary/install/update CTA buttons legible and clearKeys resets stuck input', () => {
  const css = readFileSync('styles.css', 'utf8');
  const genericHoverIdx = css.indexOf('button:hover');
  const primaryHoverIdx = css.indexOf('.primary-btn:hover');
  const updateHoverIdx = css.indexOf('.pwa-update-btn:hover');
  assert.ok(genericHoverIdx >= 0 && primaryHoverIdx > genericHoverIdx);
  assert.ok(updateHoverIdx > genericHoverIdx);
  assert.ok(!css.slice(genericHoverIdx, css.indexOf('}', genericHoverIdx)).includes('background:'));

  const inp = createArcadeInput();
  inp.handleKeyDown({ key: 'ArrowLeft' }, 'playing');
  assert.equal(inp.read().dx, -1);
  inp.clearKeys();
  assert.equal(inp.read().dx, 0);
});

test('special waves rotate cleanly and checkpoints persist after boss defeat', async () => {
  const { pickWaveEvent } = await import('../src/engine/waves.js');
  assert.equal(pickWaveEvent(1), 'standard');
  assert.equal(pickWaveEvent(2), 'convoy');
  assert.equal(pickWaveEvent(3), 'dodge');
  assert.equal(pickWaveEvent(4), 'ionstorm');
  assert.equal(pickWaveEvent(5), 'elitesquad');
  assert.equal(pickWaveEvent(6), 'meteorstorm');

  const storeMap = new Map();
  const mockStorage = {
    getItem: (k) => storeMap.get(k) ?? null,
    setItem: (k, v) => { storeMap.set(k, String(v)); },
  };
  const sim = createSimulation({ seed: 55, storage: mockStorage });
  sim.startGame();
  sim.chooseUpgrade('dmg');
  sim.chooseUpgrade('shield');
  const boss = createBoss(0, sim.state.worldW);
  boss.entering = false;
  sim.state.boss = boss;
  sim.damageTarget('boss', 0, boss.maxHp * 2, boss.x, boss.y);

  assert.equal(sim.hasCheckpoint(), true);
  assert.equal(sim.state.wave, 2);

  // Simulate reload with persisted checkpoint
  const sim2 = createSimulation({ seed: 56, storage: mockStorage });
  assert.equal(sim2.hasCheckpoint(), true);
  assert.equal(sim2.continueFromCheckpoint(), true);
  assert.equal(sim2.state.wave, 2);
  assert.equal(sim2.state.waveEvent, 'convoy');
  assert.equal(sim2.state.ship.hp, sim2.state.ship.maxHp);
  assert.ok(sim2.state.ship.dmgMul > 1);

  // Fresh startGame always starts cleanly at Wave 1
  sim2.startGame();
  assert.equal(sim2.state.wave, 1);
  assert.equal(sim2.state.score, 0);
});

test('boss phase barriers, charge telegraphs, and sweeping beams render cleanly', () => {
  const sim = createSimulation({ seed: 77, worldW: 540 });
  const bd = createBackdrop(540, 720, 42);
  const sp = createSpriteBank();
  sim.startGame();
  for (let tier = 0; tier < 8; tier++) {
    const b = createBoss(tier, 540);
    b.entering = false;
    b.phase = 3;
    b.shieldTimer = 1.1;
    b.chargeGlow = 0.85;
    b.beam = { state: 'fire', timer: 0.6, x: 240, vx: 90, width: 58 };
    sim.state.boss = b;
    sim.step(DT, { dx: 0, dy: 0, fire: false });
    assert.doesNotThrow(() => renderWorld(stubCtx(), sim, bd, sp, 1080, 1920));
  }
});

test('non-shooting dodge mode locks weapons, awards survival score, and advances wave on timer completion', async () => {
  const { DODGE_DURATION } = await import('../src/engine/waves.js');
  const sim = createSimulation({ seed: 91 });
  sim.setGameMode('dodge');
  sim.setPlayerName('  Raketak_01  ');
  assert.equal(sim.state.playerName, 'Raketak_01');
  sim.startGame();
  assert.equal(sim.state.waveEvent, 'dodge');

  const m0 = sim.state.ship.missiles;
  const e0 = sim.state.ship.emp;
  sim.state.ship.invuln = 25;
  const ticks = Math.ceil((DODGE_DURATION + 0.3) / DT);
  for (let i = 0; i < ticks; i++) {
    const prevM = sim.state.ship.missiles;
    const prevE = sim.state.ship.emp;
    sim.step(DT, { dx: 0, dy: 0, fire: true, missile: true, emp: true });
    if (sim.state.wave === 1 && sim.state.mode === 'playing') {
      assert.equal(sim.state.bullets.length, 0);
      assert.equal(sim.state.missiles.length, 0);
      assert.ok(sim.state.ship.missiles >= prevM);
      assert.ok(sim.state.ship.emp >= prevE);
    }
    if (sim.state.mode === 'levelup' && sim.state.pendingUpgrades) {
      sim.chooseUpgrade(sim.state.pendingUpgrades[0].id);
    }
  }
  assert.equal(sim.state.wave, 2);
  assert.ok(sim.state.score > 500);
  assert.ok(sim.state.dodgeTime >= DODGE_DURATION - 0.1);
});

test('firebase leaderboard client sanitizes nicknames safely and handles offline mode without throwing', async () => {
  const { sanitizePlayerName, createFirebaseLeaderboard } = await import('../src/engine/firebase-lb.js');
  assert.equal(sanitizePlayerName('  Jan   Novák '), 'Jan Novák');
  assert.equal(sanitizePlayerName('<script>alert(1)</script>'), '');
  assert.equal(sanitizePlayerName(''), '');

  const lb = createFirebaseLeaderboard();
  assert.equal(await lb.ensureInit(), false);
  assert.deepEqual(await lb.fetchTopScores(), []);
  const res = await lb.signInAndSubmit({ name: 'Pilot', score: 1200, wave: 2, ship: 'Valkýra' });
  assert.equal(res.ok, false);

  const gitignore = readFileSync('.gitignore', 'utf8');
  assert.ok(gitignore.includes('firebase-applet-config.json'));
  const exampleCfg = JSON.parse(readFileSync('firebase-applet-config.example.json', 'utf8'));
  assert.equal(exampleCfg.projectId, 'raketak-d70cd');
  assert.ok(!String(exampleCfg.apiKey).startsWith('AIza'));
  if (existsSync('firebase-applet-config.json')) {
    const cfg = JSON.parse(readFileSync('firebase-applet-config.json', 'utf8'));
    assert.equal(cfg.projectId, 'raketak-d70cd');
    assert.ok(cfg.firestoreDatabaseId.length > 0);
  }
  assert.ok(readFileSync('firestore.rules', 'utf8').includes('match /leaderboard/{entryId}'));
  assert.ok(readFileSync('MUSE_AGENT_NOTES.md', 'utf8').includes('raketak-d70cd'));
});

