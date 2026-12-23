export function drawBoss(ctx, boss, worldH, time, sprites, playerShip = null) {
  if (!boss) return;

  if (boss.entering) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const wg = ctx.createLinearGradient(boss.x - 68, 0, boss.x + 68, 0);
    wg.addColorStop(0, 'rgba(255,255,255,0)');
    wg.addColorStop(0.5, boss.accent);
    wg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.34 + Math.sin(time * 24) * 0.14;
    ctx.fillStyle = wg;
    ctx.fillRect(boss.x - 68, 0, 136, Math.max(190, boss.y + 92));
    ctx.strokeStyle = boss.accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(boss.x, Math.max(54, boss.y - 24), boss.w * 0.68, 22 + Math.sin(time * 16) * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.r + 20 + Math.sin(time * 18) * 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (boss.beam) {
    const bm = boss.beam;
    ctx.save();
    if (bm.state === 'charge') {
      const pulse = 0.35 + Math.sin(time * 36) * 0.3;
      const hw = bm.width * 0.44;
      ctx.fillStyle = `rgba(255, 196, 80, ${0.06 + pulse * 0.08})`;
      ctx.fillRect(bm.x - hw, boss.y + 30, hw * 2, worldH - boss.y);
      ctx.strokeStyle = `rgba(255, 220, 120, ${pulse})`;
      ctx.setLineDash([12, 10]); ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bm.x - hw, boss.y + 30); ctx.lineTo(bm.x - hw, worldH);
      ctx.moveTo(bm.x + hw, boss.y + 30); ctx.lineTo(bm.x + hw, worldH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255, 240, 180, ${pulse * 0.85})`;
      ctx.lineWidth = 2;
      const offset = (time * 220) % 52;
      for (let cy = boss.y + 52 + offset; cy < worldH - 20; cy += 52) {
        ctx.beginPath();
        ctx.moveTo(bm.x - hw * 0.55, cy - 8); ctx.lineTo(bm.x, cy + 4); ctx.lineTo(bm.x + hw * 0.55, cy - 8);
        ctx.stroke();
      }
      sprites.drawGlow(ctx, bm.x, boss.y + 34, 28 + Math.sin(time * 40) * 8, boss.accent, 0.9);
    } else if (bm.state === 'fire') {
      const w = bm.width * (0.9 + Math.sin(time * 55) * 0.12);
      const grad = ctx.createLinearGradient(bm.x - w, 0, bm.x + w, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.22, boss.color);
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(0.78, boss.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.fillRect(bm.x - w, boss.y + 24, w * 2, worldH - boss.y);
      ctx.globalCompositeOperation = 'source-over';
      sprites.drawGlow(ctx, bm.x, boss.y + 30, w * 1.45, '#ffffff', 0.95);
      sprites.drawGlow(ctx, bm.x, worldH - 22, w * 1.15, boss.accent, 0.72);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(boss.x, boss.y);
  sprites.drawGlow(ctx, 0, 0, boss.r * 2.35, boss.color, boss.phase >= 3 ? 0.68 : 0.42);

  // Rotating holographic tactical halo & orbiting satellites for Phase 2+
  if (boss.phase >= 2) {
    ctx.save();
    ctx.rotate(-boss.rot * 0.85);
    ctx.strokeStyle = boss.phase >= 3 ? 'rgba(255, 110, 140, 0.55)' : 'rgba(130, 220, 255, 0.36)';
    ctx.lineWidth = boss.phase >= 3 ? 2.4 : 1.6;
    ctx.setLineDash([12, 9]);
    ctx.beginPath(); ctx.arc(0, 0, boss.r + 28, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const nSat = boss.phase >= 3 ? 4 : 2;
    const orbitR = boss.r + 24;
    for (let i = 0; i < nSat; i++) {
      const a = boss.rot * 1.2 + (i / nSat) * Math.PI * 2;
      const sx = Math.cos(a) * orbitR;
      const sy = Math.sin(a) * orbitR * 0.56;
      sprites.drawGlow(ctx, sx, sy, 15, boss.accent, 0.76);
      ctx.fillStyle = '#0e1628'; ctx.strokeStyle = boss.accent; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(sx, sy, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  if (boss.archId === 'crusher') drawCrusher(ctx, boss, time);
  else if (boss.archId === 'valkyra') drawValkyraBoss(ctx, boss, time);
  else if (boss.archId === 'solar') drawSolarTitan(ctx, boss, time);
  else if (boss.archId === 'cryo') drawCryoLeviathan(ctx, boss, time);
  else if (boss.archId === 'omega') drawOmegaCore(ctx, boss, time);
  else if (boss.archId === 'hydra') drawHydra(ctx, boss, time);
  else if (boss.archId === 'singularity') drawSingularity(ctx, boss, time);
  else drawVoidCore(ctx, boss, time);

  if (boss.flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath(); ctx.ellipse(0, 0, boss.w * 0.45, boss.h * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, boss.r * 0.96, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Tracking gun turrets rotating toward player ship
  if (playerShip && (boss.archId === 'crusher' || boss.archId === 'valkyra' || boss.archId === 'solar' || boss.archId === 'hydra')) {
    const aim = Math.atan2(playerShip.y - boss.y, playerShip.x - boss.x);
    for (const tx of [-46, 46]) {
      ctx.save(); ctx.translate(tx, 16); ctx.rotate(aim - Math.PI / 2);
      ctx.fillStyle = '#181e2c'; ctx.strokeStyle = boss.accent; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = boss.color; ctx.fillRect(-2.6, 2, 5.2, 13);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-1.4, 12, 2.8, 3);
      ctx.restore();
    }
  }

  // Charge telegraph flare before special barrage
  if ((boss.chargeGlow || 0) > 0.08) {
    const cg = boss.chargeGlow;
    sprites.drawGlow(ctx, 0, 14, 24 + cg * 20, '#ffffff', cg * 0.58);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = boss.accent;
    ctx.globalAlpha = cg * 0.8;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 8, (1 - cg * 0.55) * 44 + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Phase 2 & 3 glowing hull breaches, overload lightning arcs & heat cracks
  if (boss.phase >= 2) {
    const glow = 0.55 + Math.sin(time * 18) * 0.35;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255, 130, 50, ${glow})`; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, -14); ctx.lineTo(-10, -2); ctx.lineTo(-22, 16);
    if (boss.phase >= 3) {
      ctx.moveTo(28, -16); ctx.lineTo(12, 4); ctx.lineTo(26, 20);
      const jx = Math.sin(time * 38) * 18;
      ctx.moveTo(-48, -10); ctx.lineTo(jx, -34); ctx.lineTo(48, -10);
    }
    ctx.stroke(); ctx.restore();
    sprites.drawGlow(ctx, -18, 2, 16, '#ff6830', glow * 0.7);
    if (boss.phase >= 3) sprites.drawGlow(ctx, 20, 4, 20, '#ff3850', glow * 0.88);
  }

  // Holographic Phase Barrier ripple during phase shift
  if ((boss.shieldTimer || 0) > 0) {
    const sa = Math.min(1, boss.shieldTimer * 0.9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = sa * 0.75;
    ctx.strokeStyle = boss.accent;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, boss.w * 0.58, boss.h * 0.66, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = boss.accent;
    ctx.globalAlpha = sa * 0.14;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawJetFlames(ctx, xs, y, len, col, time) {
  const fl = len + Math.sin(time * 48) * 4;
  for (const x of xs) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x, y - fl); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x - 2.6, y); ctx.lineTo(x + 2.6, y); ctx.lineTo(x, y - fl * 0.52); ctx.closePath(); ctx.fill();
  }
}

function drawCrusher(ctx, boss, time) {
  drawJetFlames(ctx, [-50, 50], -42, 18, '#ff8c38', time);
  const g = ctx.createLinearGradient(0, -48, 0, 52);
  g.addColorStop(0, '#8e847e'); g.addColorStop(0.55, '#4d3e38'); g.addColorStop(1, '#201816');
  ctx.fillStyle = g; ctx.strokeStyle = '#ffc478'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-76, -22); ctx.lineTo(-46, -48); ctx.lineTo(46, -48); ctx.lineTo(76, -22);
  ctx.lineTo(80, 18); ctx.lineTo(56, 42); ctx.lineTo(24, 34); ctx.lineTo(0, 50);
  ctx.lineTo(-24, 34); ctx.lineTo(-56, 42); ctx.lineTo(-80, 18);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Armored shoulder plates & caution grille
  ctx.fillStyle = '#2d2522'; ctx.strokeStyle = 'rgba(255,196,120,0.45)'; ctx.lineWidth = 1.4;
  for (const sx of [-60, 60]) {
    ctx.beginPath(); ctx.rect(sx - 12, -22, 24, 36); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff9640'; ctx.fillRect(sx - 7, 18, 14, 7);
    ctx.fillStyle = '#2d2522';
  }
  ctx.fillStyle = '#18110f'; ctx.fillRect(-20, -40, 40, 12);
  ctx.fillStyle = '#ffaa38';
  for (let gx = -15; gx <= 12; gx += 7) ctx.fillRect(gx, -38, 4, 8);
  const p = 0.8 + Math.sin(time * 8 * boss.phase) * 0.2;
  ctx.fillStyle = '#20130f'; ctx.beginPath(); ctx.arc(0, 4, 23, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.rotate(boss.rot * 2);
  ctx.strokeStyle = '#ff9842'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(0, 4, 19, a, a + 0.8); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = boss.phase >= 3 ? '#ff4455' : '#ffaa38'; ctx.beginPath(); ctx.arc(0, 4, 14 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff5cf'; ctx.beginPath(); ctx.arc(0, 4, 6.5 * p, 0, Math.PI * 2); ctx.fill();
}

function drawValkyraBoss(ctx, boss, time) {
  drawJetFlames(ctx, [-34, 34], -36, 22, '#ff4e6a', time);
  const g = ctx.createLinearGradient(0, -42, 0, 50);
  g.addColorStop(0, '#ff99aa'); g.addColorStop(0.48, '#98203c'); g.addColorStop(1, '#2b0914');
  ctx.fillStyle = g; ctx.strokeStyle = '#ffd6de'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 52); ctx.lineTo(24, 18); ctx.lineTo(90, 28); ctx.lineTo(72, -22); ctx.lineTo(26, -42);
  ctx.lineTo(0, -28); ctx.lineTo(-26, -42); ctx.lineTo(-72, -22); ctx.lineTo(-90, 28); ctx.lineTo(-24, 18);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Wing energy ribs & twin razor fangs
  ctx.strokeStyle = '#ff6b86'; ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 24, -10); ctx.lineTo(s * 76, 16); ctx.stroke();
    ctx.fillStyle = '#ff4e6a';
    ctx.beginPath(); ctx.moveTo(s * 58, 30); ctx.lineTo(s * 50, 8); ctx.lineTo(s * 66, 8); ctx.closePath(); ctx.fill();
  }
  const p = 0.85 + Math.sin(time * 10) * 0.15;
  ctx.fillStyle = '#1f060e'; ctx.beginPath(); ctx.ellipse(0, 4, 17, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe5ea'; ctx.beginPath(); ctx.ellipse(0, 4, 13 * p, 17 * p, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff2a55'; ctx.beginPath(); ctx.ellipse(0, 4, 7.5, 11, 0, 0, Math.PI * 2); ctx.fill();
}

function drawVoidCore(ctx, boss, time) {
  ctx.save(); ctx.rotate(boss.rot);
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2 + 0.14;
    ctx.strokeStyle = i % 2 === 0 ? '#a878ff' : '#62f5e6';
    ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, 64, a0, a0 + Math.PI / 2 - 0.28); ctx.stroke();
    const rx = Math.cos(a0 + 0.45) * 64; const ry = Math.sin(a0 + 0.45) * 64;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.save(); ctx.rotate(-boss.rot * 1.4);
  ctx.fillStyle = '#261447'; ctx.strokeStyle = '#d4bfff'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2; const r = i % 2 === 0 ? 46 : 34;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  const p = 0.8 + Math.sin(time * 9 * boss.phase) * 0.2;
  ctx.fillStyle = '#62f5e6'; ctx.beginPath(); ctx.arc(0, 0, 21 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 10 * p, 0, Math.PI * 2); ctx.fill();
}

function drawSolarTitan(ctx, boss, time) {
  ctx.save(); ctx.rotate(boss.rot * 0.7);
  ctx.fillStyle = '#ffb830';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(-9, -48); ctx.lineTo(0, -78); ctx.lineTo(9, -48); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.save(); ctx.rotate(-boss.rot * 1.1);
  ctx.strokeStyle = 'rgba(255, 240, 150, 0.75)'; ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
  g.addColorStop(0, '#fff7cc'); g.addColorStop(0.55, '#ff9f1a'); g.addColorStop(1, '#5e2800');
  ctx.fillStyle = g; ctx.strokeStyle = '#ffe58a'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (const sx of [-48, 48]) { ctx.fillStyle = '#ffd452'; ctx.fillRect(sx - 9, 10, 18, 22); }
  const p = 0.82 + Math.sin(time * 10) * 0.18;
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 18 * p, 0, Math.PI * 2); ctx.fill();
}

function drawCryoLeviathan(ctx, boss, time) {
  drawJetFlames(ctx, [-42, 42], -30, 18, '#72e8ff', time);
  const g = ctx.createLinearGradient(0, -46, 0, 54);
  g.addColorStop(0, '#e2f9ff'); g.addColorStop(0.5, '#2a8ec4'); g.addColorStop(1, '#092542');
  ctx.fillStyle = g; ctx.strokeStyle = '#e0f8ff'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 56); ctx.lineTo(22, 22); ctx.lineTo(90, 6); ctx.lineTo(68, -36);
  ctx.lineTo(28, -22); ctx.lineTo(0, -46); ctx.lineTo(-28, -22); ctx.lineTo(-68, -36);
  ctx.lineTo(-90, 6); ctx.lineTo(-22, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 248, 255, 0.55)'; ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(s * 68, 4); ctx.stroke(); }
  const p = 0.82 + Math.sin(time * 7) * 0.18;
  ctx.fillStyle = '#82f2ff';
  ctx.beginPath(); ctx.moveTo(0, -20 * p); ctx.lineTo(20 * p, 4); ctx.lineTo(0, 28 * p); ctx.lineTo(-20 * p, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 4, 8 * p, 0, Math.PI * 2); ctx.fill();
}

function drawOmegaCore(ctx, boss, time) {
  const rings = [
    { r: 74, spd: 1.0, col: '#ff4e88', n: 6 },
    { r: 55, spd: -1.4, col: '#ffe07a', n: 4 },
    { r: 37, spd: 2.0, col: '#62f5e6', n: 3 },
  ];
  for (const rg of rings) {
    ctx.save(); ctx.rotate(boss.rot * rg.spd);
    ctx.strokeStyle = rg.col; ctx.lineWidth = 6;
    for (let i = 0; i < rg.n; i++) {
      const a0 = (i / rg.n) * Math.PI * 2 + 0.18;
      ctx.beginPath(); ctx.arc(0, 0, rg.r, a0, a0 + (Math.PI * 2) / rg.n - 0.36); ctx.stroke();
    }
    ctx.restore();
  }
  const p = 0.85 + Math.sin(time * 12) * 0.15;
  ctx.fillStyle = '#ff4e88'; ctx.beginPath(); ctx.arc(0, 0, 24 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff5b0'; ctx.beginPath(); ctx.arc(0, 0, 14 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 6 * p, 0, Math.PI * 2); ctx.fill();
}

function drawHydra(ctx, boss, time) {
  drawJetFlames(ctx, [-30, 0, 30], -36, 20, '#4ef09c', time);
  const g = ctx.createLinearGradient(0, -40, 0, 48);
  g.addColorStop(0, '#9effcc'); g.addColorStop(0.5, '#196e46'); g.addColorStop(1, '#082417');
  ctx.fillStyle = g; ctx.strokeStyle = '#a8ffda'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 44); ctx.lineTo(36, 16); ctx.lineTo(84, -8); ctx.lineTo(44, -38);
  ctx.lineTo(-44, -38); ctx.lineTo(-84, -8); ctx.lineTo(-36, 16); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Twin articulated serpent side heads
  for (const side of [-1, 1]) {
    const sway = Math.sin(time * 4.5 + side) * 6;
    ctx.save(); ctx.translate(side * 56, 14 + sway);
    ctx.fillStyle = '#124a30'; ctx.strokeStyle = '#4ef09c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 28); ctx.lineTo(14, -10); ctx.lineTo(0, -18); ctx.lineTo(-14, -10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff5a8'; ctx.beginPath(); ctx.arc(side * -4, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const p = 0.85 + Math.sin(time * 11) * 0.15;
  ctx.fillStyle = '#4ef09c'; ctx.beginPath(); ctx.arc(0, 4, 17 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 4, 7 * p, 0, Math.PI * 2); ctx.fill();
}

function drawSingularity(ctx, boss, time) {
  ctx.save(); ctx.rotate(boss.rot * 0.8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save(); ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#c478ff' : '#ffce48';
    ctx.beginPath(); ctx.moveTo(58, -6); ctx.lineTo(80, 0); ctx.lineTo(58, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.save(); ctx.rotate(-boss.rot * 1.5);
  ctx.strokeStyle = '#ffce48'; ctx.lineWidth = 5; ctx.setLineDash([22, 12]);
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#c478ff'; ctx.lineWidth = 3; ctx.setLineDash([12, 14]);
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]); ctx.restore();
  const p = 0.88 + Math.sin(time * 14) * 0.12;
  ctx.fillStyle = '#ffce48'; ctx.beginPath(); ctx.arc(0, 0, 30 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#07030f'; ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
}
