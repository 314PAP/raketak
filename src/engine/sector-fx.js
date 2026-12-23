// Unique per-sector atmospheric sky details, comets, and distant orbital relics.
export function createSectorFx(rng) {
  const motes = [];
  for (let i = 0; i < 34; i++) {
    motes.push({ x: rng(), y: rng(), s: 1.4 + rng() * 2.2, v: 0.04 + rng() * 0.09, p: rng() * Math.PI * 2 });
  }
  return {
    motes,
    comet: null,
    cometTimer: 4 + rng() * 6,
    sat: { x: 0.22 + rng() * 0.56, y: 0.12 + rng() * 0.4, rot: rng() * 6.28, vrot: 0.18, scale: 0.9 },
    riftTimer: 3.5,
    riftAlpha: 0,
    riftX: 0.5,
  };
}

export function updateSectorFx(sfx, dt, worldH, rng) {
  for (const m of sfx.motes) {
    m.y += m.v * dt;
    m.x += Math.sin(m.p + m.y * 8) * 0.012 * dt;
    if (m.y > 1.06) { m.y = -0.06; m.x = (m.x + 0.37) % 1; }
  }
  // Occasional streaking comet
  if (sfx.comet) {
    sfx.comet.x += sfx.comet.vx * dt;
    sfx.comet.y += sfx.comet.vy * dt;
    sfx.comet.life -= dt;
    if (sfx.comet.life <= 0) sfx.comet = null;
  } else {
    sfx.cometTimer -= dt;
    if (sfx.cometTimer <= 0) {
      const fromLeft = rng() < 0.5;
      sfx.comet = {
        x: fromLeft ? -0.1 : 1.1,
        y: 0.05 + rng() * 0.38,
        vx: (fromLeft ? 1 : -1) * (0.28 + rng() * 0.16),
        vy: 0.12 + rng() * 0.08,
        life: 4.5,
      };
      sfx.cometTimer = 7 + rng() * 8;
    }
  }
  // Slowly drifting derelict satellite silhouette
  sfx.sat.y += 6.5 * dt / worldH;
  sfx.sat.rot += sfx.sat.vrot * dt;
  if (sfx.sat.y > 1.18) {
    sfx.sat.y = -0.18;
    sfx.sat.x = 0.15 + rng() * 0.7;
  }
  // Distant rift lightning pulse
  sfx.riftTimer -= dt;
  if (sfx.riftTimer <= 0) {
    sfx.riftAlpha = 0.85;
    sfx.riftX = 0.15 + rng() * 0.7;
    sfx.riftTimer = 2.8 + rng() * 4.5;
  }
  if (sfx.riftAlpha > 0) sfx.riftAlpha = Math.max(0, sfx.riftAlpha - dt * 2.1);
}

export function drawSectorAtmosphere(ctx, sfx, worldW, worldH, sectorIdx, time) {
  // Derelict orbital satellite silhouette in far background
  const sx = sfx.sat.x * worldW;
  const sy = sfx.sat.y * worldH;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(sfx.sat.rot);
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#0c1324';
  ctx.strokeStyle = 'rgba(170, 205, 255, 0.38)';
  ctx.lineWidth = 1;
  ctx.fillRect(-26, -5, 18, 10);
  ctx.strokeRect(-26, -5, 18, 10);
  ctx.fillRect(8, -5, 18, 10);
  ctx.strokeRect(8, -5, 18, 10);
  ctx.fillStyle = '#1f2d48';
  ctx.fillRect(-6, -8, 12, 16);
  ctx.fillStyle = '#ff5c72';
  ctx.globalAlpha = Math.sin(time * 5) > 0.4 ? 0.55 : 0.12;
  ctx.beginPath(); ctx.arc(0, -10, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Streaking comet with luminous icy tail
  if (sfx.comet) {
    const c = sfx.comet;
    const cx = c.x * worldW;
    const cy = c.y * worldH;
    const tx = cx - c.vx * 180;
    const ty = cy - c.vy * 180;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(cx, cy, tx, ty);
    g.addColorStop(0, 'rgba(220, 245, 255, 0.78)');
    g.addColorStop(0.35, 'rgba(110, 205, 255, 0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Unique atmospheric details per sector (16 sectors)
  const s = sectorIdx % 16;
  if (s === 3 || s === 14) {
    const colA = s === 14 ? 'rgba(68, 224, 255, 0.11)' : 'rgba(55, 240, 220, 0.09)';
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const bx = (0.2 + i * 0.3 + Math.sin(time * (s === 14 ? 0.7 : 0.4) + i) * 0.07) * worldW;
      const ag = ctx.createLinearGradient(bx - 55, 0, bx + 55, 0);
      ag.addColorStop(0, 'rgba(40, 240, 210, 0)'); ag.addColorStop(0.5, colA); ag.addColorStop(1, 'rgba(40, 240, 210, 0)');
      ctx.fillStyle = ag; ctx.fillRect(bx - 55, 0, 110, worldH);
    }
    ctx.restore();
  } else if (s === 4 || s === 13) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const m of sfx.motes) {
      ctx.globalAlpha = 0.28 + Math.sin(time * 4 + m.p) * 0.15;
      ctx.fillStyle = s === 13 ? '#ff7238' : '#ffcc55';
      ctx.beginPath(); ctx.arc(m.x * worldW, (1 - m.y) * worldH, m.s * (s === 13 ? 1.2 : 1), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (s === 5 || s === 12) {
    ctx.save();
    for (const m of sfx.motes) {
      const mx = m.x * worldW; const my = m.y * worldH;
      ctx.globalAlpha = 0.28 + Math.sin(time * 3 + m.p) * 0.14;
      ctx.fillStyle = s === 12 ? '#9ef5ff' : '#d6f4ff';
      ctx.beginPath(); ctx.moveTo(mx, my - m.s * 1.5); ctx.lineTo(mx + m.s, my); ctx.lineTo(mx, my + m.s * 1.5); ctx.lineTo(mx - m.s, my); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else if ((s === 6 || s === 9) && sfx.riftAlpha > 0.02) {
    const rx = sfx.riftX * worldW;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = sfx.riftAlpha * (s === 9 ? 0.55 : 0.4);
    ctx.strokeStyle = s === 9 ? '#ff64e2' : '#c888ff'; ctx.lineWidth = s === 9 ? 3.5 : 3;
    ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx - 22, worldH * 0.25); ctx.lineTo(rx + 18, worldH * 0.48); ctx.lineTo(rx - 14, worldH * 0.72); ctx.stroke();
    ctx.restore();
  } else if (s === 7 || s === 11 || s === 15) {
    ctx.save(); ctx.strokeStyle = s === 15 ? 'rgba(255, 240, 170, 0.18)' : s === 11 ? 'rgba(255, 212, 98, 0.16)' : 'rgba(255, 110, 150, 0.12)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const r = 100 + ((time * (s === 11 ? 36 : 28) + i * 110) % 330);
      ctx.beginPath(); ctx.arc(worldW / 2, worldH * 0.42, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  } else if (s === 8) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const m of sfx.motes) {
      ctx.globalAlpha = 0.24 + Math.sin(time * 5 + m.p) * 0.14;
      ctx.fillStyle = '#64ff9e'; ctx.beginPath(); ctx.arc(m.x * worldW, (1 - m.y) * worldH, m.s * 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (s === 10) {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const m = sfx.motes[i];
      ctx.globalAlpha = 0.25 + Math.sin(time * 6 + i) * 0.2;
      ctx.fillStyle = i % 2 === 0 ? '#ffae42' : '#9eb8db';
      ctx.fillRect(m.x * worldW - 4, m.y * worldH - 1.5, 8, 3);
    }
    ctx.restore();
  } else if (s === 2) {
    ctx.save();
    for (const m of sfx.motes) {
      ctx.globalAlpha = 0.22; ctx.fillStyle = '#ff7b8a';
      ctx.beginPath(); ctx.arc(m.x * worldW, m.y * worldH, m.s * 0.85, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
