// Particle, shockwave, smoke ribbon, floating text, shake & hit-stop manager.
const MAX_PARTICLES = 380;
const MAX_RINGS = 32;
const MAX_BOLTS = 28;
const MAX_TEXTS = 32;

export function createFx() {
  return {
    particles: [],
    rings: [],
    texts: [],
    trails: [],
    bolts: [],
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    hitStop: 0,
    slowMo: 0,
    flash: 0,
    flashColor: '#ffffff',
  };
}

export function resetFx(fx) {
  fx.particles.length = 0;
  fx.rings.length = 0;
  fx.texts.length = 0;
  fx.trails.length = 0;
  fx.bolts.length = 0;
  fx.shake = 0;
  fx.shakeX = 0;
  fx.shakeY = 0;
  fx.hitStop = 0;
  fx.slowMo = 0;
  fx.flash = 0;
}

export function addShake(fx, amount, reducedMotion = false) {
  const scale = reducedMotion ? 0.25 : 1;
  fx.shake = Math.min(24, Math.max(fx.shake, amount * scale));
}

export function addFlash(fx, color = '#ffffff', alpha = 0.22, reducedMotion = false) {
  const scale = reducedMotion ? 0.2 : 1;
  fx.flashColor = color;
  fx.flash = Math.min(0.38, Math.max(fx.flash, alpha * scale));
}

export function addRing(fx, x, y, r0, r1, life, color, lineWidth = 4) {
  if (fx.rings.length >= MAX_RINGS) fx.rings.shift();
  const safeLife = Math.max(0.05, life || 0.3);
  fx.rings.push({ x, y, r0, r1, life: safeLife, maxLife: safeLife, color, lineWidth });
}

export function addBolt(fx, x1, y1, x2, y2, life = 0.16, color = '#d0a8ff') {
  if (fx.bolts.length >= MAX_BOLTS) fx.bolts.shift();
  const safeLife = Math.max(0.04, life || 0.14);
  fx.bolts.push({ x1, y1, x2, y2, life: safeLife, maxLife: safeLife, color });
}

export function addText(fx, x, y, text, color = '#ffffff', size = 18, life = 0.9) {
  if (fx.texts.length >= MAX_TEXTS) fx.texts.shift();
  const safeLife = Math.max(0.05, life || 0.8);
  fx.texts.push({ x, y, vy: -58, text, color, size, life: safeLife, maxLife: safeLife });
}

export function spawnSparks(fx, rng, x, y, count, color, speed = 220, size = 2.6, life = 0.45) {
  for (let i = 0; i < count; i++) {
    if (fx.particles.length >= MAX_PARTICLES) break;
    const a = rng() * Math.PI * 2;
    const sp = speed * (0.28 + rng() * 0.92);
    const l = life * (0.55 + rng() * 0.7);
    fx.particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: size * (0.65 + rng() * 0.7),
      life: l,
      maxLife: l,
      color,
      drag: 2.2,
    });
  }
}

export function spawnSmoke(fx, rng, x, y, count, speed = 55, size = 14, color = '#8d96a6') {
  for (let i = 0; i < count; i++) {
    if (fx.particles.length >= MAX_PARTICLES) break;
    const a = rng() * Math.PI * 2;
    const sp = speed * rng();
    const l = 0.55 + rng() * 0.55;
    fx.particles.push({
      kind: 'smoke',
      x: x + (rng() - 0.5) * 10,
      y: y + (rng() - 0.5) * 10,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 12,
      size: size * (0.7 + rng() * 0.7),
      life: l,
      maxLife: l,
      color,
      drag: 1.8,
    });
  }
}

export function spawnShards(fx, rng, x, y, count, color, speed = 180, size = 6) {
  for (let i = 0; i < count; i++) {
    if (fx.particles.length >= MAX_PARTICLES) break;
    const a = rng() * Math.PI * 2;
    const sp = speed * (0.35 + rng() * 0.85);
    const l = 0.55 + rng() * 0.5;
    fx.particles.push({
      kind: 'shard',
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 12,
      size: size * (0.6 + rng() * 0.8),
      life: l,
      maxLife: l,
      color,
      drag: 1.1,
    });
  }
}

export function spawnExplosion(fx, rng, x, y, scale = 1, coreColor = '#ffbe55', smokeColor = '#665c59') {
  addRing(fx, x, y, 6 * scale, 52 * scale, 0.36 + scale * 0.08, coreColor, Math.max(2, 4 * scale));
  spawnSparks(fx, rng, x, y, Math.round(12 + 12 * scale), '#fff2c2', 190 * scale, 2.8 * Math.min(1.5, scale), 0.38);
  spawnSparks(fx, rng, x, y, Math.round(10 + 10 * scale), coreColor, 260 * scale, 3.2 * Math.min(1.5, scale), 0.52);
  spawnShards(fx, rng, x, y, Math.round(4 + 5 * scale), '#d8b48e', 175 * scale, 5.5 * Math.min(1.6, scale));
  spawnSmoke(fx, rng, x, y, Math.round(3 + 4 * scale), 60 * scale, 16 * Math.min(2, scale), smokeColor);
}

export function spawnTrail(fx, x, y, color, size = 4, life = 0.28) {
  if (fx.particles.length >= MAX_PARTICLES) return;
  fx.particles.push({
    kind: 'glow',
    x, y, vx: 0, vy: 28, size, life, maxLife: life, color, drag: 0,
  });
}

export function updateFx(fx, dt, rng) {
  if (fx.shake > 0.1) {
    fx.shakeX = (rng() * 2 - 1) * fx.shake;
    fx.shakeY = (rng() * 2 - 1) * fx.shake;
    fx.shake *= Math.pow(0.0018, dt);
  } else {
    fx.shake = 0;
    fx.shakeX = 0;
    fx.shakeY = 0;
  }
  if (fx.flash > 0.005) fx.flash = Math.max(0, fx.flash - dt * 2.1);
  else fx.flash = 0;

  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.drag > 0) {
      const f = Math.exp(-p.drag * dt);
      p.vx *= f;
      p.vy *= f;
    }
    if (p.kind === 'shard') p.rot += p.vrot * dt;
    if (p.kind === 'smoke') p.size += dt * 18;
  }

  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i];
    r.life -= dt;
    if (r.life <= 0) fx.rings.splice(i, 1);
  }

  for (let i = fx.texts.length - 1; i >= 0; i--) {
    const t = fx.texts[i];
    t.life -= dt;
    t.y += t.vy * dt;
    t.vy *= Math.exp(-2.8 * dt);
    if (t.life <= 0) fx.texts.splice(i, 1);
  }

  for (let i = fx.bolts.length - 1; i >= 0; i--) {
    fx.bolts[i].life -= dt;
    if (fx.bolts[i].life <= 0) fx.bolts.splice(i, 1);
  }
}
