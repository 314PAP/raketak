import { drawBackdrop } from './backgrounds.js';
import { drawAsteroid, drawPlayerShip, drawEnemy, drawPickupAndGems } from './draw-entities.js';
import { drawProjectiles } from './draw-projectiles.js';
import { drawBoss } from './draw-bosses.js';
import { findHomingTarget } from './weapons.js';

export function renderWorld(ctx, sim, backdrop, sprites, viewW, viewH) {
  const { state, fx } = sim;
  const worldW = state.worldW;
  const worldH = state.worldH;
  const scale = Math.min(viewW / worldW, viewH / worldH);
  const ox = (viewW - worldW * scale) / 2;
  const oy = (viewH - worldH * scale) / 2;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#040814';
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.setTransform(
    scale, 0, 0, scale,
    ox + fx.shakeX * scale,
    oy + fx.shakeY * scale,
  );

  // Layer 1: Background nebulae, parallax stars, ringed planet
  drawBackdrop(
    ctx, backdrop, worldW, worldH, state.sectorIdx,
    state.ship.overchargeTimer > 0, Boolean(state.boss), state.combo,
  );

  // Layer 2: Magnetized gem streaks + Pickups & gems
  for (const g of state.gems) {
    if (!g.magnetized) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = g.value >= 60 ? 'rgba(255, 224, 102, 0.45)' : 'rgba(102, 240, 255, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - g.vx * 0.04, g.y - g.vy * 0.04); ctx.stroke();
    ctx.restore();
  }
  drawPickupAndGems(ctx, state, state.time, sprites);

  // Layer 3: Asteroids (with volatile plasma aura)
  for (const a of state.asteroids) {
    if (a.kind === 'volatile') {
      const pulse = 0.35 + Math.sin(state.time * 8 + a.id) * 0.2;
      sprites.drawGlow(ctx, a.x, a.y, a.r * 1.9, '#ff5294', pulse);
    }
    drawAsteroid(ctx, a, state.sectorIdx);
  }

  // Layer 4: Enemies
  for (const e of state.enemies) drawEnemy(ctx, e, state.time, sprites);

  // Layer 5: Boss (with live tracking turrets)
  if (state.boss) drawBoss(ctx, state.boss, worldH, state.time, sprites, state.ship);

  // Layer 5b: Homing missile lock-on brackets
  if (state.missiles.length > 0) {
    const drawn = new Set();
    for (const m of state.missiles) {
      const tgt = findHomingTarget(state, m.x, m.y);
      if (!tgt || drawn.has(tgt)) continue;
      drawn.add(tgt);
      const rad = (tgt.r || 24) + 10 + Math.sin(state.time * 16) * 2.5;
      ctx.save();
      ctx.translate(tgt.x, tgt.y);
      ctx.rotate(state.time * 2.2);
      ctx.strokeStyle = 'rgba(255, 140, 72, 0.85)';
      ctx.lineWidth = 1.8;
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(rad - 7, -rad); ctx.lineTo(rad, -rad); ctx.lineTo(rad, -rad + 7);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Layer 6: Smoke particles (under foreground bright glow)
  const smokeSpr = sprites.getSmoke(64);
  for (const p of fx.particles) {
    if (p.kind !== 'smoke') continue;
    const alpha = Math.max(0, (p.life / Math.max(0.001, p.maxLife)) * 0.48);
    ctx.globalAlpha = alpha;
    if (smokeSpr) {
      ctx.drawImage(smokeSpr, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Layer 7: Dash ghost afterimages + Player ship
  for (const gh of state.ghosts || []) {
    const ga = Math.max(0, (gh.life / Math.max(0.001, gh.maxLife)) * 0.5);
    ctx.save();
    ctx.translate(gh.x, gh.y);
    ctx.globalAlpha = ga;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gh.color;
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(22, 12); ctx.lineTo(0, 8); ctx.lineTo(-22, 12); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (state.mode !== 'gameover') {
    if (state.ship.overchargeTimer > 0) {
      sprites.drawGlow(ctx, state.ship.x, state.ship.y, 44, '#ffe57a', 0.48 + Math.sin(state.time * 16) * 0.14);
    }
    drawPlayerShip(ctx, state.ship, state.time, sprites);
  }

  // Layer 8: Projectiles & homing rockets
  drawProjectiles(ctx, state, sprites);

  // Layer 9: Expanding shockwave rings
  for (const r of fx.rings) {
    const t = Math.max(0, Math.min(1, 1 - r.life / Math.max(0.001, r.maxLife)));
    const rad = Math.max(0, r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - t, 3)));
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.9);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.lineWidth * (1 - t * 0.7);
    ctx.beginPath();
    ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Layer 10: Shards, sparks & additive rocket trails
  for (const p of fx.particles) {
    const alpha = Math.max(0, p.life / Math.max(0.001, p.maxLife));
    if (p.kind === 'shard') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0); ctx.lineTo(0, -p.size * 0.5); ctx.lineTo(p.size, p.size * 0.2); ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'spark') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'glow') {
      sprites.drawGlow(ctx, p.x, p.y, p.size * (0.6 + alpha * 0.7), p.color, alpha * 0.7);
    }
  }

  // Layer 10b: Ion chain-lightning arcs with glowing joint nodes
  for (const bl of fx.bolts || []) {
    const a = Math.max(0, bl.life / Math.max(0.001, bl.maxLife));
    const midX = (bl.x1 + bl.x2) / 2 + (Math.sin(bl.x1 + state.time * 90) * 14);
    const midY = (bl.y1 + bl.y2) / 2 + (Math.cos(bl.y2 + state.time * 90) * 14);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a;
    ctx.strokeStyle = bl.color;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(bl.x1, bl.y1); ctx.lineTo(midX, midY); ctx.lineTo(bl.x2, bl.y2); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bl.x1, bl.y1); ctx.lineTo(midX, midY); ctx.lineTo(bl.x2, bl.y2); ctx.stroke();
    ctx.restore();
    sprites.drawGlow(ctx, bl.x2, bl.y2, 16, bl.color, a * 0.85);
  }

  // Layer 11: Floating combat score popups
  for (const ft of fx.texts) {
    const alpha = Math.min(1, (ft.life / Math.max(0.001, ft.maxLife)) * 1.6);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = `700 ${ft.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Layer 12: Dramatic boss warning edge pulse + arrival reticle
  if (state.bossWarning > 0) {
    const p = 0.12 + Math.abs(Math.sin(state.time * 9)) * 0.22;
    ctx.fillStyle = `rgba(255, 45, 70, ${p})`;
    ctx.fillRect(0, 0, worldW, 18);
    ctx.fillRect(0, worldH - 18, worldW, 18);
    ctx.fillRect(0, 0, 12, worldH);
    ctx.fillRect(worldW - 12, 0, 12, worldH);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 92, 114, ${0.35 + Math.sin(state.time * 12) * 0.25})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(worldW / 2, 174, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Layer 13: Screen impact flash
  if (fx.flash > 0.01) {
    ctx.fillStyle = fx.flashColor;
    ctx.globalAlpha = fx.flash;
    ctx.fillRect(-40, -40, worldW + 80, worldH + 80);
    ctx.globalAlpha = 1;
  }

  // Layer 14: Subtle cinematic edge vignette & low-HP heartbeat pulse
  const vr = Math.max(worldW, worldH) * 0.72;
  const vg = ctx.createRadialGradient(worldW / 2, worldH / 2, vr * 0.42, worldW / 2, worldH / 2, vr);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(2,4,12,0.52)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, worldW, worldH);

  if (state.boss && !state.boss.dying && state.mode === 'playing') {
    ctx.save();
    ctx.strokeStyle = state.boss.accent;
    ctx.globalAlpha = 0.14 + Math.sin(state.time * 4) * 0.06;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.moveTo(22, 232); ctx.lineTo(worldW - 22, 232);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (state.mode === 'playing' && !state.reducedMotion && (state.combo >= 4 || state.ship.overchargeTimer > 0 || (state.waveEvent && state.waveEvent !== 'standard'))) {
    const over = state.ship.overchargeTimer > 0;
    const evCol = state.waveEvent === 'dodge' ? '66, 245, 204'
      : state.waveEvent === 'convoy' ? '255, 212, 82'
      : state.waveEvent === 'meteorstorm' ? '255, 126, 71'
      : state.waveEvent === 'ionstorm' ? '196, 142, 255'
      : '255, 92, 138';
    const col = over ? '255, 224, 90' : state.combo >= 6 ? '255, 92, 180' : state.combo >= 4 ? '72, 210, 255' : evCol;
    const pulse = (over ? 0.24 : state.combo >= 4 ? 0.14 : 0.09) + Math.abs(Math.sin(state.time * (over ? 14 : 6))) * (over ? 0.2 : 0.09);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createLinearGradient(0, 0, 26, 0);
    lg.addColorStop(0, `rgba(${col}, ${pulse})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, 26, worldH);
    const rgEdge = ctx.createLinearGradient(worldW, 0, worldW - 26, 0);
    rgEdge.addColorStop(0, `rgba(${col}, ${pulse})`); rgEdge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rgEdge; ctx.fillRect(worldW - 26, 0, 26, worldH);
    if (state.waveEvent === 'dodge') {
      ctx.strokeStyle = 'rgba(66, 245, 204, 0.16)';
      ctx.lineWidth = 1.6;
      const off = (state.time * 280) % 64;
      for (let y = off - 64; y < worldH; y += 64) {
        ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(18, y + 28); ctx.moveTo(worldW - 18, y); ctx.lineTo(worldW - 18, y + 28); ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (state.mode === 'playing' && state.ship.hp <= 1) {
    const hpPulse = 0.08 + Math.abs(Math.sin(state.time * 5.2)) * 0.22;
    const rg = ctx.createRadialGradient(worldW / 2, worldH / 2, vr * 0.35, worldW / 2, worldH / 2, vr * 0.92);
    rg.addColorStop(0, 'rgba(255,30,55,0)');
    rg.addColorStop(1, `rgba(255,35,60,${hpPulse})`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, worldW, worldH);
  }

  ctx.restore();
}
