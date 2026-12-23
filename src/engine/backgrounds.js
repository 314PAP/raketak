import { SECTORS, mulberry32 } from './constants.js';
import { createSectorFx, updateSectorFx, drawSectorAtmosphere } from './sector-fx.js';

export function createBackdrop(worldW, worldH, seed = 42) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 155; i++) {
    const layer = i < 75 ? 0 : i < 125 ? 1 : 2;
    stars.push({
      x: rng(),
      y: rng(),
      r: layer === 0 ? 0.7 + rng() * 0.6 : layer === 1 ? 1.1 + rng() * 0.8 : 1.8 + rng() * 1.2,
      speed: layer === 0 ? 18 : layer === 1 ? 48 : 108,
      twinkle: rng() * Math.PI * 2,
      hue: rng() < 0.72 ? '#e4f0ff' : rng() < 0.88 ? '#ffdcb0' : '#a8dcff',
      alpha: 0.35 + layer * 0.25 + rng() * 0.2,
      cross: layer === 2 && rng() < 0.28,
    });
  }

  const clouds = [];
  for (let i = 0; i < 5; i++) {
    clouds.push({
      x: rng(),
      y: rng(),
      r: 170 + rng() * 190,
      speed: 7 + rng() * 8,
      alt: i % 2 === 1,
    });
  }

  const warpLines = [];
  for (let i = 0; i < 28; i++) {
    warpLines.push({ x: rng(), y: rng(), len: 45 + rng() * 90, speed: 620 + rng() * 340 });
  }

  return {
    stars,
    clouds,
    warpLines,
    planetY: worldH * 0.28,
    planetX: 0.74,
    planetR: 120,
    time: 0,
    rng,
    sfx: createSectorFx(rng),
  };
}

export function updateBackdrop(bd, dt, speedMul = 1, worldH = 720) {
  bd.time += dt;
  updateSectorFx(bd.sfx, dt, worldH, bd.rng);
  for (const s of bd.stars) {
    s.y += (s.speed * speedMul * dt) / worldH;
    if (s.y > 1.02) { s.y -= 1.04; s.x = ((s.x * 73.13 + bd.time * 0.37) % 1 + 1) % 1; }
  }
  for (const c of bd.clouds) {
    c.y += (c.speed * dt) / worldH;
    if (c.y > 1.35) { c.y = -0.35; }
  }
  bd.planetY += 4.2 * dt;
  if (bd.planetY > worldH + 220) {
    bd.planetY = -220;
    bd.planetX = bd.planetX > 0.5 ? 0.24 : 0.76;
  }
  for (const l of bd.warpLines) {
    l.y += (l.speed * dt) / worldH;
    if (l.y > 1.2) { l.y = -0.2; l.x = ((l.x * 37.9 + 0.19) % 1 + 1) % 1; }
  }
}

export function drawBackdrop(ctx, bd, worldW, worldH, sectorIdx, overcharge = false, bossActive = false, combo = 1) {
  const sec = SECTORS[sectorIdx % SECTORS.length];

  // Deep sky gradient
  const bg = ctx.createLinearGradient(0, 0, 0, worldH);
  bg.addColorStop(0, sec.bgTop);
  bg.addColorStop(1, sec.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, worldW, worldH);

  // Soft drifting nebula clouds
  for (const c of bd.clouds) {
    const cx = c.x * worldW;
    const cy = c.y * worldH;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, c.r);
    g.addColorStop(0, c.alt ? sec.nebulaB : sec.nebulaA);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - c.r, cy - c.r, c.r * 2, c.r * 2);
  }

  // Far distant starfield behind planet
  for (let i = 0; i < bd.stars.length; i++) {
    const s = bd.stars[i];
    if (s.speed > 55) continue;
    const tw = 0.78 + Math.sin(bd.time * 2.2 + s.twinkle) * 0.22;
    ctx.globalAlpha = s.alpha * tw;
    ctx.fillStyle = s.hue;
    ctx.fillRect(s.x * worldW, s.y * worldH, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // Distant ringed planet with atmospheric rim & terminator shadow
  const px = bd.planetX * worldW;
  const py = bd.planetY;
  const pr = bd.planetR;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(sectorIdx % 2 === 0 ? -0.28 : 0.22);

  // Back half of planetary ring
  ctx.strokeStyle = sec.ringColor;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.95, pr * 0.36, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Planet body
  const pg = ctx.createRadialGradient(-pr * 0.38, -pr * 0.35, pr * 0.12, 0, 0, pr);
  pg.addColorStop(0, sec.planetA);
  pg.addColorStop(0.68, sec.planetB);
  pg.addColorStop(1, '#03050a');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, pr, 0, Math.PI * 2);
  ctx.fill();

  // Subtle latitude bands & atmospheric sheen
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, pr, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(-pr, -pr * 0.48, pr * 2, 16);
  ctx.fillRect(-pr, -pr * 0.1, pr * 2, 24);
  ctx.fillRect(-pr, pr * 0.32, pr * 2, 12);
  ctx.restore();

  // Atmospheric rim highlight
  ctx.strokeStyle = sec.planetRim;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, pr - 1, Math.PI * 0.9, Math.PI * 1.85);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Front half of ring (double thin inner ring on odd sectors)
  ctx.strokeStyle = sec.ringColor;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.95, pr * 0.36, 0, 0, Math.PI);
  ctx.stroke();
  if (sectorIdx % 3 === 1) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.55, pr * 0.27, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  // Companion orbiting moon(s) with crisp rim light
  const moonCount = sectorIdx % 2 === 1 ? 2 : 1;
  for (let mi = 0; mi < moonCount; mi++) {
    const ang = bd.time * (0.12 + mi * 0.08) + mi * 2.4;
    const rad = pr * (1.65 - mi * 0.35);
    const mr = 18 - mi * 6;
    const mx = px + Math.cos(ang) * rad;
    const my = py + Math.sin(ang) * (pr * 0.45) - 36 + mi * 64;
    ctx.save();
    const mg = ctx.createRadialGradient(mx - mr * 0.33, my - mr * 0.33, 2, mx, my, mr);
    mg.addColorStop(0, sec.planetRim);
    mg.addColorStop(0.6, sec.planetB);
    mg.addColorStop(1, '#04060d');
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Sector-specific skies, comets, and derelict satellites
  drawSectorAtmosphere(ctx, bd.sfx, worldW, worldH, sectorIdx, bd.time);

  // Foreground fast stars + 4-point diffraction cross glints
  for (let i = 0; i < bd.stars.length; i++) {
    const s = bd.stars[i];
    if (s.speed <= 55) continue;
    const sx = s.x * worldW;
    const sy = s.y * worldH;
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.hue;
    const len = overcharge ? s.r * 5.8 : bossActive ? s.r * 1.3 : s.r * 2.2;
    ctx.fillRect(sx, sy, s.r * 0.9, len);
    if (s.cross && !overcharge) {
      const tw = 0.45 + Math.sin(bd.time * 3.5 + s.twinkle) * 0.35;
      ctx.globalAlpha = s.alpha * tw * 0.7;
      ctx.fillRect(sx - 5.5, sy + s.r * 0.45, 11 + s.r * 0.9, 1);
      ctx.fillRect(sx + s.r * 0.45 - 0.5, sy - 5, 1, 11 + s.r);
    }
  }
  ctx.globalAlpha = 1;

  // High-speed warp streaks during Overcharge or Combo Fever
  if (overcharge || combo >= 5) {
    const feverA = overcharge ? 0.28 : 0.11;
    ctx.strokeStyle = overcharge ? `rgba(255, 245, 160, ${feverA})` : `rgba(120, 220, 255, ${feverA})`;
    ctx.lineWidth = overcharge ? 1.8 : 1.2;
    ctx.beginPath();
    for (const l of bd.warpLines) {
      const lx = l.x * worldW;
      const ly = l.y * worldH;
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + l.len * (overcharge ? 1.25 : 0.7));
    }
    ctx.stroke();
  }
}
