export function drawBoss(ctx, boss, worldH, time, sprites, playerShip = null) {
  if (!boss) return;

  if (boss.beam) {
    const bm = boss.beam;
    ctx.save();
    if (bm.state === 'charge') {
      const pulse = 0.35 + Math.sin(time * 36) * 0.3;
      ctx.strokeStyle = `rgba(255, 220, 120, ${pulse})`;
      ctx.setLineDash([12, 10]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bm.x, boss.y + 30); ctx.lineTo(bm.x, worldH); ctx.stroke();
      ctx.setLineDash([]);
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
      sprites.drawGlow(ctx, bm.x, boss.y + 30, w * 1.35, '#ffffff', 0.95);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(boss.x, boss.y);
  sprites.drawGlow(ctx, 0, 0, boss.r * 2.0, boss.color, boss.phase >= 3 ? 0.56 : 0.34);

  const flash = boss.flash > 0;
  if (boss.archId === 'crusher') drawCrusher(ctx, boss, flash, time);
  else if (boss.archId === 'valkyra') drawValkyraBoss(ctx, boss, flash, time);
  else if (boss.archId === 'solar') drawSolarTitan(ctx, boss, flash, time);
  else if (boss.archId === 'cryo') drawCryoLeviathan(ctx, boss, flash, time);
  else if (boss.archId === 'omega') drawOmegaCore(ctx, boss, flash, time);
  else drawVoidCore(ctx, boss, flash, time);

  // Tracking gun turrets rotating toward player ship
  if (playerShip && (boss.archId === 'crusher' || boss.archId === 'valkyra' || boss.archId === 'solar')) {
    const aim = Math.atan2(playerShip.y - boss.y, playerShip.x - boss.x);
    for (const tx of [-46, 46]) {
      ctx.save();
      ctx.translate(tx, 16);
      ctx.rotate(aim - Math.PI / 2);
      ctx.fillStyle = '#1e222e';
      ctx.strokeStyle = boss.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = boss.color;
      ctx.fillRect(-2.4, 2, 4.8, 12);
      ctx.restore();
    }
  }

  // Phase 2 & 3 glowing hull breaches & heat cracks
  if (boss.phase >= 2) {
    const glow = 0.55 + Math.sin(time * 18) * 0.35;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255, 130, 50, ${glow})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, -14); ctx.lineTo(-10, -2); ctx.lineTo(-22, 16);
    if (boss.phase >= 3) {
      ctx.moveTo(28, -16); ctx.lineTo(12, 4); ctx.lineTo(26, 20);
    }
    ctx.stroke();
    ctx.restore();
    sprites.drawGlow(ctx, -18, 2, 16, '#ff6830', glow * 0.7);
    if (boss.phase >= 3) sprites.drawGlow(ctx, 20, 4, 18, '#ff3850', glow * 0.85);
  }
  ctx.restore();
}

function drawCrusher(ctx, boss, flash, time) {
  const g = ctx.createLinearGradient(0, -48, 0, 50);
  g.addColorStop(0, flash ? '#ffffff' : '#7a726d');
  g.addColorStop(0.55, flash ? '#ffffff' : '#4a3d38');
  g.addColorStop(1, flash ? '#ffffff' : '#241c1a');
  ctx.fillStyle = g; ctx.strokeStyle = flash ? '#ffffff' : '#ffc478'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-74, -22); ctx.lineTo(-44, -46); ctx.lineTo(44, -46); ctx.lineTo(74, -22);
  ctx.lineTo(78, 18); ctx.lineTo(54, 40); ctx.lineTo(22, 34); ctx.lineTo(0, 48);
  ctx.lineTo(-22, 34); ctx.lineTo(-54, 40); ctx.lineTo(-78, 18);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const sx of [-42, 42]) {
    ctx.fillStyle = '#2d2624'; ctx.fillRect(sx - 10, 12, 20, 28);
    ctx.fillStyle = '#ff9640'; ctx.fillRect(sx - 5, 32, 10, 10);
  }
  const p = 0.8 + Math.sin(time * 8 * boss.phase) * 0.2;
  ctx.fillStyle = '#20130f'; ctx.beginPath(); ctx.arc(0, 4, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = boss.phase >= 3 ? '#ff4455' : '#ffaa38'; ctx.beginPath(); ctx.arc(0, 4, 15 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff5cf'; ctx.beginPath(); ctx.arc(0, 4, 7 * p, 0, Math.PI * 2); ctx.fill();
}

function drawValkyraBoss(ctx, boss, flash, time) {
  const g = ctx.createLinearGradient(0, -40, 0, 48);
  g.addColorStop(0, flash ? '#ffffff' : '#ff8a9e');
  g.addColorStop(0.5, flash ? '#ffffff' : '#94223d');
  g.addColorStop(1, flash ? '#ffffff' : '#330c18');
  ctx.fillStyle = g; ctx.strokeStyle = flash ? '#ffffff' : '#ffd0d8'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 48); ctx.lineTo(24, 16); ctx.lineTo(86, 26); ctx.lineTo(68, -22); ctx.lineTo(24, -40);
  ctx.lineTo(0, -28); ctx.lineTo(-24, -40); ctx.lineTo(-68, -22); ctx.lineTo(-86, 26); ctx.lineTo(-24, 16);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff4e6a';
  for (const sx of [-58, 58]) { ctx.beginPath(); ctx.moveTo(sx, 28); ctx.lineTo(sx - 8, 8); ctx.lineTo(sx + 8, 8); ctx.closePath(); ctx.fill(); }
  const p = 0.85 + Math.sin(time * 10) * 0.15;
  ctx.fillStyle = '#ffe5ea'; ctx.beginPath(); ctx.ellipse(0, 4, 14 * p, 18 * p, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff335c'; ctx.beginPath(); ctx.ellipse(0, 4, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
}

function drawVoidCore(ctx, boss, flash, time) {
  ctx.save(); ctx.rotate(boss.rot);
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2 + 0.16;
    ctx.strokeStyle = flash ? '#ffffff' : (i % 2 === 0 ? '#a878ff' : '#62f5e6');
    ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 62, a0, a0 + Math.PI / 2 - 0.32); ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.rotate(-boss.rot * 1.4);
  ctx.fillStyle = flash ? '#ffffff' : '#2d1c4f'; ctx.strokeStyle = '#c8adff'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2; const r = i % 2 === 0 ? 44 : 34;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  const p = 0.8 + Math.sin(time * 9 * boss.phase) * 0.2;
  ctx.fillStyle = '#62f5e6'; ctx.beginPath(); ctx.arc(0, 0, 20 * p, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 10 * p, 0, Math.PI * 2); ctx.fill();
}

function drawSolarTitan(ctx, boss, flash, time) {
  ctx.save(); ctx.rotate(boss.rot * 0.65);
  ctx.fillStyle = flash ? '#ffffff' : '#ffb830';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(-10, -48); ctx.lineTo(0, -76); ctx.lineTo(10, -48); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 56);
  g.addColorStop(0, flash ? '#ffffff' : '#fff7cc');
  g.addColorStop(0.55, flash ? '#ffffff' : '#ff9f1a');
  g.addColorStop(1, flash ? '#ffffff' : '#5e2800');
  ctx.fillStyle = g; ctx.strokeStyle = '#ffe58a'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (const sx of [-48, 48]) { ctx.fillStyle = '#ffd452'; ctx.fillRect(sx - 9, 10, 18, 22); }
  const p = 0.82 + Math.sin(time * 10) * 0.18;
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 18 * p, 0, Math.PI * 2); ctx.fill();
}

function drawCryoLeviathan(ctx, boss, flash, time) {
  const g = ctx.createLinearGradient(0, -44, 0, 52);
  g.addColorStop(0, flash ? '#ffffff' : '#d6f6ff');
  g.addColorStop(0.5, flash ? '#ffffff' : '#2a8ec4');
  g.addColorStop(1, flash ? '#ffffff' : '#0b2d4d');
  ctx.fillStyle = g; ctx.strokeStyle = '#e0f8ff'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 54); ctx.lineTo(20, 20); ctx.lineTo(88, 6); ctx.lineTo(66, -34);
  ctx.lineTo(28, -22); ctx.lineTo(0, -44); ctx.lineTo(-28, -22); ctx.lineTo(-66, -34);
  ctx.lineTo(-88, 6); ctx.lineTo(-20, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
  const p = 0.82 + Math.sin(time * 7) * 0.18;
  ctx.fillStyle = '#82f2ff';
  ctx.beginPath(); ctx.moveTo(0, -18 * p); ctx.lineTo(18 * p, 4); ctx.lineTo(0, 26 * p); ctx.lineTo(-18 * p, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 4, 7 * p, 0, Math.PI * 2); ctx.fill();
}

function drawOmegaCore(ctx, boss, flash, time) {
  const rings = [
    { r: 72, spd: 1.0, col: '#ff4e88', n: 6 },
    { r: 54, spd: -1.4, col: '#ffe07a', n: 4 },
    { r: 36, spd: 2.0, col: '#62f5e6', n: 3 },
  ];
  for (const rg of rings) {
    ctx.save(); ctx.rotate(boss.rot * rg.spd);
    ctx.strokeStyle = flash ? '#ffffff' : rg.col; ctx.lineWidth = 6;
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
