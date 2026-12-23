import { SECTORS } from './constants.js';

export function drawAsteroid(ctx, a, sectorIdx) {
  const sec = SECTORS[sectorIdx % SECTORS.length];
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);

  ctx.beginPath();
  a.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();

  if (a.flash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else {
    const g = ctx.createRadialGradient(-a.r * 0.34, -a.r * 0.36, a.r * 0.1, 0, 0, a.r * 1.15);
    if (a.kind === 'ore') {
      g.addColorStop(0, '#968b7c');
      g.addColorStop(0.55, '#584e43');
      g.addColorStop(1, '#261f19');
    } else if (a.kind === 'volatile') {
      g.addColorStop(0, '#78486c');
      g.addColorStop(0.55, '#46223c');
      g.addColorStop(1, '#1c0d1a');
    } else {
      g.addColorStop(0, sec.rockRim);
      g.addColorStop(0.45, sec.rockBase);
      g.addColorStop(1, sec.rockShade);
    }
    ctx.fillStyle = g;
    ctx.fill();

    // Craters with directional crescent shadow
    for (const c of a.craters) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0.3, Math.PI * 1.1);
      ctx.stroke();
    }

    // Glowing ore veins or unstable volatile plasma core
    if (a.kind === 'ore') {
      ctx.strokeStyle = sec.oreGlow;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-a.r * 0.45, -a.r * 0.12);
      ctx.lineTo(-a.r * 0.05, a.r * 0.18);
      ctx.lineTo(a.r * 0.38, -a.r * 0.22);
      ctx.moveTo(-a.r * 0.05, a.r * 0.18);
      ctx.lineTo(a.r * 0.16, a.r * 0.46);
      ctx.stroke();
    } else if (a.kind === 'volatile') {
      ctx.strokeStyle = '#ff5c99';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-a.r * 0.42, -a.r * 0.22);
      ctx.lineTo(0, 0);
      ctx.lineTo(a.r * 0.44, a.r * 0.18);
      ctx.moveTo(a.r * 0.28, -a.r * 0.38);
      ctx.lineTo(0, 0);
      ctx.lineTo(-a.r * 0.24, a.r * 0.42);
      ctx.stroke();
      ctx.fillStyle = '#ffcce0';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, a.r * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }

    // Damage cracks when HP below 65%
    const ratio = a.hp / a.maxHp;
    if (ratio < 0.65) {
      ctx.strokeStyle = ratio < 0.35 ? '#ffb86b' : 'rgba(10,12,18,0.72)';
      ctx.lineWidth = ratio < 0.35 ? 2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(-a.r * 0.2, -a.r * 0.4);
      ctx.lineTo(a.r * 0.06, 0);
      ctx.lineTo(-a.r * 0.18, a.r * 0.36);
      ctx.moveTo(a.r * 0.06, 0);
      ctx.lineTo(a.r * 0.35, a.r * 0.14);
      ctx.stroke();
    }

    ctx.strokeStyle = a.kind === 'ore' ? sec.oreGlow : a.kind === 'volatile' ? '#ff6ea8' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = a.kind === 'ore' || a.kind === 'volatile' ? 1.7 : 1.1;
    ctx.stroke();

    // Orbiting pebble chips around large asteroids
    if (a.r >= 27) {
      ctx.fillStyle = a.kind === 'ore' ? sec.oreGlow : a.kind === 'volatile' ? '#ff88b8' : sec.rockRim;
      for (let i = 0; i < 2; i++) {
        const oa = a.rot * 0.6 + i * Math.PI + a.id;
        ctx.beginPath();
        ctx.arc(Math.cos(oa) * (a.r + 7), Math.sin(oa) * (a.r + 7), 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawPlayerShip(ctx, s, time, sprites) {
  if (s.invuln > 0 && Math.floor(s.invuln * 18) % 2 === 0) return;

  // Orbiting wing pods (weapon level 4+ or pod upgrade)
  if ((s.podLevel || 0) > 0 || s.weaponLevel >= 4) {
    const podOff = 38 + Math.sin(time * 4.5) * 4;
    const podY = s.y + 4 + Math.cos(time * 4.5) * 4;
    for (const side of [-1, 1]) {
      const px = s.x + side * podOff;
      sprites.drawGlow(ctx, px, podY, 16, '#62f5ff', 0.45);
      ctx.save();
      ctx.translate(px, podY);
      ctx.fillStyle = '#48c6ff'; ctx.fillRect(-1.5, 4, 3, 4.5 + Math.sin(time * 42) * 1.5);
      ctx.fillStyle = '#dffaff'; ctx.strokeStyle = '#3cc8ff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // Dynamic wing bank (3D roll illusion)
  const scaleX = 1 - Math.abs(s.bank) * 0.28;
  const skewY = s.bank * 0.14;
  const flicker = 0.8 + Math.sin(time * 48) * 0.2 + Math.cos(time * 31) * 0.1;

  // Thruster glow behind ship
  const flameLen = (s.overchargeTimer > 0 ? 34 : 22) * flicker;
  sprites.drawGlow(ctx, s.x, s.y + 20, s.overchargeTimer > 0 ? 34 : 24, s.overchargeTimer > 0 ? '#fff27a' : s.flame, 0.55);

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.transform(scaleX, skewY, 0, 1, 0, 0);

  // Twin plasma exhaust cones
  for (const ox of [-7, 7]) {
    const fg = ctx.createLinearGradient(ox, 12, ox, 14 + flameLen);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.35, s.overchargeTimer > 0 ? '#fff27a' : s.flame);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(ox - 4.5, 13);
    ctx.lineTo(ox + 4.5, 13);
    ctx.lineTo(ox, 15 + flameLen);
    ctx.closePath();
    ctx.fill();
  }

  // Hull geometry based on selected ship class
  const w = s.wingSpan;
  const hg = ctx.createLinearGradient(0, -24, 0, 18);
  hg.addColorStop(0, s.hullTop);
  hg.addColorStop(0.55, s.accent);
  hg.addColorStop(1, s.hullBottom);

  ctx.fillStyle = hg;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (s.id === 'titan') {
    ctx.moveTo(0, -22);
    ctx.lineTo(10, -10);
    ctx.lineTo(w, 6);
    ctx.lineTo(w - 3, 17);
    ctx.lineTo(12, 13);
    ctx.lineTo(6, 18);
    ctx.lineTo(-6, 18);
    ctx.lineTo(-12, 13);
    ctx.lineTo(-w + 3, 17);
    ctx.lineTo(-w, 6);
    ctx.lineTo(-10, -10);
  } else if (s.id === 'fantom') {
    ctx.moveTo(0, -28);
    ctx.lineTo(6, -6);
    ctx.lineTo(w + 2, 14);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 18);
    ctx.lineTo(-10, 10);
    ctx.lineTo(-w - 2, 14);
    ctx.lineTo(-6, -6);
  } else if (s.id === 'spektra') {
    ctx.moveTo(0, -26); ctx.lineTo(7, -8); ctx.lineTo(w - 2, -16);
    ctx.lineTo(w, 8); ctx.lineTo(11, 14); ctx.lineTo(5, 19);
    ctx.lineTo(-5, 19); ctx.lineTo(-11, 14); ctx.lineTo(-w, 8);
    ctx.lineTo(-w + 2, -16); ctx.lineTo(-7, -8);
  } else {
    ctx.moveTo(0, -25);
    ctx.lineTo(8, -6);
    ctx.lineTo(w, 12);
    ctx.lineTo(13, 14);
    ctx.lineTo(8, 18);
    ctx.lineTo(0, 12);
    ctx.lineTo(-8, 18);
    ctx.lineTo(-13, 14);
    ctx.lineTo(-w, 12);
    ctx.lineTo(-8, -6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark wing panel accents
  ctx.fillStyle = 'rgba(6, 14, 30, 0.42)';
  ctx.beginPath();
  ctx.moveTo(8, -2); ctx.lineTo(w - 4, 11); ctx.lineTo(11, 10); ctx.closePath();
  ctx.moveTo(-8, -2); ctx.lineTo(-w + 4, 11); ctx.lineTo(-11, 10); ctx.closePath();
  ctx.fill();

  // Glass cockpit canopy with highlight
  const cg = ctx.createLinearGradient(-4, -12, 4, 4);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.45, '#2b6cb0');
  cg.addColorStop(1, '#08182e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(0, -4, 4.4, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-1.4, -7.5, 1.3, 3.2, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Hull panel seams, rivets & active-weapon barrel glow
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -18); ctx.lineTo(0, 10);
  ctx.moveTo(-14, 6); ctx.lineTo(14, 6);
  ctx.stroke();
  const wCol = s.weaponType === 'laser' ? '#4ef09c' : s.weaponType === 'flak' ? '#ffb340' : s.weaponType === 'ion' ? '#c48eff' : '#48c6ff';
  ctx.fillStyle = wCol;
  ctx.fillRect(-13, -3, 3.2, 7);
  ctx.fillRect(9.8, -3, 3.2, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (const [rx, ry] of [[-16, 10], [16, 10], [-7, 4], [7, 4]]) {
    ctx.fillRect(rx, ry, 1.5, 1.5);
  }

  // Wingtip navigation strobes
  const strobe = Math.sin(time * 9) > 0.3 ? 1 : 0.35;
  ctx.globalAlpha = strobe;
  ctx.fillStyle = '#ff4f6d';
  ctx.fillRect(-w + 1, 9, 3, 3);
  ctx.fillStyle = '#4effa0';
  ctx.fillRect(w - 4, 9, 3, 3);
  ctx.globalAlpha = 1;

  // Muzzle flash matching active weapon color
  if (s.muzzleFlash > 0) {
    sprites.drawGlow(ctx, 0, -24, 20, s.overchargeTimer > 0 ? '#fff27a' : wCol, 0.88);
  }
  ctx.restore();

  // Overdrive Mach shockwave chevron aura
  if (s.overchargeTimer > 0) {
    const ch = 0.35 + Math.sin(time * 22) * 0.2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255, 232, 120, ${ch})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(s.x - 36, s.y + 12); ctx.lineTo(s.x, s.y - 32); ctx.lineTo(s.x + 36, s.y + 12);
    ctx.stroke();
    ctx.restore();
  }

  // Hexagonal energy shield bubble + directional impact flash arc
  if (s.shield > 0) {
    const pulse = 0.5 + Math.sin(time * 6) * 0.12;
    ctx.save();
    ctx.strokeStyle = `rgba(110, 224, 255, ${pulse})`;
    ctx.fillStyle = `rgba(72, 198, 255, ${0.07 + s.shield * 0.03})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.45;
      const hx = s.x + Math.cos(a) * 32;
      const hy = s.y + Math.sin(a) * 32;
      if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = `rgba(150, 235, 255, ${pulse * 0.45})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(s.x, s.y, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (s.shieldHitTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(180, 245, 255, ${Math.min(1, s.shieldHitTimer * 2.5)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 33, (s.shieldHitAngle ?? -Math.PI / 2) - 0.8, (s.shieldHitAngle ?? -Math.PI / 2) + 0.8);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawEnemy(ctx, e, time, sprites) {
  ctx.save(); ctx.translate(e.x, e.y);
  if (e.elite) {
    ctx.strokeStyle = 'rgba(255, 214, 92, 0.72)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, e.r + 7 + Math.sin(time * 9) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  const jet = 7 + Math.sin(time * 44 + e.id) * 3;
  if (e.kind === 'drone') {
    ctx.fillStyle = '#ff8833';
    ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(4, -12); ctx.lineTo(0, -12 - jet); ctx.closePath(); ctx.fill();
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#d94d5b'; ctx.strokeStyle = e.flash > 0 ? '#ffffff' : '#ffbbc2'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(18, -6); ctx.lineTo(8, -15); ctx.lineTo(0, -8); ctx.lineTo(-8, -15); ctx.lineTo(-18, -6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    sprites.drawGlow(ctx, 0, -4, 10, '#ff8040', 0.65);
    ctx.fillStyle = '#fff0d0'; ctx.beginPath(); ctx.arc(0, 3, 3.2, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'mine') {
    ctx.rotate(e.rot);
    const glow = 0.45 + Math.sin(e.pulse) * 0.35;
    sprites.drawGlow(ctx, 0, 0, 22, '#ff3b5c', glow * 0.72);
    ctx.strokeStyle = `rgba(255, 80, 110, ${glow * 0.45})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, e.r + 7 + Math.sin(e.pulse) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#3a2c38'; ctx.strokeStyle = '#ff6b7f'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2; const rOut = e.r + 5; const rIn = e.r - 3; const aMid = a + Math.PI / 8;
      if (i === 0) ctx.moveTo(Math.cos(a) * rOut, Math.sin(a) * rOut); else ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      ctx.lineTo(Math.cos(aMid) * rIn, Math.sin(aMid) * rIn);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = `rgba(255,80,105,${0.6 + glow * 0.4})`; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'interceptor') {
    if (e.telegraphTimer > 0) {
      ctx.save(); ctx.strokeStyle = `rgba(255, 92, 168, ${0.45 + Math.sin(time * 32) * 0.35})`;
      ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(Math.cos(e.aimAngle) * 520, Math.sin(e.aimAngle) * 520); ctx.stroke();
      ctx.restore();
      sprites.drawGlow(ctx, 0, 14, 14, '#ff5ca8', 0.85);
    }
    ctx.fillStyle = '#c878ff';
    ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(4, -14); ctx.lineTo(0, -16 - jet); ctx.closePath(); ctx.fill();
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#6c38a8'; ctx.strokeStyle = e.flash > 0 ? '#ffffff' : '#e0aaff'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 22); ctx.lineTo(14, -4); ctx.lineTo(22, -16); ctx.lineTo(6, -12);
    ctx.lineTo(0, -20); ctx.lineTo(-6, -12); ctx.lineTo(-22, -16); ctx.lineTo(-14, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    sprites.drawGlow(ctx, 0, -6, 12, '#c878ff', 0.72);
    ctx.fillStyle = '#ffe0ff'; ctx.beginPath(); ctx.arc(0, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-14, -28, 28, 4);
      ctx.fillStyle = '#d88aff'; ctx.fillRect(-14, -28, 28 * Math.max(0, e.hp / e.maxHp), 4);
    }
  } else if (e.kind === 'gunship') {
    for (const gx of [-18, 18]) {
      ctx.fillStyle = '#ff6a4f';
      ctx.beginPath(); ctx.moveTo(gx - 4, -24); ctx.lineTo(gx + 4, -24); ctx.lineTo(gx, -25 - jet); ctx.closePath(); ctx.fill();
    }
    const g = ctx.createLinearGradient(0, -26, 0, 28);
    g.addColorStop(0, e.flash > 0 ? '#ffffff' : '#7f4452'); g.addColorStop(1, e.flash > 0 ? '#ffffff' : '#361a24');
    ctx.fillStyle = g; ctx.strokeStyle = '#ffa8b8'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 28); ctx.lineTo(14, 14); ctx.lineTo(30, 12); ctx.lineTo(32, -16);
    ctx.lineTo(12, -26); ctx.lineTo(-12, -26); ctx.lineTo(-32, -16); ctx.lineTo(-30, 12); ctx.lineTo(-14, 14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6a4f'; ctx.fillRect(-16, 12, 6, 10); ctx.fillRect(10, 12, 6, 10);
    ctx.fillStyle = '#ffd69a'; ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-22, -36, 44, 5);
      ctx.fillStyle = '#ff6b7f'; ctx.fillRect(-22, -36, 44 * Math.max(0, e.hp / e.maxHp), 5);
    }
  }
  ctx.restore();
}

export function drawPickupAndGems(ctx, state, time, sprites) {
  for (const g of state.gems) {
    const hi = g.value >= 60;
    sprites.drawGlow(ctx, g.x, g.y, g.r * 2.3, hi ? '#ffe066' : '#66f0ff', 0.58);
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(time * 2.8 + g.x * 0.05);
    ctx.fillStyle = hi ? '#fff099' : '#c8faff'; ctx.strokeStyle = hi ? '#ffb700' : '#28d8f0'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -g.r); ctx.lineTo(g.r * 0.72, 0); ctx.lineTo(0, g.r); ctx.lineTo(-g.r * 0.72, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (hi) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -g.r * 1.25, 2, g.r * 2.5); ctx.fillRect(-g.r * 1.25, -1, g.r * 2.5, 2); }
    ctx.restore();
  }
  for (const p of state.pickups) {
    const py = p.y + Math.sin(time * 5 + p.x) * 2.5;
    sprites.drawGlow(ctx, p.x, py, 28, p.color, 0.52);
    ctx.save(); ctx.translate(p.x, py);
    ctx.save(); ctx.rotate(time * 2.2);
    ctx.strokeStyle = p.color; ctx.lineWidth = 1.2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(0, 0, p.r + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = p.bg; ctx.strokeStyle = p.color; ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * p.r, Math.sin(a) * p.r);
      else ctx.lineTo(Math.cos(a) * p.r, Math.sin(a) * p.r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.code, 0, 1);
    ctx.restore();
  }
}
